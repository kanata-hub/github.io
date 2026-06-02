export type Rank = {
  title: string;
  emoji: string;
};

export const RANK_DEFINITIONS: ReadonlyArray<{
  minMeals: number;
  title: string;
  emoji: string;
}> = [
  { minMeals: 14, title: '伝説の自炊王', emoji: '👑' },
  { minMeals: 11, title: '節約料理人', emoji: '💰' },
  { minMeals: 8,  title: '自炊マスター', emoji: '⭐' },
  { minMeals: 5,  title: 'マイキッチン常連', emoji: '🏠' },
  { minMeals: 3,  title: '週末シェフ', emoji: '👨‍🍳' },
  { minMeals: 1,  title: '自炊スターター', emoji: '🍳' },
  { minMeals: 0,  title: 'キッチン見習い', emoji: '🌱' },
];
