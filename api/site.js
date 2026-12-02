// GET /api/site … いま公開中のお知らせ（メンテナンスなど）と「よくある質問」を返す（だれでも読める・個人情報なし）
// みんなが開くたびにデータベースを読まないよう、Vercel の入口で10秒だけ使い回す（反映は最大10秒ほど遅れる）
const { configured, redis, send } = require('./_lib');
const { SITE_KEY, parseSite } = require('./_site');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  let config = null;
  if (configured()) {
    try {
      const [v] = await redis([['GET', SITE_KEY]]);
      if (v) config = parseSite(v);
    } catch (e) {
      return send(res, 502, { ok: false, error: 'db_error' });
    }
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=20');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify({ ok: true, config }));
};
