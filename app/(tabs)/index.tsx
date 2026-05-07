import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  getRecentRecipes,
  getWeeklyStats,
  getWeeklySavings,
  getFavoriteRecipes,
  updateFavoriteOrder,
} from '../../db/recipes';
import type { Recipe, WeeklyStats } from '../../db/recipes';
import { getAppSettings } from '../../db/settings';
import { getRecipeThumbnails } from '../../db/recipePhotos';
import { formatCost } from '../../utils/costCalculator';
import { getMondayISO } from '../../utils/dateUtils';
import RecipeCard from '../../components/RecipeCard';

export default function HomeScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<WeeklyStats>({ total_cost: 0, avg_cost_per_meal: 0, meal_count: 0 });
  const [weeklySavings, setWeeklySavings] = useState(0);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );

  async function load() {
    try {
      setLoading(true);
      const [weekStats, recent, favRecipes, appSettings] = await Promise.all([
        getWeeklyStats(),
        getRecentRecipes(10),
        getFavoriteRecipes(),
        getAppSettings(),
      ]);
      const savings = await getWeeklySavings(appSettings.dining_out_price_per_person);
      setStats(weekStats);
      setWeeklySavings(savings);
      setRecipes(recent);
      setFavorites(favRecipes);

      const allIds = [...new Set([...recent.map((r) => r.id), ...favRecipes.map((r) => r.id)])];
      const thumbnailMap = await getRecipeThumbnails(allIds);
      setThumbnails(thumbnailMap);
    } catch {
      Alert.alert('エラー', '読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }

  async function handleFavoriteReorder(newItems: Recipe[]) {
    try {
      await updateFavoriteOrder(newItems.map((item, i) => ({ id: item.id, order: i })));
      setFavorites(newItems);
    } catch {
      Alert.alert('エラー', '並び替えの保存に失敗しました');
    }
  }

  // 今週の表示期間ラベル（月曜〜日曜）
  const monday = new Date(`${getMondayISO()}T00:00:00`);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const weekLabel = `${monday.getMonth() + 1}/${monday.getDate()} 〜 ${sunday.getMonth() + 1}/${sunday.getDate()}`;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ホーム</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color="#1D9E75" />
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <>
              {/* 今週の自炊カード */}
              <View style={styles.statsCard}>
                <View style={styles.statsHeaderRow}>
                  <Text style={styles.statsTitle}>今週の自炊</Text>
                  <Text style={styles.statsWeekLabel}>{weekLabel}</Text>
                </View>
                <Text style={styles.statsTotalCost}>{formatCost(stats.total_cost)}</Text>
                <View style={styles.statsDivider} />
                <View style={styles.statsRow}>
                  <StatPill label="食数" value={`${stats.meal_count}食`} />
                  <StatPill label="1食あたり" value={formatCost(stats.avg_cost_per_meal)} />
                  <StatPill
                    label="節約額"
                    value={weeklySavings >= 0 ? `+${formatCost(weeklySavings)}` : formatCost(weeklySavings)}
                  />
                </View>
              </View>

              {/* お気に入り */}
              {favorites.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>お気に入り</Text>
                  <FavoritesSection
                    items={favorites}
                    thumbnails={thumbnails}
                    onPress={(id) => router.push(`/recipe/${id}`)}
                    onReorder={handleFavoriteReorder}
                  />
                </>
              )}

              <Text style={styles.sectionLabel}>最近の料理</Text>
            </>
          }
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              thumbnailUri={thumbnails.get(item.id)}
              onPress={() => router.push(`/recipe/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            recipes.length === 0 ? (
              <View style={styles.emptyRecipes}>
                <Text style={styles.emptyText}>まだ料理が記録されていません</Text>
              </View>
            ) : null
          }
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* FAB */}
      <Pressable
        style={styles.fab}
        onPress={() => router.push('/recipe/new')}
        accessibilityLabel="料理を記録する"
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

// --- お気に入りセクション ---

type FavoritesSectionProps = {
  items: Recipe[];
  thumbnails: Map<string, string>;
  onPress: (id: string) => void;
  onReorder: (newItems: Recipe[]) => void;
};

function FavoritesSection({ items, thumbnails, onPress, onReorder }: FavoritesSectionProps) {
  const [localItems, setLocalItems] = useState(items);
  const [sortMode, setSortMode] = useState(false);
  const localItemsRef = useRef(localItems);

  useEffect(() => {
    setLocalItems(items);
    localItemsRef.current = items;
  }, [items]);

  useEffect(() => {
    localItemsRef.current = localItems;
  }, [localItems]);

  function handleMove(index: number, direction: -1 | 1) {
    const to = index + direction;
    setLocalItems((prev) => {
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  }

  function handleFinishSort() {
    setSortMode(false);
    onReorder(localItemsRef.current);
  }

  return (
    <View>
      {sortMode && (
        <View style={favStyles.sortBar}>
          <Text style={favStyles.sortHint}>長押ししたカードの ↑↓ で並び替え</Text>
          <Pressable onPress={handleFinishSort} style={favStyles.sortDoneBtn}>
            <Text style={favStyles.sortDoneBtnText}>完了</Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={favStyles.list}
      >
        {localItems.map((item, index) => (
          <FavoriteCard
            key={item.id}
            item={item}
            index={index}
            totalCount={localItems.length}
            thumbnailUri={thumbnails.get(item.id)}
            sortMode={sortMode}
            onPress={() => !sortMode && onPress(item.id)}
            onLongPress={() => setSortMode(true)}
            onMoveUp={() => handleMove(index, -1)}
            onMoveDown={() => handleMove(index, 1)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

// --- お気に入りカード ---

type FavoriteCardProps = {
  item: Recipe;
  index: number;
  totalCount: number;
  thumbnailUri?: string;
  sortMode: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
};

function FavoriteCard({
  item,
  index,
  totalCount,
  thumbnailUri,
  sortMode,
  onPress,
  onLongPress,
  onMoveUp,
  onMoveDown,
}: FavoriteCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [favStyles.card, pressed && !sortMode && favStyles.cardPressed]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
    >
      {thumbnailUri ? (
        <Image source={{ uri: thumbnailUri }} style={favStyles.photo} />
      ) : (
        <View style={[favStyles.photo, favStyles.photoPlaceholder]}>
          <Ionicons name="restaurant-outline" size={26} color="#C0C0C0" />
        </View>
      )}
      <Text style={favStyles.name} numberOfLines={2}>{item.name}</Text>
      <Text style={favStyles.cost}>{formatCost(item.cost_per_serving)}/人</Text>

      {sortMode && (
        <View style={favStyles.moveButtons}>
          <Pressable
            style={[favStyles.moveBtn, index === 0 && favStyles.moveBtnDisabled]}
            onPress={onMoveUp}
            disabled={index === 0}
            hitSlop={4}
          >
            <Ionicons name="chevron-back" size={16} color={index === 0 ? '#D0D0D0' : '#1D9E75'} />
          </Pressable>
          <Pressable
            style={[favStyles.moveBtn, index === totalCount - 1 && favStyles.moveBtnDisabled]}
            onPress={onMoveDown}
            disabled={index === totalCount - 1}
            hitSlop={4}
          >
            <Ionicons name="chevron-forward" size={16} color={index === totalCount - 1 ? '#D0D0D0' : '#1D9E75'} />
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

// --- StatPill ---

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statPill}>
      <Text style={styles.statPillValue}>{value}</Text>
      <Text style={styles.statPillLabel}>{label}</Text>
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
  loader: { flex: 1 },
  listContent: { paddingBottom: 100 },
  statsCard: {
    margin: 16,
    backgroundColor: '#1D9E75',
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  statsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  statsWeekLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  statsTotalCost: { fontSize: 42, fontWeight: '800', color: '#fff' },
  statsDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  statsRow: { flexDirection: 'row', gap: 8 },
  statPill: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  statPillValue: { fontSize: 14, fontWeight: '700', color: '#fff' },
  statPillLabel: { fontSize: 10, color: 'rgba(255,255,255,0.75)' },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  emptyRecipes: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: { fontSize: 14, color: '#999' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1D9E75',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
});

const favStyles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  sortHint: {
    fontSize: 11,
    color: '#999',
    flex: 1,
  },
  sortDoneBtn: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#1D9E75',
  },
  sortDoneBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  card: {
    width: 110,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.75,
  },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
  },
  photoPlaceholder: {
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
    lineHeight: 18,
  },
  cost: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D9E75',
  },
  moveButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F0F0F0',
    paddingTop: 6,
    marginTop: 2,
  },
  moveBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
  },
  moveBtnDisabled: {
    opacity: 0.4,
  },
});
