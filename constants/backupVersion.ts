export const BACKUP_VERSION = 1;
export const MIN_SUPPORTED_VERSION = 1;

// バージョンアップ時の対応手順：
// 1. BACKUP_VERSIONを新しい番号に更新する
// 2. 古いバージョンからの移行処理をmigrateData()関数に追加する
// 3. MIN_SUPPORTED_VERSIONは互換性を保てる最古のバージョンに設定する

export type DataPayload = {
  ingredients: Record<string, unknown>[];
  recipes: Record<string, unknown>[];
  recipe_items: Record<string, unknown>[];
  recipe_photos: Record<string, unknown>[];
  settings: Array<{ key: string; value: string }>;
};

export function migrateData(data: DataPayload, _fromVersion: number): DataPayload {
  // v1 → v2 の移行処理例（将来追加）
  // if (_fromVersion < 2) {
  //   data.recipes = data.recipes.map(r => ({
  //     ...r,
  //     new_field: 'default_value'  // 新しいカラムのデフォルト値
  //   }))
  // }
  return data;
}
