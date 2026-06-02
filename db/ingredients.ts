import { getDatabase } from './schema';
import type { Unit, Category, IngredientStatus, ExpiryType } from './schema';
import { randomUUID } from '../utils/uuid';

export type Ingredient = {
  id: string;
  name: string;
  total_price: number;
  total_amount: number;
  unit: Unit;
  category: Category;
  price_per_unit: number;
  purchased_at: string;
  expiry_date: string | null;
  expiry_type: ExpiryType;
  receipt_id: string | null;
  status: IngredientStatus;
  created_at: string;
};

export type CreateIngredientInput = {
  name: string;
  total_price: number;
  total_amount: number;
  unit: Unit;
  category: Category;
  purchased_at: string;
  expiry_date?: string | null;
  expiry_type?: ExpiryType;
  receipt_id?: string;
  status?: IngredientStatus;
};

export type UpdateIngredientInput = Partial<{
  name: string;
  total_price: number;
  total_amount: number;
  unit: Unit;
  category: Category;
  purchased_at: string;
  expiry_date: string | null;
  expiry_type: ExpiryType;
  receipt_id: string | null;
  status: IngredientStatus;
}>;

// パントリー一覧（カテゴリフィルタ対応）、used_up は末尾・購入日の新しい順
export async function getIngredients(category?: Category): Promise<Ingredient[]> {
  const db = getDatabase();
  if (category) {
    return db.getAllAsync<Ingredient>(
      "SELECT * FROM ingredients WHERE category = ? ORDER BY CASE WHEN status = 'used_up' THEN 1 ELSE 0 END, purchased_at DESC",
      [category],
    );
  }
  return db.getAllAsync<Ingredient>(
    "SELECT * FROM ingredients ORDER BY CASE WHEN status = 'used_up' THEN 1 ELSE 0 END, purchased_at DESC",
  );
}

// 料理作成時の食材ピッカー用（used_up を除外、名前順）
export async function getActiveIngredients(category?: Category): Promise<Ingredient[]> {
  const db = getDatabase();
  if (category) {
    return db.getAllAsync<Ingredient>(
      "SELECT * FROM ingredients WHERE status != 'used_up' AND category = ? ORDER BY name ASC",
      [category],
    );
  }
  return db.getAllAsync<Ingredient>(
    "SELECT * FROM ingredients WHERE status != 'used_up' ORDER BY name ASC",
  );
}

export async function getIngredient(id: string): Promise<Ingredient | null> {
  const db = getDatabase();
  return db.getFirstAsync<Ingredient>(
    'SELECT * FROM ingredients WHERE id = ?',
    [id],
  );
}

export async function getIngredientsByReceiptId(receiptId: string): Promise<Ingredient[]> {
  const db = getDatabase();
  return db.getAllAsync<Ingredient>(
    'SELECT * FROM ingredients WHERE receipt_id = ? ORDER BY created_at ASC',
    [receiptId],
  );
}

export async function createIngredient(input: CreateIngredientInput): Promise<Ingredient> {
  const db = getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const price_per_unit = input.total_price / input.total_amount;
  const status: IngredientStatus = input.status ?? 'active';
  const receipt_id = input.receipt_id ?? null;
  const expiry_date = input.expiry_date ?? null;
  const expiry_type: ExpiryType = input.expiry_type ?? 'best_before';

  try {
    await db.runAsync(
      `INSERT INTO ingredients
         (id, name, total_price, total_amount, unit, category, price_per_unit, purchased_at, expiry_date, expiry_type, receipt_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, input.name, input.total_price, input.total_amount, input.unit, input.category,
       price_per_unit, input.purchased_at, expiry_date, expiry_type, receipt_id, status, now],
    );
  } catch (error) {
    console.error('[createIngredient] INSERT failed:', error);
    throw error;
  }

  return {
    id, name: input.name, total_price: input.total_price, total_amount: input.total_amount,
    unit: input.unit, category: input.category, price_per_unit,
    purchased_at: input.purchased_at, expiry_date, expiry_type, receipt_id, status, created_at: now,
  };
}

export async function updateIngredient(id: string, input: UpdateIngredientInput): Promise<void> {
  const db = getDatabase();
  const current = await getIngredient(id);
  if (!current) throw new Error(`食材が見つかりません: ${id}`);

  const total_price = input.total_price ?? current.total_price;
  const total_amount = input.total_amount ?? current.total_amount;
  const price_per_unit = total_price / total_amount;

  // expiry_date / receipt_id は明示的に null を渡せるように 'key' in input でチェック
  const expiry_date = 'expiry_date' in input ? (input.expiry_date ?? null) : current.expiry_date;
  const receipt_id = 'receipt_id' in input ? (input.receipt_id ?? null) : current.receipt_id;
  const expiry_type: ExpiryType = input.expiry_type ?? current.expiry_type ?? 'best_before';

  await db.runAsync(
    `UPDATE ingredients SET
       name = ?, total_price = ?, total_amount = ?, unit = ?, category = ?,
       price_per_unit = ?, purchased_at = ?, expiry_date = ?, expiry_type = ?, receipt_id = ?, status = ?
     WHERE id = ?`,
    [
      input.name ?? current.name,
      total_price, total_amount,
      input.unit ?? current.unit,
      input.category ?? current.category,
      price_per_unit,
      input.purchased_at ?? current.purchased_at,
      expiry_date,
      expiry_type,
      receipt_id,
      input.status ?? current.status,
      id,
    ],
  );
}

export async function deleteIngredient(id: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM ingredients WHERE id = ?', [id]);
}

// price_basis = 'average' 用：同名・同単位の食材の平均単価を返す
export async function getAveragePricePerUnit(name: string, unit: Unit): Promise<number> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ avg: number }>(
    'SELECT AVG(price_per_unit) AS avg FROM ingredients WHERE name = ? AND unit = ?',
    [name, unit],
  );
  return row?.avg ?? 0;
}

// 累計使用量（recipe_items の amount 合計）
export async function getTotalUsedAmount(ingredientId: string): Promise<number> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM recipe_items WHERE ingredient_id = ?',
    [ingredientId],
  );
  return row?.total ?? 0;
}

// 料理登録後に累計使用量 >= total_amount なら自動で used_up にする
export async function markUsedUpIfNeeded(ingredientId: string): Promise<void> {
  const ingredient = await getIngredient(ingredientId);
  if (!ingredient || ingredient.status === 'used_up') return;
  const totalUsed = await getTotalUsedAmount(ingredientId);
  if (totalUsed >= ingredient.total_amount) {
    await updateIngredient(ingredientId, { status: 'used_up' });
  }
}
