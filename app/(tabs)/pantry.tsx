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
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getIngredients, updateIngredient } from '../../db/ingredients';
import type { Ingredient } from '../../db/ingredients';
import { getAppSettings } from '../../db/settings';
import type { AppSettings } from '../../db/settings';
import type { Category } from '../../db/schema';
import { CATEGORY_FILTERS, CATEGORY_FILTER_LABELS } from '../../constants/categories';
import type { CategoryFilter } from '../../constants/categories';
import IngredientRow from '../../components/IngredientRow';
import Swipeable from 'react-native-gesture-handler/Swipeable';

export default function PantryScreen() {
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

  function handleFilterChange(next: CategoryFilter) {
    setFilter(next);
  }

  async function handleToggleUsedUp(ingredient: Ingredient) {
    try {
      const newStatus = ingredient.status === 'used_up' ? 'active' : 'used_up';
      await updateIngredient(ingredient.id, { status: newStatus });
      load(filter);
    } catch {
      Alert.alert('エラー', 'ステータスの変更に失敗しました');
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ヘッダー */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>パントリー</Text>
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
            onPress={() => handleFilterChange(cat)}
          >
            <Text style={[styles.chipText, filter === cat && styles.chipTextActive]}>
              {CATEGORY_FILTER_LABELS[cat]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* 食材リスト */}
      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color="#1D9E75" />
      ) : (
        <FlatList
          data={ingredients}
          keyExtractor={(item) => item.id}
          style={styles.list}
          renderItem={({ item }) => (
            <SwipeRow
              ingredient={item}
              warningDays1={settings?.expiry_warning_days_1 ?? 7}
              warningDays2={settings?.expiry_warning_days_2 ?? 14}
              onPress={() => router.push(`/ingredient/${item.id}`)}
              onToggle={handleToggleUsedUp}
            />
          )}
          ListEmptyComponent={<EmptyState />}
          contentContainerStyle={ingredients.length === 0 ? styles.emptyContainer : styles.listContent}
        />
      )}

      {/* FAB */}
      <Pressable
        style={styles.fab}
        onPress={() => router.push('/receipt-scan')}
        accessibilityLabel="食材を追加"
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

// --- スワイプ行 ---

type SwipeRowProps = {
  ingredient: Ingredient;
  warningDays1: number;
  warningDays2: number;
  onPress: () => void;
  onToggle: (ingredient: Ingredient) => void;
};

function SwipeRow({ ingredient, warningDays1, warningDays2, onPress, onToggle }: SwipeRowProps) {
  const isUsedUp = ingredient.status === 'used_up';
  return (
    <Swipeable
      renderRightActions={() => (
        <Pressable
          style={[styles.swipeBtn, isUsedUp ? styles.swipeBtnRelease : styles.swipeBtnUsedUp]}
          onPress={() => onToggle(ingredient)}
        >
          <Text style={styles.swipeBtnText}>{isUsedUp ? '解除' : '使い切り'}</Text>
        </Pressable>
      )}
    >
      <IngredientRow
        ingredient={ingredient}
        warningDays1={warningDays1}
        warningDays2={warningDays2}
        onPress={onPress}
      />
    </Swipeable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Ionicons name="basket-outline" size={56} color="#C0C0C0" />
      <Text style={styles.emptyTitle}>食材がありません</Text>
      <Text style={styles.emptySubText}>右下の ＋ から食材を追加しましょう</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  filterScroll: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
    maxHeight: 52,
  },
  filterContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F0F0F0',
  },
  chipActive: {
    backgroundColor: '#1D9E75',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#555',
  },
  chipTextActive: {
    color: '#fff',
  },
  loader: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 120,
  },
  emptyContainer: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
  },
  emptySubText: {
    fontSize: 13,
    color: '#BBB',
  },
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
  swipeBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 84,
  },
  swipeBtnUsedUp: {
    backgroundColor: '#1D9E75',
  },
  swipeBtnRelease: {
    backgroundColor: '#6B7280',
  },
  swipeBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
});
