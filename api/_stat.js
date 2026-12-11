// 📊 利用状況の集計（共通部品）。日ごとの「数」だけを保存する。誰が使ったかがわかる情報は保存しない。
const { sha256, clientIp } = require('./_lib');

const STAT_TTL = 400 * 24 * 3600; // 約400日で自動で消える
const REFS = ['direct', 'x', 'line', 'search', 'sns', 'site'];
const VIAS = ['fid', 'f'];
const DEVS = ['ios', 'android', 'pc', 'other'];
const EVENTS = ['share', 'fsns', 'fadd',
  'promo_show_share', 'promo_show_friend', 'promo_show_review',
  'promo_go_share', 'promo_go_friend', 'promo_go_review',
  'promo_show_mparts', 'promo_go_mparts', 'promo_show_mfriends', 'promo_go_mfriends'];

// 日本時間の日付（YYYYMMDD）。offset 日前
function dayKey(offset = 0) {
  return new Date(Date.now() + 9 * 3600 * 1000 - offset * 24 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '');
}
const K = { day: d => `stat:d:${d}`, uv: d => `stat:u:${d}` };
// 人数を数えるための値：IP を日ごとに変わる元に戻せない形にする（HyperLogLog に入れるだけで、値そのものは保存されない）
const visitorHash = (req, day, secret) => sha256(`mct-uv:${day}:${clientIp(req)}:${secret}`).slice(0, 32);

module.exports = { STAT_TTL, REFS, VIAS, DEVS, EVENTS, dayKey, K, visitorHash };
