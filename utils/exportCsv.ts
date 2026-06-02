import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { getRecipes } from '../db/recipes';
import { getAppSettings } from '../db/settings';
import { MEAL_SLOT_LABELS } from '../constants/mealSlots';

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatCsvDate(isoDate: string): string {
  return isoDate.replace(/-/g, '/');
}

function formatAmount(amount: number): string {
  return `¥${Math.round(amount)}`;
}

export async function exportRecipesCsv(): Promise<void> {
  const [recipes, settings] = await Promise.all([getRecipes(), getAppSettings()]);

  if (recipes.length === 0) {
    throw new Error('empty');
  }

  const defaultDiningPrice = settings.dining_out_price_per_person;
  const header = '料理名,日付,食事区分,人前数,食材費,外食想定価格,節約額,自炊/外食,メモ';

  const rows = recipes.map((recipe) => {
    const name = csvEscape(recipe.name);
    const date = formatCsvDate(recipe.meal_date);
    const slots = csvEscape(recipe.meal_slot.map((s) => MEAL_SLOT_LABELS[s]).join('/'));
    const servings = recipe.servings;
    const totalCost = formatAmount(recipe.total_cost);

    const diningPrice = recipe.comparison_price ?? defaultDiningPrice;
    const diningTotal = diningPrice * servings * recipe.meal_slot.length;
    const savings = diningTotal - recipe.total_cost;

    const diningPriceStr = formatAmount(diningPrice);
    const savingsStr = formatAmount(savings);
    const type = recipe.is_eating_out ? '外食' : '自炊';
    const memo = csvEscape(recipe.eating_out_name ?? '');

    return [name, date, slots, servings, totalCost, diningPriceStr, savingsStr, type, memo].join(',');
  });

  const bom = '﻿';
  const csvContent = bom + header + '\n' + rows.join('\n');

  const fileUri = FileSystem.documentDirectory + 'tsukurogo_recipes.csv';
  await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: 'utf8' });

  await Sharing.shareAsync(fileUri, {
    mimeType: 'text/csv',
    dialogTitle: '料理記録をエクスポート',
    UTI: 'public.comma-separated-values-text',
  });
}
