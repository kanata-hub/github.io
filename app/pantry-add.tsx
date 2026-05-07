import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { getIngredients } from '../db/ingredients';
import type { Ingredient } from '../db/ingredients';
import { getAppSettings } from '../db/settings';
import type { AppSettings } from '../db/settings';
import type { Category } from '../db/schema';
import { CATEGORY_FILTERS, CATEGORY_FILTER_LABELS } from '../constants/categories';
import type { CategoryFilter } from '../constants/categories';
import IngredientRow from '../components/IngredientRow';

export default function PantryAddScreen() {
  const router = useRouter();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      load(filter);
    }, [filter]),
  );

  async function load(currentFilter: CategoryFilter) {
    try {
      setLoading(true);
      const category = currentFilter === 'all' ? undefined : (currentFilter as Category);
      const [items, appSettings] = await Promise.all([
        getIngredients(category),
        getAppSettings(),
      ]);
      setIngredients(items);
      setSettings(appSettings);
    } catch {
      Alert.alert('エラー', '食材の読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      {/* ヘッダー */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1D9E75" />
          <Text style={styles.backText}>戻る</Text>
        </Pressable>
        <Text style={styles.headerTitle}>パントリー</Text>
        <Pressable
          style={styles.addButton}
          onPress={() => router.push('/receipt-scan')}
          accessibilityLabel="食材を追加"
        >
          <Ionicons name="add" size={24} color="#fff" />
        </Pressable>
      </View>

      {/* カテゴリフィルタ */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        {CATEGORY_FILTERS.map((cat) => (
          <Pressable
            key={cat}
            style={[styles.chip, filter === cat && styles.chipActive]}
            onPress={() => setFilter(cat)}
          >
            <Text style={[styles.chipText, filter === cat && styles.chipTextActive]}>
              {CATEGORY_FILTER_LABELS[cat]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color="#1D9E75" />
      ) : (
        <FlatList
          data={ingredients}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <IngredientRow
              ingredient={item}
              warningDays1={settings?.expiry_warning_days_1 ?? 7}
              warningDays2={settings?.expiry_warning_days_2 ?? 14}
              onPress={() => router.push(`/ingredient/${item.id}`)}
            />
          )}
          ListEmptyComponent={<EmptyState />}
          contentContainerStyle={ingredients.length === 0 ? styles.emptyContainer : undefined}
        />
      )}

    </SafeAreaView>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Ionicons name="basket-outline" size={56} color="#C0C0C0" />
      <Text style={styles.emptyTitle}>食材がありません</Text>
      <Text style={styles.emptySubText}>右上の ＋ から食材を追加しましょう</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 72,
  },
  backText: {
    fontSize: 16,
    color: '#1D9E75',
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1D9E75',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScroll: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
    maxHeight: 52,
  },
  filterContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F0F0F0',
  },
  chipActive: { backgroundColor: '#1D9E75' },
  chipText: { fontSize: 13, fontWeight: '500', color: '#555' },
  chipTextActive: { color: '#fff' },
  loader: { flex: 1 },
  emptyContainer: { flex: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 80,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#999' },
  emptySubText: { fontSize: 13, color: '#BBB' },
});
