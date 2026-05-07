import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAppSettings, setAppSettings } from '../../db/settings';
import type { AppSettings, PriceBasis, UnitConversions } from '../../db/settings';

export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [diningOutPrice, setDiningOutPrice] = useState('');

  // 編集中の単位換算テーブル（文字列のまま保持してTextInputと同期）
  const [conversions, setConversions] = useState({
    tablespoon_ml: '',
    teaspoon_ml: '',
    cup_ml: '',
    little_g: '',
    pinch_g: '',
  });

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const s = await getAppSettings();
      setSettings(s);
      setDiningOutPrice(String(s.dining_out_price_per_person));
      setConversions({
        tablespoon_ml: String(s.unit_conversions.tablespoon_ml),
        teaspoon_ml:   String(s.unit_conversions.teaspoon_ml),
        cup_ml:        String(s.unit_conversions.cup_ml),
        little_g:      String(s.unit_conversions.little_g),
        pinch_g:       String(s.unit_conversions.pinch_g),
      });
    } catch {
      Alert.alert('エラー', '設定の読み込みに失敗しました');
    } finally {
      setLoading(false);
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
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>設定</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* 食材価格の基準 */}
        <Section title="食材価格の基準">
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
        <Section title="調味料を計算に含める">
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              {settings.include_seasoning ? 'ON' : 'OFF'}
            </Text>
            <Switch
              value={settings.include_seasoning}
              onValueChange={(v) => setSettings({ ...settings, include_seasoning: v })}
              trackColor={{ true: '#1D9E75', false: '#E0E0E0' }}
              thumbColor="#fff"
            />
          </View>
        </Section>

        {/* 食材期限の警告しきい値 */}
        <Section title="食材期限の警告しきい値">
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
        <Section title="外食の平均単価">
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
        <Section title="単位換算テーブル">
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

        {/* 保存ボタン */}
        <Pressable
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? '保存中...' : '設定を保存'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

// --- サブコンポーネント ---

function Section({ title, children }: { title: string; children: React.ReactNode }) {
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
    <View style={styles.thresholdItem}>
      <Text style={styles.thresholdLabel}>{label}</Text>
      <View style={styles.thresholdInputRow}>
        <TextInput
          style={styles.thresholdInput}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
        />
        <Text style={styles.thresholdUnit}>日</Text>
      </View>
    </View>
  );
}

function ConversionRow({ label, value, unit, onChange }: {
  label: string; value: string; unit: string; onChange: (v: string) => void;
}) {
  return (
    <View style={styles.conversionRow}>
      <Text style={styles.conversionLabel}>{label}</Text>
      <View style={styles.conversionRight}>
        <TextInput
          style={styles.conversionInput}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
        />
        <Text style={styles.conversionUnit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1A1A1A' },
  content: { paddingVertical: 16, gap: 0 },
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
    backgroundColor: '#F7F7F7',
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: '#1D9E75', borderColor: '#1D9E75' },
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
  saveButton: {
    margin: 16,
    backgroundColor: '#1D9E75',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
