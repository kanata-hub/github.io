/** ISO8601 日付文字列を YYYY/MM/DD 形式にフォーマット */
export function formatDate(isoDate: string): string {
  // new Date("YYYY-MM-DD") はUTC 0時と解釈されタイムゾーンによって日付がずれるため文字列分割で処理
  const [y, m, d] = isoDate.split('-');
  return `${y}/${m}/${d}`;
}

/** 購入日からの経過日数を返す（ローカル時間基準） */
export function getDaysSincePurchase(purchasedAt: string): number {
  // YYYY-MM-DD をローカル 0時として解釈するため年月日を個別に渡す
  const [y, m, d] = purchasedAt.split('-').map(Number);
  const purchased = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((today.getTime() - purchased.getTime()) / (1000 * 60 * 60 * 24));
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

/** 賞味期限までの残り日数を返す（当日=0、過去=負の値、ローカル時間基準） */
export function getDaysUntilExpiry(expiryDate: string): number {
  const [y, m, d] = expiryDate.split('-').map(Number);
  const expiry = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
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

/** 指定した週数前（0=今週）の月曜〜日曜日付をローカル時刻基準で返す */
export function getWeekRange(weeksAgo: number): { monday: string; sunday: string } {
  const now = new Date();
  const day = now.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + offset - weeksAgo * 7);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { monday: toLocalDateISO(monday), sunday: toLocalDateISO(sunday) };
}
