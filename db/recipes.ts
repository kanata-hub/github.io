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
  exclude_from_stats: boolean;
  is_eating_out: boolean;
  eating_out_price: number | null;
  eating_out_name: string | null;
  comparison_price: number | null;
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
  exclude_from_stats?: boolean;
  is_eating_out?: boolean;
  eating_out_price?: number | null;
  eating_out_name?: string | null;
  comparison_price?: number | null;
};

export type UpdateRecipeInput = Partial<{
  name: string;
  meal_date: string;
  meal_slot: MealSlot[];
  servings: number;
  total_cost: number;
  cost_per_serving: number;
  exclude_from_stats: boolean;
  is_eating_out: boolean;
  eating_out_price: number | null;
  eating_out_name: string | null;
  comparison_price: number | null;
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

// SQLiteから取得した生データ（meal_slotはカンマ区切り文字列、boolean系は0/1の整数）
type RawRecipe = Omit<Recipe, 'meal_slot' | 'is_favorite' | 'exclude_from_stats' | 'is_eating_out'> & {
  meal_slot: string;
  is_favorite: number;
  exclude_from_stats: number;
  is_eating_out: number;
};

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
    exclude_from_stats: raw.exclude_from_stats !== 0,
    is_eating_out: raw.is_eating_out !== 0,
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

// カレンダービュー用：指定年月の全料理を返す
export async function getRecipesByMonth(year: number, month: number): Promise<Recipe[]> {
  const db = getDatabase();
  const m = String(month + 1).padStart(2, '0');
  const firstDay = `${year}-${m}-01`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lastDay = `${year}-${m}-${String(daysInMonth).padStart(2, '0')}`;
  const raws = await db.getAllAsync<RawRecipe>(
    `SELECT * FROM recipes WHERE meal_date >= ? AND meal_date <= ? ORDER BY meal_date ASC, meal_slot ASC`,
    [firstDay, lastDay],
  );
  return raws.map(parseRecipe);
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
     FROM recipes WHERE meal_date >= ? AND meal_date <= ? AND exclude_from_stats = 0`,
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
    `SELECT COALESCE(SUM(COALESCE(comparison_price, ?) * servings * (length(meal_slot) - length(replace(meal_slot, ',', '')) + 1) - total_cost), 0) AS weekly_savings
     FROM recipes WHERE meal_date >= ? AND meal_date <= ? AND exclude_from_stats = 0`,
    [diningOutPricePerPerson, getMondayISO(), getSundayISO()],
  );
  return row?.weekly_savings ?? 0;
}

// ダッシュボード用（任意期間の集計）
export async function getWeeklyStatsByRange(startDate: string, endDate: string): Promise<WeeklyStats> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ total_cost: number; meal_count: number }>(
    `SELECT COALESCE(SUM(total_cost), 0) AS total_cost,
            COALESCE(SUM(servings * (length(meal_slot) - length(replace(meal_slot, ',', '')) + 1)), 0) AS meal_count
     FROM recipes WHERE meal_date >= ? AND meal_date <= ? AND exclude_from_stats = 0`,
    [startDate, endDate],
  );
  const total_cost = row?.total_cost ?? 0;
  const meal_count = row?.meal_count ?? 0;
  return {
    total_cost,
    meal_count,
    avg_cost_per_meal: meal_count > 0 ? total_cost / meal_count : 0,
  };
}

// ダッシュボード用（任意期間の節約合計）
export async function getWeeklySavingsByRange(
  startDate: string,
  endDate: string,
  diningOutPricePerPerson: number,
): Promise<number> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ weekly_savings: number }>(
    `SELECT COALESCE(SUM(COALESCE(comparison_price, ?) * servings * (length(meal_slot) - length(replace(meal_slot, ',', '')) + 1) - total_cost), 0) AS weekly_savings
     FROM recipes WHERE meal_date >= ? AND meal_date <= ? AND exclude_from_stats = 0`,
    [diningOutPricePerPerson, startDate, endDate],
  );
  return row?.weekly_savings ?? 0;
}

export async function createRecipe(input: CreateRecipeInput): Promise<Recipe> {
  const db = getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const total_cost = input.total_cost ?? 0;
  const cost_per_serving = input.cost_per_serving ?? 0;
  const exclude_from_stats = input.exclude_from_stats ? 1 : 0;
  const is_eating_out = input.is_eating_out ? 1 : 0;
  const eating_out_price = input.eating_out_price ?? null;
  const eating_out_name = input.eating_out_name ?? null;
  const comparison_price = input.comparison_price ?? null;

  await db.runAsync(
    `INSERT INTO recipes
       (id, name, meal_date, meal_slot, servings, total_cost, cost_per_serving,
        exclude_from_stats, is_eating_out, eating_out_price, eating_out_name,
        comparison_price, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.name, input.meal_date, input.meal_slot.join(','), input.servings,
     total_cost, cost_per_serving, exclude_from_stats, is_eating_out,
     eating_out_price, eating_out_name, comparison_price, now, now],
  );

  return {
    id, name: input.name, meal_date: input.meal_date, meal_slot: input.meal_slot,
    servings: input.servings, total_cost, cost_per_serving,
    is_favorite: false, favorite_order: 0,
    exclude_from_stats: input.exclude_from_stats ?? false,
    is_eating_out: input.is_eating_out ?? false,
    eating_out_price, eating_out_name, comparison_price,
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

  const exclude_from_stats = input.exclude_from_stats !== undefined
    ? (input.exclude_from_stats ? 1 : 0)
    : (current.exclude_from_stats ? 1 : 0);

  const is_eating_out = input.is_eating_out !== undefined
    ? (input.is_eating_out ? 1 : 0)
    : (current.is_eating_out ? 1 : 0);

  const eating_out_price = input.eating_out_price !== undefined
    ? input.eating_out_price
    : current.eating_out_price;

  const eating_out_name = input.eating_out_name !== undefined
    ? input.eating_out_name
    : current.eating_out_name;

  const comparison_price = input.comparison_price !== undefined
    ? input.comparison_price
    : current.comparison_price;

  await db.runAsync(
    `UPDATE recipes SET
       name = ?, meal_date = ?, meal_slot = ?, servings = ?,
       total_cost = ?, cost_per_serving = ?, exclude_from_stats = ?,
       is_eating_out = ?, eating_out_price = ?, eating_out_name = ?,
       comparison_price = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name ?? current.name,
      input.meal_date ?? current.meal_date,
      mealSlots.join(','),
      servings, total_cost, cost_per_serving, exclude_from_stats,
      is_eating_out, eating_out_price, eating_out_name,
      comparison_price, now, id,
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
