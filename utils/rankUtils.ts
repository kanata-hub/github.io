import { RANK_DEFINITIONS } from '../constants/ranks';
import type { Rank } from '../constants/ranks';

/** 週間自炊食数からランク（称号・絵文字）を返す */
export function getRank(mealCount: number): Rank {
  for (const def of RANK_DEFINITIONS) {
    if (mealCount >= def.minMeals) {
      return { title: def.title, emoji: def.emoji };
    }
  }
  return { title: 'キッチン見習い', emoji: '🌱' };
}

/** 週間自炊食数からランクレベル（0〜6）を返す。0が最低、6が最高 */
export function getRankLevel(mealCount: number): number {
  const idx = RANK_DEFINITIONS.findIndex((def) => mealCount >= def.minMeals);
  if (idx < 0) return 0;
  return RANK_DEFINITIONS.length - 1 - idx;
}
