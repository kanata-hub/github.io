import type { MealSlot } from '../db/schema';

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: '朝食',
  lunch:     '昼食',
  dinner:    '夕食',
};

export const MEAL_SLOT_COLORS: Record<MealSlot, string> = {
  breakfast: '#ECD283',
  lunch:     '#83D2EC',
  dinner:    '#EC9E83',
};

export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];
