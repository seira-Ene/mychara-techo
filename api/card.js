// POST /api/card … 🆔 フレンドID（SNSを使わずにフレンドカードを高画質で受け渡す）
// { action: 'publish', card: { meta }, fid?, token? } … 発行・更新（更新は発行時の合言葉 token が必要）
// { action: 'get', fid }                                  … フレンドIDからカードを受け取る
// { action: 'stamps', fids: [...] }                       … 登録済みフレンドのカードが新しくなったかだけ調べる（画像は返さない）
// { action: 'delete', fid, token }                        … 自分のフレンドIDを消す
// 保存するのは、本人が公開設定でONにした文字の項目だけ（アプリ側で非公開の項目は入れずに送る）。
// 2026-12-07〜 画像は保存も配布もしない（マイキャラ画像はゲーム画面なので、運営のサーバーに置かない）。
// 前に保存された画像は stripStoredImages() が自動で消す（1回だけ全件を見て、消し終わったら印を残す）。
const crypto = require('crypto');
const { configured, redis, sha256, clientKey, hit, send, readBody, str } = require('./_lib');

const CARD_MAX = 1000;                 // 置いておける枚数の上限（無料の DB 容量 256MB に収まるように）
const CARD_TTL = 180 * 24 * 3600;      // 180日、更新も受け取りもなければ自動で消える
const FID_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 0/O・1/I のような見まちがえやすい文字は使わない
const FID_RE = /^[2-9A-HJ-NP-Z]{8}$/;
const SWEEP_FLAG = 'card:noimg:v1';    // 前に保存された画像を消し終わった印
let swept = false;                     // このサーバーの中で消し終わりを確認済みか

const newFid = () => Array.from(crypto.randomBytes(8), b => FID_ABC[b & 31]).join('');
const normFid = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const num = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : undefined; };

// フレンドコードと同じ短いキーの JSON。知らない項目は捨てる
function cleanMeta(m) {
  if (!m || typeof m !== 'object') return null;
  const id = str(m.id, 48);
  if (!/^[A-Za-z0-9_-]{4,48}$/.test(id)) return null;
  const out = {
    v: 1, id, n: str(m.n, 20) || 'マイキャラ',
    g: typeof m.g === 'string' ? str(m.g, 40) : undefined,
    pc: num(m.pc, 9999), pt: num(m.pt, 9999), tc: num(m.tc, 99999), cu: num(m.cu, 999),
    ft: typeof m.ft === 'string' ? str(m.ft, 30) : undefined,
    tl: Array.isArray(m.tl) ? m.tl.filter(t => typeof t === 'string').slice(0, 20).map(t => str(t, 30)) : undefined,
    b: typeof m.b === 'string' && /^[A-Za-z0-9_-]{0,200}$/.test(m.b) ? m.b : undefined,
    ai: m.ai === 1 ? 1 : undefined, // 🤖 フレンドが自分の画像をAIで使うことを許可しているか
    hid: Array.isArray(m.hid) ? m.hid.filter(k => ['image', 'greeting', 'titles', 'parts', 'chars'].includes(k)) : undefined,
    ts: Date.now(),
  };
  return JSON.parse(JSON.stringify(out)); // undefined の項目を消す
}

// 前のしくみで保存された画像を、カードから取りのぞく（期限はそのまま）
async function stripStoredImages() {
  if (swept) return;
  const [done] = await redis([['GET', SWEEP_FLAG]]);
  if (done) { swept = true; return; }
  const [ids] = await redis([['SMEMBERS', 'card:ids']]);
  const list = ids || [];
  for (let i = 0; i < list.length; i += 20) {
    const chunk = list.slice(i, i + 20);
    const out = await redis([['MGET', ...chunk.map(f => `card:${f}`)], ...chunk.map(f => ['TTL', `card:${f}`])]);
    const vals = out[0] || [];
    const cmds = [];
    chunk.forEach((f, k) => {
      if (!vals[k]) return;
      let c; try { c = JSON.parse(vals[k]); } catch (e) { return; }
      if (!c.image) return;
      const ttl = Number(out[1 + k]);
      cmds.push(['SET', `card:${f}`, JSON.stringify({ ...c, image: '' }), 'EX', ttl > 0 ? ttl : CARD_TTL]);
    });
    if (cmds.length) await redis(cmds);
  }
  await redis([['SET', SWEEP_FLAG, new Date().toISOString()]]);
  swept = true;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  if (!b) return send(res, 400, { ok: false, error: 'bad_request' });
  const who = clientKey(req);

  try {
    await stripStoredImages();

    if (b.action === 'get') {
      const fid = normFid(b.fid);
      if (!(await hit(`rl:card-get:${who}`, 120, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      if (!FID_RE.test(fid)) return send(res, 404, { ok: false, error: 'not_found' });
      const [v] = await redis([['GET', `card:${fid}`]]);
      if (!v) return send(res, 404, { ok: false, error: 'not_found' });
      await redis([['EXPIRE', `card:${fid}`, CARD_TTL], ['EXPIRE', `cardt:${fid}`, CARD_TTL]]);
      const c = JSON.parse(v);
      return send(res, 200, { ok: true, fid, card: { meta: c.meta, image: '', updatedAt: c.updatedAt } });
    }

    if (b.action === 'stamps') {
      if (!(await hit(`rl:card-stamps:${who}`, 60, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      const fids = (Array.isArray(b.fids) ? b.fids : []).map(normFid).filter(f => FID_RE.test(f)).slice(0, 100);
      if (!fids.length) return send(res, 200, { ok: true, stamps: {} });
      const [vals] = await redis([['MGET', ...fids.map(f => `cardt:${f}`)]]);
      return send(res, 200, { ok: true, stamps: Object.fromEntries(fids.map((f, i) => [f, (vals && vals[i]) || null])) });
    }

    if (b.action === 'publish') {
      const meta = cleanMeta(b.card && b.card.meta);
      const image = ''; // 画像は受け取っても保存しない（古いアプリから届いても捨てる）
      if (!meta) return send(res, 400, { ok: false, error: 'bad_card' });
      const now = new Date().toISOString();

      // 更新：合言葉が合うときだけ
      if (b.fid) {
        const fid = normFid(b.fid);
        if (!FID_RE.test(fid)) return send(res, 404, { ok: false, error: 'not_found' });
        if (!(await hit(`rl:card-up:${fid}`, 60, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
        const [v] = await redis([['GET', `card:${fid}`]]);
        if (!v) return send(res, 404, { ok: false, error: 'not_found' });
        const prev = JSON.parse(v);
        if (prev.ownerHash !== sha256('card:' + String(b.token || ''))) return send(res, 403, { ok: false, error: 'forbidden' });
        const item = { ...prev, meta, image, updatedAt: now };
        await redis([['SET', `card:${fid}`, JSON.stringify(item), 'EX', CARD_TTL], ['SET', `cardt:${fid}`, now, 'EX', CARD_TTL]]);
        return send(res, 200, { ok: true, fid, updatedAt: now });
      }

      // 新しく発行：同じ送信元は1日5枚まで・全体の枚数にも上限
      if (!(await hit(`rl:card-new:${who}`, 5, 86400))) return send(res, 429, { ok: false, error: 'rate_limited' });
      const [count] = await redis([['SCARD', 'card:ids']]);
      if (Number(count) >= CARD_MAX) {
        // 期限切れで消えたものを数えから外してから、もう一度確かめる
        const [ids] = await redis([['SMEMBERS', 'card:ids']]);
        const list = ids || [];
        if (list.length) {
          const [vals] = await redis([['MGET', ...list.map(f => `cardt:${f}`)]]);
          const gone = list.filter((f, i) => !(vals && vals[i]));
          if (gone.length) await redis([['SREM', 'card:ids', ...gone]]);
          if (list.length - gone.length >= CARD_MAX) return send(res, 507, { ok: false, error: 'full' });
        }
      }
      let fid = '';
      for (let i = 0; i < 5 && !fid; i++) {
        const f = newFid();
        const [exists] = await redis([['EXISTS', `card:${f}`]]);
        if (!Number(exists)) fid = f;
      }
      if (!fid) return send(res, 500, { ok: false, error: 'id_failed' });
      const token = crypto.randomBytes(16).toString('hex');
      const item = { meta, image, ownerHash: sha256('card:' + token), createdAt: now, updatedAt: now };
      await redis([['SET', `card:${fid}`, JSON.stringify(item), 'EX', CARD_TTL], ['SET', `cardt:${fid}`, now, 'EX', CARD_TTL], ['SADD', 'card:ids', fid]]);
      return send(res, 200, { ok: true, fid, token, updatedAt: now });
    }

    if (b.action === 'delete') {
      const fid = normFid(b.fid);
      if (!FID_RE.test(fid)) return send(res, 200, { ok: true });
      const [v] = await redis([['GET', `card:${fid}`]]);
      if (!v) return send(res, 200, { ok: true });
      if (JSON.parse(v).ownerHash !== sha256('card:' + String(b.token || ''))) return send(res, 403, { ok: false, error: 'forbidden' });
      await redis([['DEL', `card:${fid}`, `cardt:${fid}`], ['SREM', 'card:ids', fid]]);
      return send(res, 200, { ok: true });
    }

    return send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'db_error' });
  }
};
