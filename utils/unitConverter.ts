import type { Unit, InputUnit, Category } from '../db/schema';
import type { UnitConversions } from '../db/settings';

export const UNIT_LABELS: Record<Unit, string> = {
  g:     'g',
  ml:    'ml',
  piece: '個',
};

// 画面表示用の日本語ラベル
export const INPUT_UNIT_LABELS: Record<InputUnit, string> = {
  g:          'g',
  ml:         'ml',
  piece:      '個',
  half:       '1/2個',
  third:      '1/3個',
  quarter:    '1/4個',
  tablespoon: '大さじ',
  teaspoon:   '小さじ',
  cup:        'カップ',
  little:     '少々',
  pinch:      'ひとつまみ',
};

// 選択するだけで量が確定する固定量ユニット（数値入力不要）
export const FIXED_AMOUNT_UNITS: InputUnit[] = ['little', 'pinch', 'half', 'third', 'quarter'];

// 食材の単位・カテゴリに応じた選択可能な入力単位を返す
// 調味料(g)は大さじ・小さじも使えるようにする
export function getCompatibleInputUnits(unit: Unit, category?: Category): InputUnit[] {
  const base = COMPATIBLE_INPUT_UNITS[unit];
  if (category === 'seasoning' && unit === 'g') {
    return [...base, 'tablespoon', 'teaspoon'];
  }
  return base;
}

// 食材の単位ごとに選択可能な入力単位（AmountInput のセグメント生成に使う）
export const COMPATIBLE_INPUT_UNITS: Record<Unit, InputUnit[]> = {
  g:     ['g', 'little', 'pinch'],
  ml:    ['ml', 'tablespoon', 'teaspoon', 'cup'],
  piece: ['piece', 'half', 'third', 'quarter'],
};

/**
 * 使用量を食材の「内容量」と同じ基準単位へ変換する。
 *
 * すべての費用計算は
 *   cost = (baseAmount / total_amount) × total_price
 * という統一式で行うため、入力単位ごとに baseAmount を求めることが目的。
 *
 * - g / ml / piece : そのまま（ingredient の unit と同じスケール）
 * - half / third / quarter : piece × 比率（0.5 / 1/3 / 0.25）
 * - tablespoon / teaspoon / cup : ml に変換（設定値を使用）
 * - little / pinch : g に変換（設定値を使用、amount は「回数」）
 */
export function convertToBaseAmount(
  amount: number,
  inputUnit: InputUnit,
  conversions: UnitConversions,
): number {
  switch (inputUnit) {
    case 'g':
    case 'ml':
    case 'piece':
      return amount;

    case 'half':
      return amount * 0.5;
    case 'third':
      return amount * (1 / 3);
    case 'quarter':
      return amount * 0.25;

    case 'tablespoon':
      return amount * conversions.tablespoon_ml;
    case 'teaspoon':
      return amount * conversions.teaspoon_ml;
    case 'cup':
      return amount * conversions.cup_ml;

    case 'little':
      return amount * conversions.little_g;
    case 'pinch':
      return amount * conversions.pinch_g;
  }
}

/** 食材単位と入力単位が物理的に互換かどうかを確認する（バリデーション用） */
export function isCompatibleUnit(ingredientUnit: Unit, inputUnit: InputUnit): boolean {
  return (COMPATIBLE_INPUT_UNITS[ingredientUnit] as InputUnit[]).includes(inputUnit);
}
