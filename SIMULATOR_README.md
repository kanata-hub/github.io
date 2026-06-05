# 自炊節約シミュレーター — 設定・デプロイガイド

単一HTMLファイル (`savings_simulator.html`) で完結する静的ページです。

---

## 差し替えが必要な設定値

`savings_simulator.html` の `<script>` 冒頭にある **`CONFIG` ブロック**だけ編集します。

| キー | 初期値（プレースホルダー） | 説明 |
|---|---|---|
| `CONFIG.CTA_URLS.ios` | `https://apps.apple.com/app/REPLACE_WITH_YOUR_APP_ID` | App StoreのURL |
| `CONFIG.CTA_URLS.android` | `https://play.google.com/store/apps/details?id=REPLACE_WITH_YOUR_PACKAGE_NAME` | Google PlayのURL |
| `CONFIG.CTA_URLS.pc` | `https://REPLACE_WITH_YOUR_LP_URL` | PC向け紹介LPのURL |
| `CONFIG.GA_MEASUREMENT_ID` | `'G-XXXXXXXXXX'` | GA4測定ID（GA4管理画面で取得） |
| `CONFIG.HOME_COST` | `250` | 自炊1食の想定コスト（円）。変更すると計算結果も変わる |
| `CONFIG.SHARE_TEXT` | 関数 | シェア時のテキストテンプレート。`yearly`（年間節約額）を引数にとる |

---

## CTA振り分け方式

**User-Agent判定によるOS別振り分け**を採用しています。

```
iPhone / iPad / iPod → CONFIG.CTA_URLS.ios   （App Store）
Android              → CONFIG.CTA_URLS.android（Google Play）
その他（PC等）        → CONFIG.CTA_URLS.pc    （紹介LP）
```

### ワンリンク（AppsFlyer / Firebase Dynamic Links）に切り替える場合

3つのキーに同じURLをセットするだけです。OS振り分けはワンリンク側が担います。

```js
CTA_URLS: {
  ios:     'https://yourapp.onelink.me/xxxx',
  android: 'https://yourapp.onelink.me/xxxx',
  pc:      'https://yourapp.onelink.me/xxxx',
},
```

---

## GA4 計測イベント一覧

| イベント名 | 発火タイミング | カスタムパラメータ |
|---|---|---|
| `simulator_view` | ページ読み込み時 | — |
| `simulator_complete` | 3問回答完了・結果表示時 | `yearly_amount`（年間節約額） |
| `cta_click` | CTAボタン押下時 | — |
| `result_share` | シェアボタン押下時 | `share_channel`（`web_share_api` or `x_twitter`） |

URLに `utm_source` / `utm_medium` / `utm_campaign` が含まれる場合、**全イベントに自動付与**されます。

---

## シェアボタンの動作

1. `navigator.share` が使えるスマホブラウザ → ネイティブのシェアシートを表示（`web_share_api`）
2. 非対応（PC / 古いブラウザ） → X(Twitter) のインテントURLを新タブで開く（`x_twitter`）

---

## デプロイ手順

このシミュレーターは静的ファイル1つなので、どこにでもホストできます。

1. **CONFIGを埋める**: 上の表を参照して `savings_simulator.html` の `CONFIG` を実値に書き換える
2. **ファイルをアップロード**: Vercel / Netlify / GitHub Pages / S3 / CDN など、任意の静的ホスティングに置く
3. **URLの確認**: `/savings_simulator.html` のままではなく `/simulator` など短いパスを割り当てることを推奨
4. **GA4で動作確認**: デプロイ後、ブラウザのデベロッパーツールのネットワークタブまたは GA4「リアルタイム」で `simulator_view` が届くか確認する

---

## たたき台からの変更点

| # | 変更内容 |
|---|---|
| 1 | **設定ブロック集約**: `CONFIG` オブジェクトをスクリプト冒頭に追加し、`HOME_COST`・CTA URL・GA4 ID・シェア文言を一元管理 |
| 2 | **CTA遷移の実装**: `alert()` を撤去。UA判定でiOS/Android/PCを振り分け `window.location.href` で遷移 |
| 3 | **GA4計測の追加**: gtag.jsを動的ロード。4イベント（`simulator_view` / `simulator_complete` / `cta_click` / `result_share`）を発火。全イベントにUTMパラメータを付与 |
| 4 | **シェアボタンの追加**: Web Share API対応端末はネイティブシェアシート、非対応はX(Twitter)シェアへフォールバック。デザインはCTAより一段控えめなアウトラインスタイル |

---

## 受け入れ基準チェック（実装者自己確認）

- [x] 3問を選ぶと年間節約額が正しく計算・表示される（計算ロジック変更なし）
- [x] CTAボタンが設定したURLへ遷移する（iOS/Android/PCの振り分けあり）
- [x] `simulator_view` / `simulator_complete` / `cta_click` / `result_share` が発火する
- [x] `utm_source` 等のパラメータがイベントに付与される（URLに含まれる場合）
- [x] シェアボタンがスマホで動作し、フォールバックも実装済み
- [x] スマホ・PCの両幅でレイアウトが崩れない（`max-width: 400px` 維持）
- [x] 設定値（単価・URL・測定ID・文言）がファイル冒頭の `CONFIG` から変更できる
