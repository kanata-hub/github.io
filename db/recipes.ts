import { getDatabase } from './schema';
import type { MealSlot } from './schema';
import { randomUUID } from '../utils/uuid';

export type Recipe = {
  id: string;
  name: string;
  meal_date: string;
  meal_slot: MealSlot[];
  servings: number;
  total_cost: number;
  cost_per_serving: number;
  is_favorite: boolean;
  favorite_order: number;
  created_at: string;
  updated_at: string;
};

export type CreateRecipeInput = {
  name: string;
  meal_date: string;
  meal_slot: MealSlot[];
  servings: number;
  total_cost?: number;
  cost_per_serving?: number;
};

export type UpdateRecipeInput = Partial<{
  name: string;
  meal_date: string;
  meal_slot: MealSlot[];
  servings: number;
  total_cost: number;
  cost_per_serving: number;
}>;

export type MealSlotFilter = MealSlot | 'all';
export type PeriodFilter = 'this_week' | 'this_month' | 'all';

export type RecipeFilterOptions = {
  meal_slot?: MealSlotFilter;
  period?: PeriodFilter;
};

export type WeeklyStats = {
  total_cost: number;
  avg_cost_per_meal: number;
  meal_count: number;
};

// SQLiteから取得した生データ（meal_slotはカンマ区切り文字列、is_favoriteは0/1の整数）
type RawRecipe = Omit<Recipe, 'meal_slot' | 'is_favorite'> & { meal_slot: string; is_favorite: number; };

function deserializeMealSlots(value: string): MealSlot[] {
  return value.split(',').filter((s): s is MealSlot =>
    s === 'breakfast' || s === 'lunch' || s === 'dinner',
  );
}

function parseRecipe(raw: RawRecipe): Recipe {
  return {
    ...raw,
    meal_slot: deserializeMealSlots(raw.meal_slot),
    is_favorite: raw.is_favorite !== 0,
  };
}

// 履歴画面用（フィルタ対応）、日付の新しい順
export async function getRecipes(options: RecipeFilterOptions = {}): Promise<Recipe[]> {
  const db = getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (options.meal_slot && options.meal_slot !== 'all') {
    conditions.push("instr(meal_slot, ?) > 0");
    params.push(options.meal_slot);
  }

  if (options.period === 'this_week') {
    conditions.push('meal_date >= ? AND meal_date <= ?');
    params.push(getMondayISO(), getSundayISO());
  } else if (options.period === 'this_month') {
    conditions.push('meal_date >= ? AND meal_date <= ?');
    params.push(getFirstDayOfMonthISO(), getLastDayOfMonthISO());
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const raws = await db.getAllAsync<RawRecipe>(
    `SELECT * FROM recipes ${where} ORDER BY meal_date DESC, meal_slot ASC`,
    params,
  );
  return raws.map(parseRecipe);
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  const db = getDatabase();
  const raw = await db.getFirstAsync<RawRecipe>('SELECT * FROM recipes WHERE id = ?', [id]);
  return raw ? parseRecipe(raw) : null;
}

// ダッシュボード用（最近の料理 N 件）
export async function getRecentRecipes(limit = 10): Promise<Recipe[]> {
  const db = getDatabase();
  const raws = await db.getAllAsync<RawRecipe>(
    'SELECT * FROM recipes ORDER BY meal_date DESC, meal_slot ASC LIMIT ?',
    [limit],
  );
  return raws.map(parseRecipe);
}

// ダッシュボード用（今週の集計）
export async function getWeeklyStats(): Promise<WeeklyStats> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ total_cost: number; meal_count: number }>(
    `SELECT COALESCE(SUM(total_cost), 0) AS total_cost,
            COALESCE(SUM(servings * (length(meal_slot) - length(replace(meal_slot, ',', '')) + 1)), 0) AS meal_count
     FROM recipes WHERE meal_date >= ? AND meal_date <= ?`,
    [getMondayISO(), getSundayISO()],
  );

  const total_cost = row?.total_cost ?? 0;
  const meal_count = row?.meal_count ?? 0;
  return {
    total_cost,
    meal_count,
    avg_cost_per_meal: meal_count > 0 ? total_cost / meal_count : 0,
  };
}

// ダッシュボード用（今週の節約合計：外食単価×人前数 - 料理の合計費用）
export async function getWeeklySavings(diningOutPricePerPerson: number): Promise<number> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ weekly_savings: number }>(
    `SELECT COALESCE(SUM(? * servings - total_cost), 0) AS weekly_savings
     FROM recipes WHERE meal_date >= ? AND meal_date <= ?`,
    [diningOutPricePerPerson, getMondayISO(), getSundayISO()],
  );
  return row?.weekly_savings ?? 0;
}

export async function createRecipe(input: CreateRecipeInput): Promise<Recipe> {
  const db = getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const total_cost = input.total_cost ?? 0;
  const cost_per_serving = input.cost_per_serving ?? 0;

  try {
    await db.runAsync(
      `INSERT INTO recipes
         (id, name, meal_date, meal_slot, servings, total_cost, cost_per_serving, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, input.name, input.meal_date, input.meal_slot.join(','), input.servings,
       total_cost, cost_per_serving, now, now],
    );
  } catch (error) {
    console.error('[createRecipe] INSERT failed:', String(error));
    console.error('[createRecipe] detail:', JSON.stringify(error, Object.getOwnPropertyNames(error as object)));
    throw error;
  }

  return {
    id, name: input.name, meal_date: input.meal_date, meal_slot: input.meal_slot,
    servings: input.servings, total_cost, cost_per_serving,
    is_favorite: false, favorite_order: 0,
    created_at: now, updated_at: now,
  };
}

export async function updateRecipe(id: string, input: UpdateRecipeInput): Promise<void> {
  const db = getDatabase();
  const current = await getRecipe(id);
  if (!current) throw new Error(`料理が見つかりません: ${id}`);

  const now = new Date().toISOString();
  const servings = input.servings ?? current.servings;
  const total_cost = input.total_cost ?? current.total_cost;
  const cost_per_serving =
    input.cost_per_serving ?? (servings > 0 ? total_cost / servings : 0);
  const mealSlots = input.meal_slot ?? current.meal_slot;

  await db.runAsync(
    `UPDATE recipes SET
       name = ?, meal_date = ?, meal_slot = ?, servings = ?,
       total_cost = ?, cost_per_serving = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name ?? current.name,
      input.meal_date ?? current.meal_date,
      mealSlots.join(','),
      servings, total_cost, cost_per_serving, now, id,
    ],
  );
}

export async function toggleFavorite(id: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'UPDATE recipes SET is_favorite = CASE WHEN is_favorite = 0 THEN 1 ELSE 0 END, updated_at = ? WHERE id = ?',
    [new Date().toISOString(), id],
  );
}

export async function getFavoriteRecipes(): Promise<Recipe[]> {
  const db = getDatabase();
  const raws = await db.getAllAsync<RawRecipe>(
    'SELECT * FROM recipes WHERE is_favorite = 1 ORDER BY favorite_order ASC, updated_at DESC',
  );
  return raws.map(parseRecipe);
}

export async function updateFavoriteOrder(items: Array<{ id: string; order: number }>): Promise<void> {
  const db = getDatabase();
  for (const item of items) {
    await db.runAsync(
      'UPDATE recipes SET favorite_order = ? WHERE id = ?',
      [item.order, item.id],
    );
  }
}

export async function deleteRecipe(id: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM recipes WHERE id = ?', [id]);
}

// recipe_items の cost 合計から total_cost / cost_per_serving を再計算して保存
export async function recalculateRecipeCost(recipeId: string): Promise<void> {
  const db = getDatabase();
  const recipe = await getRecipe(recipeId);
  if (!recipe) return;

  const row = await db.getFirstAsync<{ total_cost: number }>(
    'SELECT COALESCE(SUM(cost), 0) AS total_cost FROM recipe_items WHERE recipe_id = ?',
    [recipeId],
  );

  const total_cost = row?.total_cost ?? 0;
  const cost_per_serving = recipe.servings > 0 ? total_cost / recipe.servings : 0;
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE recipes SET total_cost = ?, cost_per_serving = ?, updated_at = ? WHERE id = ?',
    [total_cost, cost_per_serving, now, recipeId],
  );
}

// --- 週・月の日付ヘルパー ---

function getMondayISO(): string {
  const now = new Date();
  const day = now.getDay(); // 0=日, 1=月, ...
  const offset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + offset);
  return monday.toISOString().split('T')[0];
}

function getSundayISO(): string {
  const monday = new Date(getMondayISO());
  monday.setDate(monday.getDate() + 6);
  return monday.toISOString().split('T')[0];
}

function getFirstDayOfMonthISO(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
}

function getLastDayOfMonthISO(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
}
