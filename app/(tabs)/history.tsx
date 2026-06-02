import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  SectionList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getRecipes, getRecipesByMonth } from '../../db/recipes';
import { formatCost } from '../../utils/costCalculator';
import type { Recipe, MealSlotFilter, PeriodFilter } from '../../db/recipes';
import { getRecipeThumbnails } from '../../db/recipePhotos';
import { getAppSettings } from '../../db/settings';
import type { AppSettings } from '../../db/settings';
import { formatSectionDate, todayISO } from '../../utils/dateUtils';
import RecipeCard from '../../components/RecipeCard';
import AdBanner from '../../components/AdBanner';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/themes';
import type { MealSlot } from '../../db/schema';

type Section = { title: string; data: Recipe[] };
type ViewMode = 'timeline' | 'calendar';
type CalendarCell = string | null;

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

const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

function getSlotDotColor(slot: MealSlot, theme: AppTheme): string {
  if (slot === 'breakfast') return theme.mealSlotBreakfast;
  if (slot === 'lunch') return theme.mealSlotLunch;
  return theme.mealSlotDinner;
}

function groupByDate(recipes: Recipe[]): Section[] {
  const map = new Map<string, Recipe[]>();
  for (const r of recipes) {
    if (!map.has(r.meal_date)) map.set(r.meal_date, []);
    map.get(r.meal_date)!.push(r);
  }
  return Array.from(map.entries()).map(([date, data]) => ({ title: date, data }));
}

function buildCalendarWeeks(year: number, month: number): CalendarCell[][] {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const m = String(month + 1).padStart(2, '0');
    const day = String(d).padStart(2, '0');
    cells.push(`${year}-${m}-${day}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export default function HistoryScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [sections, setSections] = useState<Section[]>([]);
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [slotFilter, setSlotFilter] = useState<MealSlotFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const today = todayISO();
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [monthRecipes, setMonthRecipes] = useState<Recipe[]>([]);
  const [calendarThumbnails, setCalendarThumbnails] = useState<Map<string, string>>(new Map());
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (viewMode === 'timeline') {
        loadTimeline(slotFilter, periodFilter);
      } else {
        loadCalendar(calendarYear, calendarMonth);
      }
      loadSettings();
    }, [viewMode, slotFilter, periodFilter, calendarYear, calendarMonth]),
  );

  useEffect(() => {
    if (viewMode !== 'calendar') return;
    const dayRecipes = monthRecipes.filter((r) => r.meal_date === selectedDate);
    if (dayRecipes.length === 0) {
      setCalendarThumbnails(new Map());
      return;
    }
    getRecipeThumbnails(dayRecipes.map((r) => r.id))
      .then(setCalendarThumbnails)
      .catch(() => {});
  }, [selectedDate, monthRecipes, viewMode]);

  async function loadSettings() {
    try {
      const s = await getAppSettings();
      setAppSettings(s);
    } catch {}
  }

  async function loadTimeline(slot: MealSlotFilter, period: PeriodFilter) {
    try {
      setLoading(true);
      const recipes = await getRecipes({ meal_slot: slot, period });
      setSections(groupByDate(recipes));
      const map = await getRecipeThumbnails(recipes.map((r) => r.id));
      setThumbnails(map);
    } catch {
      Alert.alert('エラー', '料理履歴の読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }

  async function loadCalendar(year: number, month: number) {
    try {
      setCalendarLoading(true);
      const recipes = await getRecipesByMonth(year, month);
      setMonthRecipes(recipes);
    } catch {
      Alert.alert('エラー', 'カレンダーデータの読み込みに失敗しました');
    } finally {
      setCalendarLoading(false);
    }
  }

  function goToMonth(year: number, month: number) {
    setCalendarYear(year);
    setCalendarMonth(month);
    const todayDate = new Date();
    if (year === todayDate.getFullYear() && month === todayDate.getMonth()) {
      setSelectedDate(today);
    } else {
      const m = String(month + 1).padStart(2, '0');
      setSelectedDate(`${year}-${m}-01`);
    }
  }

  const isCurrentMonth =
    calendarYear === new Date().getFullYear() &&
    calendarMonth === new Date().getMonth();

  function prevMonth() {
    if (calendarMonth === 0) {
      goToMonth(calendarYear - 1, 11);
    } else {
      goToMonth(calendarYear, calendarMonth - 1);
    }
  }

  function nextMonth() {
    if (isCurrentMonth) return;
    if (calendarMonth === 11) {
      goToMonth(calendarYear + 1, 0);
    } else {
      goToMonth(calendarYear, calendarMonth + 1);
    }
  }

  const recipesByDate = useMemo(() => {
    const map = new Map<string, Recipe[]>();
    for (const r of monthRecipes) {
      if (!map.has(r.meal_date)) map.set(r.meal_date, []);
      map.get(r.meal_date)!.push(r);
    }
    return map;
  }, [monthRecipes]);

  const calendarWeeks = useMemo(
    () => buildCalendarWeeks(calendarYear, calendarMonth),
    [calendarYear, calendarMonth],
  );

  const monthlySummary = useMemo(() => {
    const included = monthRecipes.filter((r) => !r.exclude_from_stats);
    const mealCount = included.reduce((s, r) => s + r.meal_slot.length, 0);
    const totalCost = included.reduce((s, r) => s + r.total_cost, 0);
    const defaultDiningPrice = appSettings?.dining_out_price_per_person ?? 800;
    const savings = included.reduce(
      (s, r) => s + (r.comparison_price ?? defaultDiningPrice) * r.servings * r.meal_slot.length - r.total_cost,
      0,
    );
    return { mealCount, totalCost, savings };
  }, [monthRecipes, appSettings]);

  const selectedDayRecipes = useMemo(
    () => monthRecipes.filter((r) => r.meal_date === selectedDate),
    [monthRecipes, selectedDate],
  );

  const selectedDayLabel = useMemo(() => {
    const [, sm, sd] = selectedDate.split('-');
    return `${Number(sm)}月${Number(sd)}日の料理`;
  }, [selectedDate]);

  const includedTotal = sections
    .flatMap((s) => s.data)
    .filter((r) => !r.exclude_from_stats)
    .reduce((sum, r) => sum + r.total_cost, 0);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>料理</Text>
      </View>

      <View style={styles.segmentContainer}>
        <View style={styles.segmentBar}>
          <Pressable
            style={[styles.segmentBtn, viewMode === 'timeline' && styles.segmentBtnActive]}
            onPress={() => setViewMode('timeline')}
          >
            <Text style={[styles.segmentText, viewMode === 'timeline' && styles.segmentTextActive]}>
              タイムライン
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, viewMode === 'calendar' && styles.segmentBtnActive]}
            onPress={() => setViewMode('calendar')}
          >
            <Text style={[styles.segmentText, viewMode === 'calendar' && styles.segmentTextActive]}>
              カレンダー
            </Text>
          </Pressable>
        </View>
      </View>

      {viewMode === 'timeline' ? (
        <>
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
            <ActivityIndicator style={styles.loader} size="large" color={theme.primary} />
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={
                sections.length > 0 ? (
                  <View style={styles.statsBanner}>
                    <Text style={styles.statsBannerLabel}>集計対象の合計</Text>
                    <Text style={styles.statsBannerValue}>{formatCost(includedTotal)}</Text>
                  </View>
                ) : null
              }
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
              contentContainerStyle={sections.length === 0 ? styles.emptyContainer : styles.sectionListContent}
              stickySectionHeadersEnabled
            />
          )}
        </>
      ) : (
        <ScrollView style={styles.calendarScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.monthNav}>
            <Pressable style={styles.monthNavBtn} onPress={prevMonth}>
              <Text style={styles.monthNavArrow}>‹</Text>
            </Pressable>
            <Text style={styles.monthLabel}>
              {calendarYear}年{calendarMonth + 1}月
            </Text>
            <Pressable
              style={[styles.monthNavBtn, isCurrentMonth && styles.monthNavBtnDisabled]}
              onPress={nextMonth}
              disabled={isCurrentMonth}
            >
              <Text style={[styles.monthNavArrow, isCurrentMonth && styles.monthNavArrowDisabled]}>
                ›
              </Text>
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_LABELS.map((label, i) => (
              <Text
                key={label}
                style={[
                  styles.weekdayLabel,
                  i === 0 && styles.weekdaySun,
                  i === 6 && styles.weekdaySat,
                ]}
              >
                {label}
              </Text>
            ))}
          </View>

          {calendarLoading ? (
            <ActivityIndicator style={styles.calendarLoader} size="large" color={theme.primary} />
          ) : (
            <View style={styles.calendarGrid}>
              {calendarWeeks.map((week, wi) => (
                <View key={wi} style={styles.weekRow}>
                  {week.map((dateStr, di) => {
                    if (!dateStr) {
                      return <View key={di} style={styles.dayCell} />;
                    }
                    const dayRecipes = recipesByDate.get(dateStr) ?? [];
                    const isToday = dateStr === today;
                    const isSelected = dateStr === selectedDate;
                    const dayNum = parseInt(dateStr.split('-')[2], 10);
                    const slots = Array.from(new Set(dayRecipes.filter((r) => !r.is_eating_out).flatMap((r) => r.meal_slot)));
                    const hasEatingOut = dayRecipes.some((r) => r.is_eating_out);

                    return (
                      <Pressable
                        key={di}
                        style={styles.dayCell}
                        onPress={() => setSelectedDate(dateStr)}
                      >
                        <View
                          style={[
                            styles.dayCircle,
                            isToday && !isSelected && styles.dayCircleToday,
                            isSelected && styles.dayCircleSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayNumber,
                              di === 0 && styles.dayNumberSun,
                              di === 6 && styles.dayNumberSat,
                              isToday && !isSelected && styles.dayNumberToday,
                              isSelected && styles.dayNumberSelected,
                            ]}
                          >
                            {dayNum}
                          </Text>
                        </View>
                        <View style={styles.dotsRow}>
                          {slots.map((slot) => (
                            <View
                              key={slot}
                              style={[styles.dot, { backgroundColor: getSlotDotColor(slot, theme) }]}
                            />
                          ))}
                          {hasEatingOut && (
                            <View style={[styles.dot, { backgroundColor: '#888888' }]} />
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          )}

          <View style={styles.summaryRow}>
            <View style={styles.summaryPill}>
              <Text style={styles.summaryPillLabel}>自炊回数</Text>
              <Text style={styles.summaryPillValue}>{monthlySummary.mealCount}回</Text>
            </View>
            <View style={styles.summaryPill}>
              <Text style={styles.summaryPillLabel}>食費合計</Text>
              <Text style={[styles.summaryPillValue, { color: theme.primary }]}>
                {formatCost(monthlySummary.totalCost)}
              </Text>
            </View>
            <View style={styles.summaryPill}>
              <Text style={styles.summaryPillLabel}>節約額</Text>
              <Text style={[styles.summaryPillValue, { color: '#27AE60' }]}>
                {formatCost(monthlySummary.savings)}
              </Text>
            </View>
          </View>

          {selectedDayRecipes.length > 0 && (
            <View style={styles.dayDetailSection}>
              <Text style={styles.dayDetailTitle}>{selectedDayLabel}</Text>
              {selectedDayRecipes.map((recipe) => (
                <Pressable
                  key={recipe.id}
                  style={({ pressed }) => [
                    styles.dayRecipeRow,
                    pressed && styles.dayRecipeRowPressed,
                  ]}
                  onPress={() => router.push(`/recipe/${recipe.id}`)}
                >
                  {calendarThumbnails.get(recipe.id) ? (
                    <Image
                      source={{ uri: calendarThumbnails.get(recipe.id) }}
                      style={styles.dayRecipeThumb}
                    />
                  ) : (
                    <View style={[styles.dayRecipeThumb, styles.dayRecipeThumbPlaceholder]}>
                      <Text style={styles.dayRecipeThumbInitial}>
                        {recipe.name.charAt(0)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.dayRecipeInfo}>
                    <Text style={styles.dayRecipeName} numberOfLines={1}>
                      {recipe.name}
                    </Text>
                    {recipe.is_eating_out ? (
                      <View style={styles.eatingOutBadge}>
                        <Text style={styles.eatingOutBadgeText}>外食</Text>
                      </View>
                    ) : (
                      <Text style={styles.dayRecipeMeta}>
                        {recipe.meal_slot
                          .map((s) =>
                            s === 'breakfast' ? '朝食' : s === 'lunch' ? '昼食' : '夕食',
                          )
                          .join('・')}
                        　{recipe.servings}人前
                      </Text>
                    )}
                  </View>
                  {recipe.is_eating_out ? (
                    <Text style={styles.dayRecipeCostGray}>
                      {formatCost(recipe.eating_out_price ?? 0)}
                    </Text>
                  ) : (
                    <Text style={[styles.dayRecipeCost, { color: theme.primary }]}>
                      {formatCost(recipe.total_cost)}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.calendarBottom} />
        </ScrollView>
      )}
      <AdBanner />
    </SafeAreaView>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    headerTitle: { fontSize: 20, fontWeight: '500', color: '#ffffff' },
    segmentContainer: {
      backgroundColor: '#fff',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    segmentBar: {
      flexDirection: 'row',
      backgroundColor: '#F0F0F0',
      borderRadius: 10,
      padding: 3,
    },
    segmentBtn: {
      flex: 1,
      paddingVertical: 7,
      alignItems: 'center',
      borderRadius: 8,
    },
    segmentBtnActive: { backgroundColor: theme.primary },
    segmentText: { fontSize: 14, fontWeight: '600', color: '#888' },
    segmentTextActive: { color: '#fff' },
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
    chipActive: { backgroundColor: theme.primary },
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
      backgroundColor: theme.background,
    },
    sectionHeaderText: { fontSize: 13, fontWeight: '700', color: '#555' },
    statsBanner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginHorizontal: 16,
      marginTop: 12,
      marginBottom: 4,
      backgroundColor: '#fff',
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    statsBannerLabel: { fontSize: 13, color: '#888', fontWeight: '500' },
    statsBannerValue: { fontSize: 16, fontWeight: '700', color: theme.primary },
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
    calendarScroll: { flex: 1 },
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      paddingVertical: 10,
      backgroundColor: '#fff',
    },
    monthNavBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthNavBtnDisabled: { opacity: 0.3 },
    monthNavArrow: { fontSize: 28, color: theme.primary, fontWeight: '300' },
    monthNavArrowDisabled: { color: '#CCC' },
    monthLabel: { fontSize: 17, fontWeight: '700', color: '#1A1A1A' },
    weekdayRow: {
      flexDirection: 'row',
      backgroundColor: '#fff',
      paddingBottom: 6,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#E0E0E0',
    },
    weekdayLabel: {
      flex: 1,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
      color: '#888',
    },
    weekdaySun: { color: '#E53E3E' },
    weekdaySat: { color: '#2B7DE9' },
    calendarGrid: {
      backgroundColor: '#fff',
      paddingBottom: 8,
    },
    calendarLoader: { marginTop: 60 },
    weekRow: { flexDirection: 'row' },
    dayCell: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 6,
      minHeight: 52,
    },
    dayCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleToday: { backgroundColor: `${theme.primary}22` },
    dayCircleSelected: { backgroundColor: theme.primary },
    dayNumber: { fontSize: 14, fontWeight: '500', color: '#1A1A1A' },
    dayNumberSun: { color: '#E53E3E' },
    dayNumberSat: { color: '#2B7DE9' },
    dayNumberToday: { color: theme.primary, fontWeight: '700' },
    dayNumberSelected: { color: '#fff', fontWeight: '700' },
    dotsRow: {
      flexDirection: 'row',
      gap: 2,
      marginTop: 2,
      height: 6,
    },
    dot: { width: 5, height: 5, borderRadius: 3 },
    summaryRow: {
      flexDirection: 'row',
      gap: 8,
      marginHorizontal: 12,
      marginTop: 12,
    },
    summaryPill: {
      flex: 1,
      backgroundColor: '#fff',
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: 'center',
      gap: 4,
    },
    summaryPillLabel: { fontSize: 11, color: '#888', fontWeight: '500' },
    summaryPillValue: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
    dayDetailSection: {
      marginHorizontal: 12,
      marginTop: 16,
    },
    dayDetailTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: '#555',
      marginBottom: 8,
    },
    dayRecipeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: '#fff',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 6,
    },
    dayRecipeRowPressed: { opacity: 0.7 },
    dayRecipeThumb: {
      width: 32,
      height: 32,
      borderRadius: 6,
    },
    dayRecipeThumbPlaceholder: {
      backgroundColor: `${theme.primary}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayRecipeThumbInitial: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.primary,
    },
    dayRecipeInfo: { flex: 1, gap: 2 },
    dayRecipeName: { fontSize: 14, fontWeight: '600', color: '#1A1A1A' },
    dayRecipeMeta: { fontSize: 12, color: '#888' },
    dayRecipeCost: { fontSize: 14, fontWeight: '700' },
    dayRecipeCostGray: { fontSize: 14, fontWeight: '700', color: '#888' },
    eatingOutBadge: {
      alignSelf: 'flex-start',
      backgroundColor: '#E8E8E8',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    eatingOutBadgeText: { fontSize: 11, fontWeight: '600', color: '#666' },
    calendarBottom: { height: 100 },
    sectionListContent: { paddingBottom: 80 },
  });
}
