import * as SQLite from 'expo-sqlite';

export type Unit = 'g' | 'ml' | 'piece';
export type Category = 'meat_fish' | 'vegetable' | 'seasoning' | 'other';
export type IngredientStatus = 'active' | 'needs_review' | 'used_up';
export type ExpiryType = 'best_before' | 'use_by';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
export type InputUnit =
  | 'g'
  | 'ml'
  | 'piece'
  | 'half'
  | 'third'
  | 'quarter'
  | 'tablespoon'
  | 'teaspoon'
  | 'cup'
  | 'little'
  | 'pinch';

let db: SQLite.SQLiteDatabase | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    throw new Error('データベースが初期化されていません。initDatabase() を先に呼び出してください。');
  }
  return db;
}

export async function initDatabase(): Promise<void> {
  // 初期化完了までローカル変数で保持し、完了後にのみグローバルにセットする
  const connection = await SQLite.openDatabaseAsync('recipe_cost.db');

  // journal_mode = WAL は環境によって失敗するため独立して try-catch
  try {
    await connection.execAsync('PRAGMA journal_mode = WAL;');
  } catch (e) {
    console.warn('[initDatabase] WAL mode failed (fallback to default):', e);
  }

  // foreign_keys は DDL より前に有効化
  await connection.execAsync('PRAGMA foreign_keys = ON;');

  // expo-sqlite v16 の multi-statement execAsync が環境によって失敗するため 1 文ずつ実行
  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      total_price REAL NOT NULL,
      total_amount REAL NOT NULL,
      unit TEXT NOT NULL,
      category TEXT NOT NULL,
      price_per_unit REAL NOT NULL,
      purchased_at TEXT NOT NULL,
      receipt_id TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );
  `);

  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      meal_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL,
      servings INTEGER NOT NULL DEFAULT 1,
      total_cost REAL NOT NULL DEFAULT 0,
      cost_per_serving REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS recipe_items (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
      amount REAL NOT NULL,
      input_unit TEXT NOT NULL,
      cost REAL NOT NULL
    );
  `);

  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS recipe_photos (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      image_uri TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY,
      scanned_at TEXT NOT NULL,
      raw_text TEXT,
      created_at TEXT NOT NULL
    );
  `);

  await connection.execAsync(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  await insertDefaultSettings(connection);

  // マイグレーション: ingredients に expiry_date カラムを追加（既存DBとの互換性）
  try {
    await connection.execAsync(
      'ALTER TABLE ingredients ADD COLUMN expiry_date TEXT;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に exclude_from_stats カラムを追加（既存DBとの互換性）
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN exclude_from_stats INTEGER NOT NULL DEFAULT 0;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に is_favorite カラムを追加（既存DBとの互換性）
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に favorite_order カラムを追加（既存DBとの互換性）
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN favorite_order INTEGER NOT NULL DEFAULT 0;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: ingredients に expiry_type カラムを追加（既存DBとの互換性）
  try {
    await connection.execAsync(
      "ALTER TABLE ingredients ADD COLUMN expiry_type TEXT NOT NULL DEFAULT 'best_before';",
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に is_eating_out カラムを追加
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN is_eating_out INTEGER NOT NULL DEFAULT 0;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に eating_out_price カラムを追加
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN eating_out_price REAL;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に eating_out_name（店名）カラムを追加
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN eating_out_name TEXT;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // マイグレーション: recipes に comparison_price（外食想定単価）カラムを追加
  try {
    await connection.execAsync(
      'ALTER TABLE recipes ADD COLUMN comparison_price REAL;',
    );
  } catch {
    // カラムが既に存在する場合は無視
  }

  // すべての初期化が完了してからグローバル変数に代入
  db = connection;
}

// 設定のデフォルト値（存在しない場合のみ挿入）
async function insertDefaultSettings(database: SQLite.SQLiteDatabase): Promise<void> {
  const defaults: Record<string, string> = {
    price_basis: 'latest',           // 'latest' | 'average'
    include_seasoning: 'true',       // 調味料を計算に含める
    expiry_warning_days_1: '7',      // 残量少の警告しきい値（日）
    expiry_warning_days_2: '14',     // 期限注意の警告しきい値（日）
    unit_tablespoon_ml: '15',        // 大さじ1 = 15 ml
    unit_teaspoon_ml: '5',           // 小さじ1 = 5 ml
    unit_cup_ml: '200',              // 1カップ = 200 ml
    unit_little_g: '0.5',           // 少々 = 0.5 g
    unit_pinch_g: '1',              // ひとつまみ = 1 g
    dining_out_price_per_person: '800', // 外食の平均単価（円/人）
    notification_enabled: 'true',      // 週次通知のON/OFF
    notification_weekday: '1',         // 通知曜日（1=日曜）
    notification_hour: '20',           // 通知時刻（時）
    notification_minute: '0',          // 通知時刻（分）
  };

  for (const [key, value] of Object.entries(defaults)) {
    await database.runAsync(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      [key, value],
    );
  }
}
