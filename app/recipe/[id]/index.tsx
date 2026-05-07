import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getRecipe, deleteRecipe, toggleFavorite } from '../../../db/recipes';
import type { Recipe } from '../../../db/recipes';
import { getRecipeItems } from '../../../db/recipeItems';
import type { RecipeItemWithIngredient } from '../../../db/recipeItems';
import { getRecipePhotos } from '../../../db/recipePhotos';
import type { RecipePhoto } from '../../../db/recipePhotos';
import { getAppSettings } from '../../../db/settings';
import type { AppSettings } from '../../../db/settings';
import PhotoGallery from '../../../components/PhotoGallery';
import { formatDate } from '../../../utils/dateUtils';
import { formatCost, summarizeCosts } from '../../../utils/costCalculator';
import { INPUT_UNIT_LABELS } from '../../../utils/unitConverter';
import MealSlotBadge from '../../../components/MealSlotBadge';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [items, setItems] = useState<RecipeItemWithIngredient[]>([]);
  const [photos, setPhotos] = useState<RecipePhoto[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [id]),
  );

  // ヘッダーに星アイコン＋編集ボタンを追加
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginRight: 4 }}>
          <Pressable onPress={handleToggleFavorite} hitSlop={8}>
            <Ionicons
              name={recipe?.is_favorite ? 'star' : 'star-outline'}
              size={24}
              color={recipe?.is_favorite ? '#EF9F27' : '#C0C0C0'}
            />
          </Pressable>
          <Pressable onPress={handleEdit} hitSlop={8}>
            <Text style={{ color: '#1D9E75', fontSize: 16, fontWeight: '600' }}>編集</Text>
          </Pressable>
        </View>
      ),
    });
  }, [recipe]);

  async function load() {
    try {
      const [r, its, phs, settings] = await Promise.all([
        getRecipe(id),
        getRecipeItems(id),
        getRecipePhotos(id),
        getAppSettings(),
      ]);
      if (!r) {
        Alert.alert('エラー', '料理が見つかりません');
        router.back();
        return;
      }
      setRecipe(r);
      setItems(its);
      setPhotos(phs);
      setAppSettings(settings);
    } catch {
      Alert.alert('エラー', '料理の読み込みに失敗しました');
      router.back();
    } finally {
      setLoading(false);
    }
  }

  function handleEdit() {
    router.push(`/recipe/${id}/edit`);
  }

  async function handleToggleFavorite() {
    if (!recipe) return;
    try {
      await toggleFavorite(id);
      setRecipe({ ...recipe, is_favorite: !recipe.is_favorite });
    } catch {
      Alert.alert('エラー', 'お気に入りの変更に失敗しました');
    }
  }

  function handleDelete() {
    Alert.alert(
      '削除の確認',
      `「${recipe?.name}」を削除しますか？`,
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '削除する',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRecipe(id);
              router.back();
            } catch {
              Alert.alert('エラー', '削除に失敗しました');
            }
          },
        },
      ],
    );
  }

  if (loading || !recipe) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* 料理名 + メタ情報 */}
        <View style={styles.metaCard}>
          <Text style={styles.recipeName}>{recipe.name}</Text>
          <View style={styles.metaRow}>
            {recipe.meal_slot.map((slot) => (
              <MealSlotBadge key={slot} slot={slot} />
            ))}
            <Text style={styles.metaDate}>{formatDate(recipe.meal_date)}</Text>
            <Text style={styles.metaServings}>{recipe.servings * recipe.meal_slot.length}食（{recipe.servings}人前）</Text>
          </View>
        </View>

        {/* 写真 */}
        {photos.length > 0 && (
          <PhotoGallery
            photos={photos.map((p) => ({ id: p.id, uri: p.image_uri }))}
          />
        )}

        {/* 使用食材 */}
        <SectionHeader title="使用食材" />
        <View style={styles.card}>
          {items.length === 0 ? (
            <Text style={styles.emptyItems}>食材が登録されていません</Text>
          ) : (
            items.map((item, i) => (
              <View
                key={item.id}
                style={[styles.itemRow, i < items.length - 1 && styles.itemRowBorder]}
              >
                <View style={styles.itemLeft}>
                  <Text style={styles.itemName}>{item.ingredient_name}</Text>
                  <Text style={styles.itemAmount}>
                    {item.amount} {INPUT_UNIT_LABELS[item.input_unit]}
                  </Text>
                </View>
                <Text style={styles.itemCost}>{formatCost(item.cost)}</Text>
              </View>
            ))
          )}
        </View>

        {/* 費用サマリー（include_seasoning を動的反映） */}
        <SectionHeader title="費用" />
        <View style={styles.card}>
          {(() => {
            const { total_cost, cost_per_serving } = summarizeCosts(
              items.map((i) => ({ cost: i.cost, category: i.ingredient_category })),
              recipe.servings,
              appSettings?.include_seasoning ?? true,
            );
            const diningOutPrice = appSettings?.dining_out_price_per_person ?? 800;
            const savings = diningOutPrice * recipe.servings - total_cost;
            return (
              <>
                <View style={styles.costRow}>
                  <Text style={styles.costLabel}>合計費用</Text>
                  <Text style={styles.costValue}>{formatCost(total_cost)}</Text>
                </View>
                <View style={[styles.costRow, styles.costRowBorder]}>
                  <Text style={styles.costLabel}>1人あたり</Text>
                  <Text style={[styles.costValue, styles.costPerServing]}>
                    {formatCost(cost_per_serving)}
                  </Text>
                </View>
                <View style={[styles.costRow, styles.costRowBorder]}>
                  <Text style={styles.costLabel}>節約額</Text>
                  <Text style={[styles.costValue, savings >= 0 ? styles.costSavings : styles.costNegSavings]}>
                    {savings >= 0 ? `+${formatCost(savings)}` : formatCost(savings)}
                  </Text>
                </View>
              </>
            );
          })()}
        </View>

        {/* 削除ボタン */}
        <Pressable style={styles.deleteButton} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={16} color="#E53E3E" />
          <Text style={styles.deleteButtonText}>この料理を削除する</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  content: { padding: 16, gap: 4, paddingBottom: 40 },
  metaCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    gap: 10,
    marginBottom: 12,
  },
  recipeName: { fontSize: 22, fontWeight: '800', color: '#1A1A1A' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metaDate: { fontSize: 14, color: '#888' },
  metaServings: { fontSize: 14, color: '#888' },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#888',
    textTransform: 'uppercase',
    paddingVertical: 8,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  emptyItems: { padding: 16, fontSize: 14, color: '#999', textAlign: 'center' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  itemRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F0F0F0',
  },
  itemLeft: { gap: 2 },
  itemName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  itemAmount: { fontSize: 13, color: '#888' },
  itemCost: { fontSize: 14, fontWeight: '600', color: '#555' },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  costRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F0F0F0',
  },
  costLabel: { fontSize: 14, color: '#888' },
  costValue: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  costPerServing: { fontSize: 20, color: '#1D9E75' },
  costSavings: { color: '#1D9E75' },
  costNegSavings: { color: '#E53E3E' },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 16,
    marginTop: 8,
  },
  deleteButtonText: { fontSize: 14, color: '#E53E3E', fontWeight: '500' },
});
