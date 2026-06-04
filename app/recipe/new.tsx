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
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { createRecipe, recalculateRecipeCost } from '../../db/recipes';
import { createRecipeItem } from '../../db/recipeItems';
import { getActiveIngredients, getAveragePricePerUnit, markUsedUpIfNeeded } from '../../db/ingredients';
import type { Ingredient } from '../../db/ingredients';
import { getAppSettings } from '../../db/settings';
import type { AppSettings } from '../../db/settings';
import type { MealSlot, InputUnit, Category } from '../../db/schema';
import { MEAL_SLOTS, MEAL_SLOT_LABELS } from '../../constants/mealSlots';
import { CATEGORY_FILTERS, CATEGORY_FILTER_LABELS } from '../../constants/categories';
import { CATEGORY_CHIP_BASE } from '../../constants/categoryStyles';
import type { CategoryFilter } from '../../constants/categories';
import { COMPATIBLE_INPUT_UNITS, UNIT_LABELS, FIXED_AMOUNT_UNITS } from '../../utils/unitConverter';
import { calculateItemCost, formatCost, summarizeCosts } from '../../utils/costCalculator';
import { toLocalDateISO } from '../../utils/dateUtils';
import { savePhotoToDocuments } from '../../utils/photoUtils';
import { createRecipePhoto } from '../../db/recipePhotos';
import AmountInput from '../../components/AmountInput';
import PhotoGallery from '../../components/PhotoGallery';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../contexts/ThemeContext';
import { getContrastColor } from '../../constants/themes';
import type { AppTheme } from '../../constants/themes';
import { canShowAd, markAdShown, showInterstitialAd } from '../../utils/adManager';

const SERVINGS_OPTIONS = [1, 2, 4] as const;

type SelectedItem = {
  ingredient: Ingredient;
  amount: string;
  inputUnit: InputUnit;
  cost: number;
  effectivePricePerUnit: number;
};

export default function NewRecipeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const slotColors: Record<MealSlot, string> = {
    breakfast: theme.mealSlotBreakfast,
    lunch: theme.mealSlotLunch,
    dinner: theme.mealSlotDinner,
  };
  const [step, setStep] = useState<1 | 2>(1);

  // ステップ1
  const [name, setName] = useState('');
  const [mealDate, setMealDate] = useState(new Date());
  const [mealSlots, setMealSlots] = useState<MealSlot[]>([]);
  const [servings, setServings] = useState(1);
  const [customServings, setCustomServings] = useState('');
  const [customError, setCustomError] = useState(false);
  const [includeInStats, setIncludeInStats] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // 外食モード
  const [isEatingOut, setIsEatingOut] = useState(false);
  const [eatingOutPrice, setEatingOutPrice] = useState('');
  const [eatingOutName, setEatingOutName] = useState('');
  const [comparisonPrice, setComparisonPrice] = useState('');

  // ステップ2
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [pickerReloadKey, setPickerReloadKey] = useState(0);

  useEffect(() => {
    getAppSettings()
      .then((s) => setAppSettings(s))
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      setPickerReloadKey((k) => k + 1);
    }, []),
  );

  // include_seasoning を反映した費用集計
  const costs = summarizeCosts(
    selectedItems.map((i) => ({ cost: i.cost, category: i.ingredient.category })),
    servings,
    appSettings?.include_seasoning ?? true,
  );

  function handleDateChange(_: DateTimePickerEvent, date?: Date) {
    setShowDatePicker(false);
    if (date) setMealDate(date);
  }

  function validateStep1(): boolean {
    if (!name.trim()) {
      Alert.alert('入力エラー', '料理名を入力してください');
      return false;
    }
    if (mealSlots.length === 0) {
      Alert.alert('入力エラー', '食事区分を1つ以上選択してください');
      return false;
    }
    if (customServings !== '') {
      const n = Number(customServings);
      if (!Number.isInteger(n) || n < 1 || String(n) !== customServings) {
        setCustomError(true);
        Alert.alert('入力エラー', '人前数に1以上の整数を入力してください');
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (!validateStep1()) return;
    setStep(2);
  }

  async function handleSaveEatingOut() {
    if (!validateStep1()) return;
    const parsed = parseFloat(eatingOutPrice);
    const validPrice = eatingOutPrice.trim() && !isNaN(parsed) && parsed > 0 ? parsed : null;
    try {
      setSaving(true);
      const recipe = await createRecipe({
        name: name.trim(),
        meal_date: toLocalDateISO(mealDate),
        meal_slot: mealSlots,
        servings,
        total_cost: validPrice ?? 0,
        cost_per_serving: validPrice != null && servings > 0 ? validPrice / servings : 0,
        exclude_from_stats: true,
        is_eating_out: true,
        eating_out_price: validPrice,
        eating_out_name: eatingOutName.trim() || null,
      });
      for (const uri of pendingPhotos) {
        try {
          const savedUri = await savePhotoToDocuments(uri);
          await createRecipePhoto({ recipe_id: recipe.id, image_uri: savedUri });
        } catch {
          // スキップ
        }
      }
    } catch {
      Alert.alert('エラー', '保存に失敗しました');
      setSaving(false);
      return;
    }
    setSaving(false);

    // 広告表示（保存処理とは独立、エラーは無視）
    try {
      // インタースティシャル広告 いったん無効化中
      // const canShow = await canShowAd();
      // if (canShow) {
      //   await markAdShown();
      //   await showInterstitialAd();
      // }
      router.back();
    } catch {
      router.back();
    }
  }

  function handleBack() {
    setStep(1);
  }

  async function handleSave() {
    const doSave = async (): Promise<boolean> => {
      try {
        setSaving(true);

        // ステップ1: 料理を登録
        const parsedComparison = parseFloat(comparisonPrice);
        const recipe = await createRecipe({
          name: name.trim(),
          meal_date: toLocalDateISO(mealDate),
          meal_slot: mealSlots,
          servings,
          exclude_from_stats: !includeInStats,
          comparison_price: comparisonPrice.trim() && !isNaN(parsedComparison) && parsedComparison > 0
            ? parsedComparison
            : null,
        });

        // ステップ2: 使用食材を登録
        for (const item of selectedItems) {
          const amount = parseFloat(item.amount);
          await createRecipeItem({
            recipe_id: recipe.id,
            ingredient_id: item.ingredient.id,
            amount: isNaN(amount) ? 0 : amount,
            input_unit: item.inputUnit,
            cost: item.cost,
          });
        }

        // ステップ3: 費用を再計算
        await recalculateRecipeCost(recipe.id);

        // ステップ4: 使い切り自動判定（非致命的）
        for (const item of selectedItems) {
          try {
            await markUsedUpIfNeeded(item.ingredient.id);
          } catch {
            // スキップ
          }
        }

        // ステップ5: 写真を保存（失敗しても料理の登録は継続する）
        for (const uri of pendingPhotos) {
          try {
            const savedUri = await savePhotoToDocuments(uri);
            await createRecipePhoto({ recipe_id: recipe.id, image_uri: savedUri });
          } catch {
            // スキップ
          }
        }

        return true;
      } catch {
        Alert.alert('エラー', '料理の保存に失敗しました');
        return false;
      } finally {
        setSaving(false);
      }
    };

    // 広告表示（保存処理とは独立、エラーは無視）
    const navigateWithAd = async () => {
      try {
        // インタースティシャル広告 いったん無効化中
        // const canShow = await canShowAd();
        // if (canShow) {
        //   await markAdShown();
        //   await showInterstitialAd();
        // }
        router.back();
      } catch {
        router.back();
      }
    };

    if (selectedItems.length === 0) {
      Alert.alert('確認', '使用食材が0件です。このまま記録しますか？', [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '記録する',
          onPress: async () => {
            const saved = await doSave();
            if (saved) await navigateWithAd();
          },
        },
      ]);
      return;
    }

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

    const saved = await doSave();
    if (saved) await navigateWithAd();
  }

  function handleNavigateToPantry() {
    setPickerVisible(false);
    router.push('/pantry-add');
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
      setPendingPhotos((prev) => [...prev, result.assets[0].uri].slice(0, 3));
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
      setPendingPhotos((prev) => [...prev, result.assets[0].uri].slice(0, 3));
    }
  }

  function handleAddPhoto() {
    Alert.alert('写真を追加', '', [
      { text: 'カメラで撮影', onPress: openCamera },
      { text: 'ライブラリから選択', onPress: openLibrary },
      { text: 'キャンセル', style: 'cancel' },
    ]);
  }

  function removePendingPhoto(uri: string) {
    setPendingPhotos((prev) => prev.filter((u) => u !== uri));
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      {/* ヘッダー */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        {step === 1 ? (
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.headerCancel}>キャンセル</Text>
          </Pressable>
        ) : (
          <View style={{ width: 60 }}>
            <Pressable onPress={handleBack} hitSlop={8}>
              <Ionicons name="chevron-back" size={24} color="#ffffff" />
            </Pressable>
          </View>
        )}
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>料理を記録</Text>
          <Text style={styles.headerStep}>{step} / 2</Text>
        </View>
        <View style={{ width: 60 }} />
      </View>

      {step === 1 ? (
        /* ===== ステップ1：基本情報 ===== */
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* 自炊 / 外食 切り替え */}
            <View style={styles.typeToggle}>
              <Pressable
                style={[styles.typeBtn, !isEatingOut && styles.typeBtnActive]}
                onPress={() => setIsEatingOut(false)}
              >
                <Text style={[styles.typeBtnText, !isEatingOut && styles.typeBtnTextActive]}>
                  🍳　自炊
                </Text>
              </Pressable>
              <Pressable
                style={[styles.typeBtn, isEatingOut && styles.typeBtnEatingOut]}
                onPress={() => setIsEatingOut(true)}
              >
                <Text style={[styles.typeBtnText, isEatingOut && styles.typeBtnTextActive]}>
                  🍽　外食
                </Text>
              </Pressable>
            </View>

            {/* 料理名 */}
            <Field label={isEatingOut ? '食事の名前' : '料理名'}>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder={isEatingOut ? '例：ランチ' : '例：鶏の唐揚げ'}
                placeholderTextColor="#C0C0C0"
                returnKeyType="done"
              />
            </Field>

            {/* 日付 */}
            <Field label="日付">
              <Pressable style={styles.dateRow} onPress={() => setShowDatePicker(true)}>
                <Text style={styles.dateText}>
                  {mealDate.toLocaleDateString('ja-JP')}
                </Text>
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

            {/* 食事区分 */}
            <Field label="食事区分">
              <View style={styles.segmentRow}>
                {MEAL_SLOTS.map((slot) => (
                  <Pressable
                    key={slot}
                    style={[
                      styles.mealSlotBtn,
                      mealSlots.includes(slot) && { backgroundColor: slotColors[slot], borderColor: slotColors[slot] },
                    ]}
                    onPress={() =>
                      setMealSlots((prev) =>
                        prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot],
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.mealSlotText,
                        mealSlots.includes(slot) && [
                          styles.mealSlotTextActive,
                          { color: getContrastColor(slotColors[slot], theme.text) },
                        ],
                      ]}
                    >
                      {MEAL_SLOT_LABELS[slot]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={fieldStyles.fieldHint}>複数選択できます</Text>
            </Field>

            {/* 人前数 */}
            <Field label="人前数">
              <View style={styles.segmentRow}>
                {SERVINGS_OPTIONS.map((n) => (
                  <Pressable
                    key={n}
                    style={[styles.servingsBtn, servings === n && customServings === '' && styles.servingsBtnActive]}
                    onPress={() => { setServings(n); setCustomServings(''); setCustomError(false); }}
                  >
                    <Text style={[styles.servingsText, servings === n && customServings === '' && styles.servingsTextActive]}>
                      {n}人前
                    </Text>
                  </Pressable>
                ))}
                <TextInput
                  style={[styles.customServingsInput, customError && styles.customServingsInputError]}
                  value={customServings}
                  onChangeText={(text) => {
                    setCustomServings(text);
                    if (text === '') { setCustomError(false); return; }
                    const n = Number(text);
                    if (Number.isInteger(n) && n >= 1 && String(n) === text) {
                      setServings(n); setCustomError(false);
                    } else {
                      setCustomError(true);
                    }
                  }}
                  placeholder="他"
                  keyboardType="number-pad"
                  placeholderTextColor="#C0C0C0"
                  maxLength={3}
                />
                <Text style={styles.customServingsUnit}>人前</Text>
              </View>
              {customError && (
                <Text style={styles.customServingsError}>1以上の整数を入力してください</Text>
              )}
            </Field>

            {/* 外食した場合の価格（自炊時のみ） */}
            {!isEatingOut && (
              <Field label="外食した場合の価格（任意）">
                <View style={styles.priceInputRow}>
                  <TextInput
                    style={[styles.input, styles.priceInput]}
                    value={comparisonPrice}
                    onChangeText={setComparisonPrice}
                    placeholder={String(appSettings?.dining_out_price_per_person ?? 800)}
                    keyboardType="number-pad"
                    placeholderTextColor="#C0C0C0"
                  />
                  <Text style={styles.priceUnit}>円/人前</Text>
                </View>
                <Text style={styles.priceHint}>
                  ※ 未入力の場合は設定の外食単価（{formatCost(appSettings?.dining_out_price_per_person ?? 800)}）を使用
                </Text>
              </Field>
            )}

            {/* 外食フィールド */}
            {isEatingOut && (
              <>
                <Field label="支払い金額（任意）">
                  <TextInput
                    style={styles.input}
                    value={eatingOutPrice}
                    onChangeText={setEatingOutPrice}
                    placeholder="例：1200"
                    keyboardType="number-pad"
                    placeholderTextColor="#C0C0C0"
                  />
                </Field>
                <Field label="お店の名前（任意）">
                  <TextInput
                    style={styles.input}
                    value={eatingOutName}
                    onChangeText={setEatingOutName}
                    placeholder="例：吉野家"
                    placeholderTextColor="#C0C0C0"
                    returnKeyType="done"
                  />
                </Field>
              </>
            )}

            {/* 自炊額の集計に含める（外食時は非表示） */}
            {!isEatingOut && (
              <View style={styles.toggleRow}>
                <View style={styles.toggleLabelBlock}>
                  <Text style={styles.toggleLabelText}>自炊額の集計に含める</Text>
                  <Text style={styles.toggleSubText}>OFFにするとホーム画面の今週の自炊額に含まれません</Text>
                </View>
                <Switch
                  value={includeInStats}
                  onValueChange={setIncludeInStats}
                  trackColor={{ false: '#E0E0E0', true: theme.primary }}
                  thumbColor="#fff"
                />
              </View>
            )}

            {/* 写真（任意） */}
            <Field label="写真（任意）">
              <PhotoGallery
                photos={pendingPhotos.map((uri) => ({ id: uri, uri }))}
                editMode
                onDelete={(id) => removePendingPhoto(id)}
                onAdd={handleAddPhoto}
                maxPhotos={3}
              />
            </Field>
          </ScrollView>

          <View style={styles.footer}>
            {isEatingOut ? (
              <Pressable
                style={[styles.primaryButton, saving && styles.primaryButtonDisabled]}
                onPress={handleSaveEatingOut}
                disabled={saving}
              >
                <Text style={styles.primaryButtonText}>
                  {saving ? '保存中...' : '記録する'}
                </Text>
              </Pressable>
            ) : (
              <Pressable style={styles.primaryButton} onPress={handleNext}>
                <Text style={styles.primaryButtonText}>次へ　食材を入力</Text>
                <Ionicons name="chevron-forward" size={18} color="#fff" />
              </Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      ) : (
        /* ===== ステップ2：使用食材 ===== */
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
              <IngredientCard
                item={item}
                onRemove={() => removeItem(index)}
                onUpdate={(amount, inputUnit) => updateItem(index, amount, inputUnit)}
              />
            )}
          />

          {/* 食材追加ボタン */}
          <Pressable style={styles.addIngredientBtn} onPress={() => setPickerVisible(true)}>
            <Ionicons name="add" size={20} color={theme.primary} />
            <Text style={styles.addIngredientText}>食材を追加</Text>
          </Pressable>

          {/* フッター：費用サマリー + 記録ボタン */}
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
              <Text style={styles.primaryButtonText}>
                {saving ? '保存中...' : '記録する'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* 食材ピッカーモーダル */}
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

// --- 使用食材カード ---

type IngredientCardProps = {
  item: SelectedItem;
  onRemove: () => void;
  onUpdate: (amount: string, inputUnit: InputUnit) => void;
};

function IngredientCard({ item, onRemove, onUpdate }: IngredientCardProps) {
  const { theme } = useTheme();
  const cardStyles = createCardStyles(theme);
  return (
    <View style={cardStyles.container}>
      <View style={cardStyles.header}>
        <Text style={cardStyles.name} numberOfLines={1}>
          {item.ingredient.name}
        </Text>
        <View style={cardStyles.rightRow}>
          {item.cost > 0 && (
            <Text style={cardStyles.cost}>{formatCost(item.cost)}</Text>
          )}
          <Pressable onPress={onRemove} hitSlop={8}>
            <Ionicons name="close-circle" size={22} color="#C0C0C0" />
          </Pressable>
        </View>
      </View>
      <AmountInput
        amount={item.amount}
        onAmountChange={(v) => onUpdate(v, item.inputUnit)}
        inputUnit={item.inputUnit}
        onInputUnitChange={(u) => onUpdate(item.amount, u)}
        ingredientUnit={item.ingredient.unit}
        ingredientCategory={item.ingredient.category}
        totalAmount={item.ingredient.total_amount}
        onQuickFill={(amt, u) => onUpdate(amt, u)}
      />
    </View>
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
  const { theme } = useTheme();
  const pickerStyles = createPickerStyles(theme);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (currentFilter: CategoryFilter) => {
      try {
        setLoading(true);
        const category =
          currentFilter === 'all' ? undefined : (currentFilter as Category);
        setIngredients(await getActiveIngredients(category));
      } catch {
        Alert.alert('エラー', '食材の読み込みに失敗しました');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (visible) load(filter);
  }, [visible, filter, load, reloadKey]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={pickerStyles.container} edges={['top', 'bottom']}>
        {/* ヘッダー */}
        <View style={pickerStyles.header}>
          <Text style={pickerStyles.headerTitle}>食材を選択</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color="#1A1A1A" />
          </Pressable>
        </View>

        {/* カテゴリフィルタ */}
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

        {/* 食材リスト */}
        {loading ? (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={theme.primary} />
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
                  {already && (
                    <Ionicons name="checkmark-circle" size={22} color={theme.primary} />
                  )}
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

// --- 共通サブコンポーネント ---

const fieldStyles = StyleSheet.create({
  field: { gap: 8 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#555' },
  fieldHint: { fontSize: 12, color: '#AAA' },
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={fieldStyles.field}>
      <Text style={fieldStyles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

// --- スタイル ---

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    headerCancel: {
      fontSize: 15,
      color: '#ffffff',
      width: 60,
    },
    headerCenter: {
      flex: 1,
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#ffffff',
    },
    headerStep: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.7)',
      marginTop: 2,
    },
    form: { flex: 1 },
    formContent: {
      padding: 16,
      gap: 20,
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
    segmentRow: {
      flexDirection: 'row',
      gap: 8,
    },
    mealSlotBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
      alignItems: 'center',
    },
    mealSlotText: {
      fontSize: 14,
      fontWeight: '500',
      color: '#555',
    },
    mealSlotTextActive: {
      color: '#fff',
      fontWeight: '700',
    },
    servingsBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
      alignItems: 'center',
    },
    servingsBtnActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    servingsText: {
      fontSize: 14,
      fontWeight: '500',
      color: '#555',
    },
    servingsTextActive: {
      color: '#fff',
      fontWeight: '700',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 12,
    },
    toggleLabelBlock: { flex: 1, gap: 3 },
    toggleLabelText: { fontSize: 15, color: '#1A1A1A', fontWeight: '500' },
    toggleSubText: { fontSize: 12, color: '#888' },
    customServingsInput: {
      width: 60,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#E0E0E0',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 10,
      fontSize: 14,
      color: '#1A1A1A',
      textAlign: 'center',
    },
    customServingsInputError: { borderColor: '#E53E3E' },
    customServingsUnit: { fontSize: 14, color: '#555' },
    customServingsError: { fontSize: 12, color: '#E53E3E', marginTop: 4 },
    ingredientList: {
      padding: 16,
      paddingBottom: 8,
    },
    emptyIngredient: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      gap: 10,
    },
    emptyIngredientText: {
      fontSize: 14,
      color: '#AAA',
      textAlign: 'center',
      lineHeight: 22,
    },
    addIngredientBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginHorizontal: 16,
      marginBottom: 8,
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: theme.primary,
      borderStyle: 'dashed',
    },
    addIngredientText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.primary,
    },
    footer: {
      padding: 16,
      backgroundColor: '#fff',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: '#E0E0E0',
      gap: 12,
    },
    costSummary: {
      gap: 4,
    },
    costRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    costLabel: {
      fontSize: 13,
      color: '#888',
    },
    costValue: {
      fontSize: 15,
      fontWeight: '700',
      color: '#1A1A1A',
    },
    costPerServing: {
      fontSize: 18,
      color: theme.primary,
    },
    primaryButton: {
      flexDirection: 'row',
      backgroundColor: theme.primary,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    primaryButtonDisabled: {
      opacity: 0.5,
    },
    primaryButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#fff',
    },
    priceInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    priceInput: {
      flex: 1,
    },
    priceUnit: {
      fontSize: 14,
      color: '#555',
    },
    priceHint: {
      fontSize: 12,
      color: '#888',
      marginTop: 4,
    },
    typeToggle: {
      flexDirection: 'row',
      borderRadius: 10,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: '#E0E0E0',
    },
    typeBtn: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
      backgroundColor: '#fff',
    },
    typeBtnActive: {
      backgroundColor: theme.primary,
    },
    typeBtnEatingOut: {
      backgroundColor: '#888',
    },
    typeBtnText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#888',
    },
    typeBtnTextActive: {
      color: '#fff',
    },
  });
}

function createCardStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 14,
      gap: 10,
      marginBottom: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    name: {
      fontSize: 15,
      fontWeight: '600',
      color: '#1A1A1A',
      flex: 1,
    },
    rightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cost: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.primary,
    },
  });
}

function createPickerStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: '#fff',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: '#1A1A1A',
    },
    filterScroll: CATEGORY_CHIP_BASE.filterScroll,
    filterContent: CATEGORY_CHIP_BASE.filterContent,
    chip: CATEGORY_CHIP_BASE.chip,
    chipActive: { backgroundColor: theme.primary },
    chipText: CATEGORY_CHIP_BASE.chipText,
    chipTextActive: CATEGORY_CHIP_BASE.chipTextActive,
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    rowAlready: {
      opacity: 0.5,
    },
    rowBody: {
      flex: 1,
      gap: 3,
    },
    rowName: {
      fontSize: 15,
      fontWeight: '600',
      color: '#1A1A1A',
    },
    rowDetail: {
      fontSize: 13,
      color: '#888',
    },
    empty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 80,
      gap: 12,
    },
    emptyText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#999',
    },
    addToPantryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      margin: 16,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: theme.primary,
    },
    addToPantryBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#fff',
    },
  });
}
