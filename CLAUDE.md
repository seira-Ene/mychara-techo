# マイキャラパーツ手帳（アイカツ！アンコール 非公式ファンツール）

『アイカツ！アンコール』のマイキャラパーツ所持状況・イベント参加状況・解放キャラクターを管理する個人用Webアプリ。

## 構成

> **⚡ 2026-12-11〜 編集するのは `index.src.html`。`index.html` は `node build.js` で作る（直接編集しない）。** 変えたら必ず `node build.js` → 確認 → デプロイ。下の説明で「index.html の〜」と書いてあるコードは、いまは `index.src.html` の中にある。

- `index.src.html` … **アプリの元のファイル（単一ファイル。ここを編集する）**。JSX は `<script type="text/babel" data-presets="react">` の中。
- `build.js` … `index.src.html` の JSX を @babel/standalone 7.26.4（初回に unpkg から `.cache/` に保存。npm なし）で変換して、Babel の読みこみを外した `index.html` を作る。変換後に `vm.Script` で文法も確かめる。`.cache/` は git・Vercel とも除外、`index.src.html`・`build.js` は Vercel に出さない（GitHub には上げる）。
- 起動時間（画面が出るまで。ヘッドレス Edge で `performance.now()` を計測）：PC 1.2〜2.5秒 → 0.15秒、CPU 4倍遅い（スマホ相当）17.7秒 → 0.9秒。Babel（約3MB）を読みこまず、ブラウザでの変換もなくなったため。
- `index.html` … **アプリ本体（単一ファイル）**。React 18.3.1 / ReactDOM / @babel/standalone 7.26.4 を unpkg から読み込み、`<script type="text/babel">` 内のJSXをブラウザで変換して動かす。ビルド工程・package.json なし。**公式の画像（パーツ画像 `window.PART_IMAGES`・キャラクター画像 `window.CHAR_IMAGES`）は公開版の index.html には入れていない**（空のオブジェクト）。画像は `private/official-images.html` にだけあり、自分用のローカル版を作るときに差し込む（下の「🚫 公式画像は公開版に入れない」）。
- `mycharaparts.pdf` … パーツ一覧の元資料（公式PDF）。パーツ画像はここから切り出している。
- `CLAUDE.md` … このファイル。
- `private/`（**GitHub にも Vercel にも上げない**。`.gitignore`・`.vercelignore` で除外）… `official-images.html`（公式のパーツ画像・キャラ画像の `<script>`）と `build-personal.js`（自分用のローカル版を作るスクリプト）。

- `api/`（2026-12-02 追加・ユーザーの指定）… お問い合わせを管理者メニューに直接届けるための **Vercel サーバー関数**。`api/contact.js`（受付）・`api/inbox.js`（受信箱：一覧／既読／返信／削除、お知らせ・Q&A の反映 `site-set`）・`api/site.js`（公開中のお知らせ・Q&A を返す GET）・`api/card.js`（🆔 フレンドID：発行／受け取り／更新確認／削除）・`api/lockmail.js`（📧 パスコードのメール再設定の確認コード）・`api/account.js`（☁️ アカウント：ログイン・記録の預け入れ。2026-12-07）・`api/stat.js`（📊 利用状況の集計。2026-12-11）・`api/_stat.js`（その共通部品）・`api/_site.js`（その共通部品）・`api/_lib.js`（共通部品。先頭 `_` なので URL にはならない）。データベースは **Upstash for Redis**（Vercel Marketplace の無料枠）を REST API で fetch するだけ（npm パッケージなし）。

**アプリ本体は index.html の単一ファイル構成を維持すること。** ファイル分割、npm導入、バンドラ導入はユーザーの依頼がない限り行わない。サーバー側は「お問い合わせ・フレンドID・アカウント」に使う。記録（パーツ・フレンドなど）の本体はいつも端末内に保存し、**本人がログインしたときだけ**、文字の内容をアカウントに預ける（下の「☁️ アカウント」）。

## 動かし方

- `index.html` をブラウザで開くだけ（ダブルクリック可、スマホならファイルを転送して開くか静的ホスティングに置く）。
- 初回はCDNから読み込むためインターネット接続が必要。
- ローカルサーバーで確認したい場合：`npx serve .` など。

## Vercel での公開版（メイン）

- URL：https://mychara-techo.vercel.app （Vercelアカウント seira-ene、プロジェクト `mychara-techo`）。**URLを知っていれば誰でも開ける公開サイト**。
- 再デプロイ：このフォルダで `vercel deploy --prod --yes`（ビルドなし、`index.html` をそのまま配信）。
- `.vercelignore` で `*.pdf`（公式資料のPDFすべて）・`*.md`・`.env*`・`.vercel` などを除外し、`index.html` だけを公開している。除外を外さないこと（PDFや認証トークン入りの `.env.local` を公開しないため）。デプロイ後は `curl` で除外ファイルが 404 になることを確認する。
- `vercel link` が作った `.env.local`（VERCEL_OIDC_TOKEN 入り）と `.vercel/` はローカル専用。共有しない。
- Gemini API は `https://mychara-techo.vercel.app` からのブラウザ呼び出し（CORS）を許可している（確認済み）。
- 保存データ（localStorage）はURLごとに別。ローカルの `index.html`・claude.ai版・Vercel版の間で記録を移すときはバックアップのコピー＆復元を使う。

## SNS のカード（OGP / X）

- `index.html` の `<head>` の **`<title>` のすぐ下**に twitter:*（`summary_large_image`）→ og:* → description・canonical の順。画像は **`https://mychara-techo.vercel.app/ogp-card2.png`（完全なURL）**、1200×630 PNG（フルカラー・約410KB）。
- 画像は `ogp-source.html`（デザイン元。GitHub には置くが `.vercelignore` でサイトには出さない）をヘッドレスの Edge で 1200×630 で撮って作る（document.fonts.ready を待つ）。
  - **2026-12-15 に2だん対応に作り直した**（ユーザーの指定）：ラベル「アイカツ！アンコール 2だん対応！」、文「2だんのパーツ・称号・ポーズ・アイドルもまとめて記録できる！ フレンド名刺も♪」、チップ「パーツ112種・称号・ポーズ・キャラ・着せ替え」（2行に折り返す。1行だとフレンド名刺の絵の下にもぐる）、手帳の左上に「2だん 対応！」の丸いステッカー（オリジナル）。description・alt も「2だん対応！…ポーズ…」に。
  - **減色しない**：前は Pillow の256色（FASTOCTREE）で約60KBにしていたが、背景のぼかしが白いまだらになり、MEDIANCUT だと玉の色がずれた（この Pillow には libimagequant がない）。SNS のカード画像は数百KBでも問題ないので、フルカラーのまま。
- **作り直したらファイル名を変える**（いまは `ogp-card2.png`。次は `ogp-card3.png` など）と、`twitter:image` / `og:image` / `og:image:secure_url` を書きかえる（X のキャッシュよけ）。前の `ogp-card.png` は、もう投稿されたカードのために残している。古い `ogp.png`・`ogp-v2.png`・`ogp-v3.png` は 2026-12-07 に削除した（下の「🌱」）。
- vercel.json・rewrites は無い（静的ファイルはそのまま配信）。`robots.txt` で全クローラーを許可。`twitter:site` は運営の X アカウントが無いので入れていない（アカウントができたら `@名前` で足す）。
- **公式の画像（パーツ・キャラクター）は OGP に使わない**（SNS で広く表示されるため）。オリジナルの飾りだけ＋「※ 非公式ファンツール」を入れている。
- X はカードを **ページのURLごとに**しばらくキャッシュする。前に「カードなし」で読まれたURLは、`https://mychara-techo.vercel.app/?v=2` のようにURLを変えて投稿すると読み直される。

## GitHub リポジトリ

- https://github.com/seira-Ene/mychara-techo （**公開**・ブランチ `main`）。2026-12-02 に初回プッシュ。2026-12-10 にユーザーが公開に変更（講座の提出用）。履歴の最初の2コミットに公式画像が入っていることと、この CLAUDE.md も公開されることは伝え済みで、ユーザーは「このままにする」と決めた。**公開リポジトリなので、CLAUDE.md・コミットメッセージにも秘密（トークン・パスワード・メールアドレス・管理者コード）を書かない。**
- 上げるのはアプリ本体に必要なものだけ（`index.html`・`api/`・`CLAUDE.md`・`.gitignore`・`.vercelignore`）。`.gitignore` で `.env*`（Vercel のトークン入り `.env.local` など）・`.vercel/`・`*.pdf`（公式資料）・個人メモ類を除外している。
- 上げるものに `index.src.html`・`build.js` も入る（2026-12-11〜）。
- コミット前に、トークン・APIキー・DB の URL・メールアドレス・管理者コードがまざっていないか `git grep --cached` で確認する（`index.html` の base64 画像の中は誤検出するので除いて調べる）。
- このパソコンの GitHub CLI（`gh`）は seira-Ene でログイン済み。プッシュは `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`（グローバル設定を変えずに gh の認証を使う）。
- 公開している Vercel へは、今までどおり `vercel deploy --prod --yes` で反映する（GitHub と Vercel はつないでいない）。

## claude.ai での公開版

- URL：https://claude.ai/artifact/SvXH4oYZgPA2DyUQTWFJyq （非公開。共有は claude.ai の Share メニューから）
- `index.html` を正本とし、公開時は外枠（`<!doctype>` / `<html>` / `<head>` / `<body>` と charset・viewport の meta）を取り除いたコピーを Artifact として、上記 URL に再公開する。
- capabilities は `{ sample: { images: true }, downloads: true }`（AI読み取りとバックアップファイル保存に使用）。
- 公開版の保存データは閲覧者ごとのブラウザに保存される。ローカル版とはデータが共有されないので、移すときはバックアップのコピー＆復元を使う。

## 動作確認

テストフレームワークはない。変更後は最低限これを行う：

1. **ビルド**：`node build.js`（JSX の変換と文法チェックを兼ねる。エラーなら index.html は書きかえない）。
1.5 **パーツデータを変えたら**：`node check-parts.js`（ID・番号の重複／通し番号／必須項目／キャンペーン／弾の番号と、**コミット済みの版にあったパーツが1文字も変わっていないか**を確かめる。比べる版は引数で変えられる。2026-12-15 追加。`.vercelignore` でサイトには出さない）。
2. **表示確認**：Edge のヘッドレスモードでスクリーンショットを撮る。ヘッドレスのウィンドウ幅は約500pxが最小なので、スマホ幅（375px）を見るときは `width:375px` の iframe でラップしたHTMLを撮る。
   - **起動に時間がかかる**（ブラウザ内の Babel が約30万文字の JSX を毎回変換するため。実測：公開サイトで初回約6秒・2回目約4秒、ローカルで約1.5〜3秒／PC）。自動テストは読み込み後10秒ほど待つ。
   - canvas の `toBlob` を使う処理（フレンドコードの画像縮小など）は、`--virtual-time-budget` では終わらない。DevTools プロトコル（`--remote-debugging-port` ＋ Node の WebSocket）で実時間で動かし、`Emulation.setDeviceMetricsOverride`（幅375）・`Runtime.evaluate`・`Page.captureScreenshot` で確認する。
3. localStorage にサンプルデータを入れた状態と、空の状態の両方で開いて確認する。

## コードの並び（index.html 内のセクション番号）

1. マスターデータ：`CATEGORIES` / `TYPES` / `CAMPAIGNS` / `BASE_PARTS` / `CHARACTERS` / `CHAR_SUGGEST`
2. ユーティリティ：`norm`（表記ゆれ吸収）、`condText`、`sanitizeState`、`matchNames`（手入力照合）、AI関連（`buildPrompt` / `callGemini` / `buildReview`）
3. 小さな部品：`partLook` / `PartIcon`（パーツのオリジナルSVGアイコン）、`PartVisual`（パーツの見た目）、`ConfirmButton`、`PartPicker`、`ReviewList`
4. `Header`（コンプリート率）
5. `PartsView`（パーツ一覧タブ。カンマ区切りの検索 `parsePartQuery` / `partMatchesTerm`、上に `Fold`「タイプレベルから所持にする」（`parts-level`）・「イベントポイントからまとめて登録」（`parts-bulk`）、一覧は弾×カテゴリの `GroupFold`。下の「🗂️」）
6. まとめて登録の部品（`AIScan`・`LevelInput`・`PointInput`。パーツタブの `Fold` の中で使う。前の「とうろく」タブ `RegisterView`・「パーツ名でまとめて登録」`ManualText`・`matchNames` は 2026-12-18 に削除）
7. `EventsView`（イベント・スタンプ）
8. `CharsView`（アイドル＝タブの名前は「アイドル」、id は `chars` のまま）。`PartsView` の先頭には `TryOnRoom`（試着ルーム）がある
8.5 `TitlesView`（称号タブ：`TitleForm` / `BulkTitleForm` / `TitleCard`）・`PosesView`（ポーズタブ）
8.6 `FriendsView`（フレンド：先頭に `Fold`「わたしのマイキャラ」＝`ProfileCard`、`MyFriendCard` / `AddFriendPanel` / `LocalFriendForm` / `FriendDetail` → `FriendCompare`・`DuoTryOn`）
9. `BackupView`（エクスポート／インポート／表示モード／リセット）
10. `App`（状態管理と `actions`）

## データの決まりごと（重要）

### パーツID は絶対に変えない
- 公式パーツの ID は `p` + アプリ全体の通し番号 `no`（1だん `p1`〜`p64`、2だん `p65`〜`p112`）。localStorage とバックアップJSONの `owned` のキーで、`no` はフレンドコード・名刺・フレンドIDの「所持ビット」の位置でもある。番号の付け替えや ID 変更をすると、ユーザーの所持記録が消える。
- ユーザーが追加したパーツは `c_xxxx`、イベントは `ev_xxxx`、キャラは `ch_xxxx`（`uid()` で生成）。

### パーツの定義
`BASE_PARTS` はヘルパー関数で書く：
- `L(no, name, cat, type, level)` … タイプレベル報酬（type: `cute`/`cool`/`sexy`/`pop`）
- `E(no, name, cat, campaignId, 条件文, pts?)` … 期間限定イベント報酬
- `S(no, name, cat, campaignId)` … アイカツ！スタンプ報酬
- `PT(no, name, pts)` … 「はじまるよ♪アイカツ！アンコール」のポイント報酬（かみがた）
- `cat`：`hstyle`（かみがた）/ `hcolor`（かみのいろ）/ `eye`（めのいろ）。`acc`・`face`・`lens`・`other` はPDF未掲載で、パーツが1つ以上あるときだけタブに出る。
- **弾（だん）**：`DANS = [{ dan: 1, from: 1 }, { dan: 2, from: 65 }]` から、起動時に各パーツへ `dan`（弾）と `dno`（その弾の PDF の番号）をつける。パーツのカードの番号の丸は `dno`、横に「2だん」の印（いちばん新しい弾は色つき）。パーツタブに「ぜんぶの弾／1だん／2だん」のしぼりこみ（`parts:dan`）。検索は「2だん」「2-1」でも当たる。手入力の番号は、数字だけなら `no`（＝1だんの番号のまま）、2だんは「2-1」「2だん1」。
- キャンペーンにも `dan`（ないものは1）。イベントタブは新しい弾を上に出す。
- イベントポイント（`PointInput`）は、**どのイベントのポイントかを先にえらぶ**（`reg:points:ev`）。ポイント報酬のあるイベントが3つ（はじまるよ・にゅーたまごっち星・たまごっちフェス）になったので、えらばないとほかのイベントの報酬まで所持になってしまうため。
- 2だんの条件の文は **PDF の文字のまま**（「AIKATSU×AIKATSU！」「Move on now!」「Let‘sアイカツ!」（左の引用符）、No.48 だけ「AIKATSU!ver」（ピリオドなし）など、1だんの書き方とちがうところも直していない）。ユーザーに報告済み。

### パーツ画像（PDFから切り出し）
- **自分用のローカル版だけ**、PDFのパーツ画像を表示する（`private/official-images.html` の `window.PART_IMAGES = { p1: "data:image/webp;base64,...", ... }`）。公開版はカテゴリのアイコン（2026-12-07〜。上の「🚫 公式画像は公開版に入れない」）。
- ユーザーが追加したパーツ（画像なし）も、下のオリジナルSVGアイコンで表示する。

### 🎨 パーツのオリジナルSVGアイコン（2026-12-07・ユーザーの指定。公開版のパーツの見た目）
- **外部画像・公式素材なし。インラインSVGとCSSだけ**（`PartIcon`）。一般的な記号・シルエットだけで描き、公式の絵をまねない。利用規約の「パーツはカテゴリのアイコン」の範囲（規約は変えていない）。
- `partLook(p)` がパーツ名の言葉から推定（名前ごとに `PI_CACHE` で使い回し）：
  - 色：`PI_COLOR_WORDS`（ピンク・ローズ・ブルー・ラムネ・ヘーゼル…→色）を名前の中で長い言葉から探す。**いちばん後ろの色＝メイン、前の色＝差し色**（「ミッドナイトピンク」はピンクが主役）。`パステル／ミルキー` で明るく、`ネオン` で光る輪、`オパール` は虹色、`キラ／マジック／スフィア／グラス／パール…` でキラキラ。色の言葉がなければカテゴリの既定のパステル。
  - かみがた（`hair`）：ロング／ミディ／ボブ・マッシュ／ショート、ツイン／ポニー／サイドテール、おだんご（上・サイド・ダウンシニヨン）、ウェーブ系、あみこみ・フィッシュボーン、メッシュ、ツートン、ネコみみ、ぱっつん。髪の色はいつも同じラベンダー（かみがたは形のパーツなので）。
  - め（`eye`）：**アニメ風**（2026-12-07・ユーザーの指定「アニメの目みたいに」）。たて長のひとみ（上が濃く下が明るい `{gid}v` のグラデーション）・太い上まつげ（`PI_EYE_LASH`、色は `--pi-lash`）・二重の線・大きなハイライト＋小さな光・下まつげ。タレ目／ツリ目（クール・キャット）は目全体を回転、ひとみ（ラブ＝ハート・キャット＝たて長・キラ＝星・キューブ＝ひし形）、ウィング＝はね上げまつげ。
  - その他（acc / face / other）：メガネ・カチューシャ・リボン・ピアス・ハート・スター・ほっぺ。
- かみのいろ・めのいろ・カラコンは、右下に丸い色見本チップ（`partSwatch` の CSS グラデーション、`.pv-chip`）。
- 色は `:root` のトークン `--pi-line`（線。SVG では `currentColor`）・`--pi-skin`・`--pi-{カテゴリ}`（丸い背景）。SVG の属性に `var()` は使わず、`style` か `currentColor` にする。グラデーション・clipPath の id は `React.useId()` で1つずつ別にする。
- 新しい言葉（色・髪型）が出てきたら `PI_COLOR_WORDS` や `partLook` の正規表現に足す。
- 切り出し方：PDFは 960×540pt。各ページのパーツ枠は3列×最大4行の格子で、左上が x = 67.7 / 359.3 / 650.9、y = 126.0 / 223.2 / 320.4 / 417.6（pt）、枠は50.4pt四方。番号の丸と外枠を避けるため内側へ7.7pt縮めた範囲を、PyMuPDFで5倍に描画 → 104px に縮小 → WebP（品質82）でBase64化。
- ページごとのパーツ数：2ページ目=11（No.1〜11）、3=9、4=9、5=9、6=8、7=11、8=7（計64）。格子を左上から行ごとに読む順＝PDFの通し番号。
- **2だん**（`mycharaparts (1).pdf`・2026-12-15）：格子は1だんと同じ。ページごと：2=11（No.1〜11）、3=11、4=2、5=11、6=2、7=11（計48）。めのいろ No.12〜24 は「〇〇っちペイントつき」で左下にキャラがはみ出しているので、その13個だけ左下へずらした正方形（x+3.5〜x+42.7、y+7.7〜y+46.9）で切り出す（左上の番号の丸はよける）。`private/official-images.html` の最後に `Object.assign(window.PART_IMAGES, {p65…p112})` で足した（1だんの行はさわっていない）。
- PyMuPDF・Pillow はプロジェクトに入れず、作業用の一時フォルダに `pip install --target` して使う。

### 新しい弾・イベントのPDFが来たとき
0. **PDF がプロジェクトのフォルダに置かれたら、まず公開されないことを確かめる**（`.gitignore` も `.vercelignore` も `*.pdf`。2026-12-15 に `.vercelignore` が `mycharaparts.pdf` の名前だけだったのを `*.pdf` に直した。`mycharaparts (1).pdf` がそのままでは公開されるところだった）。
1. 新しいキャンペーンを `CAMPAIGNS` に追加（`kind: 'event' | 'stamp'`、`dan: 弾`）。
2. パーツを `BASE_PARTS` の末尾に **続き番号**（3だんは p113〜）で追加し、`DANS` に `{ dan: 3, from: 113 }` を足す。既存番号の再利用はしない。名前・条件は PDF のテキストを PyMuPDF で取り出して、手で打たずに生成する（2だんは `get_text('dict')` の文字の大きさで「番号・名前・条件」を分けた。名前が2行に分かれているもの（エレガンスハーフアップミディ）はつなげる）。
3. 上の手順で新しいパーツ画像を切り出して `private/official-images.html` の `PART_IMAGES` に追加する（格子の位置が同じか、まず枠を描いた画像で確認する）。切り出し結果は番号入りの一覧画像にして、目で並び順を確認する。
4. 設定タブの出典表記（「アイカツ！アンコール1だん・2だん より」）を更新。
5. 既存ユーザーの保存データはそのまま使える（追加分は未所持として表示される）。
6. 整合性チェック：ID・no の重複なし／1〜Nの通し番号／前の弾のパーツが1文字も変わっていない（git の前の版とくらべる）／必須項目／キャンペーンがある／PDF の名前・カテゴリ・条件と一致。2だんのときは `check_data.js`（17項目）と画面のテスト `cdp_dan2.js`（16項目）で確認した。

### キャラクター画像
- **自分用のローカル版だけ**（`private/official-images.html`）。`window.CHAR_IMAGES = { ichigo: "data:image/webp;base64,...", ... }`。キーは `CHARACTERS` の `id`。ユーザーがくれた公式サイトのアイドル一覧のスクショ2枚から、ピンク枠の内側（約214px四方）を枠の2px内側で切り抜き、160px WebP（品質84）にした。枠の位置はピンクの縦横の線（長さ195〜240px）を検出して求めた。
- 画像がないキャラ（ユーザーが追加したキャラ）は名前の1文字目を表示する。
- **2だんのキャラ（2026-12-15・ユーザーがくれた2だんの登場アイドル）**：藤原 みやび（`miyabi`）・黒沢 凛（`rin`）・紅林 珠璃（`juri`）・天羽 まどか（`madoka`）・有栖川 おとめ（`otome`）・氷上 スミレ（`sumire`）・新条 ひなき（`hinaki`）。`dan: 2` でカードに「2だん」。大空 あかりは1だんから登録ずみなので足していない。大地 のの（`nono`）・白樺 リサ（`lisa`）・服部 ユウ（`yuu`）は、はじめ「あとでイベントで解禁なので入れない」と言われていたが、2026-12-15 にユーザーが「追加されてる」と確認したので同じ形（`dan: 2`）で足した（2だんのアイドルは10人。2026-12-21 に神谷 しおんを足して11人）。3人の条件は、ユーザーがくれたイベントのお知らせから「イベント「クリスマス特別！Winter liveツアー」のイベントステージをさいごまでクリア（じゆうにアイカツ！モードで使えるようになる）」（学校は空欄のまま）。2026-12-15 の時点で公式サイトのアイドル一覧（https://dcd.aikatsu.com/encore/idol/）には1だんの11人しかのっていなかったので、学校は空欄・条件は「条件：公式サイトでの発表待ち」。よみ・作品（アイカツ！）は作品の公式の名前のよみ。公式サイトにのったら、学校・条件を入れる。同じページで、メエ・パリン・たいむに「2弾からは「満開！エリオント」のアンコールライブを3／5／10回成功」が足されていたので、条件の最後に足した。
- **2026-12-21：2だんのアイドルを公式サイトのアイドル一覧の内容に更新（ユーザーがくれた11人分の画面）**。学校（みやびは「姫桜女学院」、ほかは「スターライト学園」）と条件を入れた。条件は「アイカツ！オールスターモード「曲」でアンコールライブ成功（＋スコア40000以上）」／「テレビアニメ アイカツ！モード「曲」で…」の形（公式の「〜とあそべるよ！」は写さない）。のの・リサ・ユウは、前の「Winter liveツアーのイベントステージをさいごまでクリア」から、公式サイトの「期間限定ライブ（きかんげんていライブ）「Let'sアイカツ！」（かんたん）・（ふつう：のの＝はろー! Winter Love ♪／リサ＝Trap of Love／ユウ＝MY SHOW TIME!）・「We wish you a merry Christmas AIKATSU！ver.」（むずかしい）でアンコールライブ成功（期間限定ライブは12月19日から）」に置きかえた。**神谷 しおん（`shion`・かみや しおん・`dan: 2`）を追加**（2だんのアイドルは11人、ぜんぶで22人）。CHAR_SUGGEST から有栖川 おとめを外した。`Let's` の `'` はJSの文字列の中なのでエスケープしている。
- 凛堂 たいむ（`taimu`）のよみ・作品・解放条件は、2026-12-07 に公式サイトのアイドル一覧（https://dcd.aikatsu.com/encore/idol/）で確認して入れた（アイカツアカデミー！／期間限定ライブ「アイドル活動！」かんたん・「Move on now！」ふつう・「満開！エリオント」むずかしい のアンコールライブ成功）。学校は公式に書かれていないので空欄。

### わたしのマイキャラ（プロフィール）と試着ルーム
- `state.profile = { name, image, memo }`。`image` はユーザーが選んだ画像を長辺768pxのJPEGにした data URL（`fileToDataUrl`）。バックアップにも入る。`sanitizeState` は `data:image/(png|jpeg|webp);base64,` 以外を捨てる。
- 試着（`TryOnRoom` → `callGeminiImage`）：マイキャラ画像（Image 1）＋選んだパーツのPDF画像（かみがた→かみのいろ→めのいろの順に Image 2〜）を Gemini の画像生成モデルに送り、`generationConfig.responseModalities: ['TEXT','IMAGE']` で編集画像を受け取る。プロンプトは英語（`buildTryOnPrompt`）。かみがたの参考画像は髪がラベンダー色のマネキンなので「形だけまねる」と明記している。
- **Gemini APIの画像生成モデルは無料枠では使えない**（公式の料金表で Free Tier が Not available。429 `limit: 0` になる）。課金設定済みのキーが必要。UIとエラーメッセージでそう案内している。モデル候補は `GEMINI_IMAGE_MODELS`（既定 `gemini-3.1-flash-image`）、「その他」で手入力可。保存キー：`aikatsu-encore-mychara-gemini-image-model`。APIキーは読み取りと共通。
- 生成画像は画面に出すだけで保存しない（「画像を保存」でダウンロード）。claude.ai の公開版では外部 fetch が遮断されるのでAPI試着は無効。
- **APIキーなしの試着（`ManualTryOn`）**：ずっと無料の画像編集APIが無いため、無料の Gemini アプリ／Google AI Studio に手動で貼り付ける方式を用意している。ユーザーの希望でAPI試着と併存させる。
  - ① `buildTryOnSheet` が canvas で 1280×800 のPNGを作る：左にマイキャラ（「マイキャラ（この子を変えてね）」）、右に選んだパーツを「見本1・2・3」の番号バッジつきで縦に並べる。保存は `saveBlobFile`（claude.ai では downloads 機能）、対応端末では Web Share で画像＋指示文を共有。長押し保存の案内も出す。
  - ② `buildManualPrompt` が日本語の指示文を作る。見本の番号は `tryOnSamples`（かみがた→かみのいろ→めのいろのうち選んだものだけを順に番号付け）で、合成画像と必ず一致させる。
  - ③ `https://gemini.google.com/app` と `https://aistudio.google.com/` へのリンクと貼り付け手順。

### フレンド
- フレンド機能はログインを使わない（アカウントとは別）。もともとはサーバーなし（フレンドコード／名刺画像を LINE などで送り合い、受け取った側の端末に保存）。2026-12-02 にユーザーの希望（「名刺画像を選ぶ手間なく、外部のSNSを使わずに高画質で送りたい」）で、**サーバー経由の 🆔 フレンドID** を追加した（下記）。コード・名刺の方式もそのまま残している。
- **🆔 フレンドID（`api/card.js` / UI `FriendIdBox`・`AddFriendPanel` の「🆔 フレンドIDで追加」・管理者「🆔 フレンドID」）**：
  - **2026-12-07〜 文字の情報だけ（画像は送らない・保存しない・返さない）**：マイキャラ画像はゲーム画面なので、運営のサーバーに保存・配布しない（ユーザーの指定）。`buildCardUpload` は `meta` だけ（`image: ''`）、`cardSig` も画像を見ない。`api/card.js` は publish で画像を捨て、get では常に `image: ''`。前のしくみで保存された画像は `stripStoredImages()`（最初のリクエストで全件を見て `image` を空にし、期限はそのまま。終わったら `card:noimg:v1` の印）で消した。受け取り側は前に受け取って端末にある画像は残す（相手が画像を非公開にしたときだけ消す）。画像も送りたい人は名刺画像・コードで直接送る。**画像をサーバー経由に戻さない。**
  - 本人が「🆔 フレンドIDを発行する」を押したときだけ（オプトイン）、カード（フレンドコードと同じ短いキーの `meta`）を Redis `card:{fid}`（期限180日）に置く。`cardt:{fid}` に更新日時、`card:ids`（SET）で枚数を数える（上限 `CARD_MAX = 1000`。無料 DB の256MBに収まるように）。
  - ID は 8文字（`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`。0/O・1/I を使わない）、表示は `XXXX-XXXX`。入力は小文字・ハイフン・空白・リンク（`#fid=`）でも読む（`findFid`）。
  - 更新・削除には、発行時にだけ返す合言葉 `token`（サーバーは SHA-256 だけ保存）が必要。`profile.cardPub = { fid, token, sig, at }` に保存し、**バックアップに入る**（新しい端末でも同じIDのまま更新できるように）。
  - 自動更新：`cardSig(info)` が変わったら（公開設定・ひとこと・画像など）2秒後に publish。30日ごとにも publish（期限切れよけ）。404/403 なら `cardPub` を消して「もう一度発行してね」。
  - 受け取り：`fetchFriendByFid` → `friendFromMeta` を通して `sid`（フレンドID）・`srvAt` つきで保存（`customImage: false`）。フレンドタブを開くたびに `refreshServerFriends` が `stamps`（更新日時だけ・最大100件）で調べて、新しくなった人だけ取り直す。自分で画像を差し替えたフレンドは画像を上書きしない。コードや名刺で更新しても `sid` は残す（`upsertFriend`）。
  - 公開設定で OFF の項目はサーバーにも送らない（`meta` に入らない）。画像が非公開なら画像なし（サーバーも `hid` に image があるのに画像付きなら拒否）。
  - 回数制限：発行は同じ送信元から1日5枚、受け取りは1時間120回、stamps は1時間60回、更新は1つのIDにつき1時間60回。
  - QR（`qrDataUrl`）：リンク `APP_URL#fid=…` の QR。目の前の相手にスマホのカメラで読んでもらう用。
  - 利用規約（3. と 6.）に追記し `TERMS_VERSION = '2026-12-02-3'` に上げた（全員にもう一度同意画面）。
  - 運営：管理者メニュー「🆔 フレンドID」で発行数の確認と、ID を入れて中身を見て削除（`inbox.js` の `card-info` / `card-get` / `card-delete`）。
  - claude.ai 版・ローカルの index.html（`CONTACT_API_ENABLED` が false）ではフレンドIDの欄は出ない。
- フレンドコード：`MCT1.` + base64url( `[版=1][JSON長 2バイト][JSON(UTF-8)][画像バイト]` )。画像を JSON に入れずバイト列で後ろにつけ、base64 を1回だけにしている（二重エンコードで長くならないように）。JSONのキー：`id n g pc pt tc ft tl cu b ts it`（`it`: `w`=WebP / `j`=JPEG / 空=画像なし）。
- **長さの上限 `FRIEND_CODE_LIMITS`**：`line: 4600`（LINE の1メッセージ上限5000字に案内文とURLを足しても収まる。標準）／`hq: 14000`（高画質。LINE以外向け）。`profile.cardQuality` で切り替え。`buildFriendCode` は称号リスト（最大8件）を減らしてでも画像に1500バイト以上を残す。
- **画像の画質（「画質が悪い」と言われて直した点）**：
  - 前は縦長のスクショ全体を縮めていたので、キャラが小さく背景にピクセルを取られていた。今は `profile.cardCrop`（zoom 1〜3・中心 x/y）で**正方形に切り抜いてから**縮める（`clampCrop` / `cropSquareCanvas`、UI は `CardCropEditor`）。同じ容量でも顔まわりがずっとくっきりする。
  - `shrinkForCode` は**画質を先に守る順番**（大きいサイズは q0.9 → q0.8/0.7/0.6 の中で最大サイズ → q0.5/0.4）。「大きいサイズを低画質」はブロック状に崩れるので避ける。実測：LINE向けで 160px・約3KB・コード約4,400字、高画質で 320px・約9KB・コード約12,600字。
  - プロフィール画像は長辺1280pxで保存（切り抜いても元の画素が足りるように）。
  - カードには「フレンドにはこの画質で届きます」として、コードから読み戻した画像そのものを表示する。
  - もっとくっきり送りたいとき用に「📷 高画質の画像を送る」（切り抜き768pxのJPEGを共有／保存）。受け取った側はフレンドの「メモ」→「📷 画像を変更」で設定でき、`customImage: true` になってコードで更新しても上書きされない。
- 所持パーツは公式パーツ1つ＝1ビット（`partsBits` / `bitsToSet`、パーツ番号 `no` の位置）。新しいパーツを足しても古いコードは読める（足りない分は未所持扱い、`partsTotal` が違えば注意を表示）。
- 共有リンク：`https://mychara-techo.vercel.app/#f=MCT1.…`（`APP_URL`）。`#` 以降はサーバーに送られない。起動時と `hashchange` で検出し、フレンドタブで追加確認 → URL の `#…` は `history.replaceState` で消す。
- 自分のID `profile.friendId`（`u`+uid）は初回に自動作成。同じIDのコードは「更新」になり、自分でつけたメモ（`note`）と追加日は残す。自分自身のコードは追加できない。
- 受け取ったデータは必ず `sanitizeFriend` を通す（ID形式・文字数・画像は `data:image/(png|jpeg|webp);base64` のみ）。名前などは React のテキストとして表示する（HTMLとして扱わない）。
- ローカルフレンド（ID `l_…`）：コードなしで名前と画像（長辺512px）だけ登録。所持データは無いので比較はできない。
- 特典：①「くらべる」（カテゴリ別の所持数バー、おそろい／フレンドだけ／わたしだけのパーツ、おそろい称号）②「2ショット」（`buildDuoSheet` で2人を左右に並べた画像＋`buildDuoPrompt`、シーンは `FRIEND_SCENES`）。手順UIは試着と共通の `GeminiSteps`、画像生成は `useSheet`。
- **🪪 フレンド名刺画像（メインのおすすめ）**：外部サーバー・APIキーなしで、画像1枚を送るだけで最初から高画質で登録できる方式。
  - 作成（`buildFriendCardImage` / UI `FriendCardMaker`）：1760×1080 の JPEG（q0.92）。左に写真 1000px四方（`CARD_PHOTO`。プロフィール画像を `cardCrop` で切り抜き）、右上に QR（`CARD_QR_PANEL` 640px の白い板の上、まわりに4マス以上の余白、1マスは整数ピクセル）、右下に名前・代表称号・ひとこと・所持数。
  - QR（qrcode-generator 1.4.4、UTF-8 の Byte モード）の中身：`'MCTQ1' + JSON`（キーはフレンドコードと同じ `id n g pc pt tc ft tl(最大3) cu b ts` ＋ `L`）。**画像は入れない**ので QR が小さく1マスが大きい（実測 v14・7px）。誤り訂正は Q、バージョン16を超えるときだけ M。
  - `L = [名刺の幅, 高さ, QRの左上x, y, QRの一辺, 写真の左上x, y, 写真の一辺]`（名刺の設計上のピクセル）。QR の大きさで `L` が変わるので、`L` が変わらなくなるまで QR を作り直している。
  - 読み取り（`readFriendCardImage`、jsQR 1.4.0）：画像を 1600→1100→2400→800px の順に縮めて QR を探す → `binaryData` を UTF-8 で読む → **見つけた QR の角の位置と大きさ（`location`）から倍率とずれを計算し、写真の位置を求めて元の画像から切り抜く**（だから LINE で縮小・再圧縮されても、端が少し切れても、トーク画面のスクショでも取り出せる）。写真の枠と角の丸みを避けるため四方2.5%内側を切り抜き、`FRIEND_PHOTO_PX = 768` 四方の JPEG で保存。
  - 実測（ブラウザで確認）：元のまま／LINE風1280px q0.7／960px q0.5／端が切れた／トーク画面のスクショ、の5通りすべてで文字データと写真の位置が正しく読めた。
  - 名刺から取りこんだフレンドは `customImage: true`（文字のコードで更新しても高画質画像を上書きしない）。新しい名刺は `upsertFriend(f, { forceImage: true })` で画像も置きかえる。
  - QR に名刺ではない `MCT1.` のフレンドコードが入っていた場合は、ふつうのコードとして読む。
- 2ショットの合成画像（`buildDuoSheet`）は 1600×1000（1人あたり約740px）で書き出す。
- 文字のリンク／コードの送り方（LINE向け・高画質）もそのまま残している（サッと送りたいとき用）。
- **🔒 フレンドへの公開設定（`profile.share`）**：`SHARE_ITEMS` = image / greeting / titles / parts / chars（マイキャラ名は必須でいつも公開）。初期値はすべて公開。UI は `ShareSettings`（スイッチ）。
  - **OFF の項目はデータに一切入れない**：`myCardInfo` で該当フィールドを `undefined` にし、JSON.stringify で項目ごと消える。代わりに `hid: [非公開の項目名]`（名前だけ・データなし）を入れる。画像が非公開なら、フレンドコードに画像バイトも `it` も入らず、名刺は写真部分をシルエットにして QR に写真の位置 `L` も入れない（受け取り側で切り抜けない）。
  - 受け取り側（`friendFromMeta`）：`hid` に入っている項目は、万一データが入っていても使わない。`friend.hidden = {項目: true}` を保存し、`FriendCardView`・一覧・`FriendCompare`（「パーツデータは非公開設定です」）・`DuoTryOn` で「🔒 非公開」と表示する。`hid` のない古いコードはすべて公開として読む。
  - 共有するデータの項目を増やすときは、`SHARE_ITEMS` に足して、`myCardInfo`・`friendFromMeta`・表示の3か所をそろえる。

### 🔐 アプリロック（`LockScreen` / `LockSettings`）
- 保存先 `aikatsu-encore-mychara-v1:lock` = `{ enabled, hash, salt, mode, kind, setAt }`。`hash = SHA-256("mychara-lock:" + salt + ":" + パスコード)`、`salt` は端末ごとのランダム16バイト。**パスコードの文字そのものはどこにも保存しない**。記録本体とは別キーなので**バックアップに入らない**。
- `kind`：`pin`（4桁の数字）／`word`（合言葉 4〜64文字）。`mode`：`launch`（起動時。`Root` がアプリ本体の手前で `LockScreen` を出す）／`settings`（設定タブを開くときだけ。App が設定タブの代わりにインラインの `LockScreen` を出す）。
- 解除状態は `Root` のメモリだけ（再読み込み・開き直しでまたロック）。「🔒 今すぐロック」で戻せる。パスコード変更・OFF には今のパスコードが必要。
- まちがい5回で30秒待ち（`…:lock:fails` に残すので再読み込みしても待ち時間は消えない）。
- 「パスコードを忘れた場合」：説明＋チェック → 次へ → 最終確認（2段階ボタン）→ `wipeAllAppData()` で `aikatsu-encore-mychara` で始まるキーを**APIキーも含めて全部**消して再読み込み（APIキーを残すとロックを飛ばして見られるため）。
- 画面にも書いているとおり、これはのぞき見・書きかえ防止で、開発者ツールを使える人から完全に守るものではない（4桁は総当たりに弱いので合言葉をすすめている）。
- **📧 メールでの再設定 ― いまは画面に出していない（`LOCK_MAIL_ENABLED = false`）**：2026-12-04 にユーザーが「独自ドメインは買わず、完全無料（維持費0円）で運用する」と決めたため。設定タブの登録欄・ロック画面のメールのボタン・「準備中」の案内はすべて非表示で、`/api/lockmail` も呼ばない。忘れたときは「🔑 パスコードを忘れた場合（データを初期化してリセット）」（2段階の確認つき）だけ。サーバー側 `api/lockmail.js` と画面のコードは将来のために残している。再開するときは、独自ドメインを Resend で認証 → Vercel に `RESET_MAIL_FROM` → `LOCK_MAIL_ENABLED = true`。利用規約3.のメールの段落は 2026-12-07 の改定（`2026-12-07-1`）で削除した。**再開するときは規約にメールの段落を戻して `TERMS_VERSION` を上げる**（元の文面は git の de59d9b の index.html にある）。以下は作ったときの仕組み：
- **📧 メールでの再設定（2026-12-03・ユーザーの指定。`api/lockmail.js` / UI `LockMailSettings`・`MailCodeStep`・`NewPassForm`）**：
  - ロックONのとき設定タブで「📧 メールを登録する」→ 確認コード（6桁）で受け取れることを確かめてから、`lock.email` に保存。**メールアドレスは端末の lock キーにだけ保存**（DB・バックアップには入らない。ロックOFFで一緒に消える）。
  - ロック画面「📧 パスコードを忘れた場合（メールで再設定・記録はそのまま）」→ 登録アドレスに確認コード → 合えば `NewPassForm` で新しいパスコード（`email` は引き継ぐ）→ 解除。メールが使えないときだけ従来の「初期化」。
  - サーバー：`send` は `lm:{rid}` に確認コードのハッシュだけを15分保存（`crypto.randomInt` の6桁）。`check` はまちがい5回で無効、成功したら削除。回数制限：同じ送信元1時間5通・同じアドレス（ハッシュ）1時間3通・全体1日200通・check は1時間30回。
  - **必要な環境変数：`RESEND_API_KEY`（通知と共通）＋ `RESET_MAIL_FROM`**（送信元）。`RESET_MAIL_FROM` が無いと `status` が `ready:false` で、画面は「準備中」。Resend のテスト用 `onboarding@resend.dev` は**Resend に登録した本人のアドレスにしか送れない**（ほかの人あては Resend が 403 → 画面は「運営がメール送信の準備中です」）。みんなに送るには、独自ドメインを買って Resend で認証し、`マイキャラパーツ手帳 <noreply@そのドメイン>` を `RESET_MAIL_FROM` にする。
  - 利用規約3.に追記して `TERMS_VERSION = '2026-12-03-1'`。
  - 確認はサーバー、パスコードの書きかえは端末（ロック自体が端末の中の仕組みなので）。テストは Resend をまねた関数（送ったメールを覚える）で通しで確認済み。

### 💾 バックアップファイル（設定タブ）
- 「📥 バックアップファイルを保存（.json）」：ファイル名 `mychara_backup_YYYYMMDD.json`。中身は `{ app: APP_ID, kind: 'mychara-backup', appBuild, exportedAt, ...記録本体, terms }`（記録本体＝パーツ・イベント・キャラ・称号・マイキャラ設定と画像・フレンド・公開設定など）。対応端末では「共有して保存」も出る。保存できないとき用に「テキストでコピー」も残している。
- **Gemini APIキー・アプリロックは入れない**（別キーなので入らない。さらに保存前に、APIキーの文字列がまざっていたら中止する二重チェック）。画面に「※ 安全のため…含まれません」と表示。
- 復元（`inspectBackup`）：`app` が違う／JSONでない／バックアップの形でないファイルは、**いまのデータにさわらずに**エラー表示。中身（マイキャラ名・所持パーツ・称号・フレンド数・作成日時）をプレビュー → 「上書き復元する」（2段階）で `replaceAll`。復元してもAPIキー・ロック・同意記録はいまの端末のまま。
- 最後に保存した日時 `…:lastBackup`（ファイル保存・共有・テキストコピーで更新）。記録があって30日以上（または一度も）保存していなければ「そろそろバックアップを保存しませんか？」を出す。

### 利用規約・プライバシーポリシー（同意画面）
- 文面は `TERMS_SECTIONS`（見出し＋段落）。**このアプリの実際の動き（端末内保存のみ・運営サーバーなし・Vercel と外部CDNのアクセスログ・Gemini へは利用者のキーで直接送信 など）と合わない内容を書かない**。機能を足して扱うデータや送り先が変わったら、文面も直す。
- **文面を変えたら `TERMS_VERSION`（日付）と「制定日」の行を更新** → 次に開いた全員に同意画面がもう一度出る（「利用規約が新しくなりました」）。
- 同意の記録：`aikatsu-encore-mychara-v1:terms` = `{ version, agreedAt }`（記録本体・バックアップとは別。端末に保存できないときはその回だけ同意扱い `unsaved`）。
- `Root` が同意を確認し、未同意・版ちがいなら `TermsGate` だけを出す（アプリ本体はマウントしない）。チェックを入れるまで「はじめる」は押せない。共有リンクの `#f=…` は同意後に App が読むので、リンクから初めて来た人も同意 → フレンド追加に進める。
- 設定タブ「📜 利用規約・プライバシーポリシー」で同意日時と全文を表示。管理者メニュー「🧪 テスト」の「利用規約の同意状態をリセットする」は、同意の記録だけ消して `mct:terms-reset` イベントで同意画面に戻す。
- 文面は法律の専門家の確認を受けていない（ユーザーに伝え済み）。

### 管理者メニュー（隠し機能・`AdminArea` / `AdminMenu`）
- 入り口：設定タブのいちばん下のアプリ情報（`ℹ️ マイキャラパーツ手帳 {APP_BUILD}`）をタップ → 管理者コード入力。**まちがっていても何も表示しない**。正しいときだけ「🛠️ 管理者メニュー」が出る（開いた状態は保存しない。再読み込みで閉じる）。
- **管理者コードはソースに書かない**：公開サイトはだれでもソースを見られるので、`ADMIN_CODE_HASH`（`SHA-256(ADMIN_SALT + コード)` の16進）だけを置いている。2026-12-02 にユーザーが自分で決めた新しいコードに変更済み（初期コードはもう使えない。管理者コードはどのファイルにも書かない）。変更はメニューの「🔑 コード」で新しいハッシュの1行を作り、差し替えて再デプロイ。12文字以上を求める。
- **できることの範囲**：みんなに届くのは「📢 みんなに反映」で保存するお知らせ・Q&A だけ（サーバーの `site:config`）。あとは自分の端末のデータの操作と受信箱。ほかの人の端末・APIキー・個人データには触れられない。お問い合わせの貼り付け内容は保存しない。管理者の下書き（お知らせ・Q&A）は `aikatsu-encore-mychara-v1:ui:admin:*` に端末内だけで保存（バックアップに入らない）。
- ① お知らせ（notice）：`mode` = normal / maintenance / update / **feature**、`title` `message` `until`（datetime-local の文字列）`limits`（maintenance のとき止める機能：`ai` / `tryon` / `friendcard`）`updatedAt`。上部に `SiteNoticeBanner`。止めた機能はボタンを無効にして `LimitedNote` を出す（`isLimited(key)`）。アップデート予告は×で閉じられ、`updatedAt|title` が同じ間は再表示しない。
  - **✨ 新機能のお知らせ（`feature`。2026-12-15・ユーザーの指定「お知らせの内容を作る…に追加機能のお知らせもしたい」）**：見出し・お知らせ文に加えて、`items`（追加した機能。1行に1つ・8個まで・各60字）と `tab`（「✨ さっそく見てみる（〇〇）」で開く画面。`NOTICE_TABS` のどれか・空ならボタンなし）。日時の欄は「追加日」。バナーはミント×ラベンダーで、アップデート予告と同じく×で閉じられる（`dismissibleNotice`）。管理者メニューの「📝 いまの追加機能でひな形を入れる」は `FEATURE_TEMPLATE`（**新しい機能を出したら、ここも書きかえる**）。`items`・`tab` は `update` でも使える（`items` は「アップデートの内容」）。サーバー `api/_site.js` の `NOTICE_MODES`・`NOTICE_TABS` も同じものにそろえる（ずれると反映したときに消える）。テスト：`cdp_feature.js`（16項目）。`APP_RELEASE = 'v1.11.0'`。
  - **ボタン1つで反映（2026-12-02・ユーザーの指定。コピー＆差し替え＆再デプロイは廃止）**：管理者メニュー「📢 お知らせ」の上の `LiveNoticeBox` に、いまみんなに出ている状態と「🛠️ いますぐメンテナンスにする」／「✅ メンテナンスを終わる」。下で文面を作って「📢 この内容でみんなに反映」。どれも確認つき → `POST /api/inbox { action: 'site-set', notice? , faq? }`（送ったほうだけ書きかえ）→ Redis の `site:config`（期限なし）`{ notice, faq, updatedAt }`。
  - みんなのアプリ：`GET /api/site`（だれでも読める。Vercel の入口で `s-maxage=10, stale-while-revalidate=20`）を、起動時・アプリに戻ったとき（visibilitychange）・3分おきに読む。`applySiteConfig` が `ACTIVE_NOTICE` / `SITE_FAQ`（`let`）を書きかえて `mct-site-config` イベント → `App` が描き直す。前回の内容は `aikatsu-encore-mychara-v1:site` に覚えて、開いた瞬間から表示。`updatedAt` が今より古い返事は無視（入口の使い回しで反映直後に戻らないように）。
  - `index.html` の `SITE_CONFIG`（`SITE_CONFIG_START`〜`END`）は「初期の内容」。サーバーに未保存（`notice` / `faq` が null）・つながらない・claude.ai 版／ローカルのときだけ使う。
  - 旧「テスト表示URL（#notice=…）」は廃止。下書きのプレビューは管理者メニュー内だけ。
- ② お問い合わせ対応：このアプリのお問い合わせ書式を `parseInquiry` で読み、`inquiryHints`（キーワードと診断情報から原因の目安）→ `buildReply`（返信テンプレート、編集してコピー）。
- Q&A（`SITE_CONFIG.faq` = `[{q, a}]`）：設定タブの「📢 運営からの回答・よくある質問」に表示（お問い合わせ欄の上）。管理者メニューで編集・並べ替え → 「📢 この内容でみんなに反映」（`site-set` の `faq`）。初期の5件はこのアプリ自体の使い方（事実だけ）。
- ③ テストデータ：ID が `t_test_` / `u_test_` / `l_test_` の称号5・フレンド3と、公式パーツ13件の所持。テストで新たに所持にしたパーツは `…:admin:testOwned` に記録し、「テストデータだけ消す」でそれとテストIDのものだけを消す（もともとの記録・APIキーは残る）。

### 📨 お問い合わせの送信と 📥 受信箱（サーバー部分）
- 送信（`ContactSection` の「📨 送信する」）：`POST /api/contact` に `{ type, body, contact, diag, appBuild, website }`。ボタンは `CONTACT_API_ENABLED`（http(s) で開いていて claude.ai ではないとき）だけ出す。ローカルの index.html・claude.ai 版ではコピー／メールのみ。
- サーバーの守り（`api/contact.js`）：DB 未接続なら 503（画面は「準備中。コピーかメールで」）。本文必須・本文2000字／連絡先100字／診断1500字・JSON 8KB まで。`type` は4種類以外「その他」。ロボットよけの隠し欄 `website` に値があれば保存せず成功を返す。同じ送信元は1時間5件、全体で1日300件まで（429）。IP はそのまま保存せず、日ごとに変わる SHA-256 にして回数制限のキーにだけ使う。
- 保存形式（Upstash）：`inq:{id}` = JSON（`id, at, type, body, contact, diag, appBuild, read`、**180日で自動削除**）、`inq:ids` = 新しい順の ID リスト（最大500件）。
- 受信箱（`api/inbox.js` / 画面 `AdminInboxPanel`）：`POST /api/inbox { code, action: list|read|delete, id }`。**管理者コードをサーバーでも毎回確認**（`api/_lib.js` の `ADMIN_CODE_HASH` と照合）。まちがいが同じ送信元から1時間10回で 429。管理者メニューを開いたときに入れたコードはメモリにだけ持ち（保存しない）、受信箱の読み込みに使う。開いたものは既読にする。返信テンプレート（`inquiryHints` / `buildReply`）・メールで返信（連絡先がメールアドレスのとき）・削除。
- **管理者コードを変えるときは、`index.html` と `api/_lib.js` の2か所の `ADMIN_CODE_HASH` を同じ値にする**（ずれると受信箱が 401）。
- DB の接続：Vercel で `vercel integration add upstash/upstash-kv`（Upstash の規約への同意が必要なので**ユーザー本人が行う**）→ プロジェクト `mychara-techo` に接続すると環境変数 `KV_REST_API_URL` / `KV_REST_API_TOKEN` が入る → **再デプロイで有効**。`UPSTASH_REDIS_REST_URL` / `_TOKEN` でも動く。
- 利用規約は「送信したときだけサーバーに保存」と書き直し、`TERMS_VERSION = '2026-12-02-2'` に上げた（全員に再同意画面）。
- **DB 接続済み（2026-12-02）**：Upstash リソース `upstash-kv-green-cable` を `vercel integration resource connect upstash-kv-green-cable mychara-techo --yes` で接続（ユーザーがダッシュボードで作成した時点では、どのプロジェクトにもつながっていなかった）。環境変数を変えたら必ず再デプロイ。
- **🔔 新着の通知（`api/_notify.js`）**：お問い合わせを保存したあと `notifyNewInquiry`。通知先は Vercel の環境変数で決まる（未設定なら何もしない）。
  - **メール（ユーザーの希望でこれが本命）**：`RESEND_API_KEY` ＋ `NOTIFY_EMAIL`（＋任意 `NOTIFY_FROM`）。Resend（無料）の送信元 `onboarding@resend.dev` からは「Resend に登録したメールアドレス」にしか送れないので、`NOTIFY_EMAIL` はそのアドレスにする。設定はユーザーが Vercel の Environment Variables で行い、再デプロイで有効。
  - `DISCORD_WEBHOOK_URL`（任意）… Discord のチャンネルにも送りたいとき。
  - ntfy は**ユーザーの希望で廃止**（2026-12-02。アプリの追加インストールが不要な方法にしたい）。コードと環境変数 `NTFY_TOPIC` を削除済み。
  - Web Push は、iPhone ではホーム画面に追加したときしか届かないため見送り。
  - **通知には本文・連絡先・診断情報を入れない**（種類・受付番号・日時だけ）。外部の通知サービスに個人情報を渡さないため。
  - 通知は最大3.5秒で打ち切り、失敗しても受付は成功のまま。受信箱には通知先の「種類」だけを返し、「🔔 テスト通知を送る」（`action: 'notify-test'`、管理者コード必須）で確認できる。
- **📬 返信を相手に届ける（アプリ内）**：運営から相手へのメールの自動送信は、無料の範囲ではできない（Resend は独自ドメインなしだと自分あてにしか送れない）。そこで：
  - 送信時、サーバーが合言葉 `replyToken`（16バイト）を作って送り主にだけ返し、サーバーには `tokenHash = SHA-256("reply:" + token)` だけ保存。送り主の端末は `aikatsu-encore-mychara-v1:myInquiries` に `{ id, token, at, type, preview, status, reply, seen }` を保存（最大20件・バックアップには入らない）。
  - 管理者は受信箱で「📨 アプリ内で返信を送る」（`inbox` の `action: 'reply'`、管理者コード必須）→ `item.reply = { text, at }`。
  - 送り主のアプリは起動時に `POST /api/replies { items: [{id, token}] }` で確認（ハッシュが一致したものだけ返す。違う合言葉・削除済み・期限切れはすべて同じ `gone` で、存在をもらさない。1時間60回まで）。新しいお返事があれば上に「📬 お返事が届きました」バナー → 設定タブの「お問い合わせの履歴・運営からのお返事」（`MyInquiriesSection`）。
  - 連絡先がメールアドレスなら、受信箱の「✉️ メールで返信」（管理者自身のメールアプリ）でも返せる。
- テスト：Upstash を真似る小さなサーバーで関数をそのまま動かす（本物の DB にテストデータを入れない）。ブラウザでの通しテストは、index.html と /api/* を出すローカルサーバー＋テスト用の管理者コードで行う。

### お問い合わせ（設定タブ・`ContactSection`）
- サーバーなし。まとめた文章を「📋 内容をコピーする」か「✉️ メールアプリで送る」（`mailto:`）で送ってもらう。送信済みとは表示しない。
- **送り先の差し替え**：ファイル先頭の `CONTACT_EMAIL`（メールの宛先。空欄なら宛先なしでメールアプリが開く）と `CONTACT_FORM_URL`（Googleフォームなど。入れると「フォームを開く」ボタンが出る）。公開サイトなので、ユーザー本人の指示なしにメールアドレスを入れない。
- アプリを更新したら `APP_BUILD`（診断情報に出る版）も書きかえる。
- 簡易診断情報（`buildDiagnostics`）は**件数と設定の有無だけ**：アプリの版、利用場所、端末・ブラウザの種類（`deviceSummary`。UA文字列そのものは入れない）、画面サイズ、テーマ、言語、登録数、マイキャラ画像の有無、APIキーの「設定あり／未設定」とモデル名。**APIキー・名前・メモ・ひとこと・フレンド名・称号名・自作パーツ名・フレンドIDは入れない**。項目を足すときもこの方針を守る。
- 入力中の下書き（種類・内容・連絡先）は `aikatsu-encore-mychara-v1:ui:contact:*` に端末内だけで保存（バックアップには入らない）。

### 称号（アイドルプレート）
- **実在しない称号名を作って入れない**。公式に発表された内容（ユーザーがくれた一覧・PDF・画面写真など）だけを `OFFICIAL_TITLES` に入れる。
- **公式の称号 `OFFICIAL_TITLES`（2026-12-15〜・ユーザーがくれた2だんの発表内容）**：ID `tt1`〜`tt19`（`titlesOwned` のキーなので変えない。新しいものは末尾に続き番号）。`TT(no, name, kind, campaign, cond, pts?)`。にゅーたまごっち星 7（ポイント 50/200/600/900 ＋ とてもむずかしい★5 のアンコールステージ初回クリア3）・たまごっちフェス 7（同じ形）・2弾ハイスコアランキング 5（`kind: 'ranking'`、1位／2〜3位／4〜10位／11〜50位／51〜100位）。**1だんの称号（2026-12-15 追加・ユーザーがくれた1だんの発表内容）は `tt20`〜`tt31`**：`TT1(...)`（`dan: 1`）。はじまるよ♪アイカツ！アンコール 7（`hajimaru`。ポイント 50/200/600/900 ＋ とてもむずかしい★5 の初回クリア3。キャンペーンに `period: '2026/11/26〜1弾稼働終了まで'` も足した）・1弾ハイスコアランキング 5（`RANK1`、2026/10/8〜）。ID の通し番号は追加した順なので、2だん（tt1〜19）のあとに1だんが続く。
- 称号タブにも弾のしぼりこみ（`titles:dan`。公式の称号のある弾が2つ以上のときだけ出す）。自分で登録した称号は弾がないので「ぜんぶの弾」のときだけ出る。検索は「1だん」でも当たる。`check-parts.js` は称号の弾（イベントの弾と同じか）と、前の版の称号の名前・種類・弾・条件・イベント・ポイントが変わっていないかも確かめる。テスト：`cdp_t1.js`（17項目）。`APP_RELEASE = 'v1.10.0'`。
- 自分で登録する称号もいままでどおり（ID `t_xxxx`）。一覧は `allTitles(state)` ＝公式＋自分の（数・フレンドに渡す称号・シェア・診断・バックアップのプレビューもこれで数える）。公式の称号は名前・条件を変えられず、メモだけ（`titleMemos: {ttN: メモ}`）。カードに「公式・2だん」。
- 種類 `kind` は `TITLE_KINDS`（level / event / stage / stamp / **ranking** / other）。入手条件の文から `guessTitleKind` で推定し（「ランキング」「〇位」→ ranking）、フォームで変更できる。
- **自分で入れていたものが公式に入ったとき**（`mergeOfficialDupes`、`sanitizeState` の最後）：同じ名前（`norm`）の自分の称号・キャラ・ポーズは消して公式のほうにまとめる。所持・解放・メモ・代表の称号（`featuredTitleId`）は引きつぐ。公式と同じ名前は、自分では登録できない（スキップ）。
- イベントの報酬：称号・ポーズにも `campaign` と `pts` がある。イベントタブのカード（`CampaignCard` の `extras`）に🎖️・💃で出て、タップ・「ぜんぶ所持済みにする」で所持にできる。パーツタブの「レベル・ポイントからまとめて登録」のイベントポイント（`PointInput`）も、パーツ・称号・ポーズをいっしょに所持にする。
- 一括登録（`parseTitleLines`）：1行1件「称号名, 入手条件, メモ」。区切りはカンマ・全角カンマ・`|`・タブ。行頭の ✓ ✔ ○ ◯ ● ☑ * は所持済みの印。同じ名前（`norm` で比較）は登録済み・入力内の重複ともにスキップ。

### 💃 ポーズ（アンコールアピール）（2026-12-15・ユーザーの指定「ポーズ（アンコールアピール）の欄も追加して」）
- 公式 `POSES`：ID `ap1`〜（`posesOwned` のキー。変えない）。`AP(no, name, campaign, pts)`。いまは2だんのイベント報酬4つ（パラダイスターン 300pt・パラダイスハッピー 750pt＝にゅーたまごっち星／ごっちジャンプ 300pt・ごっちラブ 750pt＝たまごっちフェス）。1だんのポーズは未入手（作らない）。
- 自分で追加もできる（`customPoses`、ID `apc_xxxx`、名前40字・条件120字）。公式と同じ名前は追加できない。
- 画面：はじめは称号タブの上の切りかえ（`TitlesTab`）だったが、2026-12-18 に「とうろく」タブをなくして、**ポーズは独立したタブ**（`poses`）にした。`PosesView`・`PoseCard`・`AddPoseForm`。
- 記録本体に入る（バックアップ・アカウントにも入る）。`hasAnyRecord` はポーズだけでも「記録あり」。フレンドコードには入れていない。利用規約は変えていない。
- `APP_RELEASE = 'v1.9.0'`。テスト：`cdp_v19.js`（19項目：自分で入れていたキャラ・称号のまとめ／キャラ・称号・ポーズの画面／ポイント報酬／イベントのカード／フレンドに渡す数／バックアップの形）。`check-parts.js` は称号・ポーズ・キャラも確かめる。

### 保存データ（localStorage）
- 本体：`aikatsu-encore-mychara-v1`（JSON）
  ```
  { version, owned:{partId:true}, events:{campaignId:true}, customEvents:[{id,kind,name,desc,rewardIds,createdAt}],
    customParts:[{id,name,cat,method,campaign?,cond}], chars:{charId:{unlocked,rank,freq,memo}},
    customChars:[{id,name,kana,series,cond,color}],
    titles:[{id,name,kind,cond,memo}], titlesOwned:{titleId:true}, titleMemos:{ttN:メモ},
    posesOwned:{poseId:true}, customPoses:[{id:'apc_xxxx',name,cond}],
    profile:{name,image,memo,greeting,featuredTitleId,friendId,cardCrop,cardQuality,share,cardPub:{fid,token,sig,at}|null},
    friends:[{id,name,greeting,image,partsCount,partsTotal,titleCount,featuredTitle,titles,charsUnlocked,bits,codeAt,addedAt,local,note,customImage,hidden,sid,srvAt}],
    updatedAt }
  ```
- `titles` / `titlesOwned` は後から追加した項目。古いバックアップには無いので、`sanitizeState` で空配列／空オブジェクトになる（`version` は上げていない）。
- UIの記憶（選択中タブ・フィルター・テーマ等）：`aikatsu-encore-mychara-v1:ui:*`
- 🎨 テーマカラー：`aikatsu-encore-mychara-v1:colors` = `{ unlocked: [id], current: id }`（記録本体・バックアップとは別。リセット・復元でも消えない。`wipeAllAppData` では消える）
- ☁️ アカウント：`aikatsu-encore-mychara-v1:account`（ログイン中のユーザー名・合言葉 token・最後に合わせた更新日時 `at`・中身の目印 `sig`・`has`・`expired`）と `…:account:before`（切りかえる前の端末の記録）。どちらも**バックアップに入らない**。
- Gemini APIキー：`aikatsu-encore-mychara-gemini-key`、使うモデル：`aikatsu-encore-mychara-gemini-model` … **APIキーはバックアップJSONに絶対に含めない**。旧版のAnthropicキー（`aikatsu-encore-mychara-apikey`）は起動時に削除している。
- 読み込み時は必ず `sanitizeState` を通す（壊れたデータやバックアップの貼り付けミスで落ちないように）。
- 保存形式を変える場合は `version` を上げ、`sanitizeState` で旧形式から移行する。
- キャラの `unlocked` が未設定のときは `initial: true`（いちご・あおい）を解放済みとして扱う。

## 🚫 公式画像は公開版に入れない（2026-12-07・ユーザーの指定）
- 権利者（バンダイナムコピクチャーズ）は「個人への利用許諾は行わない」「個別の作品の審査・判断・回答もしない」と案内している。許可も確認も得られないので、**許可なしで使ってよい範囲だけで公開する**とユーザーが決めた。
- **公開版（Vercel・GitHub の index.html）**：公式のパーツ画像・キャラ画像を入れない。パーツはオリジナルのSVGアイコン（`PartIcon`。下の「🎨」）、キャラは名前の1文字目の丸。文字の情報（パーツ名・入手条件・キャラ名など）と、利用者が自分で選んだスクショだけを扱う。設定タブ「ℹ️ このアプリについて」の「画像は利用者ご自身が端末に保存・作成した画像のみ」と一致させること。
- index.html には目印のコメント `<!-- EXTRA_ASSETS -->` と `window.PART_IMAGES = window.PART_IMAGES || {}; window.CHAR_IMAGES = … || {};` だけを置く。**画像のデータ（base64）を index.html に戻さない。** コミット前に `git grep -c "data:image/webp;base64" -- index.html index.src.html` が 0 であることを確かめる。
- **自分用のローカル版**：`node private/build-personal.js` → デスクトップに `マイキャラパーツ手帳_自分用.html`（目印 `<!-- EXTRA_ASSETS -->` の位置に `private/official-images.html` を差し込み、タイトルに「（自分用）」）。ダブルクリックで開く。**公開・共有・SNS投稿はしない**（私的使用の範囲）。index.src.html を変えたら `node build.js` → `node private/build-personal.js` の順で作り直す（自分用も変換ずみの index.html から作る）。保存データは公開版と別（移すときはバックアップの復元）。file:// で開くのでお問い合わせ送信・フレンドIDなどサーバーの機能は出ない。
- 画像があるかどうかでコードが分かれるところ（`partImg(id)` が空なら名前を使う）：
  - 試着ルームのパーツ選び：画像の有無に関係なく公式パーツ（`/^p\d+$/`）を出す。
  - API試着（`buildTryOnPrompt` / `callGeminiImage`）：画像がないパーツは参考画像を送らず、名前（"the style/color named …"）で伝える。
  - Geminiアプリ用（`buildTryOnSheet` / `buildManualPrompt`）：見本の枠にカテゴリのアイコン＋名前、指示文は「見本1の『…』という名前の色にしてください」。
  - 試着の注意書き「送るのは…」も画像の有無で文言を切り替える。
- 新しい弾のパーツ画像を切り出したら、`private/official-images.html` の `PART_IMAGES` に足す（index.html には入れない）。
- 紹介動画・SNS用の画像にも公式画像を入れない（デスクトップの紹介動画は公開版の画面で作り直し済み）。

## ⚠️ 権利まわりの表示（2026-12-07・ユーザーの指定。利用規約は変えずに対応）
- 上部の作品名は「アイカツ！アンコール 非公式ファンツール」（`.logo-sub`。アプリ・同意画面・ロック画面の3か所）。公式と誤認される見せ方にしない。
- 画像を作る機能（API試着の結果の下・Geminiアプリ用の手順 `GeminiSteps` の最後＝試着と2ショット）に `AI_IMAGE_NOTE`「※作成した画像は個人で楽しむ範囲でご利用ください。SNSへの投稿はお控えください」。
- 画像を送る機能（🪪 名刺の作成・💬 文字のコード）に `SHARE_IMAGE_NOTE`「※SNS等に載せる際は各ゲームのガイドラインをご確認ください」。表示は `UseNote`（`.use-note`）。
- キャラの解放条件・キャンペーンの説明は、公式の言い回し（「〜するとあそべるよ！」など）を写さず、「条件：〜」「入手：〜」の客観的な書き方にする。新しく足すときも同じ。
- 2026-12-07 にユーザーの依頼で利用規約もいまの動きに合わせて改定した（`TERMS_VERSION = '2026-12-07-1'`、全員に再同意画面）：1.「公式の画像・音声・文章は使っていない／扱う画像は利用者が選んだ画像だけ」、3. フレンドIDは文字の項目だけ（マイキャラ画像は保存しない）・メール再設定の段落を削除、5.「AIを使う機能はない（提供終了）・再開するときは規約を改定してから」、6. フレンドIDは画像なし＋「ゲーム画面を含む画像をSNSに載せるときは権利者のガイドラインに従う」。
- 自分用のローカル版も同じ規約の文面（「公式の画像は使っていない」）のまま。私的使用の版なので実害はないが、公開・共有はしない。

## 🚫 AI機能は止めている（2026-12-07・ユーザーの指定「AIをNGにして」）
- `AI_FEATURES_ENABLED = false`（index.html の先頭）。スクショのAI読み取り（パーツタブのまとめて登録の中）・試着ルーム（パーツタブ）・フレンドとの2ショット・設定タブ「🤖 AIの使用」・フレンドタブの「🤖 AIでの使用」スイッチ・AI OK/NG の表示・ローカルフレンドの「本人からOK」チェックを出さない。フレンドに渡す `ai: 1` も付けない。
- **コード（`AIScan`・`TryOnRoom`・`DuoTryOn`・同意のしくみ・下の説明）は消さずに残している**。`true` に戻せば元どおり出る。そのときは、よくある質問の初期値（AI読み取り・試着の2件を外した）・使い方ガイドのステップ2・meta の説明文・OGP画像（`ogp-source.html` の「試着」）も戻すか見直す。
- 利用規約5.は `2026-12-07-1` で「AIを使う機能はありません」に書きかえた。**AI機能を戻すときは、5.を元の内容（同意・フレンドのAI NG・Gemini への直接送信・無料枠の扱い）に戻して `TERMS_VERSION` を上げる**（元の文面は git の de59d9b の index.html にある）。
- 管理者メニューのメンテナンスで止める機能（`ai` / `tryon`）の選択肢や、お問い合わせのヒントはそのまま。

## 🤖 AIの使用への同意（2026-12-04・ユーザーの指定「AIに読み込まれたくない人もいるから」）
- **AIを使う機能は、本人が同意したときだけ使える**：スクショのAI読み取り（`AIScan`。claude.ai 版の Claude も含む）・試着ルーム（API・Geminiアプリ用の両方）・フレンドとの2ショット。同意していないと、その場所に `AiConsentGate`（説明＋「🤖 AIの使用に同意して使う」）だけを出す。**初期値は「同意しない」**（前から使っていた人も、一度同意し直す）。
- 保存：`profile.ai = { agreed, at, friendOk }`（バックアップに入る）。`sanitizeState` で、同意していなければ `friendOk` は必ず false。
- 設定タブ「🤖 AIの使用」（`AiSettings`）で同意／取り消し、「フレンドが、わたしの画像をAIで使うのを許可する」（`friendOk`）。フレンドタブの公開設定の下にも同じ `friendOk` のスイッチ。
- **フレンドへの伝わり方**：`agreed && friendOk` のときだけ、フレンドコード・名刺QR・フレンドID の meta に `ai: 1`（`myCardInfo` → 3つの meta 作成と `api/card.js` の `cleanMeta`）。受け取り側は `friendFromMeta` で `aiOk = (ai === 1)`。**`ai` が無い（古いコード・許可していない）ときは NG 扱い**。
- 2ショット（`DuoTryOn`）：自分の同意がない → ゲート／フレンドが `aiOk` でない → 「🚫 このフレンドは、AIでの使用を許可していません」で作れない。ローカルフレンドは、利用者が「本人から、AIで使ってよいとOKをもらった」とチェックしたときだけ（✏️ メモでも変更・取り消しできる）。
- 表示：`FriendCardView` の `ai` で「🤖 AIでの使用OK／🚫 AIでの使用NG」、フレンド一覧にも「🤖AI OK／🚫AI NG」。
- 利用規約5.に追記して `TERMS_VERSION = '2026-12-04-1'`。

## ℹ️ このアプリについて・📖 かんたん使い方ガイド（2026-12-04）
- 設定タブの一番下（データをリセットの下、管理者メニュー入口 `AdminArea` の上）に `AboutSection`：アプリ名と `APP_RELEASE`（利用者向けの版。いまは `v1.0.0`。`APP_BUILD` は診断用の日付の版で別物）、非公式・権利の表記、パーツデータの出典、「📖 かんたん使い方ガイドを見る」ボタン。
- 制作者欄は `CREATOR_X_URL`（例 `'https://x.com/xxxx'`）が空のあいだは出さない。入れると `target="_blank" rel="noopener noreferrer"` のリンクで出る。
- `GuideModal`（2026-12-18〜 7ステップ・`GUIDE_STEPS`。上の「🧭 メニューの整理」）：「次へ ＞」「＜ 戻る」「はじめる！」、右上の×・Esc・外側タップで閉じる。**はじめて利用規約に同意した直後に1回だけ**（`Root` の `firstGuide`：同意の記録が無かった人だけ。規約の改定で同意し直した人には出さない）。保存はしない（再読み込みでは出ない）。
- このとき利用規約の文面は変えていない（`TERMS_VERSION` もそのまま）。

## AI読み取り（画像 → パーツ検出）

2つの経路があり、`AIScan` コンポーネントが自動で切り替える：

1. **claude.ai モード**：アーティファクトとして claude.ai 上で開かれ、`window.claude.use('sample')` が使え、`limits().images` があるとき。`sample.json(prompt, { images, signal, cache:false })` を使う（APIキー不要、閲覧者のClaude利用枠を使う）。アーティファクトとして公開する場合は `capabilities: { sample: { images: true } }` の宣言が必要。
2. **Gemini APIモード**：それ以外（ローカルで開いたとき、自分でホスティングしたとき）。ユーザーが Google AI Studio で取得した無料の Gemini APIキー（`AIza...`）で、ブラウザから直接 `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` を呼ぶ（`callGemini`）。
   - **APIキーの形式はチェックしない**（ユーザーの指定）。空欄でなければ前後の空白だけ取って保存し、そのまま送る。「AIza で始まるか」などの警告は出さない。キーが原因のエラー（401 / `UNAUTHENTICATED` / `API_KEY_*` / "API key not valid" など）のときだけ、APIからのメッセージをそのまま表示する（`geminiErrorMessage`）。
   - ヘッダー：`x-goog-api-key`（キーをURLのクエリに入れない）。CORSは `file://`（Origin: null）からも許可されている。
   - 本文：`contents[0].parts` に画像（`inlineData: {mimeType, data}`、最大4枚）＋プロンプトのテキスト。`generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }`。
   - 応答：`candidates[0].content.parts` のうち `thought: true` 以外のテキストをつなげて `parseJsonLoose`。`promptFeedback.blockReason` / `finishReason: 'SAFETY'` は解析不可として扱う。
   - モデル：既定は `gemini-3.1-flash-lite`（無料枠で画像対応・2026年5月から安定版）。候補は `GEMINI_MODELS`。無料枠の回数制限やモデル名はよく変わるため、画面の「その他」で任意のモデル名を入力できる。404 はモデル廃止・改名、429 は無料枠の上限として日本語で案内する。
   - 画像は送信前にキャンバスで長辺1568pxのJPEGに縮小している（`fileToBase64Jpeg`）。
   - claude.ai のアーティファクトでは外部ホストへの `fetch` が遮断されるため、Gemini は使えない。そこでは 1. の claude.ai モードになる。

共通の流れ：`buildPrompt`（パーツ一覧を ID 付きで渡し、JSONだけを返すよう指示）→ `parseJsonLoose` → `buildReview`。`buildReview` は、AIが読み取ったタイプレベルやイベントポイントからも報酬パーツを推定する → `ReviewList` でユーザーが確認・修正 → 一括で所持済みにする。**AIの結果を確認なしで直接保存しない。**

## 🧭 メニューの整理（2026-12-18・ユーザーの指定。先輩に操作してもらったときの意見から。v1.12.0）
- **下のメニュー（`TABS`・7つ）**：パーツ／イベント／アイドル（id `chars`）／称号／ポーズ（id `poses`）／フレンド／設定。「とうろく」タブはなくした（保存されていた `ui:tab = "register"` はパーツタブで開く）。ナビのボタンには `data-tab`。
- **パーツタブ**：
  - 検索はカンマ・読点・改行で区切ると、どれかに当たるパーツをまとめて出す（`parsePartQuery`）。「2-1」「2だん1」はその弾の番号にぴったり（前は「2-10」も当たっていた）、数字だけ（「12」「No.12」）は1だんからの通し番号、ほかは文字。2つ以上のときは「〇つのことばのどれかに…」と、見つからなかったことばを出す。まとめて所持にするときは、検索してから「表示中をぜんぶ所持」。
  - 「パーツ名でまとめて登録」はなくした（ユーザーの指定）。
  - タイプレベル・イベントポイント（とAI読み取り）は、上の `Fold`「レベル・ポイントからまとめて登録」の中（はじめはたたんである）。
  - 一覧の上に「👆 パーツをタップすると「所持済み ✓」…」（`.tap-hint`）。
- **所持を外すときの確認（`askUnown` → `UnownDialog`）**：パーツ・称号・ポーズの `togglePart` / `toggleTitle` / `togglePose` が、所持済みのものを外すときだけ「所持を外しますか？」（やめる／外す・「次からは確認しない」）。所持にするときは確認しない。まとめての操作（表示中をぜんぶ解除など）は前からの `ConfirmButton`。設定は `…:ui:unown-ask`（"0" で確認しない。端末の中だけ）、設定タブ「見た目・表示」の `UnownSetting` でもどせる。
- **称号とポーズは別々のタブ**（`TitlesTab` の切りかえは削除）。
- **「キャラ」→「アイドル」**：タブ名・見出し・「解放アイドル」（フレンドカード・シェアの画像・いまの記録など）。利用規約の文面（「解放キャラ数」）は変えていない（変えると全員に同意画面が出るため）。診断情報もそのまま。
- **わたしのマイキャラはフレンドタブのいちばん上**（`Fold id="my-profile"`。名前も画像もないときは開いた状態ではじまる。たたむと見出しに名前）。ほかの画面からは `requestGoto('myProfile')`（`MyProfileGoto` がスクロール）。
- **たたんだ項目 `Fold`**：見出しのボタン＋中身。開いているかは `ui:fold:{id}` に覚える。**中身は閉じても消さずに `hidden` で隠すだけ**（入力中の内容や復旧コードの画面が消えないように）。`gotos` に入れたキーが `requestGoto` されたら自分を開く（`GOTO_AT` のたのんだ時刻を見る。中身の `useGoto` が消費しても開けるように）。
- **設定タブ**：「いまの記録」の下に5つの `Fold`：💾 記録の保存・機種変更（アカウント・バックアップ・復元・画像取りこみ。バックアップの催促は見出しのバッジ、`gotos: account`）／🎨 見た目・表示（表示モード・所持を外すときの確認・おすすめ・テーマカラー、`gotos: colorTheme`）／🔐 ロック・プライバシー（AI・アプリロック・規約・集計）／📮 お問い合わせ・よくある質問（`gotos: contactReview, myInquiries`）／🧹 データをリセット。「このアプリについて」と管理者メニューの入り口はたたまない。
- **📖 使い方ガイド（`GuideModal`、7ステップ）**：①画面の明るさ（ライト／ダーク／自動。押すとすぐ変わる）→ ②〜⑦ 下のメニューのアイコンを光らせて（`.tour-hole`。まわりを暗くする）、上にふきだし。称号とポーズは2つまとめて光らせる。説明中はうしろにその画面を出し、**ガイドが画面を切りかえたときだけ**、閉じたら開く前の画面にもどす（共有リンクからフレンド追加に来た人をフレンドタブから動かさないため）。はじめて同意した人に1回（前と同じ）＋設定のボタン。
- **前から使っている人へのお知らせ**：上に「✨ メニューを見やすくしました」（`menu-note`、`ui:menu2-note`。とじる／使い方ガイドを見る）。はじめての人には出さない。
- お知らせの「さっそく見てみる」の画面 `NOTICE_TABS` は `parts / events / chars / titles / poses / friends / backup`（サーバー `api/_site.js` には前の `register` も残し、アプリがパーツタブに読みかえる）。`FEATURE_TEMPLATE` はこの変更を入れた8項目（tab は parts）。
- 利用規約は変えていない。テスト：`cdp_ux.js`（38項目）。ほかのテスト（t1・v19・dan2・mile・feature）も新しい画面に合わせて直した。

## 🗂️ タブの中のまとまりもたためる（2026-12-22・ユーザーの指定。v1.13.0）
- 部品：`GroupFold`（`Fold` のすぐ下）・`FoldTools`（「▼ すべて開く／▲ すべて閉じる」）・`foldSetAll(ids, open)`・`useFoldAuto(sig)`・`danOpen(dan)`。見た目は `Fold` と同じクラス（`.fold.fold-g`、見出しのボタン・▼▲・Enter／スペース・`aria-expanded`／`aria-controls`）に、右の数のバッジ `.fold-meta`（ぜんぶそろうと `.done`）。中身は `Fold` と同じく、閉じても消さずに `hidden`。
- まとまり（新しい弾を上に。**はじめは、いちばん新しい弾と「自分で追加」だけ開く**＝`danOpen`）：
  - パーツ：弾 × カテゴリ（`parts:{弾}:{cat}`、自分で追加は `parts:custom`）。見出しは「2だん・かみがた」と所持数 `2/11`。
  - イベント：区分（期間限定イベント／スタンプの見出しはそのまま）× 弾（`ev:event:{弾}`・`ev:stamp:{弾}`・`…:custom`）、見出しに「参加 1/5」。「イベント・スタンプを追加」も `ev:add`（はじめは閉じる）。
  - アイドル：弾ごと（`chars:{弾}`・`chars:custom`、「解放 2/11」）＋「アイドルを追加」`chars:add`（はじめは閉じる）。
  - 称号：弾 × イベント（ランキングは「〇弾ハイスコアランキング」で1つ）＋「自分で登録した称号」（`titles:{弾}:{campaign か kind}`・`titles:custom`）。
  - ポーズ：もらえるイベントごと＋自分で追加（`poses:{campaign}`・`poses:custom`）。数が少ないので、はじめからぜんぶ開く。
- **検索・しぼりこみ**：開いてから検索・しぼりこみ（パーツはカテゴリ・弾・所持・入手方法、称号は所持・種類・弾、アイドルは解放、ポーズは所持）を変えると、ヒットしたまとまりだけ出して開く（ヒットしないまとまりは出さない）。そのあいだに閉じてもよいが覚えない。やめると覚えている開閉にもどる。前回のしぼりこみのまま開いたときは、覚えている開閉のまま（いつも開いてしまわないように）。
- 開閉は `aikatsu-encore-mychara-v1:ui:fold:{id}`（端末の中だけ。記録本体・バックアップ・アカウント・フレンドのコード・共有リンク・GA には入らない）。「すべて開く／閉じる」は、いま出ていないまとまりの覚えている開閉も書きかえる。
- 「表示中をぜんぶ所持／解除」は前と同じく、閉じたまとまりもふくめた表示中のぜんぶ。設定タブの `Fold` は変えていない。フレンドタブは変えていない。
- 利用規約は変えていない。`FEATURE_TEMPLATE` の1行を「設定タブに加えて、パーツ・イベント・アイドル・称号・ポーズも…たためるように」に。テスト：`cdp_fold.js`（37項目）。**ほかのテストで、閉じたまとまりの中を `innerText` で調べると空になる**（`hidden` のため）。そのときは `textContent` を使うか、先に「すべて開く」を押す。

## 📈 タイプレベルから所持にする（2026-12-22・ユーザーの指定「消えてしまったレベルの機能を復活させて」。v1.13.0）
- 機能は消えていなかった（v1.12.0 でパーツタブのたたんだ項目「レベル・ポイントからまとめて登録」の中に入り、はじめは閉じていたので見つけにくかった）。「マイキャラのレベル」という別の機能は前からない（ゲームのタイプレベル＝キュート・クール・セクシー・ポップのこと）。
- いまはパーツタブのいちばん上の `Fold id="parts-level"`「📈 タイプレベルから所持にする」（**はじめは開いている**。新しい id なので、前に閉じていた人にも1回は開いて出る。閉じたら覚える）。その下の `parts-bulk` は「🎁 イベントポイントからまとめて登録」（はじめは閉じる）。
- `LevelInput`：4タイプの入力（`label for="lv-{type}"`・−／＋ボタン・0〜99にそろえる）、「つぎ：Lv25「…」」、プレビュー（「✨ 新しく所持になる N件」のチップ＋「✓ もう所持済み M件（そのまま）」はたたむ）、ボタン → 確認（`.lv-confirm`「N件を所持済みにします。所持済みのパーツはそのままです」やめる／所持にする）→ `actions.setOwned(新しい分, true)`。**true にするだけで、所持を外すことはない**。所持にしたあとに「パーツ一覧で見る」、プレビューに「対象のN件をパーツ一覧で見る」（`showParts`：番号でぴったり検索＝1だんは通し番号・2だん以降は「2-5」、しぼりこみを外す → まとまりが自動で開く）。
- 入れたレベルは `ui:reg:levels`（端末の中だけ。前と同じ）。テスト：`cdp_level.js`（24項目）。`cdp_ux`・`cdp_fold` の期待値も合わせた。

## UI・デザインの方針

- 文言は日本語。ひらがな多め・やわらかい口調（「〜してね」）で統一する。
- 色は `:root` のCSS変数（トークン）で管理。ダークモードは `prefers-color-scheme` と `data-theme`（自動／ライト／ダーク切替）の両方に同じ値を定義する。新しい色はトークンとして追加する。
- スマホ優先。下部固定ナビ、本文の左右余白16px、ページ全体の横スクロールは出さない（横に流すのは `.scroll-x` のチップ列だけ）。
- `window.confirm` / `alert` は使わない（iframe内でブロックされることがある）。削除などの確認は `ConfirmButton`（2段階ボタン）を使う。
- 通知は `notify(msg)`（トースト）を使う。
- 公開版のパーツはオリジナルのSVGアイコン（`PartIcon`）、キャラは名前の1文字目。公式の画像・ロゴは公開版・SNS用の画像・動画に入れない（自分用のローカル版だけ公式画像つき）。

## 出典

- パーツ：「もらえるマイキャラパーツいちらん」アイカツ！アンコール1だん・2だん（PDF）
- キャラクター・解放条件：https://dcd.aikatsu.com/encore/idol/

## 🙈 公開しているものに「前に公式画像を使っていた」ことを書かない（2026-12-07・ユーザーの指定）
- 公開版の index.html（だれでもソースを見られる）のコメント・利用規約の改定履歴・画面の文言に、公式画像・PDFからの切り出し・自分用版・権利の対応の経緯を書かない。コメントは「パーツの画像（任意）」のような中立の書き方にする。目印は `<!-- EXTRA_ASSETS -->`。
- 経緯はこの CLAUDE.md（公開しない）にだけ書く。
- 前の版が残っている場所：Vercel の古いデプロイ（Vercel のログインが必要＝本人しか見られない）、GitHub の履歴（2026-12-10 から公開リポジトリ。ユーザーの判断でそのまま）、claude.ai のアーティファクトの版の履歴（非公開）。

## 🌱 「新しく作ったアプリ」に見せる（2026-12-07・ユーザーの指定「後悔してたアカウント消したから、あたかも新しく作りました感出して」）
- 公開しているもの（index.html・サイト）には、前の版・改定の経緯がわかることを書かない。利用規約の「制定日」は `2026年12月7日 制定` の1行だけ（`TERMS_VERSION = '2026-12-07-1'` はそのまま＝同意し直しは出ない）。次に規約を変えるときは、この下に「改定」の行を足していく。
- 規約5.は「AIを使う機能はありません／追加するときは改定してから」（「提供を終了」「以前に設定した」は書かない）。
- コメントも「旧版」「ユーザーの指定で止めた」などの経緯を書かず、「いまは出さない」のような書き方にする。
- OGP 画像は `ogp-card2.png`（2026-12-15〜）と、前の `ogp-card.png`（すでに投稿されたカード用）だけ（`ogp.png`・`ogp-v2.png`・`ogp-v3.png` は削除）。
- 前の版が残っている場所（本人しか見られない）：GitHub の履歴、Vercel の古いデプロイ、claude.ai のアーティファクト。経緯はこの CLAUDE.md にだけ書く。

## ☁️ アカウント（ログイン・任意）（2026-12-07・ユーザーの指定「ログイン機能追加して、今まで使ってくれている人のデータを守って」）
- ユーザーの決定：**ユーザー名＋パスワード**（メールは独自ドメインなしの無料では送れないので使わない）／**預けるのは文字の記録だけ（画像は預けない）**／**ログインは任意**（ログインしなくても今までどおり）。
- サーバー `api/account.js`：`register / login / pull / stamp / snap / push / logout / passwd / newrec / recover / delete`。
  - ユーザー名は半角英小文字・数字・`_` の3〜20文字（NFKC＋小文字にそろえる）、パスワード8〜64文字。パスワードは scrypt（N=16384）、復旧コード（16文字・`XXXX-XXXX-XXXX-XXXX`）とログインの token（32バイト）は SHA-256 だけ保存。
  - Redis：`acct:{u}`（ハッシュ類・`gen`）、`acctd:{u}` = `{at, data}`、`accts:{u}` = 1日1回の控え（書きかえる前の記録。20時間あけて取りなおす）、`sess:{sha256(token)}` = `u|gen`（180日）、`acct:ids`（数。上限 `ACCT_MAX = 2000`、いっぱいのときは期限切れを外して数え直す）。アカウントは**使われないまま約13か月で自動削除**（使うたびに延びる）。
  - パスワード変更・復旧で `gen` を上げる → ほかの端末のログインは無効（401）。
  - 記録は150KBまで、`data:image/` が入っていたら拒否。push は `base`（前に読んだ `at`）がちがうと 409（ほかの端末が先に更新）。
  - 回数制限：作成は同じ送信元1日5件、パスワードのまちがいは送信元1時間30回・アカウントごと1時間10回、復旧コードのまちがいは10回／5回、push は1時間600回。
  - **管理者メニューからアカウントの中身は見られない／さわれない**（一般ユーザーの個人データに干渉しない方針）。
- アプリ `useCloudSync`（App）＋ `AccountSection`（設定タブ「いまの記録」の下）＋ `SyncChoice`（どちらの記録を使うか）。`ACCOUNT_ENABLED = CONTACT_API_ENABLED`（claude.ai 版・ローカルの index.html では出ない）。
  - 預ける形 `cloudData`：`profile.image` と `friends[].image` を空にする（`customImage` も false）。`cloudSig` は `sanitizeState` で形をそろえて画像と `updatedAt` を除いたハッシュ。
  - 読みこむ形 `mergeFromCloud`：画像はこの端末のもの（同じフレンドIDの画像・マイキャラ画像）を残す。
- **データを守るための決まり（変えないこと）**：
  1. アカウントを作ると、いまの端末の記録をそのまま最初の記録として預ける（`register` の `data`）。
  2. ログインしたとき：アカウントが空→端末の記録を預ける／端末が空→アカウントの記録を入れる／同じ→そのまま／ログインし直しでアカウントがその後変わっていない→端末の変更を預ける／**両方にちがう記録→ `SyncChoice` で本人がえらぶ**（えらぶまで、どちらも上書きしない。「ログインをやめる」も可）。
  3. アカウントの記録に切りかえるときは、端末の記録を `…:account:before` に残す（入らなければ画像なしで）。設定タブの「↩️ この記録に戻す」で戻せる。
  4. 端末の記録が空になったとき（リセットなど）は、アカウントを自動で空にしない（`empty` の確認）。
  5. ほかの端末の更新：起動時・アプリに戻ったとき（15秒あけて）・オンラインに戻ったときに `stamp` で確認。端末が変わっていなければ自動で読みこみ、両方変わっていたら `conflict` で本人がえらぶ（「あとで」でバナー）。
  6. ログアウト・アカウント削除・期限切れでも、端末の記録はそのまま残す。
- パスワードを忘れたら復旧コードで再設定（作成時と再設定時に1回だけ表示 `RecoveryCodeBox`、保存したチェックが入るまで閉じられない）。ログイン中は「復旧コードを作り直す」もできる。両方なくしたら運営も戻せない（規約に書いてある）。
- 利用規約 3.（アカウントの段落3つ）・4.（アカウントも保証しない・画像は入らない）・7.（他人のアカウントに無断でログインしない）を改定、`TERMS_VERSION = '2026-12-07-2'`、「制定日・改定日」に `2026年12月7日 改定（アカウント機能の追加）`。`APP_RELEASE = 'v1.1.0'`。
- 診断情報には「アカウント：ログイン中／なし」だけ（ユーザー名は入れない）。
- テスト：`local_server5.js`（Upstash もどき。SET の NX に対応）＋ API の通しテスト（28項目）と、ブラウザで A 今までの利用者が作成／B 自動で預ける／C 新しい端末／D ちがう記録の端末（えらぶ・元に戻す）／E リセット／F ほかの端末の更新・両方の変更／G 期限切れ を確認。

## 📣 SNSでシェア（2026-12-08・ユーザーの指定「SNSに投稿できるようにして」）
- ヘッダーのコンプリート数の行の「📣 シェア」→ `ShareModal`。`shareStats`（ヘッダーと同じ `parts` で数える）・`buildShareText`（投稿文。書きかえ可）・`buildShareCard`（canvas で 1200×675 の PNG）。
- カード画像は**オリジナルのデザインだけ**（パステルの背景・リング・カテゴリのバー・称号/キャラ/イベントの数・「非公式ファンツール」・URL）。**マイキャラ画像・ゲームの画像・絵文字は入れない**（キラキラ・ハートは図形で描く）。フォントは M PLUS Rounded 1c を `document.fonts.load` で待つ（最大2.5秒）。
- 送り方：対応端末は「📱 画像つきでシェア」（Web Share で画像＋文章）／「Xでポスト」（`https://x.com/intent/post?text=`、文章だけ）／「LINEで送る」（`https://line.me/R/share?text=`）／「画像を保存」／「文章をコピー」。アプリからは何も送らない（利用者が投稿するだけ）ので、利用規約は変えていない。
- オプション：マイキャラ名を入れる（名前があるときの初期値ON）・称号・キャラ・イベントの数。投稿文のURLは行の最後に置く（後ろに全角の文字をつなげない）。ハッシュタグは `#マイキャラパーツ手帳 #アイカツアンコール`。
- 画面の共通部分は `SnsShareDialog`（プレビュー・オプション・投稿文・各ボタン）、画像の作り直しは `useShareImage`、カードの土台（背景・キラキラ・パネル・「非公式ファンツール」）は `shareCanvasBase()`。フレンドぼしゅう（下）も同じ部品を使う。モーダルのクラスは `.sns-box`（フレンドタブの `.share-box` と名前がぶつかっていたので分けた）。
- `loadShareFonts(text)` には**カードに書く文字を渡す**（日本語のフォントは文字のまとまりごとに読みこまれるので、名前などが別のフォントで出ないように）。

## 📣 SNSでフレンドぼしゅう（2026-12-11・ユーザーの指定「フレンド機能SNSで拡散できるようにしたい」）
- フレンドIDを発行したあと、`FriendIdBox` の「📣 SNSでフレンドぼしゅうする」→ `FriendShareModal`。投稿文 `buildFriendShareText`、画像 `buildFriendShareCard`（1200×675 PNG）。リンクは `friendShareLink(fid)` = `APP_URL#fid=…`（もともとある「リンクから開くとフレンド追加の確認」をそのまま使う）。
- カードに入れるのは、**フレンドIDで見られる文字の情報だけ**：マイキャラ名・フレンドID・ひとこと・代表の称号と数（公開設定で OFF の項目は入れられない＝チェックが押せない）・QR（リンク。オプション）。**マイキャラ画像・ゲームの画像は入れない**。QR は `makeCardQr` で canvas に直接描く（600px に縮めても jsQR で読めることを確認）。
- 画面の上に注意：SNSに載せると見た人はだれでも登録できる／やめたいときはフレンドIDを削除（登録済みの人の画面には内容が残る）。
- 利用規約は変えていない（3. に「フレンドIDを知っている人なら誰でも見られる」と書いてあり、投稿するのは利用者）。
- 受け取った側：フレンドIDで**新しく**追加したら、`AddFriendPanel` に「お返しに、あなたのフレンドIDも送ってあげよう」（`.fid-back`）→ 自分の `.fid-box` へスクロール。
- X などのカード（OGP）は `#` 以降がサーバーに届かないので、どのIDでも同じ `ogp-card.png`。人ごとのカードにするにはサーバー関数で OGP を作る必要がある（いまはしない）。
- `APP_RELEASE = 'v1.3.0'`。テスト：`cdp_fsns.js`（発行→ぼしゅう画面→文章・Xのリンク→オプション→非公開設定→別の端末がリンクから同意→追加→お返しの案内）。

## 🖼️ バックアップから画像だけ取りこむ（2026-12-11・第11回レポートの「次週の垂直スライス」として実装）
- 設定タブの復元カードの下 `ImageImport`。バックアップファイルを `inspectBackup` で検証 → `planImageImport(いまの記録, バックアップ)` → 確認 → `actions.importImages` → `applyImageImport`。
- **記録の中身は変えない**：入れるのは `profile.image` と、**いまのフレンド一覧にいる同じIDの人**の `image`（`customImage` はバックアップの値）だけ。いない人は追加しない（数だけ表示）。
- 初期値：画像がないところにだけ入れる。いまの画像とちがうときは「置きかえる」にチェック（初期OFF）＋2段階の確認。
- 端末の中だけ。アカウントの `cloudSig` は画像を見ないので、取りこんでもサーバーへの送信は起きない（テストで確認）。利用規約は変えていない。
- `APP_BUILD = '2026.12.11'`・`APP_RELEASE = 'v1.2.0'`。

## 💡 ときどき出す「おすすめ」（2026-12-11・ユーザーの指定「広告みたいに、何度か使うとSNSでパーツ公開・レビュー・フレンド名刺の拡散をすすめる表示をたまに」）
- `PromoCard`（App の下、ナビの上に浮かぶカード）。種類は `PROMOS`：`share`（📣 パーツをSNSで → `ShareModal`）・`friend`（🪪 SNSでフレンドぼしゅう → フレンドタブ。IDがあれば `FriendShareModal`、なければ発行の案内）・`review`（💌 感想 → 設定タブのお問い合わせ、種類「💌 感想・レビュー」）。
- 出す条件：開いた回数（`countPromoOpen`。同じタブの再読み込みは `sessionStorage` で数えない）が3回以上、前に出してから3回以上開いて2日以上たった、開いて5秒後、ガイド・シェア画面・リンクからの追加・記録えらびの最中でない。1回に1つ、出した回数が少ないものから。押したもの（`done`）は share/friend 30日・review 60日出さない。「このおすすめは、もう表示しない」（`never`）。設定タブ「表示モード」の `PromoSetting` で全部OFF（ONに戻すと never もリセット）。
- 保存は `aikatsu-encore-mychara-v1:ui:promo`（端末の中だけ・バックアップに入らない）。表示した・押した「数」だけは 📊 利用状況の集計（下）に入る。
- **「レビューを書いたら機能が解放される」形にはしていない**：書いたかどうか確かめられないうえ、見返りつきのレビューが公開の場に出ると広告の表示（ステマ規制）の問題になるので、「届いた声をもとに機能を追加していく」というお願いにした。お問い合わせの種類に「感想・レビュー」を足した（`CONTACT_TYPES` と `api/contact.js` の `TYPES` の両方）。
- 画面をまたぐ移動は `requestGoto(key)` / `useGoto(key, fn)`（行き先の画面がまだ無くても、表示されたときに受けとる）。
- 管理者メニュー「🧪 テスト」の「💡 おすすめ表示のテスト」で、その場で表示・記録のリセット。
- `APP_RELEASE = 'v1.4.0'`。テスト：`cdp_promo.js`（22項目）。テスト用のサーバーはフレンドIDの発行が1日5枚までなので、何度も回すときはサーバーを起動し直す。
- **📈 節目のおすすめ（2026-12-11・ユーザーの指定「マイキャラパーツやフレンドが増えたらシェアをすすめる広告みたいなのを」）**：`PROMOS` の `trigger: 'mile'` の2つ（ときどき出す順番 `pickPromo` には入らない）。
  - `mparts`（📣 → `ShareModal`）：所持パーツが5個ごと（5・10・15…）／カテゴリがコンプリート／ぜんぶそろった。`mfriends`（💖 → フレンドぼしゅう。公開サイトのときだけ）：フレンドが 1・3・5・10・20・30・50・100人（`FRIEND_MILES`）。
  - `mileNow`（いまの節目）・`mileMerge`（記録は下がらない＝外してつけ直しても同じ節目では出ない）・`mileHit`（こえた節目。ぜんぶ＞カテゴリ＞数の順）。記録は `promo.mile`。はじめて開いたときは、いまを基準として覚えるだけ（前から使っている人に急に出ない）。
  - 数が変わって1.5秒後に判定。**どのおすすめでも、出してから12時間（`MILE_GAP_MS`）は出さない**（そのときは節目を進めずに、次に数が変わったとき出す）。ガイド・シェア画面などの最中も出さない。OFF・「もう表示しない」なら節目だけ進める。
  - 押すと `doneAs`（share / friend）も「押した」にするので、ときどき出すほうのシェア／フレンドぼしゅうも30日休む。
  - 集計のイベント `promo_show_mparts` などを `api/_stat.js` の `EVENTS` と `STAT_GROUPS` に追加。`APP_RELEASE = 'v1.6.0'`。テスト：`cdp_mile.js`（13項目）。
- 2026-12-11 に「シェアやお問い合わせで機能の解放はない（ステマ規制の心配）」と説明したあと、ユーザーが **予告しない「お礼」としてテーマカラーを解放する** 形を指定した（下の「🎨 テーマカラー」）。**おすすめカードには色の解放を書かない**（見返りの予告にしない）。

## 🎨 テーマカラー（着せ替え）（2026-12-11・ユーザーの指定。v1.7.0）
- 6色：🎀 ラブリーピンク（はじめから）／🩵 ドリーミーブルー（アカウントにログイン・作成）／☘️ パステルミント（フレンドが1人以上）／💜 ミスティックラベンダー（シェア：`SnsShareDialog` の「画像つきでシェア」成功・「Xでポスト」「LINEで送る」を押した）／🍋 ハニーレモン（お問い合わせの送信が成功）／🌟 ロイヤルゴールド（所持パーツ `COLOR_PARTS_GOAL = 10` 個以上）。
- しくみ：`THEME_COLORS`（色ごとに light / dark の CSS 変数）→ 起動時に `<style id="mct-colors">` を作る。`:root[data-color="…"]`（ピンクは属性なし）で `--pink`（アクセント）・`--pink2`・`--pink-deep`・`--pink-soft`・`--bg`・`--bg2`・`--surface2`・`--border`・`--text`・`--muted`・`--hero-a/b`・`--dot`・`--glow` を書きかえる。ダークは `[data-theme="dark"]` と prefers-color-scheme の両方に別の値。**新しい色を足すときは、ライトとダークで同じ変数をぜんぶ書く**（片方だけだと、ダークにライトの値が残る）。ボタンの白い文字とのコントラストは、もとのピンク（2.8）以上にした。シェア用カードなど canvas の画像はピンクのまま。
- 解放：`unlockColors(ids, {silent, reason})` → `mct-color-unlock` → App のキューで `ColorThanksModal` を1つずつ（「🎨 いまこの色に変える」「設定で見る」→ `requestGoto('colorTheme')`「閉じる」）。ガイド・記録えらび・リンクからの追加・**復旧コードの画面（`useColorHold`）** の間は待つ。シェア画面の上には重ねて出す（Esc はお礼だけ閉じる）。お礼が出ている間はおすすめカードを出さない。
- ログイン・フレンド・パーツは App の effect で判定。**この機能がはじめて動くとき（色の記録がない）は、もう満たしている色をそっと解放**してトーストだけ（お礼の画面は出さない）。
- 設定タブ「🎨 テーマカラー（着せ替え）」（`ColorThemeSetting`。「表示モード」の見出しは 🌗 に変えた）：集めた数、3列の丸い見本。まだの色は 🔒・「？？？」、タップでヒント。シェアとお問い合わせのヒントは「アプリを応援すると、感謝のお礼に解放されるかも…？（シェア・お問い合わせ）」（ユーザー指定の文面。「必ずもらえる」とは書かない）。
- アカウント：`cloudData` に `colors`（使える色の id）を入れる。**`cloudSig` には入らない**（sanitizeState で落ちる）ので、色のちがいで「どちらの記録を使う？」は出ない。色だけ変わったときも預けるため、`acct.csig`（`colorsSig()`）を別に持つ。pull したら `mergeCloudColors` でそっと足す（えらんでいる色は端末ごと）。
- 管理者メニュー「🧪 テスト」の「🎨 テーマカラーのテスト」：全色解放・ピンクだけに戻す・お礼の画面だけ表示。
- 利用規約は変えていない（端末の中の表示の設定と、アカウントの「文字の記録」の一部）。`APP_RELEASE = 'v1.7.0'`。テスト：`cdp_color.js`（24項目）・`cdp_color_up.js`（アップデート前の達成分：4項目）。テストのコマンドは `npm run check` ではなく `node build.js` ＋ ヘッドレス Edge のテスト（npm は使っていない）。

## 📊 利用状況の集計（アクセスログ）（2026-12-11・ユーザーの指定「アクセスログ集計できるようにして」）
- Vercel Analytics ではなく、自前の `api/stat.js` ＋ Upstash（追加の設定・費用なし、管理者メニューで見られる）。
- **保存するのは日ごとの「数」だけ**：`stat:d:{YYYYMMDD 日本時間}`（HASH。`pv`・`new`・`ref:{direct|x|line|search|sns|site}`・`via:{fid|f}`・`dev:{ios|android|pc|other}`・`ev:{名前}`）と `stat:u:{日}`（HyperLogLog。人数を数えるだけで値は取り出せない）。どちらも約400日（`STAT_TTL`）で自動で消える。URL・フレンドID・IPアドレス・UA・記録の中身は保存しない。
- 人数（訪問者）：`visitorHash` = SHA-256(`mct-uv:{日}:{IP}:{DBの秘密}`) を PFADD。日ごとに変わるので「のべ人数」（同じ人が2日来たら2人）。
- アプリ：`countStatOpen(isNew, hash)`（App を開いたとき1回。同じタブの再読み込みは sessionStorage で数えない。**利用規約に同意したあと**だけ。`isNew` は `firstGuide`＝同意の記録が無かった人）。来たところは `statRef`（document.referrer のホスト名を種類に分けるだけ。LINE の中のブラウザは UA で判断）、端末は `statDev`。
- 機能の数 `statEvent`：`share`（ShareModal）・`fsns`（FriendShareModal）・`fadd`（フレンドIDで新しく追加）・`promo_show_*`／`promo_go_*`（おすすめ）。足すときは `api/_stat.js` の `EVENTS` と管理画面の `STAT_GROUPS` にも足す。
- やめる：設定タブ「📊 利用状況の集計に協力する」（`StatSetting`。`…:ui:stat-off` = "1" で何も送らない。初期は協力する）。管理者メニューの「この端末の利用も数える」も同じスイッチ（自分の利用を数えたくないとき）。
- 回数制限：同じ送信元から1時間60回（こえた分は数えずに ok）。
- 管理者メニュー「📊 アクセス」（`AdminStatsPanel`、`inbox` の `action: 'stats'`, `days` 1〜120）：期間 7/30/90日、数字のタイル（今日の訪問者・のべ訪問者・開いた回数・はじめての人）、日ごとの棒グラフ（訪問者／開いた回数／はじめて を切りかえ。ホバー・タップで日ごとの数、いちばん多い日だけ数字）、表で見る、来たところ・フレンドのリンク・端末・機能の横棒。棒の色はトークン `--chart-bar`（ライト #e5388a／ダーク #f05aa0。dataviz の検証スクリプトで確認）。
- `APP_RELEASE = 'v1.5.0'`。利用規約3.に段落を追加して `TERMS_VERSION = '2026-12-11-1'`、「制定日・改定日」に `2026年12月11日 改定（利用状況の集計の追加）`（全員に同意画面がもう一度出る）。
- テスト：`local_server6.js`（Upstash もどきに HINCRBY・HGETALL・PFADD・PFCOUNT、`/__stat` で中身を見る、`/__seed` で45日分のサンプル）＋ `cdp_stat.js`（19項目：同意前は送らない・はじめて・再読み込み・シェア・X＋フレンドIDのリンク・検索・OFF・規約・管理画面）。ブラウザのテストでは https→http で referrer が消えるので http の referrer を使い、`#` だけ変える移動はページが読み直されないので about:blank をはさむ。

## 🎬 紹介動画（2026-12-11 作り直し・ユーザーの指定「紹介動画作成して」）
- デスクトップの `マイキャラパーツ手帳_紹介動画_2026-12-11.mp4`（1080×1920・30fps・46.6秒・H.264＋AAC・約10MB。12月7日の版 `マイキャラパーツ手帳_紹介動画.mp4` も同じ場所に残してある）。
- 流れ：タイトル「マイキャラパーツ手帳」（0〜3.2秒）→ **🛡️ 著作権について（タイトルのすぐあとの5秒。ユーザーの指定「著作権を守っていることを冒頭に」→「マイキャラパーツ手帳の次に」）**：「著作権に配慮して作っています」＋ 公式の画像・ロゴ・音楽は使っていない／パーツはオリジナルのアイコン／BGMもオリジナル曲／作品名・キャラクター名などの権利は各権利者に帰属 ＋ 非公式ファンツール。**「許可を得ている」「著作権を完全に守っている」とは書かない**（事実だけ）。→ 所持パーツ → まとめて登録 → イベント → キャラ → 📣 SNSでシェア → 🆔 フレンドぼしゅう → 💖 くらべる → ☁️ アカウント → おわり（URL・「無料／スマホでOK／ログインは任意」・非公式の注意書き）。
- 作り方：公開版の画面をテスト用サーバー（Upstash もどき）で開き、ヘッドレス Edge（390×844・4倍）で場面ごとに撮る → 字幕・タイトル・おわりは HTML を透明PNGにする → Python（Pillow＋imageio-ffmpeg）でスマホの枠に入れてスクロールさせて合成。BGM は数値合成のオリジナル曲（場面がえの4秒ごとにキラキラ）。
- **見本のデータ**：マイキャラ名「ぷりん」、フレンド「もこ・ねこまる・りぼん」（作った名前）。**称号は入れない**（実在しない称号名を見せない）。マイキャラ画像・ゲームの画像・公式画像は入れない。おわりの注意書きは利用規約と同じ「ゲームの公式・権利者とは一切関係ありません」（会社名は書かない）。

## 🎬 アップデート紹介動画（2026-12-15・ユーザーの指定「アップデートした内容をまとめた紹介動画を作成して」）
- デスクトップの `マイキャラパーツ手帳_アップデート紹介動画_2026-12-15.mp4`（1080×1920・30fps・46.6秒・約10MB）。作り方・時間割・BGM は上の「🎬 紹介動画」と同じ（タイトル3.2秒 → 著作権について5秒 → 8場面×4秒 → おわり）。著作権のカードの文面も同じ。
- タイトル：「✨ アップデート情報 ✨」「アイカツ！アンコール 2だんに対応しました♪」＋ パーツ48個・称号・ポーズ・アイドル7人・着せ替え。おわり：「✨ 2だん対応でアップデート ✨」＋ **2だん対応の OGP 画像（`ogp-card2.png`、幅960px・白いふち）**（ユーザーの指定「紹介動画にも2だん対応のOGP画像を入れて」）＋「2だん対応・無料・スマホでOK」・URL・非公式の注意書き。
- 場面：① 2だんのパーツ48個（「2だん」でしぼりこみ）② 2だんのイベント（にゅーたまごっち星のカード：開催期間・称号とポーズの報酬）③ イベントポイント 750pt でまとめて登録 ④ 公式の称号 ⑤ ポーズの欄 ⑥ 2だんのアイドル（みやび〜）⑦ テーマカラー（ドリーミーブルーの色えらび）⑧ パステルミント＋ダークモードのパーツ画面。
- 見本のデータ：マイキャラ名「ぷりん」、称号は公式のものだけ、フレンドなし。**テーマカラーは「シェアすると色がもらえる」のような言い方をしない**（字幕は「テーマカラーで着せ替え／集めた色はずっと使える♪」）。🆕 の絵文字はフォントで四角になるので ✨ にした。
- **テーマカラーの集め方つきの版（2026-12-15・ユーザーの指定「これに追加して何をしたらテーマカラーが追加されるのかを紹介した動画を作って」）**：デスクトップの `マイキャラパーツ手帳_アップデート紹介動画_テーマカラー_2026-12-15.mp4`（62.6秒・約14MB。上の46.6秒の版はそのまま残してある）。8場面のあとに ⑨ お礼の画面（パーツ10個 → ロイヤルゴールド）⑩ 設定タブの 🔒 とヒント、そのあと全画面のカード「🎨 テーマカラーの集め方」（7.7秒）→ おわり。場面は1だんの称号を足したあとの画面で撮り直した（④の字幕は「1だん・2だんの称号31種」）。
  - カードの書き方：ピンク＝はじめから／ブルー＝アカウントにログイン／ミント＝フレンドを登録／ゴールド＝パーツを10個。**ラベンダー・レモンは、アプリの中のヒントと同じ「アプリを応援すると、お礼に届くかも…？（シェア・お問い合わせ）」**にした（「シェアすると必ずもらえる」とは書かない）。色の見本は絵文字ではなく、アプリと同じ3色のグラデーションの丸。
  - 作業用の Python（Pillow・numpy・imageio-ffmpeg）は一時フォルダの掃除で壊れることがある。そのときは venv を作り直して pip で入れ直す。

## 🎬 メニュー整理のアップデート紹介動画（2026-12-18・ユーザーの指定「それの動画作って」＝v1.12.0 の新機能のお知らせの内容）
- デスクトップの `マイキャラパーツ手帳_アップデート紹介動画_メニュー整理_2026-12-18.mp4`（1080×1920・30fps・54.6秒・約12MB）。作り方・BGM・著作権のカードは上の「🎬 紹介動画」と同じ（タイトル3.2秒 → 著作権について5秒 → 10場面×4秒 → おわり）。テーマカラーの集め方のカードは入れていない。
- タイトル：「✨ アップデート情報 ✨」「メニューを見やすくしました♪」＋ メニュー7つに・まとめて検索・外すとき確認・たためる設定・新しいガイド。おわり：「✨ もっと使いやすくなりました ✨」＋ `ogp-card2.png`・URL・非公式の注意書き。
- 場面：① 前から使っている人へのお知らせ＋7つのメニュー ② 「ボブ, ピンク」のカンマ区切り検索 ③ 「所持を外しますか？」 ④ 「レベル・ポイントからまとめて登録」を開いたところ ⑤ ポーズのタブ（称号と別々）⑥ 「アイドル」タブ ⑦ フレンドタブの「わたしのマイキャラ」 ⑧ 設定タブのたためる項目 ⑨ 使い方ガイドの明るさえらび ⑩ アイコンを光らせる説明（称号・ポーズ）。
- 見本のデータ：マイキャラ名「ぷりん」、称号は公式のものだけ、フレンドなし。画面の撮影は 390×844 の4倍。場面①②⑦⑧は大事なところが流れないように、撮った画像の上のほうだけを使った（スクロールの範囲をせまく）。
- **短い版（X 向け・2026-12-18・ユーザーの指定「30秒くらいの短い版も」）**：デスクトップの `マイキャラパーツ手帳_アップデート紹介動画_メニュー整理_短い版_2026-12-18.mp4`（30.9秒・約7.7MB）。タイトル2.5秒 → 著作権について4秒 → 5場面×4秒（①メニュー ②カンマ区切り検索 ③所持を外す確認 ⑧設定のたためる項目 ⑩アイコンを光らせるガイド。⑩の字幕は「📖 新しい使い方ガイド／アイコンが光って、どこに何があるかわかる」）→ おわり4秒。BGM は同じ曲を短くしたもの（4秒＝2小節ごとの場面がえはそのまま）。

## 📈 Google アナリティクス（2026-12-18・ユーザーの指定「Googleアナリティクスを使ってアクセス解析して」）
- **2026-12-18 にユーザーが作った測定ID `G-D7TD3DXC28` を入れて公開した（動いている）**。規約は `2026-12-18-1` になり、全員に同意画面がもう一度出た。
- **測定ID（`G-…`）を `GA_MEASUREMENT_ID`（index.src.html の `CONTACT_API_ENABLED` のすぐ下）に入れると動く**。空のあいだは何もしない。測定IDはユーザー本人の Google アカウントで作る（Claude は作れない）。測定IDはページのソースに出るもので、秘密ではない（公開リポジトリに書いてよい）。
- 読みこむのは `GA_HOSTS`（`mychara-techo.vercel.app`）で開いたときだけ（ローカル・テスト用サーバー・claude.ai 版・自分用の版では送らない。テストは `window.__mctGaTest = true` で許可）。**利用規約に同意したあと**（App が表示されてから）`startGA()`。
- 「📊 利用状況の集計に協力する」（`stat-off`）と同じスイッチ：OFF の端末は読みこまない。OFF にしたら `ga-disable-ID = true`＋ `_ga` の Cookie を消す、ON に戻すとその場で読みこむ。
- 送るもの：タブを開くたびの `page_view`（`page_location` は `https://mychara-techo.vercel.app/{タブのid}`、`page_title` はタブの名前）、`statEvent` の機能のイベント（`mct_share`・`mct_fsns`・`mct_fadd`・`mct_promo_*`）。`send_page_view: false`・`allow_google_signals: false`・`allow_ad_personalization_signals: false`、consent は広告まわり denied。**`page_location`・`page_referrer` に `#` 以降を入れない**（`#f=MCT1.…` のフレンドコードには名前・ひとことが入っているため）。
- **GA の管理画面で「拡張計測機能」の「ブラウザの履歴イベントに基づくページの変更」を OFF にする**（ON だと、共有リンクを開いたときの `#fid=…` / `#f=MCT1.…` を含む URL が自動で送られるおそれがある）。ユーザーが OFF にしたと確認済み（2026-12-18）。データ保持は14か月をすすめた。
- 利用規約：`GA_ID_SET` のときだけ 3. に Google アナリティクスの段落と「2026年12月18日 改定（Google アナリティクスの追加）」が入り、`TERMS_VERSION` が `2026-12-18-1` になる（全員に同意画面がもう一度出る）。空のあいだは `2026-12-11-1` のまま。
- 自前の集計（`api/stat.js`・管理者メニュー「📊 アクセス」）はそのまま並行して動く。
- テスト：`cdp_ga.js`（18項目。仮の測定ID `G-TEST1234` を入れたコピーで、Google への通信は CDP の Fetch で横取りして空の返事を返す＝実際には送らない）。
