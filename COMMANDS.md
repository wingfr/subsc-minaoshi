# UKaSU（サブスク見直し） よく使うコマンド

すべて `c:\dev\subsc-minaoshi` で実行する。iPhone のアプリ（iOS のみ）。サーバーは持たない（料金表は GitHub Pages の JSON 1 つ）。

## はじめて（1回だけ）

```bash
# 依存を入れる
npm install

# .env を作る（中身は下の「.env に入れるもの」）
cp .env.example .env

# Expo にログインして、このアプリを EAS につなぐ（app.json に projectId が入る）
npx eas-cli@latest login
npx eas-cli@latest init

# 開発ビルドを作って iPhone に入れる（できたら QR コードから入れる）
npx eas-cli@latest build --profile development --platform ios
```

`.env` が空のままでも動く（料金表は同梱の `assets/prices.json`、課金画面は「今は購入できません」になる）。

---

## 開発中

```bash
# 開発サーバーを起動（dev client で開く）
npx expo start --dev-client

# キャッシュを消して起動（動きがおかしいとき・.env を書きかえたとき）
npx expo start --dev-client --clear

# 別ネットワークの端末から繋ぐとき
npx expo start --dev-client --tunnel
```

起動中のキー操作: `r` リロード / `j` デバッガを開く / `?` ヘルプ

**画面を手早く確かめる**（設定のタブのいちばん下、紫の点線の枠「開発用」。`__DEV__` のときだけ出る）

- 「サンプルを入れる」：Spotify・YouTube（App Store 払い）・Netflix・プライム（年払い）・ChatGPT（日付未設定）・U-NEXT（無料体験中）の 6 件が入る。見直しの案・年払い・無料体験・日付未設定がまざる組み合わせ
- 「プレミアムのふり」：鍵のかかった案・ほかの案・家族の目安が見られる
- 「全部消して最初から」：登録・答え・設定が消えて、はじめての画面に戻る

**見直しの答えを変えて試す**：見直しのタブの「あなたについて」（学生か・家族と住んでいるか・プライム会員か）。変えると上の金額がその場で変わる。

`.env` の値は起動時に読みこまれるので、書きかえたら `--clear` で起動し直す。

---

## 出す前の確認

```bash
# 浮く額と引き落とし日の計算（48 項目）。同梱と docs/ の料金表が同じかも見る
npm test

# 型チェック
npm run typecheck

# lint
npm run lint

# 依存と設定の診断
npx expo-doctor

# iOS 向けにまとめてみる（import の間違い・文法エラーを見つける）
npx expo export --platform ios --output-dir dist
```

`tools/sim-savings.ts` は本物の料金表（`assets/prices.json`）と、アプリが保存するのと同じ形の登録で試す。
最後に `48 ok / 0 ng` と出れば OK。料金表や `src/lib/savings.ts`・`billing.ts`・`pricing.ts` を変えたら必ず流す。

---

## 料金表を直す

1. 公式ページで値段を確かめる
2. `assets/prices.json` を直す（金額・`checkedAt`（確認日）・いちばん上の `updatedAt`）
3. 同じ中身を `docs/prices.json` にも写す

```bash
cp assets/prices.json docs/prices.json
npm test
```

4. コミットして push する → GitHub Pages に出て、アプリは次に開いたとき（1 日 1 回ほど）新しい料金表を使う

```bash
git add assets/prices.json docs/prices.json
git commit -m "料金表を更新（Spotify など）"
git push
```

- **`updatedAt` を直した日にする**。アプリは「同梱と同じか新しい日付の料金表」だけを使うので、同梱より古い日付だと使われない
- 値段が変わったサブスクを登録している人には、ホームに金色のお知らせが出る（プレミアムなら通知も）
- 同梱（`assets/`）の方は、次のアプリのアップデートで入る

**新しいサービスを足すとき**：`services` に 1 つ足す。`id` は英小文字とハイフン。
音楽は `"swapGroup": "music"`（乗り換えとかぶりの相手になる）、学生プランは `"requires": "univ"`、
機能の少ないプラン（音楽なし・1 台だけ）は `"tier": "lite"`（乗り換え先に出さない）。足したら `npm test`。

---

## 週 1 回の料金チェック

GitHub Actions（`.github/workflows/check-prices.yml`）が毎週月曜 9 時に動く。
公式ページの「円・¥・$」の付いた数字を前回（`tools/price-snapshot.json`）と比べて、変わったら Issue を作る。

```bash
# 手元で同じことをする（changes.md に結果。前回の控えも新しくなる）
npm run check-prices

# GitHub で今すぐ動かす
gh workflow run check-prices.yml

# 動いた結果を見る
gh run list --workflow check-prices.yml
gh issue list
```

- Issue が来たら、公式ページで確かめて「料金表を直す」の手順で直し、Issue を閉じる
- 「自動では取りにいかないページ」「自動で取れなかったページ」は月 1 回、手で見る
- 自動で取りにいかないサービスは、料金表のそのサービスに `"check": "manual"` と理由 `"checkNote"` を書く（利用規約でロボット禁止の Amazon、robots.txt で禁止の Disney+・Hulu、取得を断る Adobe・Canva、JavaScript で描く YouTube・Twitch・ChatGPT など）
- robots.txt で禁止されているページは、書き忘れていてもチェックが自分で見分けて取りにいかない（`tools/robots.mjs`）
- 新しいサービスを足すときは、そのサイトの利用規約で自動の取得が禁止されていないかも見る
- 数字が変わっても値段とは限らない（キャンペーンの金額など）。料金表は人が確かめてから直す

---

## GitHub と Pages（はじめて・1回だけ）

```bash
git init
git add .
git commit -m "はじめのコミット"

# GitHub にリポジトリを作って push（無料で Pages を使うなら public）
gh repo create subsc-minaoshi --public --source . --push

# Pages を main ブランチの docs フォルダで公開
gh api -X POST repos/{owner}/subsc-minaoshi/pages -f "source[branch]=main" -f "source[path]=/docs"

# 公開された URL を見る（1〜2 分かかる）
gh api repos/{owner}/subsc-minaoshi/pages --jq .html_url
```

`{owner}` は自分の GitHub のユーザー名。公開されたら、`<URL>prices.json` をブラウザで開いて JSON が出るか確かめ、`.env` に入れる。

```
EXPO_PUBLIC_PRICES_URL=https://<ユーザー名>.github.io/subsc-minaoshi/prices.json
```

- public にすると、コードも料金表も誰でも見られる。`.env` は `.gitignore` に入っているので上がらない
- private のままで Pages を使うには GitHub の有料プランが要る。そのときは料金表だけ別の public リポジトリに置くか、Cloudflare Pages に移す
- Actions が控え（`tools/price-snapshot.json`）を push するので、リポジトリの Settings → Actions → General → Workflow permissions が「Read and write」になっているか見る

---

## .env に入れるもの

```
EXPO_PUBLIC_PRICES_URL=https://<ユーザー名>.github.io/subsc-minaoshi/prices.json
EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxxxxxxx
EXPO_PUBLIC_TERMS_URL=https://.../terms.html
EXPO_PUBLIC_PRIVACY_URL=https://.../privacy.html
# 「値段が違う」報告の窓口（どちらか一方でよい。フォームが優先）
EXPO_PUBLIC_REPORT_FORM_URL=https://forms.gle/...
EXPO_PUBLIC_REPORT_EMAIL=
```

preview / production のビルドでは、`.env` は EAS のサーバーに送られないので、同じものを EAS にも登録する。

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_PRICES_URL --value https://... --environment preview --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value appl_xxxxxxxx --environment preview --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_TERMS_URL --value https://... --environment preview --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_PRIVACY_URL --value https://... --environment preview --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_REPORT_FORM_URL --value https://... --environment preview --environment production --visibility plaintext

# 登録したものを見る
npx eas-cli@latest env:list --environment production
```

---

## 課金（RevenueCat・App Store Connect）

ログインが無いので、RevenueCat は匿名 ID のまま使う。機種変更のときは「購入を復元」で戻る。

### はじめて（1回だけ）

1. **App Store Connect** → このアプリ（バンドル ID `com.erukusu.subscminaoshi`）→ サブスクリプション
   - サブスクリプショングループを作る（例：UKaSU プレミアム）
   - 商品を 2 つ、同じレベルで作る
     - 月額：¥300（製品 ID の例 `ukasu_premium_monthly`）
     - 年額：¥2,400（製品 ID の例 `ukasu_premium_yearly`）。**導入オファー：7日間の無料トライアル**（年額だけ）
2. **RevenueCat** で **このアプリ専用の新しいプロジェクト** を作る（Hakobi・ふたりルールのプロジェクトに入れない）
   - App Store のアプリを追加（バンドル ID、アプリ内課金キー .p8）
   - Products：上の 2 つを取りこむ
   - Entitlements：`ukasu_premium` を作り、2 つの商品を付ける
   - Offerings：`default` を 1 つ（Current）。パッケージの種類は **Monthly と Annual**（アプリはこの 2 つの種類で探す）
3. 公開 API キー（`appl_` で始まる）を `.env` と EAS に入れる。**秘密キー（sk_）は入れない**
4. 利用規約・プライバシーポリシーの URL を入れる（課金画面と設定に出る。審査で見られる）

### 試す

- **本物の購入（サンドボックス）**：iPhone の「設定 → App Store → サンドボックスアカウント」にテスト用の Apple ID を入れて、開発ビルドで買う。年額は約 1 時間で期限切れになる
- **見え方だけ**：設定の開発用「プレミアムのふり」
- 購入したら、見直しのタブの鍵が外れ、設定の上に「プレミアムを使っています」と次の更新日が出るか見る

---

## 通知

### 引き落としの前日

スマホの中で予約する通知（サーバー・プッシュの鍵は要らない）。設定 →「引き落としの前日」をオン、時刻は 8・12・20・22 時から選ぶ。

- 近い順に 60 件まで予約し、登録や設定を変えるたびに予約し直す（同じ日の分は 1 つの通知にまとめる）
- **試すとき**：引き落とし日を「明日」にしたサブスクを登録し、時刻を選んで、その時刻まで待つ（今日の 20 時なら 20 時に届く）。
  選んだ時刻がもう過ぎていると、その日の分は予約されない（次の回から届く）
- 通知を押すと、そのサブスクのくわしい画面が開く
- 届かないとき：iPhone の設定 → 通知 → このアプリ がオンか

### 値上げのお知らせ（プレミアム）

裏の処理（`src/lib/background.ts`、expo-background-task）が 1 日 1 回ほど料金表を取り直し、登録しているサブスクの値段が変わっていたら通知する。
iPhone が動かす時刻を決めるので、すぐには来ない。アプリを開いたときのホームの金色のお知らせは、無料でも出る。

- `EXPO_PUBLIC_PRICES_URL` が空だと、裏の処理は何もしない
- 開発ビルドで確かめるときは、Pages の `prices.json` の値段と `updatedAt` を変えて push → アプリを開き直すとホームにお知らせが出る

---

## バックアップ

設定 →「バックアップを書き出す」で JSON ファイルを共有シートから保存（「ファイル」アプリ・AirDrop など）。
「バックアップを読み込む」でファイルを選ぶと、今の登録と入れかわる。機種変更の前に書き出すよう、サポートページでも案内する。

---

## ビルド

```bash
# 開発ビルド（dev client。ネイティブの追加時に作り直す）
npx eas-cli@latest build --profile development --platform ios

# 実機配布用（本番と同じ動作を確認したいとき）
npx eas-cli@latest build --profile preview --platform ios

# 本番ビルド（App Store 提出用）
npx eas-cli@latest build --profile production --platform ios
```

**ビルドが必要になるのは:**
- ネイティブを含むライブラリを追加/削除したとき
- `app.json` のネイティブ設定（アイコン・スプラッシュ・プラグイン・名前）を変えたとき

JS だけの変更なら**リロードで反映される**（ビルド不要）。料金表の更新は、アプリの更新もいらない（Pages に push するだけ）。

---

## 提出（App Store Connect へ）

```bash
# いつもはこれ：本番ビルドを作って、できたらそのまま App Store Connect へ送る
npx eas-cli@latest build --profile production --platform ios --auto-submit

# ビルドはもうできていて、送るだけのとき
npx eas-cli@latest submit --profile production --platform ios --latest
```

1. EAS が App Store Connect へアップロードする（ビルド 15〜30 分 ＋ アップロード数分）
2. TestFlight にビルドが出たら、自分の iPhone で本番と同じ動きを確かめる（課金はサンドボックスで動く）
3. App Store Connect → 配信用のバージョン →「ビルド」でそのビルドを選ぶ →「審査に提出」

**はじめて送れたら**、App Store Connect の「App 情報」の Apple ID（10 桁の数字）を `eas.json` に書く。次から聞かれなくなる。

```json
"submit": {
  "production": {
    "ios": { "ascAppId": "（10 桁の数字）" }
  }
}
```

**送る前に**

- 「出す前の確認」を通す（`npm test`・`npm run typecheck`・`npm run lint`）
- EAS に env を登録してあるか（`npx eas-cli@latest env:list --environment production`）
- 料金表の確認日が新しいか（古い料金を出さない。App Store 2.3）
- アプリ名・説明文に他社名を詰め込んでいないか、アイコンに他社のロゴを使っていないか（App Store 2.3.7・4.1）
- アップデートのときは `app.json` の `version` を上げる（はじめては 1.0.0 のまま）。ビルド番号は EAS が自動で増やす

---

## 状況の確認

```bash
# ビルドの一覧・状況
npx eas-cli@latest build:list

# ログイン中のアカウント
npx eas-cli@latest whoami

# プロジェクトの設定を確認
npx expo config --type public
```

---

## 絵を作り直す

```bash
# アイコン（1024・透明なし）とスプラッシュ（透明の地）を作る
node tools/make-icon.mjs
```

形は `tools/make-icon.mjs` の中（緑の地・白い丸・下がる矢印）。変えたら開発ビルドを作り直す。

---

## ライブラリを足すとき

```bash
# npm install ではなく、これを使う（SDK 54 に合う版が入る）
npx expo install <パッケージ名>

# 版がずれたとき
npx expo install --check
npx expo install --fix

# 依存を入れ直す（おかしくなったとき）
rm -rf node_modules && npm install
```

ネイティブを含むライブラリを足したら、開発ビルドを作り直す。

---

## 困ったとき

```bash
# Metro のキャッシュを消す
npx expo start --dev-client --clear

# 環境の問題を調べる
npx expo-doctor
```

- 料金表が新しくならない → `updatedAt` が同梱より新しいか ／ `EXPO_PUBLIC_PRICES_URL` の URL をブラウザで開くと JSON が出るか ／ 取り直しは 20 時間に 1 回なので、設定の「今すぐ新しくする」を押す
- 課金画面で「今は購入できません」→ `.env` に `appl_` のキーが無い（開発ビルドなら「プレミアムのふり」で試す）／ RevenueCat の Offering が Current になっていない
- 「値段が違う」報告で「窓口がまだありません」→ `EXPO_PUBLIC_REPORT_FORM_URL` か `EXPO_PUBLIC_REPORT_EMAIL` が空

---

## メモ

- **アプリ名**: **UKaSU**（読みは うかす。ロゴも文章も「UKaSU」で統一）。変えるときは `app.json` の `name`・`src/lib/config.ts` の `APP_NAME`・`docs/` の 3 つのページ・`store/STORE-COPY.md`
- **バージョン**: `app.json` の `expo.version`（現在 1.0.0）
- **バンドルID**: `com.erukusu.subscminaoshi`
- **App Store Connect のアプリ ID**: 6851133820（eas.json の submit に書いた）
- **2027年4月から iOS 27 SDK 必須**：それより後のアップデートは、Expo を上げてからビルドする（1.0.0 は iOS 26 SDK。Apple から ITMS-90725 の注意メールが来たが、提出はできる）
- **Apple チーム**: `87DPLXXMQ4`（Hakobi・ふたりルールと同じ）
- **EAS プロジェクト ID**: app.json の extra.eas.projectId（アカウントは erukusu。erukusx は別アカウント）
- **GitHub**: https://github.com/wingfr/subsc-minaoshi（public、ブランチは master）
- **料金表の URL（Pages）**: https://wingfr.github.io/subsc-minaoshi/prices.json（.env と EAS の development / preview / production に登録済み）
- **gh が見つからないとき**: VS Code を開き直す。すぐ使うなら `& "C:\Program Files\GitHub CLI\gh.exe" ...`
- **RevenueCat**: プロジェクト「UKaSU」（2026-12-23 作成）。Entitlement `ukasu_premium`、Offering `default`（$rc_monthly・$rc_annual）。アプリ内課金キーは SG8K8RWJ94（ふたりルールと同じ）、App Store Connect API キーは BF5DHURG47（Hakobi と同じ）。公開キー appl_ は .env と EAS に登録済み
- **フォーム（Google フォーム、erukusuapp@gmail.com で作成）**: 「UKaSU 値段のまちがいの報告」（事前入力 {service} {plan} {price}）と「UKaSU ご意見・ご要望」（事前入力 {version}）。URL は .env と EAS の EXPO_PUBLIC_REPORT_FORM_URL・EXPO_PUBLIC_FEEDBACK_FORM_URL。フォームの質問を足しても URL は変わらない。事前入力の欄を変えたら URL を取り直す
- **App Store Connect の商品**: グループ「UKaSU プレミアム」、`ukasu_premium_monthly` ¥300・`ukasu_premium_yearly` ¥2,400（1年間前払い・7日間無料）、どちらもレベル 1
- **保存**: スマホの中（AsyncStorage）だけ。ログイン・サーバーなし
- **料金表**: `assets/prices.json`（同梱）＝ `docs/prices.json`（Pages）。ドルは消費税 10% を足して `usdJpy`（いまは 166）で円にする目安。レートが大きく動いたら `usdJpy` と `updatedAt` を直して push
- **先に入れてあるネイティブ（まだコードでは使っていない）**: `expo-clipboard` `expo-image` `expo-symbols` `expo-device` `expo-localization` `expo-glass-effect`
- **ホーム画面ウィジェット**: まだ（iOS のウィジェットは別のターゲットが要る）
