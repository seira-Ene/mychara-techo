// POST /api/contact … アプリのお問い合わせ欄から1件受け付けて、データベースに保存する
const crypto = require('crypto');
const { configured, redis, sha256, clientKey, hit, send, readBody, str, INQ_MAX, INQ_TTL } = require('./_lib');
const { notifyNewInquiry } = require('./_notify');

const TYPES = ['不具合の報告', '新パーツ・称号の追加リクエスト', '機能の要望', '感想・レビュー', 'その他'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  if (!b) return send(res, 400, { ok: false, error: 'bad_request' });
  if (JSON.stringify(b).length > 8000) return send(res, 413, { ok: false, error: 'too_large' });
  // ロボットよけ：人には見えない入力欄に何か入っていたら、保存せずに成功したふりをする
  if (b.website) return send(res, 200, { ok: true });

  // 返信を読むための合言葉（送った端末にだけ返す。サーバーにはハッシュだけを保存）
  const replyToken = crypto.randomBytes(16).toString('hex');
  const item = {
    id: `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}`,
    tokenHash: sha256(`reply:${replyToken}`),
    at: new Date().toISOString(),
    type: TYPES.includes(b.type) ? b.type : 'その他',
    body: str(b.body, 2000),
    contact: str(b.contact, 100),
    diag: str(b.diag, 1500),
    appBuild: str(b.appBuild, 20),
    read: false,
  };
  if (!item.body) return send(res, 400, { ok: false, error: 'empty' });

  try {
    // いたずら・連投よけ：同じ送信元から1時間に5件まで、全体で1日300件まで
    if (!(await hit(`rl:contact:${clientKey(req)}`, 5, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
    if (!(await hit(`rl:contact:all:${item.at.slice(0, 10)}`, 300, 86400))) return send(res, 429, { ok: false, error: 'busy' });
    await redis([
      ['SET', `inq:${item.id}`, JSON.stringify(item), 'EX', INQ_TTL],
      ['LPUSH', 'inq:ids', item.id],
      ['LTRIM', 'inq:ids', 0, INQ_MAX - 1],
    ]);
    // 管理者への通知（失敗しても受付は成功のまま）
    try { await notifyNewInquiry(item); } catch (e) {}
    return send(res, 200, { ok: true, id: item.id, replyToken });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'db_error' });
  }
};
