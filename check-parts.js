// パーツ・称号・ポーズ・キャラのデータの整合性チェック：node check-parts.js [くらべる git の版（省略時 HEAD）]
// index.src.html のマスターデータ（CATEGORIES〜CAMPAIGNS・BASE_PARTS・DANS）だけを取り出して確かめる。
//  - ID・no の重複なし、no は 1〜N の通し番号、ID は p＋no
//  - 必須項目（名前・カテゴリ・入手方法ごとの項目）、イベント／スタンプのキャンペーンがある
//  - 弾（dan・dno）が DANS どおり
//  - くらべる版にあったパーツ・キャンペーンが1文字も変わっていない（保存データ・フレンドコードを守るため）
const fs = require('fs'), vm = require('vm'), path = require('path'), { execFileSync } = require('child_process');
const SRC = path.join(__dirname, 'index.src.html');

function loadData(text) {
  const a = text.indexOf('const CATEGORIES = [');
  const b = text.indexOf('// 入手条件の文から種類を推定');
  if (a < 0 || b < 0) throw new Error('マスターデータの場所が見つかりません');
  const opt = n => `${n}: typeof ${n} === "undefined" ? null : ${n}`;
  const code = text.slice(a, b) + `\n;({ CATEGORIES, TYPES, CAMPAIGNS, BASE_PARTS, CHARACTERS, TITLE_KINDS, ${['DANS', 'OFFICIAL_TITLES', 'POSES'].map(opt).join(', ')} })`;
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

// 公式の称号（アイドルプレート）・ポーズ（アンコールアピール）・キャラクター
const kinds = new Set(N.TITLE_KINDS.map(k => k.id));
const T = N.OFFICIAL_TITLES || [], Q = N.POSES || [], C = N.CHARACTERS;
const seq = (list, prefix) => list.every((x, i) => x.no === i + 1 && x.id === prefix + x.no);
const rewardOk = x => (x.campaign == null || camps.has(x.campaign)) && (x.pts == null || (Number.isInteger(x.pts) && x.pts > 0 && x.campaign));
ok(seq(T, 'tt') && new Set(T.map(t => t.id)).size === T.length, `称号の ID は tt1〜 の通し番号・重複なし（${T.length}個）`);
ok(T.every(t => t.name && t.name.trim() === t.name && kinds.has(t.kind) && t.cond && t.official && rewardOk(t)), '称号の必須項目（名前・種類・入手条件・イベント・ポイント）');
ok(new Set(T.map(t => t.name)).size === T.length, '称号の名前の重複なし');
ok(T.every(t => (N.DANS || [{ dan: 1 }]).some(d => d.dan === t.dan) && (!t.campaign || camps.get(t.campaign).dan === t.dan)), '称号の弾（dan）が DANS にあり、イベントの弾と同じ');
ok(seq(Q, 'ap') && new Set(Q.map(p => p.id)).size === Q.length, `ポーズの ID は ap1〜 の通し番号・重複なし（${Q.length}個）`);
ok(Q.every(p => p.name && p.name.trim() === p.name && p.cond && p.official && rewardOk(p)), 'ポーズの必須項目（名前・入手条件・イベント・ポイント）');
ok(new Set(Q.map(p => p.name)).size === Q.length, 'ポーズの名前の重複なし');
const squash = n => String(n).replace(/\s/g, '');
ok(new Set(C.map(c => c.id)).size === C.length && C.every(c => /^[a-z]+$/.test(c.id)), `キャラの ID の重複なし（${C.length}人）`);
ok(new Set(C.map(c => squash(c.name))).size === C.length, 'キャラの名前の重複なし（空白を除いてくらべる）');
ok(C.every(c => c.name && c.kana && c.series && typeof c.cond === 'string' && c.cond.startsWith('条件：') && /^#[0-9a-f]{6}$/i.test(c.color)), 'キャラの必須項目（名前・よみ・作品・条件・色）');
const byDanC = d => C.filter(c => (c.dan || 1) === d).length;
console.log(`    キャラ：1だん ${byDanC(1)}人・2だん ${byDanC(2)}人／称号 ${T.length}（イベント ${T.filter(t => t.kind === 'event').length}・ランキング ${T.filter(t => t.kind === 'ranking').length}）／ポーズ ${Q.length}`);
[1, 2].forEach(d => { const ts = T.filter(t => t.dan === d); console.log(`    称号 ${d}だん：${ts.length}個（イベント ${ts.filter(t => t.kind === 'event').length}・ランキング ${ts.filter(t => t.kind === 'ranking').length}）`); });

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
  // 称号・ポーズの ID と名前、キャラの ID と名前は保存データのキー・表示に使うので、前の版にあったものは変えない
  const keepSame = (oldList, newList, label, fields) => {
    const bad = (oldList || []).filter(o => { const x = newList.find(n => n.id === o.id); return !x || fields.some(f => x[f] !== o[f]); });
    ok(bad.length === 0, `${ref} にあった${label} ${(oldList || []).length}個（${fields.join('・')}）は同じ` + (bad.length ? '：' + bad.map(o => o.id).join(',') : ''));
  };
  keepSame(old.OFFICIAL_TITLES, T, '称号', ['name', 'kind', 'dan', 'cond', 'campaign', 'pts']);
  keepSame(old.POSES, Q, 'ポーズ', ['name']);
  keepSame(old.CHARACTERS, C, 'キャラ', ['name', 'kana', 'series']);
}
console.log(ng ? `NG ${ng}件` : 'すべてOK');
process.exit(ng ? 1 : 0);
