# CLAUDE.md

このファイルはClaude Codeが自動的に読み込むプロジェクト設定です。
実装の前に必ずこのファイルの内容を確認してください。

---

## プロジェクト概要

1食分の料理を作るのにかかった材料費を自動計算するアプリ。
スーパーのレシートを撮影して食材を登録し、料理に使った分量から費用を計算する。

---

## 技術スタック

| 役割 | ライブラリ |
|------|-----------|
| フレームワーク | React Native + Expo SDK |
| 言語 | TypeScript（`any`型は使用禁止） |
| ナビゲーション | expo-router（ファイルベースルーティング） |
| データ保存 | expo-sqlite |
| OCR | react-native-mlkit-ocr（Google ML Kit） |
| カメラ / 写真 | expo-camera、expo-image-picker |
| 日付選択 | @react-native-community/datetimepicker |
| アイコン | @expo/vector-icons（Ionicons） |
| ファイル操作 | expo-file-system |
| 共有 | expo-sharing |

---

## ディレクトリ構成

```
app/
  (tabs)/
    index.tsx          # ホーム（ダッシュボード）
    pantry.tsx         # パントリー（食材一覧）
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
  AmountInput.tsx
  BottomSheet.tsx

db/
  schema.ts            # スキーマ定義・初期化（★ここだけでDBを管理）
  ingredients.ts       # 食材CRUD
  recipes.ts           # 料理CRUD
  recipeItems.ts       # 使用食材CRUD
  recipePhotos.ts      # 写真CRUD
  settings.ts          # 設定の読み書き

utils/
  costCalculator.ts    # 原価計算ロジック
  unitConverter.ts     # 単位換算
  ocrParser.ts         # OCRテキスト解析
  dateUtils.ts         # 日付ユーティリティ

constants/
  mealSlots.ts         # MealSlot定義・ラベル・カラー
  categories.ts        # 食材カテゴリ定義
```

---

## コーディングルール

### 言語・型
- TypeScriptを使う。`any`型は使用禁止。型が不明な場合は`unknown`を使い適切にナローイングする
- 関数名・変数名・ファイル名は英語
- コメントは日本語で書く

### データアクセス
- DBへのアクセスは必ず `db/` フォルダの関数を経由する
- 画面コンポーネント（`app/`以下）から直接SQLを書かない
- `expo-sqlite` を使う。`AsyncStorage` は使用禁止

### 計算ロジック
- 原価計算・単位換算は必ず `utils/` に分離する
- 画面コンポーネント内に計算ロジックを書かない
- 金額の表示は必ず `Math.round()` で整数に丸めてから `¥` を付ける

### 写真
- 画像は `expo-image-picker` で `quality: 0.8`（JPEG圧縮）で取得する
- 保存先は `expo-file-system` の `DocumentDirectory`
- DBには画像データではなくファイルパス（URI）を保存する

### エラーハンドリング
- DB操作・OCR・カメラアクセスは必ず try/catch で囲む
- エラー時はユーザーに Alert または UI上でメッセージを表示する
- `console.log` はデバッグ後に必ず削除する

---

## やってはいけないこと

- `AsyncStorage` を使う → `expo-sqlite` を使う
- `any` 型を使う → 適切な型を定義する
- 画面から直接SQLを書く → `db/` の関数を使う
- 画面に計算ロジックを書く → `utils/` に分離する
- 未来日付を料理の記録日に設定できるようにする
- 写真データをSQLiteに直接保存する → ファイルパスを保存する
- `console.log` を残したままにする

---

## データモデルの重要な定義

### MealSlot（食事区分）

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

### 原価計算式

```
単価           = 購入金額 ÷ 内容量
使用分の費用   = (使用量 ÷ 内容量) × 購入金額
合計費用       = Σ(各使用食材の費用)
1人あたり費用  = 合計費用 ÷ 人前数
```

### 単位換算テーブル（デフォルト値）

| 単位 | 換算値 |
|------|--------|
| 大さじ1 | 15 ml |
| 小さじ1 | 5 ml |
| 1カップ | 200 ml |
| 少々 | 0.5 g |
| ひとつまみ | 1 g |
| 1/2個 | 単価 × 0.5 |
| 1/3個 | 単価 × 0.333 |
| 1/4個 | 単価 × 0.25 |

---

## 実装の優先順序

新しいセッションを開始したときは、以下の順序で実装を進めること。

1. `db/schema.ts` — スキーマ定義・DB初期化
2. `db/` 各CRUD関数
3. `utils/costCalculator.ts`、`utils/unitConverter.ts`
4. パントリー画面（`app/(tabs)/pantry.tsx`）
5. レシート登録（手入力モード優先）
6. 料理作成画面（`app/recipe/new.tsx`）
7. 料理履歴画面（`app/(tabs)/history.tsx`）
8. ホームダッシュボード（`app/(tabs)/index.tsx`）
9. OCR機能（`utils/ocrParser.ts` + カメラ統合）
10. 写真機能の統合

---

## 詳細仕様の参照先

画面ごとの詳細仕様・SQLiteスキーマ・OCRフローは以下を参照。

```
recipe_cost_app_spec.md
```
