# 料理原価計算アプリ 仕様書

**バージョン:** 1.0  
**対象プラットフォーム:** iOS / Android（React Native + Expo）  
**開発環境:** Windows PC + VS Code + Claude Code  
**動作確認:** Expo Go（iPhone / Android）

---

## 1. アプリ概要

スーパーで購入した食材をレシートから登録し、1食分の料理に使った分量の材料費を自動計算するアプリ。

---

## 2. 技術スタック

| 役割 | 技術 |
|------|------|
| フレームワーク | React Native + Expo SDK |
| 言語 | TypeScript |
| ナビゲーション | Expo Router（ファイルベース） |
| データ保存 | Expo SQLite（`expo-sqlite`） |
| OCR | Google ML Kit（`react-native-mlkit-ocr`） |
| カメラ / 写真 | `expo-camera`、`expo-image-picker` |
| 日付選択 | `@react-native-community/datetimepicker` |
| アイコン | `@expo/vector-icons`（Ionicons） |

---

## 3. 画面構成

全7画面 + ボトムタブナビゲーション。

### タブ構成

| タブ | 画面 | アイコン |
|------|------|----------|
| ホーム | ダッシュボード | home |
| パントリー | 食材一覧 | list |
| 料理 | 料理履歴 | restaurant |
| 設定 | 設定 | settings |

---

## 4. 各画面の仕様

### ① ホーム / ダッシュボード画面

**ファイル:** `app/(tabs)/index.tsx`

**表示内容:**
- 今週の食費合計（月曜〜日曜）
- 1食あたりの平均費用
- 最近の料理リスト（新しい順、最大10件）
  - 料理名、食事区分（朝/昼/夜）、日付、費用

**アクション:**
- FABボタン「料理を記録する」→ 料理作成画面へ遷移
- 料理セルタップ → 料理詳細画面へ遷移

---

### ② パントリー（食材一覧）画面

**ファイル:** `app/(tabs)/pantry.tsx`

**表示内容:**
- 食材リスト（カテゴリフィルタ付き）
- 各食材に対して：食材名、内容量、購入金額、購入日、単価（自動計算）

**カテゴリフィルタ（セグメント）:**
- すべて / 肉・魚 / 野菜 / 調味料 / その他

**食材の状態バッジ:**
- 通常：バッジなし
- 購入から7日超：「残量少」（アンバー）
- 購入から14日超：「期限注意」（レッド）
- OCR未確認：「要確認」（アンバー）

**アクション:**
- 「+ 追加」ボタン → レシート登録モーダルまたは手入力モーダルへ
- 食材セルタップ → 食材詳細・編集画面へ遷移

---

### ③ レシート読み込み画面（モーダル）

**ファイル:** `app/receipt-scan.tsx`

**2つのモード（セグメント切替）:**

**カメラ撮影モード:**
1. カメラ起動（`expo-camera`）
2. 撮影後、Google ML Kit OCR で日本語テキスト認識
3. 正規表現で「商品名 + 金額」ペアを抽出
4. 信頼スコア < 0.7 の項目は「要確認」フラグを付与
5. 認識結果リストを表示

**手入力モード:**
- 食材名・金額・内容量・単位を手入力するフォーム

**OCR認識結果リスト:**
- 確認済み（グリーン）/ 要確認（アンバー）のバッジ表示
- 要確認セルタップ → 食材名・金額の修正が可能
- 内容量・単位は必ず手入力（OCRでは取得困難なため）
- 「登録する（N件）」ボタン：確認済みのみ登録可能
- 未確認が残る場合は警告バナーを表示し、スキップするか修正するか選択

---

### ④ 食材詳細・編集画面

**ファイル:** `app/ingredient/[id].tsx`

**表示・編集項目:**

| フィールド | 型 | 備考 |
|-----------|-----|------|
| 食材名 | string | テキスト入力 |
| 購入金額 | number | 円、数値入力 |
| 内容量 | number | 数値入力 |
| 単位 | enum | g / ml / 個（セグメント選択） |
| カテゴリ | enum | 肉・魚 / 野菜 / 調味料 / その他 |
| 購入日 | Date | DatePicker |

**自動計算表示:**
- 単価 = 購入金額 ÷ 内容量（リアルタイム表示）

---

### ⑤ 料理作成・編集画面

**ファイル:** `app/recipe/new.tsx`（作成）/ `app/recipe/[id]/edit.tsx`（編集）

**ステップ1 — 基本情報:**

| フィールド | 型 | 備考 |
|-----------|-----|------|
| 料理名 | string | テキスト入力 |
| 日付 | Date | DatePicker、未来日付は選択不可 |
| 食事区分 | MealSlot | 朝食 / 昼食 / 夕食（セグメント） |
| 人前数 | number | 1 / 2 / 4 の選択ボタン |
| 料理写真 | RecipePhoto[] | 最大3枚（後述） |

**ステップ2 — 使用食材入力:**
- パントリーから食材を選択してリストに追加
- 各食材の使用量を入力（重量・容量 or 目安量）
- 各食材の費用をリアルタイム自動計算
- 合計費用・1人あたり費用を下部に表示

**料理写真機能:**
- カメラで撮影 or フォトライブラリから選択（どちらも可）
- 最大3枚登録可能
- 写真なしでも記録可能（スキップ可）
- JPEG品質0.8で圧縮保存（`expo-image-picker` の `quality: 0.8`）
- 一覧では先頭1枚をサムネイル表示
- 詳細画面では全枚数をFlatListで横スクロール表示
- 編集モードで長押しして並び替え・削除

---

### ⑥ 料理履歴画面

**ファイル:** `app/(tabs)/history.tsx`

**表示:**
- 日付ごとにグループ化したタイムライン表示
- 各料理に対して：食事区分ドット・サムネイル・料理名・食事区分・人前数・費用
- 食事区分カラー：朝食=アンバー、昼食=ティール、夕食=パープル

**フィルタ（絞込ボタン）:**
- 食事区分（朝食 / 昼食 / 夕食）
- 期間（今週 / 今月 / すべて）

**料理詳細（セルタップ後）:**
- 写真（横スクロール）
- 料理名・食事区分・日付
- 使用食材リスト（食材名、使用量、費用）
- 合計費用・1人あたり費用
- 「編集 ›」ボタン → 料理編集画面へ遷移

---

### ⑦ 設定画面

**ファイル:** `app/(tabs)/settings.tsx`

**設定項目:**

| 項目 | デフォルト | 選択肢 |
|------|-----------|--------|
| 食材価格の基準 | 最新購入価格 | 最新 / 平均 |
| 調味料を計算に含める | ON | ON / OFF |
| 食材期限の警告しきい値（日） | 7日 / 14日 | 数値入力 |

**換算テーブル（編集可能）:**

| 単位 | デフォルト値 |
|------|-------------|
| 大さじ1 | 15 ml |
| 小さじ1 | 5 ml |
| 1カップ | 200 ml |
| 少々 | 0.5 g |
| ひとつまみ | 1 g |

**データ管理:**
- データをCSVでエクスポート（`expo-sharing` を使用）

---

## 5. データモデル（SQLite スキーマ）

### テーブル一覧

```sql
-- 食材テーブル
CREATE TABLE ingredients (
  id TEXT PRIMARY KEY,           -- UUID
  name TEXT NOT NULL,
  total_price REAL NOT NULL,     -- 購入金額（円）
  total_amount REAL NOT NULL,    -- 内容量
  unit TEXT NOT NULL,            -- 'g' | 'ml' | 'piece'
  category TEXT NOT NULL,        -- 'meat_fish' | 'vegetable' | 'seasoning' | 'other'
  price_per_unit REAL NOT NULL,  -- 自動計算: total_price / total_amount
  purchased_at TEXT NOT NULL,    -- ISO8601 日付文字列
  receipt_id TEXT,               -- 紐付くレシートID（任意）
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'needs_review' | 'used_up'
  created_at TEXT NOT NULL
);

-- 料理テーブル
CREATE TABLE recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  meal_date TEXT NOT NULL,       -- ISO8601 日付文字列
  meal_slot TEXT NOT NULL,       -- 'breakfast' | 'lunch' | 'dinner'
  servings INTEGER NOT NULL DEFAULT 1,
  total_cost REAL NOT NULL DEFAULT 0,    -- 自動計算
  cost_per_serving REAL NOT NULL DEFAULT 0, -- 自動計算
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 料理使用食材テーブル
CREATE TABLE recipe_items (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
  amount REAL NOT NULL,          -- 使用量
  input_unit TEXT NOT NULL,      -- 'g' | 'ml' | 'piece' | 'half' | 'tablespoon' | 'teaspoon' | 'pinch' | 'little'
  cost REAL NOT NULL             -- 自動計算: (amount / ingredient.total_amount) * ingredient.total_price
);

-- 料理写真テーブル
CREATE TABLE recipe_photos (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  image_uri TEXT NOT NULL,       -- デバイス上のファイルパス
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- レシートテーブル
CREATE TABLE receipts (
  id TEXT PRIMARY KEY,
  scanned_at TEXT NOT NULL,
  raw_text TEXT,                 -- OCR生テキスト（デバッグ用）
  created_at TEXT NOT NULL
);

-- 設定テーブル
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

---

## 6. 計算ロジック

### 食材単価
```
price_per_unit = total_price / total_amount
```

### 使用量から費用を計算
```
cost = (使用量をg/mlに変換した値 / total_amount) × total_price
```

### 目安量の換算（設定テーブルから取得）

| 入力単位 | 換算 |
|---------|------|
| g | そのまま |
| ml | そのまま |
| 個（piece） | 単価 × 1.0 |
| 1/2個（half） | 単価 × 0.5 |
| 1/3個 | 単価 × 0.333 |
| 1/4個 | 単価 × 0.25 |
| 大さじ（tablespoon） | × 15 ml |
| 小さじ（teaspoon） | × 5 ml |
| 1カップ（cup） | × 200 ml |
| 少々（little） | 0.5 g 固定 |
| ひとつまみ（pinch） | 1 g 固定 |

### 合計費用
```
total_cost = Σ(各 recipe_item の cost)
cost_per_serving = total_cost / servings
```

---

## 7. MealSlot の定義

```typescript
type MealSlot = 'breakfast' | 'lunch' | 'dinner';

const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: '朝食',
  lunch:     '昼食',
  dinner:    '夕食',
};

const MEAL_SLOT_COLORS: Record<MealSlot, string> = {
  breakfast: '#EF9F27', // アンバー
  lunch:     '#1D9E75', // ティール
  dinner:    '#534AB7', // パープル
};
```

---

## 8. OCR フロー（Google ML Kit）

1. `expo-camera` でレシートを撮影
2. `react-native-mlkit-ocr` で日本語テキスト認識
3. 正規表現でブロックごとに「商品名＋金額」ペアを抽出
   - 金額パターン例: `/[¥￥]?\s*(\d{2,5})/`
4. 信頼スコア < 0.7 → `status: 'needs_review'` フラグ
5. 確認UIを表示：確認済み（グリーン）/ 要確認（アンバー）
6. 要確認セルタップ → 手動修正
7. 内容量・単位は必ず手入力
8. 確認済み食材のみ `ingredients` テーブルへ INSERT

---

## 9. 日付・食事区分の編集仕様

- 編集エントリポイント：料理詳細画面の「編集 ›」ボタン
- 変更できる項目：日付・食事区分・写真・料理名・使用食材・人前数
- 日付の制限：未来日付は選択不可
- 食事区分：3択セグメント（朝食 / 昼食 / 夕食）
- 変更後は履歴画面にリアルタイム反映
- ボトムシートで表示（フルページ遷移ではなく軽量なモーダル）
- キャンセルで変更破棄

---

## 10. 写真機能の仕様

| 項目 | 仕様 |
|------|------|
| 登録方法 | カメラ撮影 or フォトライブラリから選択 |
| 最大枚数 | 3枚 |
| 圧縮 | JPEG品質 0.8（`expo-image-picker` の `quality: 0.8`） |
| 保存先 | `expo-file-system` の DocumentDirectory |
| 一覧表示 | 先頭1枚をサムネイル表示（FlatListの`renderItem`） |
| 詳細表示 | 全枚数を横スクロール（`FlatList` horizontal） |
| 並び替え | 編集モードで長押し → `display_order` を更新 |
| 削除 | 編集モードで削除ボタン → ファイルとDBレコードを両方削除 |
| 任意 | 写真なしでもレシピ保存可能 |

---

## 11. 画面遷移マップ

```
ホーム (index)
  ├─ FABタップ → 料理作成 (recipe/new)
  └─ 料理セルタップ → 料理詳細 (recipe/[id])
                         └─ 「編集」タップ → 料理編集 (recipe/[id]/edit)

パントリー (pantry)
  ├─ 「+追加」タップ → レシート登録 (receipt-scan) [モーダル]
  │                        └─ 要確認セルタップ → 食材編集 (ingredient/[id])
  └─ 食材セルタップ → 食材詳細・編集 (ingredient/[id])

料理履歴 (history)
  └─ 料理セルタップ → 料理詳細 (recipe/[id])

料理作成 (recipe/new)
  └─ 食材選択 → パントリー参照（モーダル or 画面内検索）
```

---

## 12. ディレクトリ構成（推奨）

```
app/
  (tabs)/
    index.tsx          # ホーム
    pantry.tsx         # パントリー
    history.tsx        # 料理履歴
    settings.tsx       # 設定
  ingredient/
    [id].tsx           # 食材詳細・編集
  recipe/
    new.tsx            # 料理作成
    [id]/
      index.tsx        # 料理詳細
      edit.tsx         # 料理編集
  receipt-scan.tsx     # レシート登録（モーダル）
  _layout.tsx          # ルートレイアウト

components/
  IngredientRow.tsx
  RecipeCard.tsx
  MealSlotBadge.tsx
  PhotoGallery.tsx
  AmountInput.tsx      # 使用量入力（g/ml/目安量切替）
  BottomSheet.tsx      # 日付・食事区分編集シート

db/
  schema.ts            # SQLiteスキーマ定義・初期化
  ingredients.ts       # CRUD関数
  recipes.ts           # CRUD関数
  recipeItems.ts       # CRUD関数
  recipePhotos.ts      # CRUD関数
  settings.ts          # 設定の読み書き

utils/
  costCalculator.ts    # 原価計算ロジック
  unitConverter.ts     # 単位換算テーブル・変換関数
  ocrParser.ts         # OCRテキスト解析・正規表現
  dateUtils.ts         # 日付フォーマット・週の計算

constants/
  mealSlots.ts         # MealSlot定義・ラベル・カラー
  categories.ts        # 食材カテゴリ定義
```

---

## 13. 開発環境のセットアップ手順

Claude Code に以下の手順でセットアップを依頼してください。

```
1. Node.js（LTS版）をインストール
2. npm install -g expo-cli
3. npx create-expo-app recipe-cost-app --template blank-typescript
4. cd recipe-cost-app
5. 以下のパッケージをインストール:
   - expo-sqlite
   - expo-camera
   - expo-image-picker
   - expo-file-system
   - expo-sharing
   - react-native-mlkit-ocr
   - @react-native-community/datetimepicker
   - @expo/vector-icons
   - expo-router
6. iPhoneに「Expo Go」アプリをインストール
7. npx expo start でQRコードを表示 → Expo GoでスキャンしてiPhoneで確認
```

---

## 14. Claude Code への指示テンプレート

仕様書を渡す際の推奨プロンプト：

```
以下の仕様書に基づいて、React Native + Expo のiOS/Androidアプリを実装してください。

## 制約
- 言語: TypeScript
- データ保存: expo-sqlite（SQLite）
- OCR: react-native-mlkit-ocr（Google ML Kit）
- ナビゲーション: expo-router
- 外部APIは使用しない（すべてローカル完結）

## 優先実装順序
1. DBスキーマの定義と初期化（db/schema.ts）
2. CRUD関数の実装（db/ingredients.ts, recipes.ts等）
3. 計算ロジック（utils/costCalculator.ts, unitConverter.ts）
4. パントリー画面（食材一覧・追加）
5. レシート登録（手入力モード優先、OCRは後から追加）
6. 料理作成画面（食材選択・使用量入力・原価計算）
7. 料理履歴画面
8. ホームダッシュボード
9. OCR機能の統合
10. 写真機能の統合

[ここに仕様書全文を貼り付ける]
```
