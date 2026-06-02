export type AppTheme = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  cardBg: string;
  text: string;
  mealSlotBreakfast: string;
  mealSlotLunch: string;
  mealSlotDinner: string;
};

export type ThemeName = 'vitamin' | 'green' | 'cool' | 'mono';

export const THEMES: Record<ThemeName, AppTheme> = {
  vitamin: {
    primary: '#FB6D6E',
    secondary: '#FB6FB5',
    accent: '#FDCFA1',
    background: '#fff5f5',
    cardBg: '#ffffff',
    text: '#5a0020',
    mealSlotBreakfast: '#FDCFA1',
    mealSlotLunch: '#FB6FB5',
    mealSlotDinner: '#FB6D6E',
  },
  green: {
    primary: '#a6c544',
    secondary: '#24a368',
    accent: '#f6edb3',
    background: '#f7faf0',
    cardBg: '#ffffff',
    text: '#2a3a0a',
    mealSlotBreakfast: '#f6edb3',
    mealSlotLunch: '#24a368',
    mealSlotDinner: '#a6c544',
  },
  cool: {
    primary: '#98D3E7',
    secondary: '#98ABE7',
    accent: '#98E7D3',
    background: '#F0F8FC',
    cardBg: '#ffffff',
    text: '#0a2a3d',
    mealSlotBreakfast: '#98E7D3',
    mealSlotLunch: '#98D3E7',
    mealSlotDinner: '#98ABE7',
  },
  mono: {
    primary: '#32495f',
    secondary: '#bdc6ca',
    accent: '#889291',
    background: '#f5f7f8',
    cardBg: '#ffffff',
    text: '#1a2530',
    mealSlotBreakfast: '#bdc6ca',
    mealSlotLunch: '#889291',
    mealSlotDinner: '#32495f',
  },
};

export const THEME_LABELS: Record<ThemeName, string> = {
  vitamin: 'ビタミン',
  green: 'ベジタブル',
  cool: 'クール',
  mono: 'モノクロ',
};

export const THEME_NAMES: ThemeName[] = ['vitamin', 'green', 'cool', 'mono'];

// カードの背景色（レベル0〜6）
export const CARD_BACKGROUNDS: Record<ThemeName, readonly string[]> = {
  vitamin: ['#fff0f2', '#ffe4e8', '#ffd4dc', '#ffb0bc', '#cc4455', '#d83c58', '#F0566D'],
  green:   ['#f7faf0', '#eaf3d8', '#d4e8b0', '#c8e090', '#4a9030', '#2a8050', '#24a368'],
  cool:    ['#f0f8fc', '#e0f0f8', '#c0e4f2', '#98D3E7', '#3870a8', '#4060b0', '#5870c0'],
  mono:    ['#f5f7f8', '#e8ecee', '#d0d8de', '#bdc6ca', '#485860', '#2a3a48', '#32495f'],
};

// カードのテキスト色（レベル0〜6） 低レベル=暗色 / 高レベル=白
export const CARD_TEXT_COLORS: Record<ThemeName, readonly string[]> = {
  vitamin: ['#a01030', '#a01030', '#8a0020', '#6a0020', '#ffffff', '#ffffff', '#ffffff'],
  green:   ['#2a4a0a', '#2a4a0a', '#1a3a0a', '#1a3a0a', '#ffffff', '#ffffff', '#ffffff'],
  cool:    ['#0a2a3d', '#0a2a3d', '#0a2a3d', '#0a3a50', '#ffffff', '#ffffff', '#ffffff'],
  mono:    ['#32495f', '#32495f', '#223344', '#223344', '#ffffff', '#ffffff', '#ffffff'],
};

/** 背景色の輝度から白または theme.text を選んで読みやすいテキスト色を返す */
export function getContrastColor(hexColor: string, darkText: string): string {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? darkText : '#ffffff';
}
