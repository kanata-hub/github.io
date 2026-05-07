/** ISO8601 日付文字列を YYYY/MM/DD 形式にフォーマット */
export function formatDate(isoDate: string): string {
  const d = new Date(isoDate);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

/** 購入日からの経過日数を返す */
export function getDaysSincePurchase(purchasedAt: string): number {
  const purchased = new Date(purchasedAt);
  const now = new Date();
  return Math.floor((now.getTime() - purchased.getTime()) / (1000 * 60 * 60 * 24));
}

/** Date オブジェクトをローカル日時基準で YYYY-MM-DD 形式に変換する */
export function toLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 今日の日付を YYYY-MM-DD 形式で返す */
export function todayISO(): string {
  return toLocalDateISO(new Date());
}

/** 指定日付が未来かどうか（料理日付の入力バリデーション用） */
export function isFutureDate(isoDate: string): boolean {
  return isoDate > todayISO();
}

/** 履歴画面のセクションヘッダー用（例: 5月3日（土）） */
export function formatSectionDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  return `${d.getMonth() + 1}月${d.getDate()}日（${weekdays[d.getDay()]}）`;
}

/** 今週月曜日の日付を YYYY-MM-DD 形式で返す */
export function getMondayISO(): string {
  const now = new Date();
  const day = now.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + offset);
  return monday.toISOString().split('T')[0];
}
