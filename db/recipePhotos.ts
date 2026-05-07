import { getDatabase } from './schema';
import { randomUUID } from '../utils/uuid';

export type RecipePhoto = {
  id: string;
  recipe_id: string;
  image_uri: string;
  display_order: number;
  created_at: string;
};

export type CreateRecipePhotoInput = {
  recipe_id: string;
  image_uri: string;
  display_order?: number;
};

// display_order の昇順で返す（一覧・詳細画面共通）
export async function getRecipePhotos(recipeId: string): Promise<RecipePhoto[]> {
  const db = getDatabase();
  return db.getAllAsync<RecipePhoto>(
    'SELECT * FROM recipe_photos WHERE recipe_id = ? ORDER BY display_order ASC',
    [recipeId],
  );
}

// 一覧画面のサムネイル用（先頭1枚のみ）
export async function getRecipeThumbnail(recipeId: string): Promise<RecipePhoto | null> {
  const db = getDatabase();
  return db.getFirstAsync<RecipePhoto>(
    'SELECT * FROM recipe_photos WHERE recipe_id = ? ORDER BY display_order ASC LIMIT 1',
    [recipeId],
  );
}

export async function createRecipePhoto(input: CreateRecipePhotoInput): Promise<RecipePhoto> {
  const db = getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();

  // display_order 未指定なら現在の最大値 + 1 を自動付与
  let displayOrder = input.display_order;
  if (displayOrder === undefined) {
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      'SELECT MAX(display_order) AS max_order FROM recipe_photos WHERE recipe_id = ?',
      [input.recipe_id],
    );
    displayOrder = (maxRow?.max_order ?? -1) + 1;
  }

  await db.runAsync(
    `INSERT INTO recipe_photos (id, recipe_id, image_uri, display_order, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, input.recipe_id, input.image_uri, displayOrder, now],
  );

  return { id, recipe_id: input.recipe_id, image_uri: input.image_uri, display_order: displayOrder, created_at: now };
}

// 編集モードでの並び替え
export async function updatePhotoOrder(id: string, displayOrder: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'UPDATE recipe_photos SET display_order = ? WHERE id = ?',
    [displayOrder, id],
  );
}

// 写真削除（ファイル削除は呼び出し元で行う）
export async function deleteRecipePhoto(id: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM recipe_photos WHERE id = ?', [id]);
}

// 料理削除時の一括削除（ON DELETE CASCADE でも呼べるが明示的に使う場合用）
export async function deleteRecipePhotosByRecipeId(recipeId: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM recipe_photos WHERE recipe_id = ?', [recipeId]);
}

// 一覧画面のサムネイル一括取得（recipeId → 先頭画像URIのMap）
export async function getRecipeThumbnails(recipeIds: string[]): Promise<Map<string, string>> {
  if (recipeIds.length === 0) return new Map();
  const db = getDatabase();
  const placeholders = recipeIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{ recipe_id: string; image_uri: string }>(
    `SELECT rp.recipe_id, rp.image_uri
     FROM recipe_photos rp
     INNER JOIN (
       SELECT recipe_id, MIN(display_order) AS min_order
       FROM recipe_photos
       WHERE recipe_id IN (${placeholders})
       GROUP BY recipe_id
     ) sub ON rp.recipe_id = sub.recipe_id AND rp.display_order = sub.min_order`,
    recipeIds,
  );
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.recipe_id, row.image_uri);
  }
  return map;
}
