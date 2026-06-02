import * as Notifications from 'expo-notifications';
import { getSetting } from '../db/settings';

export function setupNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function cancelWeeklyNotification(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function scheduleWeeklyNotification(
  weekday: number,
  hour: number,
  minute: number,
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '今週もお疲れさまでした！ 🍳',
      body: '今週の自炊記録を振り返ってみましょう',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday,
      hour,
      minute,
    },
  });
}

export async function scheduleWeeklyNotificationWithRank(
  mealCount: number,
  savings: number,
  rankTitle: string,
  weekday: number,
  hour: number,
  minute: number,
): Promise<void> {
  let body: string;
  if (mealCount === 0) {
    body = '来週は自炊に挑戦してみましょう！';
  } else if (mealCount <= 2) {
    body = `今週は${mealCount}食自炊できました！来週も頑張りましょう 💪`;
  } else if (mealCount <= 7) {
    body = `今週は${mealCount}食自炊して¥${savings.toLocaleString()}節約！称号：${rankTitle}`;
  } else {
    body = `今週は${mealCount}食も自炊！¥${savings.toLocaleString()}節約の${rankTitle}です👑`;
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '今週もお疲れさまでした！ 🍳',
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday,
      hour,
      minute,
    },
  });
}

// OS の現在の通知許可ステータスを返す（プロンプトは出さない）
export async function getNotificationOsStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

// スケジュール済み通知が存在しない場合のみ再登録する（アプリ再起動・再インストール後の復旧用）
export async function rescheduleIfMissing(
  weekday: number,
  hour: number,
  minute: number,
): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  if (scheduled.length === 0) {
    await scheduleWeeklyNotification(weekday, hour, minute);
  }
}

// ON トグル時に呼ぶ。OS 許可状態に応じて分岐し、結果を返す
export type SchedulePermissionResult =
  | 'scheduled'           // authorized/provisional → スケジュール成功
  | 'prompted_granted'    // notDetermined → 許可プロンプト → 許可 → スケジュール成功
  | 'prompted_denied'     // notDetermined → 許可プロンプト → 拒否
  | 'os_denied';          // denied → OS レベルで拒否済み（設定アプリへ誘導が必要）

export async function scheduleWithPermissionCheck(
  weekday: number,
  hour: number,
  minute: number,
): Promise<SchedulePermissionResult> {
  const { status } = await Notifications.getPermissionsAsync();

  if (status === 'granted') {
    await scheduleWeeklyNotification(weekday, hour, minute);
    return 'scheduled';
  }

  if (status === 'undetermined') {
    const { status: newStatus } = await Notifications.requestPermissionsAsync();
    if (newStatus === 'granted') {
      await scheduleWeeklyNotification(weekday, hour, minute);
      return 'prompted_granted';
    }
    return 'prompted_denied';
  }

  // status === 'denied'
  return 'os_denied';
}

// アプリ起動時に呼ぶ。OS 許可状態の確認のみ行い、denied でも再プロンプトしない
export async function initNotifications(): Promise<void> {
  try {
    const enabled = (await getSetting('notification_enabled')) ?? 'true';
    if (enabled !== 'true') return;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const weekday = parseInt((await getSetting('notification_weekday')) ?? '1');
    const hour    = parseInt((await getSetting('notification_hour'))    ?? '20');
    const minute  = parseInt((await getSetting('notification_minute'))  ?? '0');

    await scheduleWeeklyNotification(weekday, hour, minute);
  } catch {
    // 通知スケジュールの失敗はサイレントに無視
  }
}
