# うかす（仮名）— サブスク見直しアプリ

企画書：「サブスク見直しアプリ 企画書」（2026-12-21）。
使っているサブスクを一覧から選ぶだけで、学割・払い方・かぶり・年払い・他社への乗り換え・期間限定の特典で「年いくら浮くか」を出す。AI もサーバーも使わない。登録はスマホの中だけ（ログインなし）。

使っているもの（ふたりルールと同じ）：Expo SDK 54・TypeScript・Expo Router（`src/app`）・reanimated 4・RevenueCat・expo-notifications・expo-haptics。

## コマンド

| やること | コマンド |
| --- | --- |
| 開発サーバー | `npx expo start`（開発ビルドの iPhone で開く） |
| 計算の確かめ（浮く額・引き落とし日 48 項目） | `npm test` |
| 型と lint | `npm run typecheck` / `npm run lint` |
| 料金ページの確認（週 1 回の自動チェックと同じ） | `npm run check-prices` |
| アイコンを作り直す | `node tools/make-icon.mjs` |
| 開発ビルド（はじめて・ネイティブを足したとき） | `eas init` → `eas build --profile development --platform ios` |

## 画面

- はじめて：何ができるか → 3 つの質問（学生か・家族と住んでいるか・プライム会員か）→ 前日の通知
- ホーム：今月の引き落とし（数え上げ・カテゴリの円グラフ）、値上げのお知らせ、浮く額、次の引き落とし 3 件、カテゴリ別・払い方別の内訳、登録中の一覧
- カレンダー：月のマス目に、その日のサブスクのしるしと金額。左右スワイプで月を切りかえ、日を押すと明細
- 見直し：「年に最大◯円」＋支出に対する割合の輪、理由ごとのカード（今→後の棒が縮む）。無料は 1 件目だけ、2 件目からは鍵
- 設定：前日の通知と時刻、あなたについて、バックアップの書き出し・読み込み、料金表の確認日、「値段が違う」報告、開発用（プレミアムのふり・サンプルを入れる・全部消す）
- サブスクを選ぶ（検索・カテゴリ）→ 登録（プラン・周期・払い方・引き落とし日。下の金額がその場で変わる）
- くわしい画面（次の引き落とし・このサブスクの見直し・料金の出どころ・消す（取り消しできる））
- 課金画面（無料とプレミアムの表、年 ¥2,400・月 ¥300、7日間無料、復元、自動更新の説明）

## 浮く額の決まり（`src/lib/savings.ts`）

- 1 件のサブスクにつき、取れる案（同じサービスの学割・会員価格・年払い・払い方／音楽の乗り換え／かぶり／期間限定）を全部出し、**合計には一番大きい案だけ**を足す。残りは「ほかの案」
- 乗り換えは音楽だけ（AI・動画は中身がちがうので出さない）。同じサービスの中でも役割（音楽だけ／動画も）が同じプランとしか比べない
- かぶり：YouTube Premium で音楽も聞ける／音楽を 2 つ以上払っている（一番安いものを残す）
- 家族プランは、家族も払っているか分からないので合計に入れず「家族といっしょなら」に出す（2 人で使う目安）
- App Store 払いの人以外に、App Store の値段を「安い払い方」としては出さない
- ドルの料金は消費税 10% を足し（`taxExcluded`）、料金表の `usdJpy`（いまは 166。2026-12 の Claude の明細 $22 → ¥3,652 から）で円にする目安。明細とずれる人は、登録で「実際の引き落とし額」を入れられる

## 料金表

- `assets/prices.json`（アプリに同梱）と `docs/prices.json`（GitHub Pages に出す）は**同じ中身**にする（`npm test` が確かめる）
- アプリは `EXPO_PUBLIC_PRICES_URL` の JSON を 1 日 1 回ほど読み、同梱より新しければ使う。空なら同梱だけ
- 値段が変わると、ホームに金色のお知らせ（登録したときの値段と比べる）。プレミアムなら裏の処理（expo-background-task）で通知も出す
- 週 1 回の自動チェック：`.github/workflows/check-prices.yml`（毎週月曜 9 時）。`tools/check-prices.mjs` が公式ページの「円・¥・$」の数字を前回（`tools/price-snapshot.json`）と比べ、変わったら Issue を作る。YouTube と ChatGPT は JavaScript で描くページなので取れない → 月 1 回手で確認

## まだのこと（手作業）

1. GitHub にリポジトリを作って push、Pages を `docs` フォルダで公開 → `.env` の `EXPO_PUBLIC_PRICES_URL` に `https://<ユーザー>.github.io/<リポジトリ>/prices.json`
2. `eas init`（projectId が app.json に入る）→ 開発ビルド
3. App Store Connect：アプリ作成（Bundle ID `com.erukusu.subscminaoshi`）、サブスクグループ、月額 ¥300・年額 ¥2,400（年額に 7 日間無料）
4. RevenueCat：新規プロジェクト、Entitlement `ukasu_premium`、Offering `default`（$rc_monthly・$rc_annual）、公開キー `appl_` を `.env` に
5. 利用規約・プライバシーポリシー・報告フォーム（または報告用メール）の URL を `.env` に（`.env.example` 参照）
6. 料金表の残り（YouTube・Amazon Music・LINE MUSIC・Netflix・Disney+ はニュースの数字）を公式ページで確かめる。残りの約 20 サービスを足す
7. アプリ名を決める（いまは仮に「うかす」。`app.json` の name と `src/lib/config.ts` の APP_NAME）

## 入れてあるネイティブ（コードでまだ使っていないものも）

使っている：notifications・purchases（RevenueCat）・haptics・linear-gradient・svg・blur（タブバー・鍵のカード）・gesture-handler（カレンダーのスワイプ）・background-task / task-manager（裏の料金チェック）・file-system / sharing / document-picker（バックアップ）・store-review・web-browser。

先に入れただけ：expo-clipboard・expo-image・expo-symbols・expo-device・expo-localization・expo-glass-effect（iOS 26 のガラス）。

ホーム画面ウィジェット（企画書のプレミアム機能）は、iOS のウィジェットを別のターゲットとして作る必要があり、Expo の標準のライブラリでは作れないので、まだ入れていない。
