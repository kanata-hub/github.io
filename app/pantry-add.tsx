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
import { CATEGORY_CHIP_BASE } from '../constants/categoryStyles';
import type { CategoryFilter } from '../constants/categories';
import IngredientRow from '../components/IngredientRow';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

export default function PantryAddScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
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

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={theme.primary} />
          <Text style={styles.backText}>戻る</Text>
        </Pressable>
        <Text style={styles.headerTitle}>パントリー</Text>
        <View style={{ width: 36 }} />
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
            onPress={() => setFilter(cat)}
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
          renderItem={({ item }) => (
            <IngredientRow
              ingredient={item}
              warningDays1={settings?.expiry_warning_days_1 ?? 7}
              warningDays2={settings?.expiry_warning_days_2 ?? 14}
              onPress={() => router.push(`/ingredient/${item.id}`)}
            />
          )}
          ListEmptyComponent={<EmptyState />}
          contentContainerStyle={ingredients.length === 0 ? styles.emptyContainer : styles.listContent}
        />
      )}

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
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: '#fff',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    backBtn: { flexDirection: 'row', alignItems: 'center', width: 72 },
    backText: { fontSize: 16, color: theme.primary, fontWeight: '500' },
    headerTitle: { fontSize: 17, fontWeight: '700', color: '#1A1A1A' },
    addButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterScroll: CATEGORY_CHIP_BASE.filterScroll,
    filterContent: CATEGORY_CHIP_BASE.filterContent,
    chip: CATEGORY_CHIP_BASE.chip,
    chipActive: { backgroundColor: theme.primary },
    chipText: CATEGORY_CHIP_BASE.chipText,
    chipTextActive: CATEGORY_CHIP_BASE.chipTextActive,
    loader: { flex: 1 },
    listContent: { paddingBottom: 100 },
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
  });
}
