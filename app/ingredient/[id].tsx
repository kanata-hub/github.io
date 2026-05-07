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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { getIngredient, updateIngredient, deleteIngredient } from '../../db/ingredients';
import type { Ingredient } from '../../db/ingredients';
import type { Unit, Category } from '../../db/schema';
import { UNIT_LABELS } from '../../utils/unitConverter';
import { CATEGORY_LABELS } from '../../constants/categories';
import { formatCost, formatUnitPrice } from '../../utils/costCalculator';
import { toLocalDateISO } from '../../utils/dateUtils';

const UNITS: Unit[] = ['g', 'ml', 'piece'];
const CATEGORIES: Category[] = ['meat_fish', 'vegetable', 'seasoning', 'other'];

export default function IngredientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [loading, setLoading] = useState(true);

  // フォーム状態
  const [name, setName] = useState('');
  const [totalPrice, setTotalPrice] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [unit, setUnit] = useState<Unit>('g');
  const [category, setCategory] = useState<Category>('other');
  const [purchasedAt, setPurchasedAt] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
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
      setPurchasedAt(new Date(item.purchased_at));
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
    return !isNaN(p) && !isNaN(a) && a > 0 ? p / a : null;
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
    try {
      setSaving(true);
      await updateIngredient(id, {
        name: name.trim(),
        total_price: price,
        total_amount: amount,
        unit,
        category,
        purchased_at: toLocalDateISO(purchasedAt),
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

  function handleDateChange(_: DateTimePickerEvent, date?: Date) {
    setShowDatePicker(false);
    if (date) setPurchasedAt(date);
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
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.form}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
        >
          <Field label="食材名">
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="例：鶏もも肉"
              placeholderTextColor="#C0C0C0"
            />
          </Field>

          <Field label="購入金額（円）">
            <TextInput
              style={styles.input}
              value={totalPrice}
              onChangeText={setTotalPrice}
              placeholder="例：398"
              placeholderTextColor="#C0C0C0"
              keyboardType="numeric"
            />
          </Field>

          <Field label="内容量">
            <TextInput
              style={styles.input}
              value={totalAmount}
              onChangeText={setTotalAmount}
              placeholder="例：500"
              placeholderTextColor="#C0C0C0"
              keyboardType="numeric"
            />
          </Field>

          <Field label="単位">
            <SegmentRow
              options={UNITS}
              value={unit}
              onChange={(v) => setUnit(v as Unit)}
              labels={UNIT_LABELS}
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

          <Field label="カテゴリ">
            <SegmentRow
              options={CATEGORIES}
              value={category}
              onChange={(v) => setCategory(v as Category)}
              labels={CATEGORY_LABELS}
            />
          </Field>

          <Field label="購入日">
            <Pressable style={styles.dateRow} onPress={() => setShowDatePicker(true)}>
              <Text style={styles.dateText}>
                {purchasedAt.toLocaleDateString('ja-JP')}
              </Text>
              <Ionicons name="calendar-outline" size={20} color="#555" />
            </Pressable>
          </Field>

          {showDatePicker && (
            <DateTimePicker
              value={purchasedAt}
              mode="date"
              display="default"
              maximumDate={new Date()}
              onChange={handleDateChange}
            />
          )}

          {/* 使い切りトグル */}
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
              color={ingredient?.status === 'used_up' ? '#1D9E75' : '#6B7280'}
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

          {/* 削除ボタン */}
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

// --- サブコンポーネント ---

function Field({ label, children }: { label: string; children: React.ReactNode }) {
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
};

function SegmentRow<T extends string>({ options, value, onChange, labels }: SegmentRowProps<T>) {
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

// --- スタイル ---

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  form: {
    flex: 1,
  },
  formContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
  },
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
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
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
  segmentActive: {
    backgroundColor: '#1D9E75',
    borderColor: '#1D9E75',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#555',
  },
  segmentTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  unitPriceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EAF7F2',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  unitPriceLabel: {
    fontSize: 13,
    color: '#1D9E75',
    fontWeight: '500',
  },
  unitPriceValue: {
    fontSize: 15,
    color: '#1D9E75',
    fontWeight: '700',
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateText: {
    fontSize: 15,
    color: '#1A1A1A',
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  toggleButtonRelease: {
    backgroundColor: '#EAF7F2',
  },
  toggleButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  toggleButtonTextRelease: {
    color: '#1D9E75',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    marginTop: 8,
  },
  deleteButtonText: {
    fontSize: 14,
    color: '#E53E3E',
    fontWeight: '500',
  },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E0E0E0',
  },
  saveButton: {
    backgroundColor: '#1D9E75',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});
