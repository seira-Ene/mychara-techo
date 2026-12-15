// パーツデータの整合性チェック：node check-parts.js [くらべる git の版（省略時 HEAD）]
// index.src.html のマスターデータ（CATEGORIES〜CAMPAIGNS・BASE_PARTS・DANS）だけを取り出して確かめる。
//  - ID・no の重複なし、no は 1〜N の通し番号、ID は p＋no
//  - 必須項目（名前・カテゴリ・入手方法ごとの項目）、イベント／スタンプのキャンペーンがある
//  - 弾（dan・dno）が DANS どおり
//  - くらべる版にあったパーツ・キャンペーンが1文字も変わっていない（保存データ・フレンドコードを守るため）
const fs = require('fs'), vm = require('vm'), path = require('path'), { execFileSync } = require('child_process');
const SRC = path.join(__dirname, 'index.src.html');

function loadData(text) {
  const a = text.indexOf('const CATEGORIES = [');
  const b = text.indexOf('// 公式サイト（dcd.aikatsu.com/encore/idol/）');
  if (a < 0 || b < 0) throw new Error('マスターデータの場所が見つかりません');
  const code = text.slice(a, b) + '\n;({ CATEGORIES, TYPES, CAMPAIGNS, BASE_PARTS, DANS: typeof DANS === "undefined" ? null : DANS })';
  return vm.runInNewContext(code, {});
}

let ng = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'NG  ') + m); if (!c) ng++; };
const N = loadData(fs.readFileSync(SRC, 'utf8'));
const P = N.BASE_PARTS;
const camps = new Map(N.CAMPAIGNS.map(c => [c.id, c]));
const cats = new Set(N.CATEGORIES.map(c => c.id));

ok(new Set(P.map(p => p.id)).size === P.length, `ID の重複なし（${P.length}個）`);
ok(P.every((p, i) => p.no === i + 1), 'no は 1〜N の通し番号（並びも番号順）');
ok(P.every(p => p.id === 'p' + p.no), 'ID は p＋no');
ok(P.every(p => typeof p.name === 'string' && p.name && p.name.trim() === p.name && cats.has(p.cat)), '名前あり・前後の空白なし・カテゴリが正しい');
ok(P.every(p => p.method === 'level'
  ? (N.TYPES[p.type] && Number.isInteger(p.level) && p.level > 0)
  : (camps.has(p.campaign) && camps.get(p.campaign).kind === (p.method === 'stamp' ? 'stamp' : 'event'))), '入手方法ごとの必須項目（レベル／イベント／スタンプ）');
ok(P.filter(p => p.method === 'event').every(p => p.cond || p.pts), 'イベント報酬には条件の文かポイントがある');
ok(P.filter(p => p.pts != null).every(p => Number.isInteger(p.pts) && p.pts > 0 && p.method === 'event'), 'ポイントは正の整数（イベント報酬だけ）');
ok(new Set(N.CAMPAIGNS.map(c => c.id)).size === N.CAMPAIGNS.length, 'キャンペーンの id の重複なし');
const names = new Map(); P.forEach(p => names.set(p.name, (names.get(p.name) || 0) + 1));
const dup = [...names].filter(([, n]) => n > 1).map(([k]) => k);
ok(dup.length === 0, '同じ名前のパーツなし' + (dup.length ? '：' + dup.join('、') : ''));
if (N.DANS) {
  ok(N.DANS.every((d, i) => i === 0 ? d.from === 1 : d.from > N.DANS[i - 1].from), 'DANS の始まりの番号が順番どおり');
  ok(P.every(p => { const d = N.DANS.filter(x => p.no >= x.from).pop(); return p.dan === d.dan && p.dno === p.no - d.from + 1; }), '弾（dan）と弾の中の番号（dno）');
  N.DANS.forEach(d => {
    const ps = P.filter(p => p.dan === d.dan);
    const by = c => ps.filter(p => p.cat === c).length;
    console.log(`    ${d.dan}だん：${ps.length}個（めのいろ ${by('eye')}・かみのいろ ${by('hcolor')}・かみがた ${by('hstyle')}）`);
  });
}

// 前の版から変わっていないか
const ref = process.argv[2] || 'HEAD';
let old = null;
try { old = loadData(execFileSync('git', ['show', `${ref}:index.src.html`], { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] })); }
catch (e) { console.log(`    （${ref} の index.src.html を読めなかったので、前の版との比較はしません）`); }
if (old) {
  const keys = ['id', 'no', 'name', 'cat', 'method', 'type', 'level', 'campaign', 'cond', 'pts'];
  const changed = old.BASE_PARTS.filter((o, i) => !P[i] || keys.some(k => JSON.stringify(o[k]) !== JSON.stringify(P[i][k])));
  ok(changed.length === 0, `${ref} にあったパーツ ${old.BASE_PARTS.length}個は1文字も変わっていない` + (changed.length ? '：' + changed.map(p => p.id).join(',') : ''));
  const lost = old.CAMPAIGNS.filter(o => { const c = camps.get(o.id); return !c || c.name !== o.name || c.kind !== o.kind; });
  ok(lost.length === 0, `${ref} にあったキャンペーン ${old.CAMPAIGNS.length}個（id・名前・種類）は同じ` + (lost.length ? '：' + lost.map(c => c.id).join(',') : ''));
  if (P.length > old.BASE_PARTS.length) console.log(`    追加：p${old.BASE_PARTS.length + 1}〜p${P.length}（${P.length - old.BASE_PARTS.length}個）`);
}
console.log(ng ? `NG ${ng}件` : 'すべてOK');
process.exit(ng ? 1 : 0);
