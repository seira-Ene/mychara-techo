// 新しいお問い合わせが届いたときの、管理者への通知（先頭が _ なので URL にはならない）。
// 環境変数で設定した通知先にだけ送る。どれも未設定なら何もしない。
//   RESEND_API_KEY ＋ NOTIFY_EMAIL … Resend（https://resend.com・無料）で、管理者のメールアドレスに通知メールを送る（おすすめ）
//       NOTIFY_FROM（任意）… 送信元。未設定なら Resend のテスト用アドレス onboarding@resend.dev
//       ※ onboarding@resend.dev からは「Resend に登録したメールアドレス」にしか送れないので、NOTIFY_EMAIL はそのアドレスにする
//   DISCORD_WEBHOOK_URL（任意）… Discord のチャンネルにも通知したいとき
// ※ 通知には、お問い合わせの本文・連絡先・診断情報を入れない（種類・受付番号・日時だけ）。中身は受信箱で見る。
const APP_URL = 'https://mychara-techo.vercel.app/';

function activeNotifiers() {
  return [
    process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL ? 'メール' : '',
    process.env.DISCORD_WEBHOOK_URL ? 'Discord' : '',
  ].filter(Boolean);
}

const jst = iso => new Date(iso).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function notifyAdmin({ title, lines }) {
  const message = [...lines, '', '→ 管理者メニューの「📥 受信箱」で確認してね', APP_URL].join('\n');
  const tasks = [];
  if (process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL) {
    tasks.push(fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || 'マイキャラパーツ手帳 <onboarding@resend.dev>',
        to: [process.env.NOTIFY_EMAIL],
        subject: `【マイキャラパーツ手帳】${title}`,
        text: message,
        html: `<div style="font-family:sans-serif;line-height:1.7"><h2 style="color:#e5388a;font-size:18px">📮 ${esc(title)}</h2>${lines.map(l => `<div>${esc(l)}</div>`).join('')}<p style="margin-top:16px"><a href="${APP_URL}" style="background:#ff5fa8;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">管理者メニューの受信箱をひらく</a></p><p style="color:#888;font-size:12px">このメールには、お問い合わせの本文や連絡先は入っていません。</p></div>`,
      }),
    }));
  }
  if (process.env.DISCORD_WEBHOOK_URL) {
    tasks.push(fetch(process.env.DISCORD_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: `**${title}**\n${message}`, allowed_mentions: { parse: [] } }),
    }));
  }
  if (!tasks.length) return [];
  // 通知が遅くても、お問い合わせの受付は待たせない（最大3.5秒）
  const settled = await Promise.race([
    Promise.allSettled(tasks),
    new Promise(r => setTimeout(() => r(tasks.map(() => ({ status: 'timeout' }))), 3500)),
  ]);
  return settled.map(s => (s.status === 'fulfilled' ? (s.value.ok ? 'ok' : `http_${s.value.status}`) : s.status === 'timeout' ? 'timeout' : 'error'));
}

function notifyNewInquiry(item) {
  return notifyAdmin({
    title: `新しいお問い合わせ（${item.type}）`,
    lines: [`種類：${item.type}`, `受付番号：${item.id.slice(-6)}`, `受付日時：${jst(item.at)}`],
  });
}

module.exports = { activeNotifiers, notifyAdmin, notifyNewInquiry };
