import type { InputUnit } from '../db/schema';
import type { UnitConversions } from '../db/settings';
import { convertToBaseAmount } from './unitConverter';

type IngredientForCost = {
  total_price: number;
  total_amount: number;
};

type RecipeItemForTotal = {
  cost: number;
  category?: string;
};

/**
 * 1つの使用食材の費用を計算する。
 *
 * 計算式: cost = (baseAmount / total_amount) × total_price
 *
 * baseAmount は convertToBaseAmount() で inputUnit → 食材の基準単位 に変換した値。
 * piece / half / third / quarter は「内容量に対する比率」として扱うため
 * total_amount をそのまま分母に使って正しく機能する。
 */
export function calculateItemCost(
  ingredient: IngredientForCost,
  amount: number,
  inputUnit: InputUnit,
  conversions: UnitConversions,
  effectivePricePerUnit?: number,
): number {
  const baseAmount = convertToBaseAmount(amount, inputUnit, conversions);
  const ppu = effectivePricePerUnit ?? (ingredient.total_price / ingredient.total_amount);
  return baseAmount * ppu;
}

/** 使用食材リストの費用合計を計算する。includeSeasoning=false の場合は調味料を除外する */
export function calculateTotalCost(items: RecipeItemForTotal[], includeSeasoning = true): number {
  return items.reduce((sum, item) => {
    if (!includeSeasoning && item.category === 'seasoning') return sum;
    return sum + item.cost;
  }, 0);
}

/** 1人あたり費用を計算する */
export function calculateCostPerServing(totalCost: number, servings: number): number {
  if (servings <= 0) return 0;
  return totalCost / servings;
}

/**
 * 料理作成・編集画面でリアルタイム表示するための集計値をまとめて返す。
 * 個々の item.cost は呼び出し元で calculateItemCost() 済みとする。
 */
export function summarizeCosts(
  items: RecipeItemForTotal[],
  servings: number,
  includeSeasoning = true,
): { total_cost: number; cost_per_serving: number } {
  const total_cost = calculateTotalCost(items, includeSeasoning);
  const cost_per_serving = calculateCostPerServing(total_cost, servings);
  return { total_cost, cost_per_serving };
}

/** 金額を整数に丸めて ¥ 付き文字列にフォーマットする（合計・1人あたり費用など） */
export function formatCost(cost: number): string {
  return `¥${Math.round(cost).toLocaleString()}`;
}

/** 単価を小数点以下2桁まで表示する（末尾ゼロは除去） */
export function formatUnitPrice(price: number): string {
  const rounded = Math.round(price * 100) / 100;
  if (rounded % 1 === 0) {
    return `¥${rounded.toLocaleString()}`;
  }
  return `¥${rounded.toFixed(2).replace(/0+$/, '')}`;
}
