// POST /api/stat … アプリを開いたとき・一部の機能を使ったときに、日ごとの「数」を1つ足す
// { kind: 'open', new?: 1, ref, via?, dev }  または  { kind: 'ev', ev }
// 保存するのは「今日、開いた回数・はじめての人の数・来たところの種類ごとの数…」という合計だけ。
// URL・フレンドID・IPアドレス・端末の情報そのものは保存しない。
const { configured, redis, clientKey, send, readBody, dbSecret } = require('./_lib');
const { STAT_TTL, REFS, VIAS, DEVS, EVENTS, dayKey, K, visitorHash } = require('./_stat');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' });
  if (!configured()) return send(res, 503, { ok: false, error: 'not_configured' });
  const b = readBody(req);
  if (!b || JSON.stringify(b).length > 500) return send(res, 400, { ok: false, error: 'bad_request' });
  try {
    // 同じ送信元から1時間に60回まで（それをこえた分は数えずに ok を返す）
    const rl = `rl:stat:${clientKey(req)}`;
    const [n] = await redis([['INCR', rl]]);
    if (n === 1) await redis([['EXPIRE', rl, 3600]]);
    if (n > 60) return send(res, 200, { ok: true });
    const day = dayKey(); const dk = K.day(day);
    const cmds = [];
    if (b.kind === 'open') {
      cmds.push(['HINCRBY', dk, 'pv', 1]);
      if (b.new === 1) cmds.push(['HINCRBY', dk, 'new', 1]);
      cmds.push(['HINCRBY', dk, `ref:${REFS.includes(b.ref) ? b.ref : 'direct'}`, 1]);
      if (VIAS.includes(b.via)) cmds.push(['HINCRBY', dk, `via:${b.via}`, 1]);
      cmds.push(['HINCRBY', dk, `dev:${DEVS.includes(b.dev) ? b.dev : 'other'}`, 1]);
      cmds.push(['PFADD', K.uv(day), visitorHash(req, day, dbSecret())], ['EXPIRE', K.uv(day), STAT_TTL]);
    } else if (b.kind === 'ev' && EVENTS.includes(b.ev)) {
      cmds.push(['HINCRBY', dk, `ev:${b.ev}`, 1]);
    } else return send(res, 400, { ok: false, error: 'bad_request' });
    cmds.push(['EXPIRE', dk, STAT_TTL]);
    await redis(cmds);
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { ok: false, error: 'server_error' });
  }
};
