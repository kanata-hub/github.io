import { useCallback, useEffect, useRef, useState } from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getAppSettings, setAppSettings, getSetting, setSetting, getNotificationSettings, setNotificationSettings } from '../../db/settings';
import type { AppSettings, PriceBasis } from '../../db/settings';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/themes';
import { THEMES, THEME_LABELS, THEME_NAMES } from '../../constants/themes';
import type { ThemeName } from '../../constants/themes';
import { StatusBar } from 'expo-status-bar';
import {
  signInToGoogle,
  signOutFromGoogle,
  getGoogleCurrentUser,
  uploadBackup,
  downloadAndRestore,
} from '../../utils/googleBackup';
import type { GoogleUser } from '../../utils/googleBackup';
import {
  scheduleWeeklyNotification,
  cancelWeeklyNotification,
  scheduleWithPermissionCheck,
  getNotificationOsStatus,
  rescheduleIfMissing,
} from '../../utils/notifications';
import { exportRecipesCsv } from '../../utils/exportCsv';

type AppleUser = {
  email: string | null;
  fullName: string | null;
  userIdentifier: string;
};

function formatBackupDate(isoStr: string): string {
  const d = new Date(isoStr);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${min}`;
}

export default function SettingsScreen() {
  const { theme, themeName, setThemeName } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [diningOutPrice, setDiningOutPrice] = useState('');
  const [conversions, setConversions] = useState({
    tablespoon_ml: '',
    teaspoon_ml: '',
    cup_ml: '',
    little_g: '',
    pinch_g: '',
  });

  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [appleUser, setAppleUser] = useState<AppleUser | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  // 通知設定
  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [notificationWeekday, setNotificationWeekday] = useState(1);
  const [notificationHour, setNotificationHour] = useState(20);
  const [notificationMinute, setNotificationMinute] = useState(0);
  const [showTimePicker, setShowTimePicker] = useState(false);
  // 初回フォーカスは load() に任せ、2回目以降のフォーカスで通知再評価を実行する
  const hasFocusedOnce = useRef(false);

  useEffect(() => {
    load();
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
      getSetting('apple_signin_user').then((v) => {
        if (v) setAppleUser(JSON.parse(v) as AppleUser);
      }).catch(() => {});
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setGoogleUser(getGoogleCurrentUser());
      getSetting('last_backup_at').then(setLastBackupAt).catch(() => {});

      // 初回フォーカスは load() が担当するためスキップ
      if (!hasFocusedOnce.current) {
        hasFocusedOnce.current = true;
        return;
      }

      // 2回目以降: 設定アプリ・他画面からの復帰時に通知の OS 許可状態を再評価する
      (async () => {
        try {
          const ns = await getNotificationSettings();
          const osStatus = await getNotificationOsStatus();

          // 曜日・時刻は常に DB から同期（バックアップ復元後の表示ズレ防止）
          setNotificationWeekday(ns.notification_weekday);
          setNotificationHour(ns.notification_hour);
          setNotificationMinute(ns.notification_minute);

          if (ns.notification_enabled && osStatus !== 'granted') {
            // DB=ON だが OS がオフ → トグルと DB を補正
            setNotificationEnabled(false);
            setNotificationSettings({ notification_enabled: false }).catch((e: unknown) => {
              console.error('[通知設定] フォーカス時補正エラー:', e);
            });
          } else if (ns.notification_enabled && osStatus === 'granted') {
            // DB=ON かつ OS=ON → スケジュールが消えている場合のみ再登録
            setNotificationEnabled(true);
            await rescheduleIfMissing(ns.notification_weekday, ns.notification_hour, ns.notification_minute);
          }
          // DB=false の場合はトグル更新不要
        } catch (e: unknown) {
          console.error('[通知設定] フォーカス時評価エラー:', e);
        }
      })();
    }, []),
  );

  async function load() {
    try {
      const [s, ns] = await Promise.all([getAppSettings(), getNotificationSettings()]);
      setSettings(s);
      setDiningOutPrice(String(s.dining_out_price_per_person));
      setConversions({
        tablespoon_ml: String(s.unit_conversions.tablespoon_ml),
        teaspoon_ml:   String(s.unit_conversions.teaspoon_ml),
        cup_ml:        String(s.unit_conversions.cup_ml),
        little_g:      String(s.unit_conversions.little_g),
        pinch_g:       String(s.unit_conversions.pinch_g),
      });
      // DB が enabled=true でも OS 側でオフにされている場合はトグルとDBを補正する
      let actualEnabled = ns.notification_enabled;
      if (actualEnabled) {
        const osStatus = await getNotificationOsStatus();
        if (osStatus !== 'granted') {
          actualEnabled = false;
          setNotificationSettings({ notification_enabled: false }).catch((e: unknown) => {
            console.error('[通知設定] OS不一致補正エラー:', e);
          });
        }
      }
      setNotificationEnabled(actualEnabled);
      setNotificationWeekday(ns.notification_weekday);
      setNotificationHour(ns.notification_hour);
      setNotificationMinute(ns.notification_minute);
    } catch {
      Alert.alert('エラー', '設定の読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleSignIn() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      const user: AppleUser = {
        email: credential.email,
        fullName: credential.fullName
          ? `${credential.fullName.givenName ?? ''} ${credential.fullName.familyName ?? ''}`.trim() || null
          : null,
        userIdentifier: credential.user,
      };
      await setSetting('apple_signin_user', JSON.stringify(user));
      setAppleUser(user);
    } catch (e: unknown) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      Alert.alert('エラー', 'サインインに失敗しました');
    }
  }

  async function handleAppleSignOut() {
    Alert.alert('連携解除', 'Apple IDの連携を解除しますか？', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '解除する',
        style: 'destructive',
        onPress: async () => {
          try {
            await setSetting('apple_signin_user', '');
            setAppleUser(null);
          } catch {
            Alert.alert('エラー', '解除に失敗しました');
          }
        },
      },
    ]);
  }

  async function handleGoogleSignIn() {
    try {
      const user = await signInToGoogle();
      setGoogleUser(user);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'サインインに失敗しました';
      Alert.alert('エラー', msg);
    }
  }

  async function handleGoogleSignOut() {
    Alert.alert('サインアウト', 'Googleアカウントの連携を解除しますか？', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '解除する',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOutFromGoogle();
            setGoogleUser(null);
          } catch {
            Alert.alert('エラー', 'サインアウトに失敗しました');
          }
        },
      },
    ]);
  }

  async function handleManualBackup() {
    try {
      setBackingUp(true);
      await uploadBackup();
      const ts = await getSetting('last_backup_at');
      setLastBackupAt(ts);
      Alert.alert('完了', 'バックアップが完了しました');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'バックアップに失敗しました';
      Alert.alert('エラー', msg);
    } finally {
      setBackingUp(false);
    }
  }

  async function handleRestore() {
    Alert.alert(
      '復元の確認',
      '現在のデータはすべて削除されます。バックアップから復元しますか？',
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '復元する',
          style: 'destructive',
          onPress: async () => {
            try {
              setRestoring(true);
              await downloadAndRestore();
              Alert.alert('完了', '復元が完了しました。アプリを再起動してください。');
            } catch (e: unknown) {
              const msg = e instanceof Error ? e.message : '復元に失敗しました';
              Alert.alert('エラー', msg);
            } finally {
              setRestoring(false);
            }
          },
        },
      ],
    );
  }

  async function handleExportCsv() {
    try {
      setExporting(true);
      await exportRecipesCsv();
    } catch (e: unknown) {
      if (e instanceof Error && e.message === 'empty') {
        Alert.alert('データなし', 'エクスポートするデータがありません');
      } else {
        Alert.alert('エラー', 'エクスポートに失敗しました');
      }
    } finally {
      setExporting(false);
    }
  }

  // トグルとDBをOFFへ戻す。スケジュール失敗・許可拒否時の不整合防止用
  async function revertToggleOff() {
    setNotificationEnabled(false);
    try {
      await setNotificationSettings({ notification_enabled: false });
    } catch (e: unknown) {
      console.error('[通知設定] トグル戻しエラー:', e);
    }
  }

  async function handleNotificationToggle(enabled: boolean) {
    // ローカル設定を先に保存（OS許可とは独立）
    setNotificationEnabled(enabled);
    try {
      await setNotificationSettings({ notification_enabled: enabled });
    } catch (e: unknown) {
      console.error('[通知設定] DB保存エラー:', e);
      Alert.alert('エラー', `設定の保存に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      setNotificationEnabled(!enabled);
      return;
    }

    if (!enabled) {
      // OFF: スケジュールを削除するだけ。OS許可には一切触らない
      try {
        await cancelWeeklyNotification();
      } catch (e: unknown) {
        console.error('[通知設定] キャンセルエラー:', e);
      }
      return;
    }

    // ON: OS許可状態を確認して分岐
    try {
      const result = await scheduleWithPermissionCheck(
        notificationWeekday,
        notificationHour,
        notificationMinute,
      );
      if (result === 'os_denied') {
        // OSレベルで拒否済み: 設定アプリへ誘導してからトグルを戻す
        Alert.alert(
          '通知が許可されていません',
          '設定アプリ →「つくろご」→「通知」から許可してください',
          [{ text: 'OK' }],
        );
        await revertToggleOff();
      } else if (result === 'prompted_denied') {
        // 初回プロンプトで拒否: 強い警告は出さず静かにトグルを戻す
        await revertToggleOff();
      }
      // scheduled / prompted_granted: 追加処理なし
    } catch (e: unknown) {
      console.error('[通知設定] スケジュール登録エラー:', e);
      Alert.alert('エラー', `通知のスケジュールに失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      await revertToggleOff();
    }
  }

  async function handleNotificationWeekdayChange(weekday: number) {
    setNotificationWeekday(weekday);
    try {
      await setNotificationSettings({ notification_weekday: weekday });
    } catch (e: unknown) {
      console.error('[通知設定] 曜日保存エラー:', e);
      Alert.alert('エラー', `設定の保存に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (notificationEnabled) {
      try {
        await scheduleWeeklyNotification(weekday, notificationHour, notificationMinute);
      } catch (e: unknown) {
        console.error('[通知設定] スケジュール登録エラー:', e);
        Alert.alert('エラー', `通知のスケジュールに失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  async function handleNotificationTimeChange(_: DateTimePickerEvent, date?: Date) {
    setShowTimePicker(Platform.OS === 'ios');
    if (!date) return;
    const h = date.getHours();
    const m = date.getMinutes();
    setNotificationHour(h);
    setNotificationMinute(m);
    try {
      await setNotificationSettings({ notification_hour: h, notification_minute: m });
    } catch (e: unknown) {
      console.error('[通知設定] 時刻保存エラー:', e);
      Alert.alert('エラー', `設定の保存に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (notificationEnabled) {
      try {
        await scheduleWeeklyNotification(notificationWeekday, h, m);
      } catch (e: unknown) {
        console.error('[通知設定] スケジュール登録エラー:', e);
        Alert.alert('エラー', `通知のスケジュールに失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  async function handleSave() {
    if (!settings) return;

    const tablespoon = parseFloat(conversions.tablespoon_ml);
    const teaspoon   = parseFloat(conversions.teaspoon_ml);
    const cup        = parseFloat(conversions.cup_ml);
    const little     = parseFloat(conversions.little_g);
    const pinch      = parseFloat(conversions.pinch_g);
    const diningOut  = parseInt(diningOutPrice);

    if ([tablespoon, teaspoon, cup, little, pinch].some((v) => isNaN(v) || v <= 0)) {
      Alert.alert('入力エラー', '単位換算の値は正の数を入力してください');
      return;
    }
    if (isNaN(diningOut) || diningOut <= 0) {
      Alert.alert('入力エラー', '外食の平均単価は正の整数を入力してください');
      return;
    }

    try {
      setSaving(true);
      await setAppSettings({
        ...settings,
        dining_out_price_per_person: diningOut,
        unit_conversions: {
          tablespoon_ml: tablespoon,
          teaspoon_ml:   teaspoon,
          cup_ml:        cup,
          little_g:      little,
          pinch_g:       pinch,
        },
      });
      Alert.alert('保存しました');
    } catch {
      Alert.alert('エラー', '設定の保存に失敗しました');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar backgroundColor={theme.primary} style="light" />
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>設定</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* カラーテーマ */}
        <Section title="カラーテーマ" theme={theme}>
          <View style={styles.themeRow}>
            {THEME_NAMES.map((name) => (
              <Pressable
                key={name}
                style={styles.themeItem}
                onPress={() => setThemeName(name)}
              >
                <View style={[
                  styles.themeCircle,
                  { backgroundColor: THEMES[name].primary },
                  themeName === name && styles.themeCircleActive,
                ]}>
                  {themeName === name && (
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  )}
                </View>
                <Text style={[styles.themeLabel, themeName === name && styles.themeLabelActive]}>
                  {THEME_LABELS[name]}
                </Text>
              </Pressable>
            ))}
          </View>
        </Section>

        {/* 食材価格の基準 */}
        <Section title="食材価格の基準" theme={theme}>
          <View style={styles.segmentRow}>
            {(['latest', 'average'] as PriceBasis[]).map((v) => (
              <Pressable
                key={v}
                style={[styles.segment, settings.price_basis === v && styles.segmentActive]}
                onPress={() => setSettings({ ...settings, price_basis: v })}
              >
                <Text style={[styles.segmentText, settings.price_basis === v && styles.segmentTextActive]}>
                  {v === 'latest' ? '最新購入価格' : '平均購入価格'}
                </Text>
              </Pressable>
            ))}
          </View>
        </Section>

        {/* 調味料を計算に含める */}
        <Section title="調味料を計算に含める" theme={theme}>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              {settings.include_seasoning ? 'ON' : 'OFF'}
            </Text>
            <Switch
              value={settings.include_seasoning}
              onValueChange={(v) => setSettings({ ...settings, include_seasoning: v })}
              trackColor={{ true: theme.primary, false: '#E0E0E0' }}
              thumbColor="#fff"
            />
          </View>
        </Section>

        {/* 食材期限の警告しきい値 */}
        <Section title="食材期限の警告しきい値" theme={theme}>
          <View style={styles.thresholdRow}>
            <ThresholdInput
              label="残量少（アンバー）"
              value={String(settings.expiry_warning_days_1)}
              onChange={(v) => setSettings({ ...settings, expiry_warning_days_1: parseInt(v) || 7 })}
            />
            <ThresholdInput
              label="期限注意（レッド）"
              value={String(settings.expiry_warning_days_2)}
              onChange={(v) => setSettings({ ...settings, expiry_warning_days_2: parseInt(v) || 14 })}
            />
          </View>
        </Section>

        {/* 外食の平均単価 */}
        <Section title="外食の平均単価" theme={theme}>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>1人あたり</Text>
            <View style={styles.thresholdInputRow}>
              <TextInput
                style={styles.thresholdInput}
                value={diningOutPrice}
                onChangeText={setDiningOutPrice}
                keyboardType="numeric"
              />
              <Text style={styles.thresholdUnit}>円</Text>
            </View>
          </View>
        </Section>

        {/* 単位換算テーブル */}
        <Section title="単位換算テーブル" theme={theme}>
          <ConversionRow label="大さじ1" value={conversions.tablespoon_ml} unit="ml"
            onChange={(v) => setConversions({ ...conversions, tablespoon_ml: v })} />
          <ConversionRow label="小さじ1" value={conversions.teaspoon_ml} unit="ml"
            onChange={(v) => setConversions({ ...conversions, teaspoon_ml: v })} />
          <ConversionRow label="1カップ" value={conversions.cup_ml} unit="ml"
            onChange={(v) => setConversions({ ...conversions, cup_ml: v })} />
          <ConversionRow label="少々" value={conversions.little_g} unit="g"
            onChange={(v) => setConversions({ ...conversions, little_g: v })} />
          <ConversionRow label="ひとつまみ" value={conversions.pinch_g} unit="g"
            onChange={(v) => setConversions({ ...conversions, pinch_g: v })} />
        </Section>

        <Pressable
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? '保存中...' : '設定を保存'}</Text>
        </Pressable>

        {/* 通知 */}
        <Section title="通知" theme={theme}>
          <Text style={styles.backupDescription}>
            設定した曜日・時刻に今週の自炊記録（食数・節約額・称号）をお知らせします
          </Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>週次通知</Text>
            <Switch
              value={notificationEnabled}
              onValueChange={handleNotificationToggle}
              trackColor={{ true: theme.primary, false: '#E0E0E0' }}
              thumbColor="#fff"
            />
          </View>
          {notificationEnabled && (
            <>
              <View style={[styles.switchRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#F0F0F0' }]}>
                <Text style={styles.switchLabel}>曜日</Text>
                <View style={styles.weekdayRow}>
                  {['日', '月', '火', '水', '木', '金', '土'].map((label, idx) => {
                    const wd = idx + 1;
                    return (
                      <Pressable
                        key={wd}
                        style={[styles.weekdayBtn, notificationWeekday === wd && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                        onPress={() => handleNotificationWeekdayChange(wd)}
                      >
                        <Text style={[styles.weekdayBtnText, notificationWeekday === wd && styles.weekdayBtnTextActive]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Pressable
                style={[styles.switchRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#F0F0F0' }]}
                onPress={() => setShowTimePicker(true)}
              >
                <Text style={styles.switchLabel}>時刻</Text>
                <View style={styles.timePickerRow}>
                  <Text style={styles.timePickerText}>
                    {String(notificationHour).padStart(2, '0')}:{String(notificationMinute).padStart(2, '0')}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#C0C0C0" />
                </View>
              </Pressable>
              {showTimePicker && (
                <DateTimePicker
                  value={new Date(2000, 0, 1, notificationHour, notificationMinute)}
                  mode="time"
                  display="default"
                  onChange={handleNotificationTimeChange}
                />
              )}
            </>
          )}
        </Section>

        {/* データのエクスポート */}
        <Section title="データのエクスポート" theme={theme}>
          <Pressable
            style={[styles.exportBtn, exporting && styles.exportBtnDisabled]}
            onPress={handleExportCsv}
            disabled={exporting}
          >
            <Ionicons name="download-outline" size={16} color={theme.primary} />
            <Text style={[styles.exportBtnText, { color: theme.primary }]}>
              {exporting ? 'エクスポート中...' : '料理記録をCSVで出力'}
            </Text>
          </Pressable>
        </Section>

        {/* 法的情報 */}
        <Section title="法的情報" theme={theme}>
          <Pressable style={styles.legalRow} onPress={() => router.push('/privacy-policy')}>
            <Text style={styles.legalRowText}>プライバシーポリシー</Text>
            <Ionicons name="chevron-forward" size={16} color="#C0C0C0" />
          </Pressable>
          <Pressable style={[styles.legalRow, styles.legalRowBorder]} onPress={() => router.push('/terms-of-service')}>
            <Text style={styles.legalRowText}>利用規約</Text>
            <Ionicons name="chevron-forward" size={16} color="#C0C0C0" />
          </Pressable>
        </Section>

        {/* Apple ID バックアップ（iOS のみ） */}
        {Platform.OS === 'ios' && appleAvailable && (
          <Section title="Apple IDでバックアップ" theme={theme}>
            <Text style={styles.backupDescription}>
              iOSではApple IDまたはGoogleアカウントでバックアップできます
            </Text>
            {appleUser ? (
              <View style={styles.backupAccountRow}>
                <Ionicons name="logo-apple" size={18} color="#000000" />
                <View style={styles.backupAccountInfo}>
                  <Text style={styles.backupAccountName}>Apple IDで連携中</Text>
                  <Text style={styles.backupAccountEmail}>
                    {appleUser.email ?? appleUser.fullName ?? 'プライベートリレー'}
                  </Text>
                </View>
                <Pressable onPress={handleAppleSignOut} hitSlop={8}>
                  <Text style={styles.backupUnlinkText}>解除</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.appleSignInWrapper}>
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                  cornerRadius={8}
                  style={{ width: '100%', height: 44 }}
                  onPress={handleAppleSignIn}
                />
              </View>
            )}
          </Section>
        )}

        {/* Google Drive バックアップ */}
        <Section title="Google Drive バックアップ" theme={theme}>
          {googleUser ? (
            <>
              <View style={styles.backupAccountRow}>
                <Ionicons name="logo-google" size={18} color="#4285F4" />
                <View style={styles.backupAccountInfo}>
                  <Text style={styles.backupAccountName}>{googleUser.name ?? googleUser.email}</Text>
                  <Text style={styles.backupAccountEmail}>{googleUser.email}</Text>
                  {lastBackupAt && (
                    <Text style={styles.backupLastAt}>
                      最終バックアップ: {formatBackupDate(lastBackupAt)}
                    </Text>
                  )}
                </View>
                <Pressable onPress={handleGoogleSignOut} hitSlop={8}>
                  <Text style={styles.backupUnlinkText}>解除</Text>
                </Pressable>
              </View>
              <View style={styles.backupButtonRow}>
                <Pressable
                  style={[styles.backupBtn, backingUp && styles.backupBtnDisabled]}
                  onPress={handleManualBackup}
                  disabled={backingUp || restoring}
                >
                  <Ionicons name="cloud-upload-outline" size={16} color={theme.primary} />
                  <Text style={[styles.backupBtnText, { color: theme.primary }]}>
                    {backingUp ? 'バックアップ中...' : '今すぐバックアップ'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.backupBtn, styles.backupBtnRestore, restoring && styles.backupBtnDisabled]}
                  onPress={handleRestore}
                  disabled={backingUp || restoring}
                >
                  <Ionicons name="cloud-download-outline" size={16} color="#555" />
                  <Text style={styles.backupBtnText}>
                    {restoring ? '復元中...' : 'バックアップから復元'}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Pressable style={styles.googleSignInBtn} onPress={handleGoogleSignIn}>
                <Ionicons name="logo-google" size={18} color="#4285F4" />
                <Text style={styles.googleSignInText}>Googleアカウントで連携する</Text>
              </Pressable>
              <View style={styles.backupWarningRow}>
                <Ionicons name="warning-outline" size={14} color="#B45309" />
                <Text style={styles.backupWarningText}>
                  バックアップ未設定の場合、機種変更やアプリの再インストール時にデータが失われます
                </Text>
              </View>
            </>
          )}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children, theme }: { title: string; children: React.ReactNode; theme: AppTheme }) {
  return (
    <View style={sectionStyles.container}>
      <Text style={sectionStyles.title}>{title}</Text>
      <View style={sectionStyles.body}>{children}</View>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  container: { marginBottom: 8 },
  title: { fontSize: 12, fontWeight: '700', color: '#888', paddingHorizontal: 16, paddingVertical: 8, textTransform: 'uppercase' },
  body: { backgroundColor: '#fff', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E0E0E0' },
});

function ThresholdInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={subStyles.thresholdItem}>
      <Text style={subStyles.thresholdLabel}>{label}</Text>
      <View style={subStyles.thresholdInputRow}>
        <TextInput
          style={subStyles.thresholdInput}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
        />
        <Text style={subStyles.thresholdUnit}>日</Text>
      </View>
    </View>
  );
}

function ConversionRow({ label, value, unit, onChange }: {
  label: string; value: string; unit: string; onChange: (v: string) => void;
}) {
  return (
    <View style={subStyles.conversionRow}>
      <Text style={subStyles.conversionLabel}>{label}</Text>
      <View style={subStyles.conversionRight}>
        <TextInput
          style={subStyles.conversionInput}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
        />
        <Text style={subStyles.conversionUnit}>{unit}</Text>
      </View>
    </View>
  );
}

const subStyles = StyleSheet.create({
  thresholdItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  thresholdLabel: { fontSize: 14, color: '#1A1A1A' },
  thresholdInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thresholdInput: {
    width: 60,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    textAlign: 'right',
    color: '#1A1A1A',
  },
  thresholdUnit: { fontSize: 14, color: '#555' },
  conversionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F0F0F0',
  },
  conversionLabel: { fontSize: 14, color: '#1A1A1A' },
  conversionRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  conversionInput: {
    width: 64,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    textAlign: 'right',
    color: '#1A1A1A',
  },
  conversionUnit: { fontSize: 14, color: '#555', width: 20 },
});

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    headerTitle: { fontSize: 20, fontWeight: '500', color: '#ffffff' },
    content: { paddingVertical: 16, gap: 0 },
    // カラーテーマ
    themeRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 16,
      paddingHorizontal: 8,
    },
    themeItem: { alignItems: 'center', gap: 6 },
    themeCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    themeCircleActive: {
      borderColor: '#1A1A1A',
    },
    themeLabel: {
      fontSize: 10,
      color: '#888',
      fontWeight: '500',
      textAlign: 'center',
    },
    themeLabelActive: {
      color: '#1A1A1A',
      fontWeight: '700',
    },
    // その他
    segmentRow: {
      flexDirection: 'row',
      margin: 12,
      gap: 8,
    },
    segment: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: theme.background,
      alignItems: 'center',
    },
    segmentActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    segmentText: { fontSize: 13, fontWeight: '500', color: '#555' },
    segmentTextActive: { color: '#fff', fontWeight: '600' },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    switchLabel: { fontSize: 15, color: '#1A1A1A' },
    thresholdRow: { padding: 12, gap: 12 },
    thresholdInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    thresholdInput: {
      width: 60,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      fontSize: 15,
      textAlign: 'right',
      color: '#1A1A1A',
    },
    thresholdUnit: { fontSize: 14, color: '#555' },
    saveButton: {
      margin: 16,
      backgroundColor: theme.primary,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: 'center',
    },
    saveButtonDisabled: { opacity: 0.5 },
    saveButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    // 通知
    weekdayRow: {
      flexDirection: 'row',
      gap: 4,
    },
    weekdayBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekdayBtnText: { fontSize: 13, fontWeight: '500', color: '#555' },
    weekdayBtnTextActive: { color: '#fff', fontWeight: '700' },
    timePickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    timePickerText: { fontSize: 17, fontWeight: '600', color: '#1A1A1A' },
    // エクスポート
    exportBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    exportBtnDisabled: { opacity: 0.5 },
    exportBtnText: { fontSize: 15, fontWeight: '500' },
    // 法的情報
    legalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    legalRowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: '#F0F0F0',
    },
    legalRowText: { fontSize: 15, color: '#1A1A1A' },
    // バックアップ共通
    backupDescription: {
      fontSize: 13,
      color: '#888',
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 4,
    },
    backupWarningRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 12,
    },
    backupWarningText: {
      flex: 1,
      fontSize: 12,
      color: '#B45309',
      lineHeight: 18,
    },
    appleSignInWrapper: {
      padding: 12,
    },
    googleSignInBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    googleSignInText: { fontSize: 15, color: '#1A1A1A', fontWeight: '500' },
    backupAccountRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    backupAccountInfo: { flex: 1, gap: 2 },
    backupAccountName: { fontSize: 14, fontWeight: '600', color: '#1A1A1A' },
    backupAccountEmail: { fontSize: 12, color: '#888' },
    backupLastAt: { fontSize: 11, color: '#AAA', marginTop: 2 },
    backupUnlinkText: { fontSize: 13, color: '#E53E3E', fontWeight: '500' },
    backupButtonRow: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: '#F0F0F0',
      padding: 12,
      gap: 8,
    },
    backupBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.primary,
    },
    backupBtnRestore: { borderColor: '#E0E0E0' },
    backupBtnDisabled: { opacity: 0.5 },
    backupBtnText: { fontSize: 14, fontWeight: '500', color: '#555' },
  });
}
