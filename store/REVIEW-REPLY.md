# 審査への返信（2.1 Information Needed・2026-12）

Apple から「2.1 Information Needed」が来たときの返信。
**下の英語の文を、App Store Connect の返信と「App Review に関する情報」のメモ欄の両方に貼る**（Apple の指示）。動画は返信に添付する。

---

## 返信とメモ欄に貼る文（英語・約 3,500 文字。メモ欄の上限は 4,000）

```
Thank you for reviewing UKaSU. Please find the requested information below. A screen recording captured on a physical iPhone (latest iOS, TestFlight build of the submitted version) is attached.

1. SCREEN RECORDING
The recording starts with launching the app and shows the typical flow: the first-launch questions, adding subscriptions, the savings results (1 free suggestion and the locked ones), the paywall and purchasing Premium in the sandbox (7-day free trial), the unlocked results, the billing calendar, and Settings. The app has no account registration, no login and no user-generated content, so there is no account deletion or content reporting flow. Users can delete any registered subscription in the app, and all data is removed when the app is deleted.

2. PURPOSE AND TARGET AUDIENCE
UKaSU helps people in Japan, especially university students and people in their 20s who pay for several subscriptions (music, video, AI and so on), find out how much they could save per year. Many people miss a student plan they are eligible for, pay more through in-app billing than on the web, pay for two services that do the same thing, or stay on a monthly plan when an annual plan is cheaper. The user simply picks their subscriptions from a list, and the app calculates the savings from a price table. It also shows a billing calendar, monthly totals, and sends a local reminder before each billing date.

3. HOW TO ACCESS THE MAIN FEATURES (no login or sample files needed)
1) Launch the app, tap 「はじめる」 and answer 3 questions. Choose 「大学生など（18〜24歳）」 first to see several suggestions.
2) Home tab: tap the green "+" button, choose "Spotify", select "Standard（個人）", choose 「Web・カード」, pick a date (or 「わからない」), and tap 「登録する」.
3) Add "YouTube" → "Premium（個人）" → 「登録する」 in the same way.
4) 「見直し」 tab: the total yearly savings is shown at the top. The first suggestion is shown for free; the others are locked. Tap 「すべて見る」 to open the paywall.
5) 「カレンダー」 tab: billing dates. 「設定」 tab: reminders, backup, price report form, Terms of Use and Privacy Policy.

4. EXTERNAL SERVICES
- Apple StoreKit and RevenueCat (RevenueCat, Inc.): to sell and verify the In-App Purchase subscription. Only an anonymous ID and the purchase status are sent.
- GitHub Pages (GitHub, Inc.): hosts the public price table (a JSON file) that the app downloads about once a day. No user data is sent.
- Google Forms (optional, opened only when the user taps it): for reporting a wrong price and for feedback.
- Local notifications on the device (no push server).
The app uses no AI services, no authentication service, no analytics and no advertising. Everything the user enters is stored only on the device.

5. REGIONAL DIFFERENCES
The app is distributed in Japan only. The interface is in Japanese and the price table contains Japanese prices (JPY). The app functions the same way for all users.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
The app is not in a regulated industry and does not move or hold money. Third-party service names are used only to identify the subscriptions the user pays for and to compare publicly listed prices, like a price comparison site. No third-party logos or licensed content are used (each service is shown as a colored square with its first letter). The app does not sell, sign up for or cancel any third-party service; it only links to each official website. A disclaimer in the app states that the names are trademarks of their owners and that the app is not affiliated with them.

7. IN-APP PURCHASE
"UKaSU Premium" (auto-renewable subscription): monthly ¥300 or yearly ¥2,400 (7-day free trial for new subscribers on the yearly plan). Premium unlocks all savings suggestions (the free version shows the total and 1 suggestion), choosing which music service to keep, and price-change / limited-offer alerts. The paywall shows the price, period, auto-renewal terms, Terms of Use, Privacy Policy and a Restore Purchases button.

Terms of Use: https://wingfr.github.io/subsc-minaoshi/terms.html
Privacy Policy: https://wingfr.github.io/subsc-minaoshi/privacy.html
Contact: erukusuapp@gmail.com
```

---

## 画面収録の撮り方（ご本人用）

**準備**
- TestFlight の UKaSU（提出した版）を使う。開発ビルドは使わない（開発用の枠が写るため）
- **はじめての画面から撮る必要がある**ので、TestFlight の UKaSU を一度削除して入れ直す
- サンドボックスのテスターの購入履歴を消しておく（App Store Connect → ユーザとアクセス → Sandbox → テスター → 購入履歴を消去）。「7日間無料」が出るようにするため
- iPhone の「設定 → コントロールセンター」に「画面収録」を足しておく。通知が写らないよう、集中モード（おやすみモード）をオンにする

**撮る順番（2〜3分）**
1. コントロールセンターから画面収録を始める → ホーム画面から UKaSU を**起動する**（ここから始まっていることが大事）
2. はじめての画面：「はじめる」→ 学生は「大学生など（18〜24歳）」→ 家族・プライムを答える → お知らせは「受け取る」
3. ホームの「＋」→ Spotify →「Standard（個人）」→「Web・カード」→ 日付を選ぶ →「登録する」
4. もう一度「＋」→ YouTube →「Premium（個人）」→「登録する」
5. 「見直し」タブ：上の合計 → 1件目の案（少しスクロール）→ ロックのカードと「すべて見る」
6. 「すべて見る」→ 課金画面（¥2,400・¥300・7日間無料が見える）→「7日間無料で試す」→ 購入する（サンドボックス）
7. 鍵が外れて、すべての案が見えるところ
8. 「カレンダー」タブ → 日付を1つ押す
9. 「設定」タブ：プレミアムの表示・お知らせ・バックアップ・「値段が違うときの報告」・利用規約・プライバシーポリシー（押して開くところまで）
10. 登録したサブスクを1つ開いて「このサブスクを消す」（データを消せることを見せる）
11. 画面収録を止める

**送り方**
- App Store Connect → アプリ →「App Review」の返信の欄に、上の英語の文を貼り、動画を添付して送る
- 同じ英語の文を「1.0 提出準備中（または審査中）」→「App Review に関する情報」→「メモ」にも貼って保存する
