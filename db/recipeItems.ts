import { getDatabase } from './schema';
import type { Unit, InputUnit, Category } from './schema';
import { randomUUID } from '../utils/uuid';

export type RecipeItem = {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  amount: number;
  input_unit: InputUnit;
  cost: number;
};

// 料理詳細・編集画面で使う食材情報付きの結合型
export type RecipeItemWithIngredient = RecipeItem & {
  ingredient_name: string;
  ingredient_unit: Unit;
  ingredient_category: Category;
  ingredient_total_amount: number;
  ingredient_total_price: number;
  ingredient_price_per_unit: number;
};

export type CreateRecipeItemInput = {
  recipe_id: string;
  ingredient_id: string;
  amount: number;
  input_unit: InputUnit;
  cost: number;
};

export type UpdateRecipeItemInput = Partial<{
  amount: number;
  input_unit: InputUnit;
  cost: number;
}>;

// 使用食材一覧（食材テーブルと JOIN して取得）
export async function getRecipeItems(recipeId: string): Promise<RecipeItemWithIngredient[]> {
  const db = getDatabase();
  return db.getAllAsync<RecipeItemWithIngredient>(
    `SELECT
       ri.id, ri.recipe_id, ri.ingredient_id, ri.amount, ri.input_unit, ri.cost,
       i.name        AS ingredient_name,
       i.unit        AS ingredient_unit,
       i.category    AS ingredient_category,
       i.total_amount AS ingredient_total_amount,
       i.total_price  AS ingredient_total_price,
       i.price_per_unit AS ingredient_price_per_unit
     FROM recipe_items ri
     JOIN ingredients i ON ri.ingredient_id = i.id
     WHERE ri.recipe_id = ?
     ORDER BY ri.rowid ASC`,
    [recipeId],
  );
}

export async function createRecipeItem(input: CreateRecipeItemInput): Promise<RecipeItem> {
  const db = getDatabase();
  const id = randomUUID();

  try {
    await db.runAsync(
      `INSERT INTO recipe_items (id, recipe_id, ingredient_id, amount, input_unit, cost)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, input.recipe_id, input.ingredient_id, input.amount, input.input_unit, input.cost],
    );
  } catch (error) {
    console.error('[createRecipeItem] INSERT failed:', String(error));
    console.error('[createRecipeItem] detail:', JSON.stringify(error, Object.getOwnPropertyNames(error as object)));
    throw error;
  }

  return {
    id,
    recipe_id: input.recipe_id,
    ingredient_id: input.ingredient_id,
    amount: input.amount,
    input_unit: input.input_unit,
    cost: input.cost,
  };
}

export async function updateRecipeItem(id: string, input: UpdateRecipeItemInput): Promise<void> {
  const db = getDatabase();
  const current = await db.getFirstAsync<RecipeItem>(
    'SELECT * FROM recipe_items WHERE id = ?',
    [id],
  );
  if (!current) throw new Error(`使用食材が見つかりません: ${id}`);

  await db.runAsync(
    'UPDATE recipe_items SET amount = ?, input_unit = ?, cost = ? WHERE id = ?',
    [
      input.amount ?? current.amount,
      input.input_unit ?? current.input_unit,
      input.cost ?? current.cost,
      id,
    ],
  );
}

export async function deleteRecipeItem(id: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM recipe_items WHERE id = ?', [id]);
}

// 料理編集時に既存アイテムを全件差し替えるために使う
export async function deleteRecipeItemsByRecipeId(recipeId: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM recipe_items WHERE recipe_id = ?', [recipeId]);
}
