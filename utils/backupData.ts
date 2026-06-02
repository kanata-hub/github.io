import { getDatabase } from '../db/schema';
import type { SQLiteBindValue } from 'expo-sqlite';
import {
  BACKUP_VERSION,
  MIN_SUPPORTED_VERSION,
  migrateData,
  type DataPayload,
} from '../constants/backupVersion';

function b(v: unknown): SQLiteBindValue {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  return String(v);
}

export type BackupData = {
  version: number;
  exportedAt: string;
  appVersion: string;
  data: DataPayload;
};

export async function exportAllData(): Promise<string> {
  const db = getDatabase();

  const [ingredients, recipes, recipe_items, recipe_photos, settings] = await Promise.all([
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM ingredients'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM recipes'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM recipe_items'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM recipe_photos'),
    db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings'),
  ]);

  const backup: BackupData = {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: '1.0.0',
    data: { ingredients, recipes, recipe_items, recipe_photos, settings },
  };

  return JSON.stringify(backup);
}

function extractPayload(parsed: Record<string, unknown>): { payload: DataPayload; version: number } {
  // 旧フォーマット検出: dataフィールドがない（フラット構造）
  if (!('data' in parsed) || typeof parsed.data !== 'object' || parsed.data === null) {
    if (!Array.isArray(parsed.ingredients) || !Array.isArray(parsed.recipes)) {
      throw new Error('バックアップデータの形式が不正です');
    }
    const payload: DataPayload = {
      ingredients: parsed.ingredients as Record<string, unknown>[],
      recipes: parsed.recipes as Record<string, unknown>[],
      recipe_items: Array.isArray(parsed.recipe_items) ? parsed.recipe_items as Record<string, unknown>[] : [],
      recipe_photos: Array.isArray(parsed.recipe_photos) ? parsed.recipe_photos as Record<string, unknown>[] : [],
      settings: Array.isArray(parsed.settings) ? parsed.settings as Array<{ key: string; value: string }> : [],
    };
    return { payload, version: typeof parsed.version === 'number' ? parsed.version : 1 };
  }

  const raw = parsed.data as Record<string, unknown>;
  if (!Array.isArray(raw.ingredients) || !Array.isArray(raw.recipes)) {
    throw new Error('バックアップデータの形式が不正です');
  }
  const payload: DataPayload = {
    ingredients: raw.ingredients as Record<string, unknown>[],
    recipes: raw.recipes as Record<string, unknown>[],
    recipe_items: Array.isArray(raw.recipe_items) ? raw.recipe_items as Record<string, unknown>[] : [],
    recipe_photos: Array.isArray(raw.recipe_photos) ? raw.recipe_photos as Record<string, unknown>[] : [],
    settings: Array.isArray(raw.settings) ? raw.settings as Array<{ key: string; value: string }> : [],
  };
  return { payload, version: typeof parsed.version === 'number' ? parsed.version : 1 };
}

export async function importAllData(jsonStr: string): Promise<void> {
  const db = getDatabase();
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;

  const { payload: rawPayload, version } = extractPayload(parsed);

  if (version < MIN_SUPPORTED_VERSION) {
    throw new Error('このバックアップは古すぎて復元できません');
  }
  if (version > BACKUP_VERSION) {
    throw new Error('このバックアップは新しいバージョンで作成されています。アプリを最新版に更新してから復元してください');
  }

  const data = migrateData(rawPayload, version);

  await db.withTransactionAsync(async () => {
    // 外部キー制約の順序に従って削除
    await db.runAsync('DELETE FROM recipe_photos');
    await db.runAsync('DELETE FROM recipe_items');
    await db.runAsync('DELETE FROM recipes');
    await db.runAsync('DELETE FROM ingredients');
    await db.runAsync('DELETE FROM settings');

    for (const row of data.ingredients) {
      await db.runAsync(
        `INSERT INTO ingredients
           (id, name, total_price, total_amount, unit, category, price_per_unit,
            purchased_at, expiry_date, expiry_type, receipt_id, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b(row.id), b(row.name), b(row.total_price), b(row.total_amount),
          b(row.unit), b(row.category), b(row.price_per_unit), b(row.purchased_at),
          b(row.expiry_date ?? null), b(row.expiry_type ?? 'best_before'),
          b(row.receipt_id ?? null), b(row.status ?? 'active'), b(row.created_at),
        ],
      );
    }

    for (const row of data.recipes) {
      await db.runAsync(
        `INSERT INTO recipes
           (id, name, meal_date, meal_slot, servings, total_cost, cost_per_serving,
            created_at, updated_at, exclude_from_stats, is_favorite, favorite_order,
            is_eating_out, eating_out_price, eating_out_name, comparison_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b(row.id), b(row.name), b(row.meal_date), b(row.meal_slot),
          b(row.servings), b(row.total_cost), b(row.cost_per_serving),
          b(row.created_at), b(row.updated_at),
          b(row.exclude_from_stats ?? 0), b(row.is_favorite ?? 0), b(row.favorite_order ?? 0),
          b(row.is_eating_out ?? 0), b(row.eating_out_price ?? null),
          b(row.eating_out_name ?? null), b(row.comparison_price ?? null),
        ],
      );
    }

    for (const row of data.recipe_items) {
      await db.runAsync(
        `INSERT INTO recipe_items (id, recipe_id, ingredient_id, amount, input_unit, cost)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [b(row.id), b(row.recipe_id), b(row.ingredient_id), b(row.amount), b(row.input_unit), b(row.cost)],
      );
    }

    for (const row of data.recipe_photos) {
      await db.runAsync(
        `INSERT INTO recipe_photos (id, recipe_id, image_uri, display_order, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [b(row.id), b(row.recipe_id), b(row.image_uri), b(row.display_order), b(row.created_at)],
      );
    }

    for (const row of data.settings) {
      await db.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?)',
        [row.key, row.value],
      );
    }
  });
}
