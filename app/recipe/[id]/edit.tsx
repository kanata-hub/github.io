import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { getRecipe, updateRecipe, recalculateRecipeCost } from '../../../db/recipes';
import { getRecipeItems, createRecipeItem, deleteRecipeItemsByRecipeId } from '../../../db/recipeItems';
import { getRecipePhotos, createRecipePhoto, deleteRecipePhoto } from '../../../db/recipePhotos';
import type { RecipePhoto } from '../../../db/recipePhotos';
import { getActiveIngredients, getAveragePricePerUnit, markUsedUpIfNeeded } from '../../../db/ingredients';
import type { Ingredient } from '../../../db/ingredients';
import { getAppSettings } from '../../../db/settings';
import type { AppSettings } from '../../../db/settings';
import type { MealSlot, InputUnit, Category } from '../../../db/schema';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, MEAL_SLOT_COLORS } from '../../../constants/mealSlots';
import { CATEGORY_FILTERS, CATEGORY_FILTER_LABELS } from '../../../constants/categories';
import type { CategoryFilter } from '../../../constants/categories';
import { COMPATIBLE_INPUT_UNITS, UNIT_LABELS, FIXED_AMOUNT_UNITS } from '../../../utils/unitConverter';
import { calculateItemCost, formatCost, summarizeCosts } from '../../../utils/costCalculator';
import { toLocalDateISO } from '../../../utils/dateUtils';
import { savePhotoToDocuments, deletePhotoFile } from '../../../utils/photoUtils';
import AmountInput from '../../../components/AmountInput';
import PhotoGallery from '../../../components/PhotoGallery';
import * as ImagePicker from 'expo-image-picker';

const SERVINGS_OPTIONS = [1, 2, 4] as const;
type Servings = (typeof SERVINGS_OPTIONS)[number];

type SelectedItem = {
  ingredient: Ingredient;
  amount: string;
  inputUnit: InputUnit;
  cost: number;
  effectivePricePerUnit: number;
};

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [initialLoading, setInitialLoading] = useState(true);
  const [step, setStep] = useState<1 | 2>(1);

  // ステップ1
  const [name, setName] = useState('');
  const [mealDate, setMealDate] = useState(new Date());
  const [mealSlots, setMealSlots] = useState<MealSlot[]>(['dinner']);
  const [servings, setServings] = useState<Servings>(1);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // ステップ2
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);

  // 写真
  const [existingPhotos, setExistingPhotos] = useState<RecipePhoto[]>([]);
  const [photosToDelete, setPhotosToDelete] = useState<RecipePhoto[]>([]);
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [pickerReloadKey, setPickerReloadKey] = useState(0);

  useEffect(() => {
    loadInitial();
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      setPickerReloadKey((k) => k + 1);
    }, []),
  );

  async function loadInitial() {
    try {
      const [recipe, recipeItems, appSettings, photos] = await Promise.all([
        getRecipe(id),
        getRecipeItems(id),
        getAppSettings(),
        getRecipePhotos(id),
      ]);
      if (!recipe) {
        Alert.alert('エラー', '料理が見つかりません');
        router.back();
        return;
      }

      setName(recipe.name);
      setMealDate(new Date(`${recipe.meal_date}T00:00:00`));
      setMealSlots(recipe.meal_slot);
      setServings(([1, 2, 4].includes(recipe.servings) ? recipe.servings : 1) as Servings);
      setAppSettings(appSettings);

      // 既存の使用食材を SelectedItem 形式に変換（price_basis に応じて単価を解決）
      const items: SelectedItem[] = await Promise.all(
        recipeItems.map(async (ri) => {
          let effectivePricePerUnit = ri.ingredient_price_per_unit;
          if (appSettings.price_basis === 'average') {
            try {
              effectivePricePerUnit = await getAveragePricePerUnit(ri.ingredient_name, ri.ingredient_unit);
            } catch {
              // fallback to latest
            }
          }
          return {
            ingredient: {
              id: ri.ingredient_id,
              name: ri.ingredient_name,
              total_price: ri.ingredient_total_price,
              total_amount: ri.ingredient_total_amount,
              unit: ri.ingredient_unit,
              category: ri.ingredient_category,
              price_per_unit: ri.ingredient_price_per_unit,
              purchased_at: '',
              receipt_id: null,
              status: 'active' as const,
              created_at: '',
            },
            amount: String(ri.amount),
            inputUnit: ri.input_unit,
            cost: ri.cost,
            effectivePricePerUnit,
          };
        }),
      );
      setSelectedItems(items);
      setExistingPhotos(photos);
    } catch {
      Alert.alert('エラー', '読み込みに失敗しました');
      router.back();
    } finally {
      setInitialLoading(false);
    }
  }

  const costs = summarizeCosts(
    selectedItems.map((i) => ({ cost: i.cost, category: i.ingredient.category })),
    servings,
    appSettings?.include_seasoning ?? true,
  );

  function handleDateChange(_: DateTimePickerEvent, date?: Date) {
    setShowDatePicker(false);
    if (date) setMealDate(date);
  }

  function handleNext() {
    if (!name.trim()) {
      Alert.alert('入力エラー', '料理名を入力してください');
      return;
    }
    if (mealSlots.length === 0) {
      Alert.alert('入力エラー', '食事区分を1つ以上選択してください');
      return;
    }
    setStep(2);
  }

  async function handleSave() {
    const zeroAmountItems = selectedItems.filter((i) => {
      if (FIXED_AMOUNT_UNITS.includes(i.inputUnit)) return false;
      const v = parseFloat(i.amount);
      return isNaN(v) || v <= 0;
    });
    if (zeroAmountItems.length > 0) {
      const names = zeroAmountItems.map((i) => `・${i.ingredient.name}`).join('\n');
      Alert.alert('入力エラー', `使用量を入力してください：\n${names}`);
      return;
    }

    try {
      setSaving(true);
      await updateRecipe(id, {
        name: name.trim(),
        meal_date: toLocalDateISO(mealDate),
        meal_slot: mealSlots,
        servings,
      });
      await deleteRecipeItemsByRecipeId(id);
      for (const item of selectedItems) {
        const amount = parseFloat(item.amount);
        await createRecipeItem({
          recipe_id: id,
          ingredient_id: item.ingredient.id,
          amount: isNaN(amount) ? 0 : amount,
          input_unit: item.inputUnit,
          cost: item.cost,
        });
      }
      await recalculateRecipeCost(id);
      for (const item of selectedItems) {
        try {
          await markUsedUpIfNeeded(item.ingredient.id);
        } catch {
          // スキップ
        }
      }
      for (const photo of photosToDelete) {
        await deletePhotoFile(photo.image_uri);
        await deleteRecipePhoto(photo.id);
      }
      for (const uri of pendingPhotos) {
        try {
          const savedUri = await savePhotoToDocuments(uri);
          await createRecipePhoto({ recipe_id: id, image_uri: savedUri });
        } catch (photoError) {
          console.error('[handleSave] 写真の保存に失敗（スキップ）:', String(photoError));
        }
      }
      router.back();
    } catch (error) {
      console.error('[handleSave] 保存に失敗:', String(error));
      Alert.alert('エラー', '保存に失敗しました');
    } finally {
      setSaving(false);
    }
  }

  function handleNavigateToPantry() {
    setPickerVisible(false);
    router.push('/(tabs)/pantry');
  }

  async function addIngredient(ingredient: Ingredient) {
    setPickerVisible(false);
    if (selectedItems.some((i) => i.ingredient.id === ingredient.id)) return;
    const defaultUnit = COMPATIBLE_INPUT_UNITS[ingredient.unit][0];
    let effectivePricePerUnit = ingredient.price_per_unit;
    if (appSettings?.price_basis === 'average') {
      try {
        effectivePricePerUnit = await getAveragePricePerUnit(ingredient.name, ingredient.unit);
      } catch {
        // fallback to latest
      }
    }
    setSelectedItems((prev) => [
      ...prev,
      { ingredient, amount: '', inputUnit: defaultUnit, cost: 0, effectivePricePerUnit },
    ]);
  }

  function updateItem(index: number, amount: string, inputUnit: InputUnit) {
    setSelectedItems((prev) => {
      const next = [...prev];
      const item = next[index];
      const effectiveAmount = FIXED_AMOUNT_UNITS.includes(inputUnit) ? '1' : amount;
      const parsed = parseFloat(effectiveAmount);
      const cost =
        !isNaN(parsed) && parsed > 0 && appSettings
          ? calculateItemCost(
              item.ingredient,
              parsed,
              inputUnit,
              appSettings.unit_conversions,
              item.effectivePricePerUnit,
            )
          : 0;
      next[index] = { ...item, amount: effectiveAmount, inputUnit, cost };
      return next;
    });
  }

  function removeItem(index: number) {
    setSelectedItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function openCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('カメラへのアクセスが必要です', '設定からカメラのアクセスを許可してください');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPendingPhotos((prev) => [...prev, result.assets[0].uri].slice(0, 3 - existingPhotos.length));
    }
  }

  async function openLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('フォトライブラリへのアクセスが必要です', '設定からアクセスを許可してください');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPendingPhotos((prev) => [...prev, result.assets[0].uri].slice(0, 3 - existingPhotos.length));
    }
  }

  function handleAddPhoto() {
    Alert.alert('写真を追加', '', [
      { text: 'カメラで撮影', onPress: openCamera },
      { text: 'ライブラリから選択', onPress: openLibrary },
      { text: 'キャンセル', style: 'cancel' },
    ]);
  }

  function removeExistingPhoto(photoId: string) {
    const photo = existingPhotos.find((p) => p.id === photoId);
    if (photo) {
      setPhotosToDelete((prev) => [...prev, photo]);
      setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
    }
  }

  function removePendingPhoto(uri: string) {
    setPendingPhotos((prev) => prev.filter((u) => u !== uri));
  }

  if (initialLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* ステップインジケーター */}
      <View style={styles.stepBar}>
        {step === 2 && (
          <Pressable onPress={() => setStep(1)} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color="#1D9E75" />
          </Pressable>
        )}
        <Text style={styles.stepText}>{step} / 2</Text>
        {step === 1 && <View style={{ width: 22 }} />}
      </View>

      {step === 1 ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView style={styles.form} contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
            <Field label="料理名">
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="例：鶏の唐揚げ"
                placeholderTextColor="#C0C0C0"
              />
            </Field>

            <Field label="日付">
              <Pressable style={styles.dateRow} onPress={() => setShowDatePicker(true)}>
                <Text style={styles.dateText}>{mealDate.toLocaleDateString('ja-JP')}</Text>
                <Ionicons name="calendar-outline" size={20} color="#555" />
              </Pressable>
            </Field>
            {showDatePicker && (
              <DateTimePicker
                value={mealDate}
                mode="date"
                display="default"
                maximumDate={new Date()}
                onChange={handleDateChange}
              />
            )}

            <Field label="食事区分">
              <View style={styles.segmentRow}>
                {MEAL_SLOTS.map((slot) => (
                  <Pressable
                    key={slot}
                    style={[
                      styles.mealSlotBtn,
                      mealSlots.includes(slot) && { backgroundColor: MEAL_SLOT_COLORS[slot], borderColor: MEAL_SLOT_COLORS[slot] },
                    ]}
                    onPress={() =>
                      setMealSlots((prev) =>
                        prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot],
                      )
                    }
                  >
                    <Text style={[styles.slotText, mealSlots.includes(slot) && styles.slotTextActive]}>
                      {MEAL_SLOT_LABELS[slot]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Field>

            <Field label="人前数">
              <View style={styles.segmentRow}>
                {SERVINGS_OPTIONS.map((n) => (
                  <Pressable
                    key={n}
                    style={[styles.servingsBtn, servings === n && styles.servingsBtnActive]}
                    onPress={() => setServings(n)}
                  >
                    <Text style={[styles.servingsText, servings === n && styles.servingsTextActive]}>
                      {n}人前
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Field>

            {/* 写真（任意） */}
            <Field label="写真（任意）">
              <PhotoGallery
                photos={[
                  ...existingPhotos.map((p) => ({ id: p.id, uri: p.image_uri })),
                  ...pendingPhotos.map((uri) => ({ id: uri, uri })),
                ]}
                editMode
                onDelete={(photoId) => {
                  if (existingPhotos.some((p) => p.id === photoId)) {
                    removeExistingPhoto(photoId);
                  } else {
                    removePendingPhoto(photoId);
                  }
                }}
                onAdd={handleAddPhoto}
                maxPhotos={3}
              />
            </Field>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.primaryButton} onPress={handleNext}>
              <Text style={styles.primaryButtonText}>次へ　食材を編集</Text>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FlatList
            data={selectedItems}
            keyExtractor={(_, i) => String(i)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.ingredientList}
            ListHeaderComponent={
              selectedItems.length === 0 ? (
                <View style={styles.emptyIngredient}>
                  <Ionicons name="add-circle-outline" size={48} color="#C0C0C0" />
                  <Text style={styles.emptyIngredientText}>
                    下の「食材を追加」から{'\n'}使用した食材を選んでください
                  </Text>
                </View>
              ) : null
            }
            renderItem={({ item, index }) => (
              <View style={styles.ingredientCard}>
                <View style={styles.ingredientCardHeader}>
                  <Text style={styles.ingredientName} numberOfLines={1}>
                    {item.ingredient.name}
                  </Text>
                  <View style={styles.ingredientCardRight}>
                    {item.cost > 0 && (
                      <Text style={styles.ingredientCost}>{formatCost(item.cost)}</Text>
                    )}
                    <Pressable onPress={() => removeItem(index)} hitSlop={8}>
                      <Ionicons name="close-circle" size={22} color="#C0C0C0" />
                    </Pressable>
                  </View>
                </View>
                <AmountInput
                  amount={item.amount}
                  onAmountChange={(v) => updateItem(index, v, item.inputUnit)}
                  inputUnit={item.inputUnit}
                  onInputUnitChange={(u) => updateItem(index, item.amount, u)}
                  ingredientUnit={item.ingredient.unit}
                  ingredientCategory={item.ingredient.category}
                />
              </View>
            )}
          />

          <Pressable style={styles.addIngredientBtn} onPress={() => setPickerVisible(true)}>
            <Ionicons name="add" size={20} color="#1D9E75" />
            <Text style={styles.addIngredientText}>食材を追加</Text>
          </Pressable>

          <View style={styles.footer}>
            <View style={styles.costSummary}>
              <View style={styles.costRow}>
                <Text style={styles.costLabel}>合計費用</Text>
                <Text style={styles.costValue}>{formatCost(costs.total_cost)}</Text>
              </View>
              <View style={styles.costRow}>
                <Text style={styles.costLabel}>1人あたり</Text>
                <Text style={[styles.costValue, styles.costPerServing]}>
                  {formatCost(costs.cost_per_serving)}
                </Text>
              </View>
            </View>
            <Pressable
              style={[styles.primaryButton, saving && styles.primaryButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.primaryButtonText}>{saving ? '保存中...' : '保存する'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      <IngredientPickerModal
        visible={pickerVisible}
        selectedIds={selectedItems.map((i) => i.ingredient.id)}
        onClose={() => setPickerVisible(false)}
        onSelect={addIngredient}
        reloadKey={pickerReloadKey}
        onNavigateToPantry={handleNavigateToPantry}
      />
    </SafeAreaView>
  );
}

// --- 食材ピッカーモーダル ---

type PickerModalProps = {
  visible: boolean;
  selectedIds: string[];
  onClose: () => void;
  onSelect: (ingredient: Ingredient) => void;
  reloadKey: number;
  onNavigateToPantry: () => void;
};

function IngredientPickerModal({ visible, selectedIds, onClose, onSelect, reloadKey, onNavigateToPantry }: PickerModalProps) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (currentFilter: CategoryFilter) => {
    try {
      setLoading(true);
      const category = currentFilter === 'all' ? undefined : (currentFilter as Category);
      setIngredients(await getActiveIngredients(category));
    } catch {
      Alert.alert('エラー', '食材の読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) load(filter);
  }, [visible, filter, load, reloadKey]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={pickerStyles.container} edges={['top', 'bottom']}>
        <View style={pickerStyles.header}>
          <Text style={pickerStyles.headerTitle}>食材を選択</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color="#1A1A1A" />
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={pickerStyles.filterScroll}
          contentContainerStyle={pickerStyles.filterContent}
        >
          {CATEGORY_FILTERS.map((cat) => (
            <Pressable
              key={cat}
              style={[pickerStyles.chip, filter === cat && pickerStyles.chipActive]}
              onPress={() => setFilter(cat)}
            >
              <Text style={[pickerStyles.chipText, filter === cat && pickerStyles.chipTextActive]}>
                {CATEGORY_FILTER_LABELS[cat]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {loading ? (
          <ActivityIndicator style={{ flex: 1 }} size="large" color="#1D9E75" />
        ) : (
          <FlatList
            data={ingredients}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const already = selectedIds.includes(item.id);
              return (
                <Pressable
                  style={[pickerStyles.row, already && pickerStyles.rowAlready]}
                  onPress={() => !already && onSelect(item)}
                >
                  <View style={pickerStyles.rowBody}>
                    <Text style={pickerStyles.rowName}>{item.name}</Text>
                    <Text style={pickerStyles.rowDetail}>
                      {item.total_amount}{UNIT_LABELS[item.unit]}　·　{formatCost(item.total_price)}
                    </Text>
                  </View>
                  {already && <Ionicons name="checkmark-circle" size={22} color="#1D9E75" />}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={pickerStyles.empty}>
                <Ionicons name="storefront-outline" size={40} color="#D0D0D0" />
                <Text style={pickerStyles.emptyText}>食材がありません</Text>
              </View>
            }
          />
        )}

        {/* 常時表示：パントリーに食材を追加ボタン */}
        <Pressable style={pickerStyles.addToPantryBtn} onPress={onNavigateToPantry}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={pickerStyles.addToPantryBtnText}>パントリーに食材を追加</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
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

// --- スタイル ---

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  stepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  stepText: { fontSize: 13, color: '#888' },
  form: { flex: 1 },
  formContent: { padding: 16, gap: 20 },
  field: { gap: 8 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#555' },
  input: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E0E0E0',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#1A1A1A',
  },
  dateRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E0E0E0',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
  },
  dateText: { fontSize: 15, color: '#1A1A1A' },
  segmentRow: { flexDirection: 'row', gap: 8 },
  mealSlotBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1,
    borderColor: '#E0E0E0', backgroundColor: '#fff', alignItems: 'center',
  },
  slotText: { fontSize: 14, fontWeight: '500', color: '#555' },
  slotTextActive: { color: '#fff', fontWeight: '700' },
  servingsBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1,
    borderColor: '#E0E0E0', backgroundColor: '#fff', alignItems: 'center',
  },
  servingsBtnActive: { backgroundColor: '#1D9E75', borderColor: '#1D9E75' },
  servingsText: { fontSize: 14, fontWeight: '500', color: '#555' },
  servingsTextActive: { color: '#fff', fontWeight: '700' },
  ingredientList: { padding: 16, paddingBottom: 8 },
  emptyIngredient: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 10 },
  emptyIngredientText: { fontSize: 14, color: '#AAA', textAlign: 'center', lineHeight: 22 },
  ingredientCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, gap: 10,
    marginBottom: 10, elevation: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4,
  },
  ingredientCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ingredientName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A', flex: 1 },
  ingredientCardRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ingredientCost: { fontSize: 14, fontWeight: '700', color: '#1D9E75' },
  addIngredientBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginHorizontal: 16, marginBottom: 8, paddingVertical: 12,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#1D9E75', borderStyle: 'dashed',
  },
  addIngredientText: { fontSize: 14, fontWeight: '600', color: '#1D9E75' },
  footer: {
    padding: 16, backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E0E0E0', gap: 12,
  },
  costSummary: { gap: 4 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  costLabel: { fontSize: 13, color: '#888' },
  costValue: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  costPerServing: { fontSize: 18, color: '#1D9E75' },
  primaryButton: {
    flexDirection: 'row', backgroundColor: '#1D9E75', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});

const pickerStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E0E0E0',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#1A1A1A' },
  filterScroll: { backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E0E0E0', maxHeight: 52 },
  filterContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 16, backgroundColor: '#F0F0F0' },
  chipActive: { backgroundColor: '#1D9E75' },
  chipText: { fontSize: 13, fontWeight: '500', color: '#555' },
  chipTextActive: { color: '#fff' },
  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E0E0E0',
  },
  rowAlready: { opacity: 0.5 },
  rowBody: { flex: 1, gap: 3 },
  rowName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  rowDetail: { fontSize: 13, color: '#888' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 15, color: '#999' },
  addToPantryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    margin: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#1D9E75',
  },
  addToPantryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});
