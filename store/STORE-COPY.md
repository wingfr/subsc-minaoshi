# App Store の文面（UKaSU 1.0.0）

**名前・サブタイトル・キーワードには、ほかの会社のサービス名を入れない**（App Store 2.3.7・4.1。審査で落ちる）。
説明文の中で例として挙げるのはよいが、並べすぎない。いちばん下に断り書きと利用規約の URL を必ず入れる。

---

## 名前（30文字まで）

```
UKaSU（うかす）- サブスク見直し・節約
```

## サブタイトル（30文字まで）

```
学割・払い方・かぶりで年いくら浮く？
```

## プロモーションテキスト（170文字まで・審査なしでいつでも変えられる）

```
使っているサブスクを選ぶだけで「年に最大◯円浮きます」が分かります。学生プランの見落とし、払い方のちがい、かぶり、年払い、乗り換えを料金表から計算。メールや明細は読まず、データはスマホの中だけ。
```

## キーワード（100文字まで・カンマのあとに空白を入れない）

```
サブスク,管理,節約,見直し,固定費,学割,解約,乗り換え,家計簿,引き落とし,カレンダー,支払い,定額,年払い,浮く
```

## 説明文（4000文字まで）

```
使っているサブスクを一覧から選ぶだけで、「年にいくら浮くか」が分かるアプリです。

管理するだけのアプリではありません。学生プランの見落としや、払い方による値段のちがい、かぶっているサービスまで見つけて、「年に最大◯円浮きます」とお知らせします。

■ 年に浮く額が分かる
登録したサブスクと、かんたんな3つの質問（学生か・家族と住んでいるか・プライム会員か）をもとに、次のような見直しの案を料金表から計算します。
・学割：学生なのに個人プランで払っている
・払い方：アプリ内で払うより、Webで払う方が安い
・かぶり：音楽が聞けるサービスを2つ払っている
・年払い：月払いより年払いの方が安い
・乗り換え：同じ役割のサービスの方が安い
・期間限定：締め切りのある学生向けの特典など
1つのサブスクに案がいくつかあるときは、いちばん大きい案だけを合計に入れるので、浮く額を多く見せることはありません。

■ 選ぶだけでかんたん
音楽・動画・AI・ゲーム・クラウドなど、よく使われるサービスとプランの値段が入っています。タップで選ぶだけで登録でき、自分で入力することもできます。メールやカードの明細は読みません。

■ カレンダーと毎月の合計
どの日にどのサブスクがいくら引き落とされるか、カレンダーでひと目で分かります。今月の合計、来月の予定、年額、カテゴリ別・払い方別の内訳も。

■ 引き落としの前日にお知らせ
「明日 ¥1,080 の引き落とし」のように、前の日にお知らせします。

■ 料金はいつも新しく
各サービスの料金表は、確認日つきでアプリの外から届きます。値段が変わったら、登録しているサブスクについてお知らせします。値段がちがうときは、アプリから報告できます。

■ データはスマホの中だけ
ログインはいりません。登録した内容は、このスマホの中だけに保存します。機種変更のときは、バックアップを書き出して引き継げます。

■ UKaSU プレミアム（自動更新サブスクリプション）
・すべての見直しの案（無料版は浮く額の合計と1件の案まで）
・値上げ・期間限定の特典のお知らせ
料金：月額プラン ¥300／年額プラン ¥2,400（はじめての方は7日間無料）
お支払いは Apple ID に請求されます。期間が終わる24時間前までに解約しない限り、自動で更新されます。解約は iPhone の「設定」→ 自分の名前 →「サブスクリプション」からできます。

利用規約：https://wingfr.github.io/subsc-minaoshi/terms.html
プライバシーポリシー：https://wingfr.github.io/subsc-minaoshi/privacy.html

記載のサービス名は各社の商標です。このアプリは各社と提携・公認の関係にありません。料金は公式ページなどをもとにした目安です。各サービスの契約・解約・プラン変更は、各サービスの公式の方法で行ってください。
```

## 著作権

```
© 2026 Erukusu
```

## カテゴリ

- プライマリ：ファイナンス
- セカンダリ：ユーティリティ

## 年齢制限（アンケートの答え方）

- すべて「なし」で 4+（暴力・性的な内容・ギャンブル・お酒などは出てこない）
- 「無制限の Web アクセス」：**いいえ**（開くのは各社の公式ページだけで、アプリの中の自由なブラウザではない）
- 「ユーザー生成コンテンツ」：いいえ（登録内容はほかの人に見えない）

## App Store Connect に入れる URL

- サポート URL：https://wingfr.github.io/subsc-minaoshi/support.html
- マーケティング URL：（空でよい）
- プライバシーポリシー URL：https://wingfr.github.io/subsc-minaoshi/privacy.html
- 利用規約：説明文の最後に書いた（App Store Connect の「使用許諾契約（EULA）」は Apple 標準のままでよい）

## App のプライバシー（栄養表示）の答え方の目安

RevenueCat の案内（https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy ）に合わせて、2026-12-23 に次のように答えた。

- データを収集しますか：**はい**（UKaSU 自体は集めないが、RevenueCat が購入の記録を送るため）
- **購入 → 購入履歴**：目的「アナリティクス」「App の機能」／ユーザーに関連付け：いいえ（匿名 ID）／トラッキング：いいえ
- **位置情報 → おおよその位置情報**：目的「アナリティクス」「App の機能」／関連付け：いいえ／トラッキング：いいえ（RevenueCat が IP から国くらいを推定することがあるため）
- 選ばないもの：正確な位置情報・連絡先・ID・使用状況データ・診断など（登録したサブスクや質問の答えは端末の外に出ないので「収集」にあたらない）
- RevenueCat でログイン（自分の ID）や他社との連携を使い始めたら、答えを見直す

---

## 審査メモ（App Review Information → メモ。4000文字まで）

ログインは無いので「サインインが必要」は**オフ**。デモ用アカウントはいらない。
連絡先は erukusuapp@gmail.com。

```
Thank you for reviewing UKaSU.

WHAT THE APP DOES
UKaSU helps users in Japan review the subscriptions they pay for. The user picks their subscriptions from a list, and the app calculates how much they could save per year (for example, a student plan they are eligible for, a cheaper payment method, two music services that overlap, an annual plan, or a cheaper service with the same role). It also shows a billing calendar, monthly totals, and sends a local reminder the day before each billing date.

NO ACCOUNT / NO SERVER
- There is no sign-in and no account. No demo account is needed.
- Everything the user enters is stored only on the device (AsyncStorage). We do not send it anywhere.
- The app only downloads a public price table (a JSON file on GitHub Pages) about once a day. No personal data is sent.
- Reminders are local notifications scheduled on the device.
- The app does not read e-mail, bank or card statements.

HOW TO TEST (about 1 minute)
1. On first launch, tap 「はじめる」 and answer the 3 questions. To see several savings, choose 「大学生など（18〜24歳）」 for the first question. On the last screen you can allow or skip notifications.
2. On the Home tab, tap the green "+" button and choose "Spotify". Because you answered that you are a student, the student plan is pre-selected; please select "Standard（個人）" instead. Choose 「Web・カード」 as the payment method and tap 「登録する」.
3. Add one more: "+" → "YouTube" → select "Premium（個人）" → keep 「App Store」 → 「登録する」.
4. Open the 「見直し」 tab. It shows "¥18,960" per year at the top. The first suggestion (stop Spotify, because YouTube Premium already includes music) is shown in full for free.
5. The second suggestion (YouTube student plan) is locked. Tapping the locked card or 「すべて見る」 opens the paywall.
6. The 「カレンダー」 tab shows billing dates. Swipe left/right to change the month.

IN-APP PURCHASES (auto-renewable subscriptions, group "UKaSU プレミアム")
- ukasu_premium_monthly: ¥300 / month
- ukasu_premium_yearly: ¥2,400 / year, with a 7-day free trial for new subscribers
- Premium unlocks all savings suggestions and price-change / limited-offer alerts. Because subscription prices change often, we keep the price table updated and notify premium users when a price of a subscription they registered changes, so the subscription provides ongoing value.
- The paywall shows the price, the billing period, auto-renewal terms, links to the Terms of Use and Privacy Policy, and a 「購入を復元」 (Restore Purchases) button. The same links are also in the 設定 (Settings) tab.
- Purchases are handled with StoreKit through RevenueCat.

ABOUT THIRD-PARTY SERVICE NAMES
- Service names (e.g. Spotify, Netflix) are used only to identify the subscriptions the user pays for and to compare prices, like a price comparison site.
- We do not use any third-party logos. Each service is shown as a colored square with its first letter.
- The app does not sell, sign up for, or cancel any third-party subscription. It only shows a link to the service's official website (opened in an in-app browser), and the user changes their plan there.
- A disclaimer is shown in the app (Settings and the 見直し tab): the names are trademarks of their owners, the app is not affiliated with them, and prices are estimates based on official pages.
- Prices were checked on each service's official page (the check date is shown in the app). Users can report a wrong price from the app.

Terms of Use: https://wingfr.github.io/subsc-minaoshi/terms.html
Privacy Policy: https://wingfr.github.io/subsc-minaoshi/privacy.html
Support: https://wingfr.github.io/subsc-minaoshi/support.html

If anything is unclear, please contact us at erukusuapp@gmail.com. Thank you.
```

### 審査メモの日本語訳（自分で読む用）

> **アプリの内容：** 日本の利用者が、払っているサブスクを見直すアプリ。一覧から選ぶと、年いくら浮くか（学生プラン・安い払い方・音楽のかぶり・年払い・同じ役割の安いサービス）を計算する。引き落としのカレンダー、毎月の合計、前日のローカル通知もある。
>
> **アカウント・サーバーなし：** ログインなし・デモアカウント不要。入力はすべて端末の中だけ。取りにいくのは公開の料金表（GitHub Pages の JSON）を1日1回ほどだけで、個人のデータは送らない。通知は端末の中で予約するもの。メール・明細は読まない。
>
> **試し方（約1分）：** ①はじめる → 3つの質問（最初は「大学生など（18〜24歳）」）②＋ → Spotify →（学生プランが選ばれているので）Standard（個人）を選ぶ → Web・カード → 登録 ③＋ → YouTube → Premium（個人）を選ぶ → App Store のまま → 登録 ④「見直し」タブで年 ¥18,960、1件目（YouTube Premium で音楽も聞けるので Spotify をやめる）が無料で見える ⑤2件目（YouTube の学生プラン）は鍵 → 押すと課金画面 ⑥「カレンダー」タブで引き落とし日、左右スワイプで月を切りかえ
>
> **アプリ内課金：** 月額 ¥300・年額 ¥2,400（はじめての人は7日間無料）。プレミアムですべての案と値上げのお知らせ。料金表を更新し続け、登録したサブスクの値段が変わったら知らせるので、継続して価値がある。課金画面に値段・期間・自動更新・規約とプライバシーのリンク・購入の復元がある。
>
> **他社のサービス名：** 利用者が払っているサブスクを示して値段を比べるためだけに使う（価格比較サイトと同じ）。ロゴは使わない。他社のサブスクの販売・申し込み・解約はしない（公式ページへのリンクだけ）。提携していない旨の断り書きをアプリ内に出している。値段は公式ページで確かめ、確認日を表示。まちがいはアプリから報告できる。

### 試し方の手順について

審査メモの手順（学生 18〜24歳、Spotify Standard を Web・カード払い、YouTube Premium 個人を App Store 払い）で、計算すると次のとおり（2026-12-23 に確かめた）。
- 合計：年 ¥18,960
- 1件目（無料で見える）：Spotify をやめる（YouTube Premium で音楽も聞ける）年 ¥12,960
- 2件目（鍵）：YouTube を学生プランに 年 ¥6,000
- ほかの案（プレミアム）：Spotify → LINE MUSIC 学生 年 ¥7,200、Spotify を学生プランに 年 ¥6,000

料金表を変えると金額が変わる。審査に出す前に、同じ手順で金額を確かめてメモの「¥18,960」を直す。

画面の言葉や手順を変えたら、このメモも直す。

---

## サブスクの商品の審査メモ（App Store Connect の各商品の「審査に関する情報」）

- **スクリーンショット**：課金画面（年払い・月払いの値段が見えるもの）を 1 枚
- **メモ**：

```
This subscription unlocks all savings suggestions and price-change alerts in UKaSU. To open the paywall, add any subscription (e.g. Spotify), then open the 「見直し」 tab and tap a locked card or 「すべて見る」. The paywall is also available from the 設定 tab (プレミアム).
```

---

## スクリーンショットの案（6.9 インチ・縦）

1. 見直しタブ：「年に最大 ¥◯◯ 浮きます」と案のカード（見出し：選ぶだけで、年いくら浮くかが分かる）
2. ホーム：今月の引き落としと円グラフ（見出し：毎月の合計と内訳が、ひと目で）
3. カレンダー（見出し：どの日に、いくら引き落とされるか）
4. サブスクを選ぶ画面（見出し：一覧からタップで選ぶだけ）
5. 見直しのカードのくわしい画面（見出し：学割・払い方・かぶりを見つける）
6. 設定（見出し：前日のお知らせ／データはスマホの中だけ）

撮るときは、開発用の枠（紫の点線）が写らないよう、本番ビルド（TestFlight）で撮る。
