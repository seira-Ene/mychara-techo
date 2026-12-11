// お問い合わせ受付・受信箱（Vercel サーバー関数）の共通部品。
// 先頭が _ のファイルは Vercel で関数（URL）にならないので、ここは内部用。
// データベース：Upstash for Redis（Vercel Marketplace の無料枠）。REST API を fetch で直接呼ぶ（npm 不要）。
const crypto = require('crypto');

const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

// 管理者コードのハッシュ。index.html の ADMIN_CODE_HASH / ADMIN_SALT と同じ値にすること（コードを変えたら両方を書きかえる）
const ADMIN_CODE_HASH = '437c3889c993946771915869e5eca70c7732af55125e34ab7dd2e67a52febd48';
const ADMIN_SALT = 'mychara-techo-admin:';

const INQ_MAX = 500;               // 保存する最大件数（古いものから消える）
const INQ_TTL = 180 * 24 * 3600;   // 1件ごとの保存期間（180日で自動削除）

const configured = () => !!(DB_URL && DB_TOKEN);
const sha256 = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

// まとめてコマンドを送る（[[cmd, ...args], ...] → 結果の配列）
async function redis(commands) {
  const r = await fetch(`${DB_URL.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${DB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands.map(c => c.map(String))),
  });
  if (!r.ok) throw new Error(`db_http_${r.status}`);
  const out = await r.json();
  return out.map(x => { if (x && x.error) throw new Error(`db_${x.error}`); return x ? x.result : null; });
}

// IP アドレスはそのまま保存せず、日ごとに変わる元に戻せない値にして、回数制限のキーにだけ使う
const clientIp = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'unknown';
function clientKey(req) {
  const ip = clientIp(req);
  const day = new Date().toISOString().slice(0, 10);
  return sha256(`mct-ip:${day}:${ip}:${DB_TOKEN}`).slice(0, 24);
}

// key の回数を1増やし、windowSec 以内に max を超えたら false
async function hit(key, max, windowSec) {
  const [n] = await redis([['INCR', key]]);
  if (n === 1) await redis([['EXPIRE', key, windowSec]]);
  return n <= max;
}

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
}

const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n) : '');

module.exports = { configured, redis, sha256, clientIp, clientKey, dbSecret: () => DB_TOKEN, hit, send, readBody, str, ADMIN_CODE_HASH, ADMIN_SALT, INQ_MAX, INQ_TTL };
