// POST /api/replies … お問い合わせを送った端末が、運営からのお返事を受け取る
// { items: [{ id, token }] }（最大20件）。token は送信したときに受け取った合言葉で、ハッシュが一致したものだけ返す
const { configured, redis, sha256, clientKey, hit, send, readBody, str } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  const list = b && Array.isArray(b.items) ? b.items.slice(0, 20) : null;
  if (!list) return send(res, 400, { ok: false, error: 'bad_request' });
  try {
    if (!(await hit(`rl:replies:${clientKey(req)}`, 60, 3600))) return send(res, 429, { ok: false, error: 'rate_limited' });
    const pairs = list.map(x => ({ id: str(x && x.id, 60), token: str(x && x.token, 64) })).filter(x => /^[a-z0-9-]{6,60}$/.test(x.id) && /^[0-9a-f]{32}$/.test(x.token));
    if (!pairs.length) return send(res, 200, { ok: true, items: [] });
    const [vals] = await redis([['MGET', ...pairs.map(p => `inq:${p.id}`)]]);
    const items = pairs.map((p, i) => {
      let it = null;
      try { it = vals && vals[i] ? JSON.parse(vals[i]) : null; } catch (e) { it = null; }
      // 見つからない（削除済み・180日経過）か、合言葉が違うときは同じ「gone」を返す（存在をもらさない）
      if (!it || !it.tokenHash || it.tokenHash !== sha256(`reply:${p.token}`)) return { id: p.id, status: 'gone' };
      return { id: p.id, status: it.reply ? 'replied' : 'waiting', reply: it.reply || null };
    });
    return send(res, 200, { ok: true, items });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'db_error' });
  }
};
