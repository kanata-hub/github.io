import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { DateField } from '../../components/DateField';
import { getIngredient, updateIngredient, deleteIngredient } from '../../db/ingredients';
import type { Ingredient } from '../../db/ingredients';
import type { Unit, Category, ExpiryType } from '../../db/schema';
import { UNIT_LABELS } from '../../utils/unitConverter';
import { CATEGORY_LABELS } from '../../constants/categories';
import { formatCost, formatUnitPrice } from '../../utils/costCalculator';
import { toLocalDateISO } from '../../utils/dateUtils';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/themes';

const UNITS: Unit[] = ['g', 'ml', 'piece'];
const CATEGORIES: Category[] = ['meat_fish', 'vegetable', 'seasoning', 'other'];
const EXPIRY_TYPES: ExpiryType[] = ['best_before', 'use_by'];
const EXPIRY_TYPE_LABELS: Record<ExpiryType, string> = { best_before: '賞味期限', use_by: '消費期限' };

export default function IngredientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();

  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [totalPrice, setTotalPrice] = useState('');
  const [taxMode, setTaxMode] = useState<'inclusive' | 'exclusive'>('inclusive');
  const [totalAmount, setTotalAmount] = useState('');
  const [unit, setUnit] = useState<Unit>('g');
  const [category, setCategory] = useState<Category>('other');
  const [purchasedAt, setPurchasedAt] = useState(new Date());
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);
  const [expiryType, setExpiryType] = useState<ExpiryType>('best_before');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    load();
  }, [id]);

  async function load() {
    try {
      const item = await getIngredient(id);
      if (!item) {
        Alert.alert('エラー', '食材が見つかりません');
        router.back();
        return;
      }
      setIngredient(item);
      setName(item.name);
      setTotalPrice(String(item.total_price));
      setTotalAmount(String(item.total_amount));
      setUnit(item.unit);
      setCategory(item.category);
      setPurchasedAt(new Date(`${item.purchased_at}T00:00:00`));
      if (item.expiry_date) {
        setExpiryDate(new Date(`${item.expiry_date}T00:00:00`));
      }
      setExpiryType(item.expiry_type ?? 'best_before');
    } catch {
      Alert.alert('エラー', '食材の読み込みに失敗しました');
      router.back();
    } finally {
      setLoading(false);
    }
  }

  const unitPrice: number | null = (() => {
    const p = parseFloat(totalPrice);
    const a = parseFloat(totalAmount);
    if (isNaN(p) || isNaN(a) || a <= 0) return null;
    const effectivePrice = taxMode === 'exclusive' ? Math.floor(p * 1.08) : p;
    return effectivePrice / a;
  })();

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('入力エラー', '食材名を入力してください');
      return;
    }
    const price = parseFloat(totalPrice);
    const amount = parseFloat(totalAmount);
    if (isNaN(price) || price <= 0) {
      Alert.alert('入力エラー', '購入金額を正しく入力してください');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('入力エラー', '内容量を正しく入力してください');
      return;
    }
    const finalPrice = taxMode === 'exclusive' ? Math.floor(price * 1.08) : price;
    try {
      setSaving(true);
      await updateIngredient(id, {
        name: name.trim(),
        total_price: finalPrice,
        total_amount: amount,
        unit,
        category,
        purchased_at: toLocalDateISO(purchasedAt),
        expiry_date: expiryDate ? toLocalDateISO(expiryDate) : null,
        expiry_type: expiryType,
      });
      router.back();
    } catch {
      Alert.alert('エラー', '食材の更新に失敗しました');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    Alert.alert(
      '削除の確認',
      `「${ingredient?.name}」を削除しますか？\n料理で使用中の食材は削除できません。`,
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '削除する',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteIngredient(id);
              router.back();
            } catch {
              Alert.alert('削除できません', 'この食材はいずれかの料理で使用されています。');
            }
          },
        },
      ],
    );
  }


  async function handleToggleUsedUp() {
    if (!ingredient) return;
    const newStatus = ingredient.status === 'used_up' ? 'active' : 'used_up';
    const label = newStatus === 'used_up' ? '使い切りにする' : '使い切りを解除する';
    Alert.alert('確認', `「${ingredient.name}」を${label}しますか？`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '変更する',
        onPress: async () => {
          try {
            setToggling(true);
            await updateIngredient(id, { status: newStatus });
            setIngredient({ ...ingredient, status: newStatus });
          } catch {
            Alert.alert('エラー', 'ステータスの変更に失敗しました');
          } finally {
            setToggling(false);
          }
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar backgroundColor={theme.primary} style="light" />
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color="#ffffff" />
        </Pressable>
        <Text style={styles.headerTitle}>食材詳細</Text>
        <View style={{ width: 24 }} />
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.form}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
        >
          <Field label="食材名" styles={styles}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="例：鶏もも肉"
              placeholderTextColor="#C0C0C0"
            />
          </Field>

          <Field label="購入金額（円）" styles={styles}>
            <View style={styles.priceRow}>
              <TextInput
                style={[styles.input, styles.priceInput]}
                value={totalPrice}
                onChangeText={setTotalPrice}
                placeholder="例：398"
                placeholderTextColor="#C0C0C0"
                keyboardType="numeric"
              />
              <View style={styles.taxToggle}>
                {(['inclusive', 'exclusive'] as const).map((m) => (
                  <Pressable
                    key={m}
                    style={[styles.taxBtn, taxMode === m && styles.taxBtnActive]}
                    onPress={() => setTaxMode(m)}
                  >
                    <Text style={[styles.taxBtnText, taxMode === m && styles.taxBtnTextActive]}>
                      {m === 'inclusive' ? '税込' : '税抜'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {taxMode === 'exclusive' && totalPrice !== '' && !isNaN(parseFloat(totalPrice)) && (
              <Text style={styles.taxPreview}>
                税込: ¥{Math.floor(parseFloat(totalPrice) * 1.08)}
              </Text>
            )}
          </Field>

          <Field label="内容量" styles={styles}>
            <TextInput
              style={styles.input}
              value={totalAmount}
              onChangeText={setTotalAmount}
              placeholder="例：500"
              placeholderTextColor="#C0C0C0"
              keyboardType="numeric"
            />
          </Field>

          <Field label="単位" styles={styles}>
            <SegmentRow
              options={UNITS}
              value={unit}
              onChange={(v) => setUnit(v as Unit)}
              labels={UNIT_LABELS}
              styles={styles}
            />
          </Field>

          {unitPrice !== null && (
            <View style={styles.unitPriceCard}>
              <Text style={styles.unitPriceLabel}>単価（自動計算）</Text>
              <Text style={styles.unitPriceValue}>
                {formatUnitPrice(unitPrice)} / {UNIT_LABELS[unit]}
              </Text>
            </View>
          )}

          <Field label="カテゴリ" styles={styles}>
            <SegmentRow
              options={CATEGORIES}
              value={category}
              onChange={(v) => setCategory(v as Category)}
              labels={CATEGORY_LABELS}
              styles={styles}
            />
          </Field>

          <Field label="購入日" styles={styles}>
            <DateField key="purchase" value={purchasedAt} onChange={setPurchasedAt} maximumDate={new Date()} />
          </Field>

          <Field label="期限（任意）" styles={styles}>
            <SegmentRow
              options={EXPIRY_TYPES}
              value={expiryType}
              onChange={(v) => setExpiryType(v as ExpiryType)}
              labels={EXPIRY_TYPE_LABELS}
              styles={styles}
            />
            <View style={styles.expiryRow}>
              <View style={{ flex: 1 }}>
                <DateField key="expiry" value={expiryDate} onChange={setExpiryDate} placeholder="未設定" />
              </View>
              {expiryDate && (
                <Pressable style={styles.clearBtn} onPress={() => setExpiryDate(null)}>
                  <Text style={styles.clearBtnText}>クリア</Text>
                </Pressable>
              )}
            </View>
          </Field>

          <Pressable
            style={[
              styles.toggleButton,
              ingredient?.status === 'used_up' && styles.toggleButtonRelease,
            ]}
            onPress={handleToggleUsedUp}
            disabled={toggling}
          >
            <Ionicons
              name={ingredient?.status === 'used_up' ? 'refresh-outline' : 'checkmark-done-outline'}
              size={16}
              color={ingredient?.status === 'used_up' ? theme.primary : '#6B7280'}
            />
            <Text
              style={[
                styles.toggleButtonText,
                ingredient?.status === 'used_up' && styles.toggleButtonTextRelease,
              ]}
            >
              {ingredient?.status === 'used_up' ? '使い切りを解除する' : '使い切りにする'}
            </Text>
          </Pressable>

          <Pressable style={styles.deleteButton} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={16} color="#E53E3E" />
            <Text style={styles.deleteButtonText}>この食材を削除する</Text>
          </Pressable>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? '保存中...' : '保存する'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type StylesType = ReturnType<typeof createStyles>;

function Field({ label, children, styles }: { label: string; children: React.ReactNode; styles: StylesType }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

type SegmentRowProps<T extends string> = {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  labels: Record<string, string>;
  styles: StylesType;
};

function SegmentRow<T extends string>({ options, value, onChange, labels, styles }: SegmentRowProps<T>) {
  return (
    <View style={styles.segmentRow}>
      {options.map((opt) => (
        <Pressable
          key={opt}
          style={[styles.segment, value === opt && styles.segmentActive]}
          onPress={() => onChange(opt)}
        >
          <Text style={[styles.segmentText, value === opt && styles.segmentTextActive]}>
            {labels[opt]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    headerTitle: { fontSize: 18, fontWeight: '500', color: '#ffffff' },
    form: { flex: 1 },
    formContent: { padding: 16, gap: 16, paddingBottom: 32 },
    field: { gap: 8 },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: '#555' },
    input: {
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#E0E0E0',
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: '#1A1A1A',
    },
    segmentRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    segment: {
      flex: 1,
      minWidth: 60,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
      alignItems: 'center',
    },
    segmentActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    segmentText: { fontSize: 13, fontWeight: '500', color: '#555' },
    segmentTextActive: { color: '#fff', fontWeight: '600' },
    unitPriceCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.cardBg,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    unitPriceLabel: { fontSize: 13, color: theme.primary, fontWeight: '500' },
    unitPriceValue: { fontSize: 15, color: theme.primary, fontWeight: '700' },
    toggleButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 14,
      borderRadius: 10,
      backgroundColor: '#F3F4F6',
    },
    toggleButtonRelease: { backgroundColor: theme.cardBg },
    toggleButtonText: { fontSize: 14, color: '#6B7280', fontWeight: '500' },
    toggleButtonTextRelease: { color: theme.primary },
    deleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 14,
      marginTop: 8,
    },
    deleteButtonText: { fontSize: 14, color: '#E53E3E', fontWeight: '500' },
    footer: {
      padding: 16,
      backgroundColor: '#fff',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: '#E0E0E0',
    },
    saveButton: {
      backgroundColor: theme.primary,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: 'center',
    },
    saveButtonDisabled: { opacity: 0.5 },
    saveButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    priceInput: { flex: 1 },
    taxToggle: {
      flexDirection: 'row',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      overflow: 'hidden',
    },
    taxBtn: { paddingHorizontal: 10, paddingVertical: 10, backgroundColor: '#fff' },
    taxBtnActive: { backgroundColor: theme.primary },
    taxBtnText: { fontSize: 12, fontWeight: '600', color: '#888' },
    taxBtnTextActive: { color: '#fff' },
    taxPreview: { fontSize: 12, color: theme.primary, fontWeight: '500', marginTop: 4 },
    expiryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    clearBtn: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
    },
    clearBtnText: { fontSize: 13, color: '#888', fontWeight: '500' },
  });
}
