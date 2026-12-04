// POST /api/lockmail … 🔐 アプリロックのパスコードを「メールの確認コード」で再設定するためのサーバー関数
// { action: 'status' }                         … メールを送れる設定になっているか
// { action: 'send', email, purpose }           … 6桁の確認コードをメールで送る（purpose: 'verify' 登録時の確認 / 'reset' 再設定）
// { action: 'check', rid, code }               … 確認コードが合っているか（5回まちがえるか15分たつと使えなくなる）
//
// メールアドレスはデータベースに保存しない（端末の中だけに保存）。サーバーが持つのは
// 「確認コードのハッシュ」（15分で自動削除）と、連続送信よけの「アドレスのハッシュ」の回数だけ。
//
// 必要な環境変数：RESEND_API_KEY（通知と同じ）＋ RESET_MAIL_FROM（送信元。例：マイキャラパーツ手帳 <noreply@あなたのドメイン>）
//   ※ Resend のテスト用 onboarding@resend.dev からは「Resend に登録した自分のアドレス」にしか送れない。
//     みんなのアドレスに送るには、Resend で自分のドメインを認証して、そのドメインのアドレスを RESET_MAIL_FROM にする。
const crypto = require('crypto');
const { configured, redis, sha256, clientKey, hit, send, readBody, str } = require('./_lib');

const APP_URL = 'https://mychara-techo.vercel.app/';
const CODE_TTL = 15 * 60;
const MAX_TRIES = 5;
const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

const ready = () => !!(configured() && process.env.RESEND_API_KEY && process.env.RESET_MAIL_FROM);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sendCodeMail(to, code, purpose) {
  const what = purpose === 'reset' ? 'アプリロックのパスコード再設定' : '再設定用メールアドレスの登録';
  const text = [
    `マイキャラパーツ手帳の「${what}」の確認コードです。`,
    '',
    `確認コード：${code}`,
    '',
    'アプリの画面にこの6桁の数字を入れてね（15分間有効）。',
    'このメールに心当たりがないときは、何もせずに削除してください。',
    '',
    APP_URL,
    '※ このメールは送信専用です。返信はできません。',
  ].join('\n');
  const html = `<div style="font-family:sans-serif;line-height:1.7;color:#5b3a57">
<h2 style="color:#e5388a;font-size:18px">🔐 ${esc(what)}の確認コード</h2>
<p>アプリの画面に、次の6桁の数字を入れてね（15分間有効）。</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:.2em;color:#e5388a;background:#fff0f7;border-radius:12px;padding:12px 18px;display:inline-block">${esc(code)}</p>
<p style="color:#888;font-size:12px">このメールに心当たりがないときは、何もせずに削除してください。<br>このメールは送信専用です。返信はできません。<br>マイキャラパーツ手帳（非公式ファンアプリ） ${APP_URL}</p></div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESET_MAIL_FROM, to: [to], subject: `【マイキャラパーツ手帳】確認コード ${code}`, text, html }),
  });
  return r.status;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  const b = readBody(req);
  if (!b) return send(res, 400, { ok: false, error: 'bad_request' });
  if (b.action === 'status') return send(res, 200, { ok: true, ready: ready() });
  if (!ready()) return send(res, 503, { ok: false, error: 'not_ready' });
  const who = clientKey(req);

  try {
    if (b.action === 'send') {
      const email = str(b.email, 254).toLowerCase();
      if (!EMAIL_RE.test(email)) return send(res, 400, { ok: false, error: 'bad_email' });
      const purpose = b.purpose === 'reset' ? 'reset' : 'verify';
      // 同じ送信元は1時間5通・同じアドレスへは1時間3通・全体で1日200通まで
      if (!(await hit(`rl:lm-ip:${who}`, 5, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      if (!(await hit(`rl:lm-to:${sha256('lm-to:' + email).slice(0, 24)}`, 3, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      if (!(await hit('rl:lm-all', 200, 86400))) return send(res, 429, { ok: false, error: 'busy' });
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
      const rid = crypto.randomBytes(16).toString('hex');
      await redis([['SET', `lm:${rid}`, JSON.stringify({ h: sha256(`lm:${rid}:${code}`), tries: 0, purpose }), 'EX', CODE_TTL]]);
      const status = await sendCodeMail(email, code, purpose);
      if (status < 200 || status >= 300) {
        await redis([['DEL', `lm:${rid}`]]);
        // 403 = 送信元のドメインが未認証で、このアドレスには送れない（テスト用の送信元のまま）
        return send(res, 502, { ok: false, error: status === 403 ? 'mail_restricted' : 'mail_failed' });
      }
      return send(res, 200, { ok: true, rid });
    }

    if (b.action === 'check') {
      const rid = str(b.rid, 40);
      const code = str(b.code, 10).replace(/\D/g, '');
      if (!/^[0-9a-f]{32}$/.test(rid)) return send(res, 410, { ok: false, error: 'expired' });
      if (!(await hit(`rl:lm-check:${who}`, 30, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
      const [v] = await redis([['GET', `lm:${rid}`]]);
      if (!v) return send(res, 410, { ok: false, error: 'expired' });
      const item = JSON.parse(v);
      if (code.length === 6 && item.h === sha256(`lm:${rid}:${code}`)) {
        await redis([['DEL', `lm:${rid}`]]); // 1回使ったら消す
        return send(res, 200, { ok: true, purpose: item.purpose });
      }
      item.tries = (item.tries || 0) + 1;
      if (item.tries >= MAX_TRIES) { await redis([['DEL', `lm:${rid}`]]); return send(res, 410, { ok: false, error: 'too_many' }); }
      await redis([['SET', `lm:${rid}`, JSON.stringify(item), 'KEEPTTL']]);
      return send(res, 400, { ok: false, error: 'wrong_code', left: MAX_TRIES - item.tries });
    }

    return send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'server_error' });
  }
};
