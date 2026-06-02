import { getDatabase } from './schema';

export type PriceBasis = 'latest' | 'average';

export type UnitConversions = {
  tablespoon_ml: number;
  teaspoon_ml: number;
  cup_ml: number;
  little_g: number;
  pinch_g: number;
};

export type AppSettings = {
  price_basis: PriceBasis;
  include_seasoning: boolean;
  expiry_warning_days_1: number;
  expiry_warning_days_2: number;
  unit_conversions: UnitConversions;
  dining_out_price_per_person: number;
};

export async function getSetting(key: string): Promise<string | null> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const db = getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// 全設定を型付きオブジェクトとして取得
export async function getAppSettings(): Promise<AppSettings> {
  const raw = await getAllSettings();
  return {
    price_basis: (raw['price_basis'] ?? 'latest') as PriceBasis,
    include_seasoning: (raw['include_seasoning'] ?? 'true') === 'true',
    expiry_warning_days_1: Number(raw['expiry_warning_days_1'] ?? '7'),
    expiry_warning_days_2: Number(raw['expiry_warning_days_2'] ?? '14'),
    unit_conversions: {
      tablespoon_ml: Number(raw['unit_tablespoon_ml'] ?? '15'),
      teaspoon_ml: Number(raw['unit_teaspoon_ml'] ?? '5'),
      cup_ml: Number(raw['unit_cup_ml'] ?? '200'),
      little_g: Number(raw['unit_little_g'] ?? '0.5'),
      pinch_g: Number(raw['unit_pinch_g'] ?? '1'),
    },
    dining_out_price_per_person: Number(raw['dining_out_price_per_person'] ?? '800'),
  };
}

// 設定画面から一括更新する
export type NotificationSettings = {
  notification_enabled: boolean;
  notification_weekday: number;
  notification_hour: number;
  notification_minute: number;
};

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const raw = await getAllSettings();
  return {
    notification_enabled: (raw['notification_enabled'] ?? 'true') === 'true',
    notification_weekday: parseInt(raw['notification_weekday'] ?? '1'),
    notification_hour:    parseInt(raw['notification_hour']    ?? '20'),
    notification_minute:  parseInt(raw['notification_minute']  ?? '0'),
  };
}

export async function setNotificationSettings(s: Partial<NotificationSettings>): Promise<void> {
  const ops: Promise<void>[] = [];
  if (s.notification_enabled !== undefined) ops.push(setSetting('notification_enabled', String(s.notification_enabled)));
  if (s.notification_weekday !== undefined) ops.push(setSetting('notification_weekday', String(s.notification_weekday)));
  if (s.notification_hour    !== undefined) ops.push(setSetting('notification_hour',    String(s.notification_hour)));
  if (s.notification_minute  !== undefined) ops.push(setSetting('notification_minute',  String(s.notification_minute)));
  await Promise.all(ops);
}

export async function setAppSettings(settings: Partial<AppSettings>): Promise<void> {
  const ops: Promise<void>[] = [];

  if (settings.price_basis !== undefined) {
    ops.push(setSetting('price_basis', settings.price_basis));
  }
  if (settings.include_seasoning !== undefined) {
    ops.push(setSetting('include_seasoning', String(settings.include_seasoning)));
  }
  if (settings.expiry_warning_days_1 !== undefined) {
    ops.push(setSetting('expiry_warning_days_1', String(settings.expiry_warning_days_1)));
  }
  if (settings.expiry_warning_days_2 !== undefined) {
    ops.push(setSetting('expiry_warning_days_2', String(settings.expiry_warning_days_2)));
  }
  if (settings.unit_conversions !== undefined) {
    const uc = settings.unit_conversions;
    ops.push(setSetting('unit_tablespoon_ml', String(uc.tablespoon_ml)));
    ops.push(setSetting('unit_teaspoon_ml', String(uc.teaspoon_ml)));
    ops.push(setSetting('unit_cup_ml', String(uc.cup_ml)));
    ops.push(setSetting('unit_little_g', String(uc.little_g)));
    ops.push(setSetting('unit_pinch_g', String(uc.pinch_g)));
  }
  if (settings.dining_out_price_per_person !== undefined) {
    ops.push(setSetting('dining_out_price_per_person', String(settings.dining_out_price_per_person)));
  }

  await Promise.all(ops);
}
