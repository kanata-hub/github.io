import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SectionList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { getRecipes } from '../../db/recipes';
import type { Recipe } from '../../db/recipes';
import { getRecipeThumbnails } from '../../db/recipePhotos';
import type { MealSlotFilter, PeriodFilter } from '../../db/recipes';
import { MEAL_SLOT_LABELS } from '../../constants/mealSlots';
import { formatSectionDate } from '../../utils/dateUtils';
import RecipeCard from '../../components/RecipeCard';

type Section = { title: string; data: Recipe[] };

const SLOT_FILTERS: { label: string; value: MealSlotFilter }[] = [
  { label: 'すべて', value: 'all' },
  { label: '朝食', value: 'breakfast' },
  { label: '昼食', value: 'lunch' },
  { label: '夕食', value: 'dinner' },
];

const PERIOD_FILTERS: { label: string; value: PeriodFilter }[] = [
  { label: 'すべて', value: 'all' },
  { label: '今週', value: 'this_week' },
  { label: '今月', value: 'this_month' },
];

function groupByDate(recipes: Recipe[]): Section[] {
  const map = new Map<string, Recipe[]>();
  for (const r of recipes) {
    if (!map.has(r.meal_date)) map.set(r.meal_date, []);
    map.get(r.meal_date)!.push(r);
  }
  return Array.from(map.entries()).map(([date, data]) => ({ title: date, data }));
}

export default function HistoryScreen() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [slotFilter, setSlotFilter] = useState<MealSlotFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      load(slotFilter, periodFilter);
    }, [slotFilter, periodFilter]),
  );

  async function load(slot: MealSlotFilter, period: PeriodFilter) {
    try {
      setLoading(true);
      const recipes = await getRecipes({ meal_slot: slot, period });
      setSections(groupByDate(recipes));
      const thumbnailMap = await getRecipeThumbnails(recipes.map((r) => r.id));
      setThumbnails(thumbnailMap);
    } catch {
      Alert.alert('エラー', '料理履歴の読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ヘッダー */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>料理</Text>
      </View>

      {/* フィルタ行 */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
        >
          {SLOT_FILTERS.map((f) => (
            <Pressable
              key={f.value}
              style={[styles.chip, slotFilter === f.value && styles.chipActive]}
              onPress={() => setSlotFilter(f.value)}
            >
              <Text style={[styles.chipText, slotFilter === f.value && styles.chipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          ))}
          <View style={styles.chipDivider} />
          {PERIOD_FILTERS.map((f) => (
            <Pressable
              key={f.value}
              style={[styles.chip, periodFilter === f.value && styles.chipActive]}
              onPress={() => setPeriodFilter(f.value)}
            >
              <Text style={[styles.chipText, periodFilter === f.value && styles.chipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color="#1D9E75" />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>
                {formatSectionDate(section.title)}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              thumbnailUri={thumbnails.get(item.id)}
              onPress={() => router.push(`/recipe/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>料理の記録がありません</Text>
              <Text style={styles.emptySubText}>ホームの ＋ から料理を記録しましょう</Text>
            </View>
          }
          contentContainerStyle={sections.length === 0 ? styles.emptyContainer : undefined}
          stickySectionHeadersEnabled
        />
      )}
    </SafeAreaView>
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
  filterBar: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  filterContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F0F0F0',
  },
  chipActive: { backgroundColor: '#1D9E75' },
  chipText: { fontSize: 13, fontWeight: '500', color: '#555' },
  chipTextActive: { color: '#fff' },
  chipDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 4,
  },
  loader: { flex: 1 },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F7F7F7',
  },
  sectionHeaderText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555',
  },
  emptyContainer: { flex: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#999' },
  emptySubText: { fontSize: 13, color: '#BBB' },
});
