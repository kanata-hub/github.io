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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { useTheme } from '../../../contexts/ThemeContext';
import type { AppTheme } from '../../../constants/themes';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();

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
        <Text style={styles.headerTitle}>料理詳細</Text>
        <View style={styles.headerRight}>
          <Pressable onPress={handleToggleFavorite} hitSlop={8}>
            <Ionicons
              name={recipe.is_favorite ? 'star' : 'star-outline'}
              size={24}
              color={recipe.is_favorite ? '#FFD700' : 'rgba(255,255,255,0.6)'}
            />
          </Pressable>
          <Pressable onPress={handleEdit} hitSlop={8}>
            <Text style={styles.headerEditBtn}>編集</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.metaCard}>
          <View style={styles.nameRow}>
            <Text style={styles.recipeName}>{recipe.name}</Text>
            {recipe.exclude_from_stats && (
              <View style={styles.excludedBadge}>
                <Text style={styles.excludedBadgeText}>集計から除外中</Text>
              </View>
            )}
          </View>
          <View style={styles.metaRow}>
            {recipe.meal_slot.map((slot) => (
              <MealSlotBadge key={slot} slot={slot} />
            ))}
            <Text style={styles.metaDate}>{formatDate(recipe.meal_date)}</Text>
            <Text style={styles.metaServings}>{recipe.servings * recipe.meal_slot.length}食（{recipe.servings}人前）</Text>
          </View>
        </View>

        {photos.length > 0 && (
          <PhotoGallery
            photos={photos.map((p) => ({ id: p.id, uri: p.image_uri }))}
          />
        )}

        <SectionHeader title="使用食材" theme={theme} />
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

        {(!recipe.is_eating_out || recipe.eating_out_price != null) && (
          <>
            <SectionHeader title="費用" theme={theme} />
            <View style={styles.card}>
              {(() => {
                const { total_cost, cost_per_serving } = summarizeCosts(
                  items.map((i) => ({ cost: i.cost, category: i.ingredient_category })),
                  recipe.servings,
                  appSettings?.include_seasoning ?? true,
                );
                const defaultDiningPrice = appSettings?.dining_out_price_per_person ?? 800;
                const diningOutPrice = recipe.comparison_price ?? defaultDiningPrice;
                const isDefaultPrice = recipe.comparison_price == null;
                const diningOutTotal = diningOutPrice * recipe.servings * recipe.meal_slot.length;
                const savings = diningOutTotal - total_cost;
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
                    {!recipe.exclude_from_stats && !recipe.is_eating_out && (
                      <View style={[styles.costRow, styles.costRowBorder]}>
                        <Text style={styles.costLabel}>節約額</Text>
                        {savings >= 0 ? (
                          <Text style={styles.costSavingsText}>
                            外食なら {formatCost(diningOutPrice)}/人前{isDefaultPrice ? '（デフォルト）' : ''} → {formatCost(savings)} お得！
                          </Text>
                        ) : (
                          <Text style={[styles.costValue, styles.costNegSavings]}>
                            {formatCost(savings)}
                          </Text>
                        )}
                      </View>
                    )}
                  </>
                );
              })()}
            </View>
          </>
        )}

        <Pressable style={styles.deleteButton} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={16} color="#E53E3E" />
          <Text style={styles.deleteButtonText}>この料理を削除する</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeader({ title, theme }: { title: string; theme: AppTheme }) {
  return <Text style={{ fontSize: 12, fontWeight: '700', color: '#888', textTransform: 'uppercase', paddingVertical: 8 }}>{title}</Text>;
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
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    headerEditBtn: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
    content: { padding: 16, gap: 4, paddingBottom: 40 },
    metaCard: {
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 16,
      gap: 10,
      marginBottom: 12,
    },
    nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' },
    recipeName: { fontSize: 22, fontWeight: '800', color: '#1A1A1A', flexShrink: 1 },
    excludedBadge: {
      backgroundColor: '#F3F4F6',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
      alignSelf: 'center',
    },
    excludedBadgeText: { fontSize: 11, fontWeight: '600', color: '#9CA3AF' },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    metaDate: { fontSize: 14, color: '#888' },
    metaServings: { fontSize: 14, color: '#888' },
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
    costPerServing: { fontSize: 20, color: theme.primary },
    costSavings: { color: theme.primary },
    costSavingsText: { flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '600', color: theme.primary },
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
}
