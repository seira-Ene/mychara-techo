// index.src.html（編集する元のファイル）から、公開用の index.html を作る。
//   使い方：このフォルダで  node build.js
// ブラウザで毎回していた JSX の変換（Babel）を、ここで1回だけ済ませておく。
// こうすると、開く人は Babel（約3MB）を読みこまず、変換も待たなくてよいので、起動がずっと速くなる。
// 変換に使う @babel/standalone は、はじめての実行のときに unpkg から .cache/ に保存して使い回す（npm は使わない）。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const BABEL_VERSION = '7.26.4';
const SRC = path.join(__dirname, 'index.src.html');
const OUT = path.join(__dirname, 'index.html');
const CACHE = path.join(__dirname, '.cache', `babel-standalone-${BABEL_VERSION}.min.js`);
const BABEL_URL = `https://unpkg.com/@babel/standalone@${BABEL_VERSION}/babel.min.js`;
const BABEL_TAG = `<script src="${BABEL_URL}"></script>`;
const OPEN = '<script type="text/babel" data-presets="react">';

async function loadBabel() {
  if (!fs.existsSync(CACHE)) {
    console.log(`Babel ${BABEL_VERSION} を読みこんでいます…`);
    const r = await fetch(BABEL_URL);
    if (!r.ok) throw new Error(`Babel を読みこめませんでした（${r.status}）`);
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, await r.text());
  }
  const sandbox = { window: {}, self: {}, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(CACHE, 'utf8'), sandbox);
  const B = sandbox.Babel || sandbox.window.Babel || sandbox.self.Babel;
  if (!B || typeof B.transform !== 'function') throw new Error('Babel が見つかりませんでした');
  return B;
}

(async () => {
  const html = fs.readFileSync(SRC, 'utf8');
  const a = html.indexOf(OPEN);
  const b = html.indexOf('</script>', a);
  if (a < 0 || b < 0 || html.indexOf(OPEN, a + 1) >= 0) throw new Error('index.src.html に text/babel のスクリプトが1つだけあることを確かめてね');
  if (!html.includes(BABEL_TAG)) throw new Error('index.src.html に Babel の読みこみ（' + BABEL_TAG + '）が見つかりません');

  const Babel = await loadBabel();
  const src = html.slice(a + OPEN.length, b);
  let js = Babel.transform(src, { presets: ['react'], comments: false, compact: true }).code;
  js = js.replace(/<\/script/gi, '<\\/script'); // HTML の中で script が途中で閉じないように
  new vm.Script(js); // 文法エラーがないか確かめる

  const out = html.slice(0, a) + '<script>\n' + js + '\n' + html.slice(b);
  const final = out.replace(BABEL_TAG + '\n', '').replace(BABEL_TAG, '')
    .replace(/<html([^>]*)>/, m => `${m}\n<!-- このファイルは build.js で index.src.html から作っています。編集は index.src.html で -->`);
  fs.writeFileSync(OUT, final);
  console.log(`index.html を作りました（${Math.round(final.length / 1024)}KB。元の JSX ${Math.round(src.length / 1024)}KB → 変換後 ${Math.round(js.length / 1024)}KB）`);
})().catch(e => { console.error('⚠️ ' + e.message); process.exit(1); });
