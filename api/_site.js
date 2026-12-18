// サイト全体のお知らせ（メンテナンス／アップデート予告／新機能のお知らせ）と「よくある質問」をデータベースに置くための共通部品。
// 管理者メニューのボタンで書きかえ（api/inbox.js の site-set）、みんなのアプリが api/site.js で読む。再デプロイ不要。
const { str } = require('./_lib');

const SITE_KEY = 'site:config';
const NOTICE_MODES = ['normal', 'maintenance', 'update', 'feature'];
const NOTICE_TABS = ['parts', 'events', 'chars', 'titles', 'poses', 'friends', 'backup', 'register']; // index.html の NOTICE_TABS と同じ（'register' は前の版の「とうろく」。アプリがパーツタブに読みかえる）
const LIMITABLE = ['ai', 'tryon', 'friendcard']; // index.html の LIMITABLE と同じ id

// 改行はそのまま残す（str() は前後の空白を削るだけ）
function sanitizeNotice(n) {
  n = n && typeof n === 'object' ? n : {};
  const mode = NOTICE_MODES.includes(n.mode) ? n.mode : 'normal';
  return {
    mode,
    title: str(n.title, 60),
    message: str(n.message, 600),
    until: str(n.until, 40),
    items: Array.isArray(n.items) ? n.items.map(x => str(x, 60)).filter(Boolean).slice(0, 8) : [],
    tab: NOTICE_TABS.includes(n.tab) ? n.tab : '',
    limits: Array.isArray(n.limits) ? [...new Set(n.limits.filter(x => LIMITABLE.includes(x)))] : [],
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeFaq(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map(x => ({ q: str(x && x.q, 120), a: str(x && x.a, 800) }))
    .filter(x => x.q && x.a)
    .slice(0, 30);
}

// null の項目は「index.html に書いてある初期の内容を使う」という意味
function parseSite(v) {
  try {
    const c = JSON.parse(v);
    return { notice: c && c.notice ? c.notice : null, faq: c && Array.isArray(c.faq) ? c.faq : null, updatedAt: (c && c.updatedAt) || '' };
  } catch (e) {
    return null;
  }
}

module.exports = { SITE_KEY, sanitizeNotice, sanitizeFaq, parseSite };
