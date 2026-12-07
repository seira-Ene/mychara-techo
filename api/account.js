// POST /api/account … ☁️ アカウント（ユーザー名＋パスワード）。ログインは任意。
// 預かるのは記録の文字の内容だけ（マイキャラ画像・フレンドの画像は預からない。アプリ側で取りのぞいて送り、ここでも拒否する）。
// { action: 'register', user, pass, data? }        … アカウントを作る（data＝いまの端末の記録をそのまま最初の記録にする）
// { action: 'login', user, pass }                  … ログイン
// { action: 'pull' | 'stamp' | 'snap', token }     … 預けた記録／更新日時だけ／1日前の控え を読む
// { action: 'push', token, data, base, force? }    … 記録を預ける（base＝前に読んだ更新日時。ほかの端末が先に更新していたら 409）
// { action: 'logout', token }
// { action: 'passwd', token, pass, newPass }       … パスワード変更（ほかの端末はログアウトになる）
// { action: 'newrec', token, pass }                … 復旧コードを作り直す
// { action: 'recover', user, recovery, newPass }   … パスワードを忘れたとき：復旧コードで新しいパスワードにする
// { action: 'delete', token, pass }                … アカウントと預けた記録を消す
// パスワードは scrypt、復旧コードとログインの合言葉（token）は SHA-256 にしてから保存する（そのものは保存しない）。
const crypto = require('crypto');
const { configured, redis, sha256, clientKey, hit, send, readBody, str } = require('./_lib');

const ACCT_MAX = 2000;                  // 作れるアカウントの上限（無料の DB 容量 256MB に収まるように）
const TTL = 400 * 24 * 3600;            // 使われないまま約13か月たったアカウントは自動で消える（使うたびに延びる）
const SESS_TTL = 180 * 24 * 3600;       // ログインしたままでいられる期間（使うたびに延びる）
const DATA_MAX = 150 * 1024;            // 預かる記録の大きさの上限（文字だけなら十分）
const SNAP_EVERY = 20 * 3600 * 1000;    // 控え（1日前の記録）を取りなおす間かく
const USER_RE = /^[a-z0-9_]{3,20}$/;
const REC_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const normUser = v => String(v || '').normalize('NFKC').trim().toLowerCase().slice(0, 40);
const normPass = v => (typeof v === 'string' ? v.normalize('NFKC') : '');
const okPass = p => p.length >= 8 && p.length <= 64;
const normRec = v => String(v || '').normalize('NFKC').toUpperCase().replace(/[^0-9A-Z]/g, '');
const newRec = () => Array.from(crypto.randomBytes(16), b => REC_ABC[b & 31]).join('');
const fmtRec = r => r.match(/.{4}/g).join('-');
const recHash = (u, r) => sha256(`acct-rec:${u}:${r}`);
const hashPass = (pass, salt) => crypto.scryptSync(pass, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const K = { acct: u => `acct:${u}`, data: u => `acctd:${u}`, snap: u => `accts:${u}`, sess: t => `sess:${sha256(t)}` };
const parse = v => { if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } };
const err = (status, error) => Object.assign(new Error(error), { status, error });

function newSecret(pass) { const salt = crypto.randomBytes(16).toString('hex'); return { salt, ph: hashPass(pass, salt) }; }

// 記録は JSON のオブジェクトだけ。画像（data:image/…）が入っていたら預からない
function cleanData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw err(400, 'bad_data');
  const text = JSON.stringify(d);
  if (text.length > DATA_MAX) throw err(413, 'too_large');
  if (/data:image\//i.test(text)) throw err(400, 'image_not_allowed');
  return text;
}

async function newSession(u, gen) {
  const token = crypto.randomBytes(32).toString('hex');
  await redis([['SET', K.sess(token), `${u}|${gen}`, 'EX', SESS_TTL]]);
  return token;
}

// ログイン中か確かめて、アカウントと関連データの期限を延ばす
async function auth(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw err(401, 'unauthorized');
  const [v] = await redis([['GET', K.sess(token)]]);
  const [u, gen] = String(v || '').split('|');
  if (!u) throw err(401, 'unauthorized');
  const [a] = await redis([['GET', K.acct(u)]]);
  const acct = parse(a);
  if (!acct || String(acct.gen) !== gen) throw err(401, 'unauthorized');
  await redis([['EXPIRE', K.sess(token), SESS_TTL], ['EXPIRE', K.acct(u), TTL], ['EXPIRE', K.data(u), TTL], ['EXPIRE', K.snap(u), TTL]]);
  return { u, acct };
}

// パスワード・復旧コードのまちがいを数える（送信元ごと・アカウントごと）
async function tooManyFails(kind, who, u, maxIp, maxUser) {
  const [a, b] = await redis([['GET', `rl:acct-${kind}-ip:${who}`], ['GET', `rl:acct-${kind}-u:${u}`]]);
  return Number(a) >= maxIp || Number(b) >= maxUser;
}
async function countFail(kind, who, u) {
  await hit(`rl:acct-${kind}-ip:${who}`, 1e6, 3600);
  await hit(`rl:acct-${kind}-u:${u}`, 1e6, 3600);
}
async function checkPass(acct, pass, who) {
  if (await tooManyFails('fail', who, acct.u, 30, 10)) throw err(429, 'too_many_attempts');
  if (!same(hashPass(pass, acct.salt), acct.ph)) { await countFail('fail', who, acct.u); throw err(401, 'bad_login'); }
}

async function saveAcct(acct) { await redis([['SET', K.acct(acct.u), JSON.stringify(acct), 'EX', TTL]]); }

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  if (!b) return send(res, 400, { ok: false, error: 'bad_request' });
  const who = clientKey(req);

  try {
    if (b.action === 'register') {
      const u = normUser(b.user), pass = normPass(b.pass);
      if (!USER_RE.test(u)) return send(res, 400, { ok: false, error: 'bad_user' });
      if (!okPass(pass)) return send(res, 400, { ok: false, error: 'bad_pass' });
      const text = b.data != null ? cleanData(b.data) : null;
      if (!(await hit(`rl:acct-reg:${who}`, 5, 86400))) return send(res, 429, { ok: false, error: 'rate_limited' });
      let [n] = await redis([['SCARD', 'acct:ids']]);
      if (Number(n) >= ACCT_MAX) {
        // 期限で消えたアカウントを数から外してから、もう一度数える
        const [ids] = await redis([['SMEMBERS', 'acct:ids']]);
        const list = ids || [];
        const ex = list.length ? await redis(list.map(x => ['EXISTS', K.acct(x)])) : [];
        const gone = list.filter((x, i) => !Number(ex[i]));
        if (gone.length) await redis([['SREM', 'acct:ids', ...gone]]);
        n = list.length - gone.length;
      }
      if (Number(n) >= ACCT_MAX) return send(res, 507, { ok: false, error: 'full' });
      const rec = newRec();
      const acct = { u, ...newSecret(pass), rh: recHash(u, rec), gen: 1, createdAt: new Date().toISOString() };
      const [setOk] = await redis([['SET', K.acct(u), JSON.stringify(acct), 'NX', 'EX', TTL]]);
      if (!setOk) return send(res, 409, { ok: false, error: 'taken' });
      const at = new Date().toISOString();
      await redis([['SADD', 'acct:ids', u], ...(text ? [['SET', K.data(u), JSON.stringify({ at, data: JSON.parse(text) }), 'EX', TTL]] : [])]);
      const token = await newSession(u, acct.gen);
      return send(res, 200, { ok: true, user: u, token, recovery: fmtRec(rec), at: text ? at : null });
    }

    if (b.action === 'login') {
      const u = normUser(b.user), pass = normPass(b.pass);
      if (await tooManyFails('fail', who, u, 30, 10)) return send(res, 429, { ok: false, error: 'too_many_attempts' });
      const [a] = USER_RE.test(u) ? await redis([['GET', K.acct(u)]]) : [null];
      const acct = parse(a);
      if (!acct) { hashPass(pass, 'dummy-salt'); await countFail('fail', who, u); return send(res, 401, { ok: false, error: 'bad_login' }); }
      await checkPass(acct, pass, who);
      await redis([['EXPIRE', K.acct(u), TTL], ['EXPIRE', K.data(u), TTL], ['EXPIRE', K.snap(u), TTL]]);
      const token = await newSession(u, acct.gen);
      return send(res, 200, { ok: true, user: u, token });
    }

    if (b.action === 'recover') {
      const u = normUser(b.user), rec = normRec(b.recovery), pass = normPass(b.newPass);
      if (!okPass(pass)) return send(res, 400, { ok: false, error: 'bad_pass' });
      if (await tooManyFails('rfail', who, u, 10, 5)) return send(res, 429, { ok: false, error: 'too_many_attempts' });
      const [a] = USER_RE.test(u) ? await redis([['GET', K.acct(u)]]) : [null];
      const acct = parse(a);
      if (!acct || rec.length !== 16 || !same(recHash(u, rec), acct.rh)) { await countFail('rfail', who, u); return send(res, 401, { ok: false, error: 'bad_recovery' }); }
      const rec2 = newRec();
      const next = { ...acct, ...newSecret(pass), rh: recHash(u, rec2), gen: (acct.gen || 1) + 1 };
      await saveAcct(next);
      await redis([['DEL', `rl:acct-fail-u:${u}`]]);
      const token = await newSession(u, next.gen);
      return send(res, 200, { ok: true, user: u, token, recovery: fmtRec(rec2) });
    }

    if (b.action === 'logout') {
      if (typeof b.token === 'string' && /^[0-9a-f]{64}$/.test(b.token)) await redis([['DEL', K.sess(b.token)]]);
      return send(res, 200, { ok: true });
    }

    // ここから下はログイン中だけ
    const { u, acct } = await auth(b.token);

    if (b.action === 'stamp' || b.action === 'pull') {
      const [v] = await redis([['GET', K.data(u)]]);
      const d = parse(v);
      return send(res, 200, { ok: true, user: u, at: d ? d.at : null, ...(b.action === 'pull' ? { data: d ? d.data : null } : {}) });
    }

    if (b.action === 'snap') {
      const [v] = await redis([['GET', K.snap(u)]]);
      const s = parse(v);
      return send(res, 200, { ok: true, at: s ? s.at : null, data: s ? s.data : null });
    }

    if (b.action === 'push') {
      if (!(await hit(`rl:acct-push:${u}`, 600, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      const text = cleanData(b.data);
      const [cv, sv] = await redis([['GET', K.data(u)], ['GET', K.snap(u)]]);
      const cur = parse(cv), snap = parse(sv);
      // ほかの端末が先に預けていたら、上書きせずに知らせる（どちらを残すかは本人がえらぶ）
      if (cur && !b.force && b.base !== cur.at) return send(res, 409, { ok: false, error: 'conflict', at: cur.at });
      let at = new Date().toISOString();
      if (cur && at <= cur.at) at = new Date(new Date(cur.at).getTime() + 1).toISOString();
      const cmds = [['SET', K.data(u), JSON.stringify({ at, data: JSON.parse(text) }), 'EX', TTL]];
      // 1日に1回、書きかえる前の記録を控えに残す（まちがえて消したときに戻せるように）
      if (cur && (!snap || Date.now() - new Date(snap.savedAt || 0).getTime() > SNAP_EVERY)) {
        cmds.push(['SET', K.snap(u), JSON.stringify({ at: cur.at, savedAt: new Date().toISOString(), data: cur.data }), 'EX', TTL]);
      }
      await redis(cmds);
      return send(res, 200, { ok: true, at });
    }

    if (b.action === 'passwd') {
      const pass = normPass(b.pass), np = normPass(b.newPass);
      if (!okPass(np)) return send(res, 400, { ok: false, error: 'bad_pass' });
      await checkPass(acct, pass, who);
      const next = { ...acct, ...newSecret(np), gen: (acct.gen || 1) + 1 };
      await saveAcct(next);
      const token = await newSession(u, next.gen);
      return send(res, 200, { ok: true, token });
    }

    if (b.action === 'newrec') {
      await checkPass(acct, normPass(b.pass), who);
      const rec = newRec();
      await saveAcct({ ...acct, rh: recHash(u, rec) });
      return send(res, 200, { ok: true, recovery: fmtRec(rec) });
    }

    if (b.action === 'delete') {
      await checkPass(acct, normPass(b.pass), who);
      await redis([['DEL', K.acct(u), K.data(u), K.snap(u), K.sess(b.token)], ['SREM', 'acct:ids', u]]);
      return send(res, 200, { ok: true });
    }

    return send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    if (e && e.status) return send(res, e.status, { ok: false, error: e.error });
    return send(res, 500, { ok: false, error: 'server_error' });
  }
};
