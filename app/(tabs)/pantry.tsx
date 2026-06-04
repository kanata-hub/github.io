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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getIngredients, updateIngredient } from '../../db/ingredients';
import type { Ingredient } from '../../db/ingredients';
import { getAppSettings } from '../../db/settings';
import type { AppSettings } from '../../db/settings';
import type { Category } from '../../db/schema';
import { CATEGORY_FILTERS, CATEGORY_FILTER_LABELS } from '../../constants/categories';
import { CATEGORY_CHIP_BASE } from '../../constants/categoryStyles';
import type { CategoryFilter } from '../../constants/categories';
import IngredientRow from '../../components/IngredientRow';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { useTheme } from '../../contexts/ThemeContext';
import AdBanner from '../../components/AdBanner';
import type { AppTheme } from '../../constants/themes';
import { StatusBar } from 'expo-status-bar';

export default function PantryScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [adHeight, setAdHeight] = useState(50);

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
    <SafeAreaView style={styles.container} edges={[]}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>パントリー</Text>
      </View>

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

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={theme.primary} />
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
              theme={theme}
            />
          )}
          ItemSeparatorComponent={() => (
            <View style={styles.separator} />
          )}
          ListEmptyComponent={<EmptyState />}
          contentContainerStyle={ingredients.length === 0 ? styles.emptyContainer : styles.listContent}
        />
      )}

      <View
        style={{ minHeight: 50 }}
        onLayout={(e) => setAdHeight(e.nativeEvent.layout.height)}
      >
        <AdBanner />
      </View>
      <Pressable
        style={[styles.fab, { bottom: 28 + adHeight }]}
        onPress={() => router.push('/receipt-scan')}
        accessibilityLabel="食材を追加"
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

type SwipeRowProps = {
  ingredient: Ingredient;
  warningDays1: number;
  warningDays2: number;
  onPress: () => void;
  onToggle: (ingredient: Ingredient) => void;
  theme: AppTheme;
};

function SwipeRow({ ingredient, warningDays1, warningDays2, onPress, onToggle, theme }: SwipeRowProps) {
  const styles = createStyles(theme);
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
    <View style={emptyStyles.container}>
      <Ionicons name="basket-outline" size={56} color="#C0C0C0" />
      <Text style={emptyStyles.title}>食材がありません</Text>
      <Text style={emptyStyles.subText}>右下の ＋ から食材を追加しましょう</Text>
    </View>
  );
}

const emptyStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 80,
  },
  title: { fontSize: 16, fontWeight: '600', color: '#999' },
  subText: { fontSize: 13, color: '#BBB' },
});

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    headerTitle: { fontSize: 20, fontWeight: '500', color: '#ffffff' },
    filterScroll: CATEGORY_CHIP_BASE.filterScroll,
    filterContent: CATEGORY_CHIP_BASE.filterContent,
    chip: CATEGORY_CHIP_BASE.chip,
    chipActive: { backgroundColor: theme.primary },
    chipText: CATEGORY_CHIP_BASE.chipText,
    chipTextActive: CATEGORY_CHIP_BASE.chipTextActive,
    loader: { flex: 1 },
    list: { flex: 1 },
    listContent: { paddingBottom: 120 },
    separator: { height: 0.5, backgroundColor: theme.primary, opacity: 0.3 },
    emptyContainer: { flex: 1 },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 28,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primary,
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
    swipeBtnUsedUp: { backgroundColor: theme.primary },
    swipeBtnRelease: { backgroundColor: '#6B7280' },
    swipeBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  });
}
