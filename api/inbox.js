// POST /api/inbox … 管理者メニューの受信箱。管理者コードを毎回サーバーでも確かめる
// { code, action: 'list' | 'read' | 'delete', id? }
const { configured, redis, sha256, clientKey, hit, send, readBody, str, ADMIN_CODE_HASH, ADMIN_SALT } = require('./_lib');
const { activeNotifiers, notifyAdmin } = require('./_notify');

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
    if (b.action === 'delete' && id) {
      await redis([['DEL', `inq:${id}`], ['LREM', 'inq:ids', 0, id]]);
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'db_error' });
  }
};
