import { useRef, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { DateField } from '../components/DateField';
import { CameraView, useCameraPermissions } from 'expo-camera';
// import MlkitOcr from 'react-native-mlkit-ocr'; // アンインストール済み
import { createIngredient } from '../db/ingredients';
import type { Unit, Category, ExpiryType } from '../db/schema';
import { UNIT_LABELS } from '../utils/unitConverter';
import { CATEGORY_LABELS } from '../constants/categories';
import { formatUnitPrice } from '../utils/costCalculator';
import { toLocalDateISO } from '../utils/dateUtils';
import { parseOcrResult } from '../utils/ocrParser';
import { randomUUID } from '../utils/uuid';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

type Mode = 'manual' | 'camera';
type CameraPhase = 'idle' | 'processing' | 'review';

const UNITS: Unit[] = ['g', 'ml', 'piece'];
const CATEGORIES: Category[] = ['meat_fish', 'vegetable', 'seasoning', 'other'];
const EXPIRY_TYPES: ExpiryType[] = ['best_before', 'use_by'];
const EXPIRY_TYPE_LABELS: Record<ExpiryType, string> = { best_before: '賞味期限', use_by: '消費期限' };

type ReviewItem = {
  id: string;
  name: string;
  price: string;
  totalAmount: string;
  unit: Unit;
  category: Category;
  lowConfidence: boolean;
  confirmed: boolean;
};

export default function ReceiptScanScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const cardStyles = createCardStyles(theme);
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('manual');

  // 手入力フォーム状態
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

  // カメラ / OCR 状態
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [cameraPhase, setCameraPhase] = useState<CameraPhase>('idle');
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);

  // 手入力：単価プレビュー
  const unitPrice: number | null = (() => {
    const p = parseFloat(totalPrice);
    const a = parseFloat(totalAmount);
    if (isNaN(p) || isNaN(a) || a <= 0) return null;
    const effectivePrice = taxMode === 'exclusive' ? Math.floor(p * 1.08) : p;
    return effectivePrice / a;
  })();

  // ---- 手入力保存 ----

  async function handleManualSave() {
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
      await createIngredient({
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
      Alert.alert('エラー', '食材の登録に失敗しました');
    } finally {
      setSaving(false);
    }
  }

  // ---- カメラ撮影 → OCR ----

  async function handleCapture() {
    if (!cameraRef.current) return;
    setCameraPhase('processing');
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      const uri = photo.uri;
      // OCR処理（react-native-mlkit-ocr アンインストール済みのため無効化中）
      // const filePath = uri.startsWith('file://') ? uri.slice(7) : uri;
      // const ocrResult = await MlkitOcr.detectFromFile(filePath);
      // const parsed = parseOcrResult(ocrResult);
      void uri;
      const parsed: ReturnType<typeof parseOcrResult> = [];
      if (parsed.length === 0) {
        Alert.alert('読み取り結果なし', 'テキストを検出できませんでした。再度撮影してください。');
        setCameraPhase('idle');
        return;
      }
      setReviewItems(
        parsed.map((item) => ({
          id: randomUUID(),
          name: item.name,
          price: String(item.price),
          totalAmount: '',
          unit: 'g',
          category: 'other',
          lowConfidence: item.confidence < 0.7,
          confirmed: item.confidence >= 0.7,
        })),
      );
      setCameraPhase('review');
    } catch {
      Alert.alert('エラー', 'レシートの読み取りに失敗しました');
      setCameraPhase('idle');
    }
  }

  // ---- レビュー操作 ----

  function updateReviewItem(id: string, patch: Partial<ReviewItem>) {
    setReviewItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function confirmItem(id: string) {
    updateReviewItem(id, { confirmed: true });
  }

  async function handleRegister() {
    const toSave = reviewItems.filter((item) => item.confirmed);
    if (toSave.length === 0) {
      Alert.alert('エラー', '確認済みの食材がありません');
      return;
    }
    const hasInvalidAmount = toSave.some((item) => {
      const a = parseFloat(item.totalAmount);
      return isNaN(a) || a <= 0;
    });
    if (hasInvalidAmount) {
      Alert.alert('入力エラー', '確認済み食材に内容量が未入力のものがあります');
      return;
    }

    const doSave = async () => {
      const today = toLocalDateISO(new Date());
      setSaving(true);
      try {
        for (const item of toSave) {
          const price = parseFloat(item.price);
          const amount = parseFloat(item.totalAmount);
          if (isNaN(price) || price <= 0 || isNaN(amount) || amount <= 0) continue;
          await createIngredient({
            name: item.name.trim(),
            total_price: price,
            total_amount: amount,
            unit: item.unit,
            category: item.category,
            purchased_at: today,
            // 信頼スコアが低かった項目はパントリーでも要確認バッジを表示
            status: item.lowConfidence ? 'needs_review' : 'active',
          });
        }
        router.back();
      } catch {
        Alert.alert('エラー', '食材の登録に失敗しました');
      } finally {
        setSaving(false);
      }
    };

    const unconfirmedCount = reviewItems.filter((i) => !i.confirmed).length;
    if (unconfirmedCount > 0) {
      Alert.alert(
        '未確認の食材があります',
        `${unconfirmedCount}件の未確認食材は登録されません。このまま続けますか？`,
        [
          { text: 'キャンセル', style: 'cancel' },
          { text: '登録する', onPress: doSave },
        ],
      );
      return;
    }
    await doSave();
  }

  const unconfirmedCount = reviewItems.filter((i) => !i.confirmed).length;
  const confirmedCount = reviewItems.filter((i) => i.confirmed).length;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      {/* ヘッダー */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="close" size={24} color="#ffffff" />
        </Pressable>
        <Text style={styles.headerTitle}>食材を追加</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* レシート撮影モード（無効化中）
      <View style={styles.modeBar}>
        {(['manual', 'camera'] as Mode[]).map((m) => (
          <Pressable
            key={m}
            style={[styles.modeTab, mode === m && styles.modeTabActive]}
            onPress={() => {
              setMode(m);
              if (m === 'camera') setCameraPhase('idle');
            }}
          >
            <Text style={[styles.modeTabText, mode === m && styles.modeTabTextActive]}>
              {m === 'manual' ? '手入力' : 'レシート撮影'}
            </Text>
          </Pressable>
        ))}
      </View>
      */}

      {mode === 'manual' ? (
        /* ===== 手入力モード ===== */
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
                returnKeyType="next"
              />
            </Field>

            <Field label="購入金額（円）">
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

            <Field label="カテゴリ">
              <SegmentRow
                options={CATEGORIES}
                value={category}
                onChange={(v) => setCategory(v as Category)}
                labels={CATEGORY_LABELS}
                styles={styles}
              />
            </Field>

            <Field label="購入日">
              <DateField key="purchase" value={purchasedAt} onChange={setPurchasedAt} maximumDate={new Date()} />
            </Field>

            <Field label="期限（任意）">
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

          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleManualSave}
              disabled={saving}
            >
              <Text style={styles.saveButtonText}>{saving ? '登録中...' : '登録する'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        /* ===== カメラ / OCR モード ===== */
        <View style={{ flex: 1 }}>
          {cameraPhase === 'idle' && (
            <CameraSection
              permission={permission}
              requestPermission={requestPermission}
              cameraRef={cameraRef}
              onCapture={handleCapture}
              styles={styles}
              theme={theme}
            />
          )}

          {cameraPhase === 'processing' && (
            <View style={styles.processingView}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text style={styles.processingText}>レシートを読み取り中...</Text>
            </View>
          )}

          {cameraPhase === 'review' && (
            <>
              {unconfirmedCount > 0 && (
                <View style={styles.warningBanner}>
                  <Ionicons name="warning-outline" size={16} color="#92400E" />
                  <Text style={styles.warningText}>
                    {unconfirmedCount}件が未確認です。内容を確認してください。
                  </Text>
                </View>
              )}
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.reviewList}
                keyboardShouldPersistTaps="handled"
              >
                {reviewItems.map((item) => (
                  <ReviewItemCard
                    key={item.id}
                    item={item}
                    onUpdate={(patch) => updateReviewItem(item.id, patch)}
                    onConfirm={() => confirmItem(item.id)}
                    cardStyles={cardStyles}
                  />
                ))}
              </ScrollView>
              <View style={styles.reviewFooter}>
                <Pressable
                  style={styles.retakeButton}
                  onPress={() => { setReviewItems([]); setCameraPhase('idle'); }}
                >
                  <Ionicons name="camera-outline" size={18} color={theme.primary} />
                  <Text style={styles.retakeText}>撮り直す</Text>
                </Pressable>
                <Pressable
                  style={[styles.registerButton, saving && styles.saveButtonDisabled]}
                  onPress={handleRegister}
                  disabled={saving}
                >
                  <Text style={styles.registerButtonText}>
                    {saving ? '登録中...' : `${confirmedCount}件を登録する`}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

// ---- カメラセクション ----

type CameraSectionProps = {
  permission: { granted: boolean } | null;
  requestPermission: () => Promise<{ granted: boolean }>;
  cameraRef: React.RefObject<CameraView | null>;
  onCapture: () => void;
  styles: ReturnType<typeof createStyles>;
  theme: AppTheme;
};

function CameraSection({ permission, requestPermission, cameraRef, onCapture, styles, theme }: CameraSectionProps) {
  if (!permission) {
    return (
      <View style={styles.cameraPlaceholder}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }
  if (!permission.granted) {
    return (
      <View style={styles.cameraPlaceholder}>
        <Ionicons name="camera-outline" size={56} color="#C0C0C0" />
        <Text style={styles.cameraPlaceholderText}>カメラへのアクセスが必要です</Text>
        <Pressable style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>アクセスを許可する</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
      <View style={styles.shutterBar}>
        <Text style={styles.shutterHint}>レシートを画面に収めて撮影してください</Text>
        <Pressable style={styles.shutterButton} onPress={onCapture}>
          <View style={styles.shutterInner} />
        </Pressable>
      </View>
    </View>
  );
}

// ---- レビューアイテムカード ----

type ReviewItemCardProps = {
  item: ReviewItem;
  onUpdate: (patch: Partial<ReviewItem>) => void;
  onConfirm: () => void;
  cardStyles: ReturnType<typeof createCardStyles>;
};

function ReviewItemCard({ item, onUpdate, onConfirm, cardStyles }: ReviewItemCardProps) {
  return (
    <View style={[cardStyles.container, item.confirmed && cardStyles.containerConfirmed]}>
      {/* 名前 + バッジ */}
      <View style={cardStyles.nameRow}>
        <TextInput
          style={cardStyles.nameInput}
          value={item.name}
          onChangeText={(v) => onUpdate({ name: v })}
          placeholder="商品名"
          placeholderTextColor="#C0C0C0"
        />
        <View style={[cardStyles.badge, item.confirmed ? cardStyles.badgeGreen : cardStyles.badgeAmber]}>
          <Text style={cardStyles.badgeText}>
            {item.confirmed ? '確認済み' : '要確認'}
          </Text>
        </View>
      </View>

      {/* 購入金額 */}
      <View style={cardStyles.row}>
        <Text style={cardStyles.label}>購入金額（円）</Text>
        <TextInput
          style={cardStyles.smallInput}
          value={item.price}
          onChangeText={(v) => onUpdate({ price: v })}
          keyboardType="numeric"
          placeholder="例：398"
          placeholderTextColor="#C0C0C0"
        />
      </View>

      {/* 内容量 + 単位 */}
      <View style={cardStyles.rowSplit}>
        <View style={cardStyles.splitLeft}>
          <Text style={cardStyles.label}>内容量</Text>
          <TextInput
            style={cardStyles.smallInput}
            value={item.totalAmount}
            onChangeText={(v) => onUpdate({ totalAmount: v })}
            keyboardType="numeric"
            placeholder="例：300"
            placeholderTextColor="#C0C0C0"
          />
        </View>
        <View style={cardStyles.splitRight}>
          <Text style={cardStyles.label}>単位</Text>
          <View style={cardStyles.segmentRow}>
            {UNITS.map((u) => (
              <Pressable
                key={u}
                style={[cardStyles.seg, item.unit === u && cardStyles.segActive]}
                onPress={() => onUpdate({ unit: u })}
              >
                <Text style={[cardStyles.segText, item.unit === u && cardStyles.segTextActive]}>
                  {UNIT_LABELS[u]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* カテゴリ */}
      <View>
        <Text style={cardStyles.label}>カテゴリ</Text>
        <View style={cardStyles.segmentRow}>
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              style={[cardStyles.seg, item.category === cat && cardStyles.segActive]}
              onPress={() => onUpdate({ category: cat })}
            >
              <Text style={[cardStyles.segText, item.category === cat && cardStyles.segTextActive]}>
                {CATEGORY_LABELS[cat]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 確認済みにするボタン */}
      {!item.confirmed && (
        <Pressable style={cardStyles.confirmButton} onPress={onConfirm}>
          <Ionicons name="checkmark-circle-outline" size={17} color="#fff" />
          <Text style={cardStyles.confirmButtonText}>確認済みにする</Text>
        </Pressable>
      )}
    </View>
  );
}

// ---- 共通サブコンポーネント ----

const fieldStyles = StyleSheet.create({
  field: { gap: 8 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#555' },
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={fieldStyles.field}>
      <Text style={fieldStyles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

type SegmentRowProps<T extends string> = {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  labels: Record<string, string>;
  styles: ReturnType<typeof createStyles>;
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

// ---- スタイル ----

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
    headerTitle: { fontSize: 17, fontWeight: '600', color: '#ffffff' },
    modeBar: {
      flexDirection: 'row',
      backgroundColor: '#fff',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    modeTab: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    modeTabActive: { borderBottomColor: theme.primary },
    modeTabText: { fontSize: 14, fontWeight: '500', color: '#888' },
    modeTabTextActive: { color: theme.primary, fontWeight: '600' },
    form: { flex: 1 },
    formContent: { padding: 16, gap: 16 },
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
    // カメラ
    cameraPlaceholder: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      padding: 32,
    },
    cameraPlaceholderText: { fontSize: 15, color: '#888', textAlign: 'center' },
    permissionButton: {
      backgroundColor: theme.primary,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 10,
      marginTop: 8,
    },
    permissionButtonText: { fontSize: 15, fontWeight: '600', color: '#fff' },
    shutterBar: {
      backgroundColor: 'rgba(0,0,0,0.55)',
      paddingTop: 12,
      paddingBottom: 28,
      alignItems: 'center',
      gap: 14,
    },
    shutterHint: { fontSize: 13, color: 'rgba(255,255,255,0.8)' },
    shutterButton: {
      width: 68,
      height: 68,
      borderRadius: 34,
      borderWidth: 3,
      borderColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
    },
    shutterInner: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: '#fff',
    },
    processingView: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
    },
    processingText: { fontSize: 15, color: '#555' },
    // レビュー
    warningBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#FEF3C7',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#FCD34D',
    },
    warningText: { fontSize: 13, color: '#92400E', flex: 1 },
    reviewList: { padding: 12, gap: 12, paddingBottom: 24 },
    reviewFooter: {
      flexDirection: 'row',
      padding: 12,
      gap: 10,
      backgroundColor: '#fff',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: '#E0E0E0',
    },
    retakeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    retakeText: { fontSize: 14, fontWeight: '600', color: theme.primary },
    registerButton: {
      flex: 1,
      backgroundColor: theme.primary,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    registerButtonText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  });
}

function createCardStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 14,
      gap: 10,
      borderWidth: 1,
      borderColor: '#E0E0E0',
    },
    containerConfirmed: { borderColor: theme.primary },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    nameInput: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: '#1A1A1A',
      borderBottomWidth: 1,
      borderBottomColor: '#E0E0E0',
      paddingVertical: 4,
    },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    badgeGreen: { backgroundColor: theme.primary },
    badgeAmber: { backgroundColor: theme.secondary },
    badgeText: { fontSize: 11, fontWeight: '700', color: '#fff' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    rowSplit: { flexDirection: 'row', gap: 12 },
    splitLeft: { flex: 1, gap: 6 },
    splitRight: { flex: 2, gap: 6 },
    label: { fontSize: 12, fontWeight: '600', color: '#888' },
    smallInput: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      fontSize: 14,
      color: '#1A1A1A',
    },
    segmentRow: { flexDirection: 'row', gap: 5, flexWrap: 'wrap' },
    seg: {
      flex: 1,
      minWidth: 40,
      paddingVertical: 6,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: theme.background,
      alignItems: 'center',
    },
    segActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    segText: { fontSize: 11, fontWeight: '500', color: '#555' },
    segTextActive: { color: '#fff', fontWeight: '600' },
    confirmButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: theme.secondary,
      borderRadius: 8,
      paddingVertical: 10,
      marginTop: 2,
    },
    confirmButtonText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  });
}
