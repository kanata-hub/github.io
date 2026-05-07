import type { Category } from '../db/schema';

export type CategoryFilter = Category | 'all';

export const CATEGORY_LABELS: Record<Category, string> = {
  meat_fish: '肉・魚',
  vegetable: '野菜',
  seasoning: '調味料',
  other:     'その他',
};

export const CATEGORY_FILTER_LABELS: Record<CategoryFilter, string> = {
  all:       'すべて',
  meat_fish: '肉・魚',
  vegetable: '野菜',
  seasoning: '調味料',
  other:     'その他',
};

export const CATEGORY_FILTERS: CategoryFilter[] = [
  'all', 'meat_fish', 'vegetable', 'seasoning', 'other',
];
