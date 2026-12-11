// POST /api/inbox … 管理者メニューの受信箱。管理者コードを毎回サーバーでも確かめる
// { code, action: 'stats' | 'list' | 'notify-test' | 'read' | 'reply' | 'delete' | 'site-set', id?, text?, notice?, faq? }
const { configured, redis, sha256, clientKey, hit, send, readBody, str, ADMIN_CODE_HASH, ADMIN_SALT } = require('./_lib');
const { activeNotifiers, notifyAdmin } = require('./_notify');
const { SITE_KEY, sanitizeNotice, sanitizeFaq, parseSite } = require('./_site');
const { dayKey, K: SK } = require('./_stat');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  if (!b) return send(res, 400, { ok: false, error: 'bad_request' });

  try {
    // 管理者コードのまちがいが同じ送信元から1時間に10回を超えたら止める（総当たりよけ）
    const failKey = `rl:inbox-fail:${clientKey(req)}`;
    const [fails] = await redis([['GET', failKey]]);
    if (Number(fails) >= 10) return send(res, 429, { ok: false, error: 'too_many_attempts' });
    if (sha256(ADMIN_SALT + String(b.code || '')) !== ADMIN_CODE_HASH) {
      await hit(failKey, 1000, 3600);
      return send(res, 401, { ok: false, error: 'unauthorized' });
    }

    const id = str(b.id, 60);
    // 📊 利用状況の集計（日ごとの数だけ）
    if (b.action === 'stats') {
      const days = Math.max(1, Math.min(120, Math.floor(Number(b.days) || 30)));
      const list = Array.from({ length: days }, (_, i) => dayKey(days - 1 - i)); // 古い日 → 今日
      const out = await redis(list.flatMap(d => [['HGETALL', SK.day(d)], ['PFCOUNT', SK.uv(d)]]));
      const rows = list.map((d, i) => {
        const h = out[i * 2]; const o = {};
        if (Array.isArray(h)) for (let j = 0; j + 1 < h.length; j += 2) o[h[j]] = Number(h[j + 1]) || 0;
        else if (h && typeof h === 'object') Object.entries(h).forEach(([k, v]) => { o[k] = Number(v) || 0; });
        return { day: d, uv: Number(out[i * 2 + 1]) || 0, c: o };
      });
      return send(res, 200, { ok: true, rows });
    }
    if (b.action === 'list') {
      const [ids] = await redis([['LRANGE', 'inq:ids', 0, 199]]);
      const notifiers = activeNotifiers(); // 通知先の「種類」だけ（URL やキーは返さない）
      if (!ids || !ids.length) return send(res, 200, { ok: true, items: [], notifiers });
      const [vals] = await redis([['MGET', ...ids.map(x => `inq:${x}`)]]);
      // tokenHash は返さない（受信箱の表示には不要）
      const items = (vals || []).map(v => { try { const { tokenHash, ...it } = JSON.parse(v); return it; } catch (e) { return null; } }).filter(Boolean);
      return send(res, 200, { ok: true, items, notifiers });
    }
    if (b.action === 'notify-test') {
      const results = await notifyAdmin({ title: '🔔 テスト通知', lines: ['マイキャラパーツ手帳の通知テストです。', 'この通知が届いていれば、新しいお問い合わせのお知らせも届きます。'] });
      return send(res, 200, { ok: true, notifiers: activeNotifiers(), results });
    }
    if (b.action === 'read' && id) {
      const [v] = await redis([['GET', `inq:${id}`]]);
      if (v) { const item = JSON.parse(v); item.read = true; await redis([['SET', `inq:${id}`, JSON.stringify(item), 'KEEPTTL']]); }
      return send(res, 200, { ok: true });
    }
    // アプリ内で返信する：送った人の端末でアプリを開くと「📬 運営からのお返事」として表示される
    if (b.action === 'reply' && id) {
      const text = str(b.text, 2000);
      if (!text) return send(res, 400, { ok: false, error: 'empty' });
      const [v] = await redis([['GET', `inq:${id}`]]);
      if (!v) return send(res, 404, { ok: false, error: 'not_found' });
      const item = JSON.parse(v);
      item.reply = { text, at: new Date().toISOString() };
      item.read = true;
      await redis([['SET', `inq:${id}`, JSON.stringify(item), 'KEEPTTL']]);
      return send(res, 200, { ok: true, reply: item.reply });
    }
    // お知らせ（メンテナンスなど）・よくある質問を、ボタン1つでみんなのアプリに反映する（再デプロイ不要）
    // notice / faq のうち送られてきたものだけ書きかえ、送られていないものは今の内容のまま
    if (b.action === 'site-set') {
      const [v] = await redis([['GET', SITE_KEY]]);
      const prev = (v && parseSite(v)) || { notice: null, faq: null };
      const next = {
        notice: b.notice !== undefined ? sanitizeNotice(b.notice) : prev.notice,
        faq: b.faq !== undefined ? sanitizeFaq(b.faq) : prev.faq,
        updatedAt: new Date().toISOString(),
      };
      await redis([['SET', SITE_KEY, JSON.stringify(next)]]);
      return send(res, 200, { ok: true, config: next });
    }
    // 🆔 フレンドID：不適切なカードの報告があったときなどに、運営が ID を指定して消す
    if (b.action === 'card-info') {
      const [count] = await redis([['SCARD', 'card:ids']]);
      return send(res, 200, { ok: true, count: Number(count) || 0 });
    }
    if (b.action === 'card-get' || b.action === 'card-delete') {
      const fid = String(b.fid || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (!/^[2-9A-HJ-NP-Z]{8}$/.test(fid)) return send(res, 400, { ok: false, error: 'bad_fid' });
      if (b.action === 'card-delete') {
        await redis([['DEL', `card:${fid}`, `cardt:${fid}`], ['SREM', 'card:ids', fid]]);
        return send(res, 200, { ok: true });
      }
      const [v] = await redis([['GET', `card:${fid}`]]);
      if (!v) return send(res, 404, { ok: false, error: 'not_found' });
      const c = JSON.parse(v);
      return send(res, 200, { ok: true, card: { meta: c.meta, image: c.image || '', createdAt: c.createdAt, updatedAt: c.updatedAt } });
    }
    if (b.action === 'delete' && id) {
      await redis([['DEL', `inq:${id}`], ['LREM', 'inq:ids', 0, id]]);
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'db_error' });
  }
};
