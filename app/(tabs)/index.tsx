import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ViewToken } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  getRecentRecipes,
  getWeeklyStatsByRange,
  getWeeklySavingsByRange,
  getFavoriteRecipes,
  updateFavoriteOrder,
} from '../../db/recipes';
import type { Recipe, WeeklyStats } from '../../db/recipes';
import { getAppSettings } from '../../db/settings';
import { getRecipeThumbnails } from '../../db/recipePhotos';
import { formatCost } from '../../utils/costCalculator';
import { getWeekRange } from '../../utils/dateUtils';
import RecipeCard from '../../components/RecipeCard';
import { useTheme } from '../../contexts/ThemeContext';
import { CARD_BACKGROUNDS, CARD_TEXT_COLORS } from '../../constants/themes';
import type { AppTheme } from '../../constants/themes';
import { getRank, getRankLevel } from '../../utils/rankUtils';
import RankIllustration from '../../components/RankIllustration';
import AdBanner from '../../components/AdBanner';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';

import { StatusBar } from 'expo-status-bar';

const CARD_WIDTH = 110;
const CARD_GAP = 10;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const STATS_CARD_WIDTH = Dimensions.get('window').width - 32;
const TOTAL_WEEKS = 5;

type WeekData = {
  monday: string;
  sunday: string;
  stats: WeeklyStats;
  savings: number;
  weeksAgo: number;
};

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [weekDataList, setWeekDataList] = useState<WeekData[]>([]);
  const [currentWeekIndex, setCurrentWeekIndex] = useState(TOTAL_WEEKS - 1);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [adHeight, setAdHeight] = useState(50);

  const weekFlatListRef = useRef<FlatList<WeekData>>(null);
  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 50 });
  const onViewableItemsChangedRef = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setCurrentWeekIndex(viewableItems[0].index);
      }
    },
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );

  async function load() {
    try {
      setLoading(true);
      const [recent, favRecipes, appSettings] = await Promise.all([
        getRecentRecipes(10),
        getFavoriteRecipes(),
        getAppSettings(),
      ]);

      const diningOutPrice = appSettings.dining_out_price_per_person;
      const weekPromises = Array.from({ length: TOTAL_WEEKS }, (_, i) => TOTAL_WEEKS - 1 - i).map(
        async (weeksAgo) => {
          const { monday, sunday } = getWeekRange(weeksAgo);
          const [weekStats, savings] = await Promise.all([
            getWeeklyStatsByRange(monday, sunday),
            getWeeklySavingsByRange(monday, sunday, diningOutPrice),
          ]);
          const weekData: WeekData = { monday, sunday, stats: weekStats, savings, weeksAgo };
          return weekData;
        },
      );
      const weeks = await Promise.all(weekPromises);

      setWeekDataList(weeks);
      setCurrentWeekIndex(TOTAL_WEEKS - 1);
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


  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>ホーム</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={theme.primary} />
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id}
          style={styles.list}
          ListHeaderComponent={
            <>
              {/* 週間統計スワイプカード */}
              <View style={styles.statsCardOuter}>
                <View style={styles.statsCardInner}>
                  <FlatList
                    ref={weekFlatListRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    data={weekDataList}
                    keyExtractor={(item) => String(item.weeksAgo)}
                    renderItem={({ item }) => (
                      <WeekStatsCard
                        weekData={item}
                        theme={theme}
                      />
                    )}
                    onViewableItemsChanged={onViewableItemsChangedRef.current}
                    viewabilityConfig={viewabilityConfigRef.current}
                    initialScrollIndex={weekDataList.length > 0 ? weekDataList.length - 1 : 0}
                    getItemLayout={(_, index) => ({
                      length: STATS_CARD_WIDTH,
                      offset: STATS_CARD_WIDTH * index,
                      index,
                    })}
                  />
                </View>
                <View style={styles.dotRow}>
                  {weekDataList.map((_, i) => (
                    <View key={i} style={[styles.dot, i === currentWeekIndex && styles.dotActive]} />
                  ))}
                </View>
              </View>

              {favorites.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>お気に入り</Text>
                  <FavoritesSection
                    items={favorites}
                    thumbnails={thumbnails}
                    onPress={(id) => router.push(`/recipe/${id}`)}
                    onReorder={handleFavoriteReorder}
                    theme={theme}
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
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            recipes.length === 0 ? (
              <View style={styles.emptyRecipes}>
                <Ionicons name="restaurant-outline" size={48} color="#C0C0C0" />
                <Text style={styles.emptyText}>まだ料理が記録されていません</Text>
                <Text style={styles.emptySubText}>右下の ＋ から料理を記録しましょう</Text>
              </View>
            ) : null
          }
          contentContainerStyle={styles.listContent}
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
        onPress={() => router.push('/recipe/new')}
        accessibilityLabel="料理を記録する"
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

// --- 週間統計カード ---

function WeekStatsCard({
  weekData,
  theme,
}: {
  weekData: WeekData;
  theme: AppTheme;
}) {
  const cardRef = useRef<ViewShot>(null);
  const router = useRouter();
  const { themeName } = useTheme();
  const { monday, sunday, stats, savings } = weekData;
  const mondayDate = new Date(`${monday}T00:00:00`);
  const sundayDate = new Date(`${sunday}T00:00:00`);
  const weekLabel = `${mondayDate.getMonth() + 1}/${mondayDate.getDate()} 〜 ${sundayDate.getMonth() + 1}/${sundayDate.getDate()}`;
  const rank = getRank(stats.meal_count);
  const rankLevel = getRankLevel(stats.meal_count);
  const cardBg = CARD_BACKGROUNDS[themeName][rankLevel];
  const cardText = CARD_TEXT_COLORS[themeName][rankLevel];
  const cardStyles = createCardStyles(theme, cardBg, cardText);

  async function handleSave() {
    try {
      const permission = await MediaLibrary.getPermissionsAsync();
      let granted = permission.status === 'granted';
      if (!granted) {
        const { status } = await MediaLibrary.requestPermissionsAsync();
        granted = status === 'granted';
      }
      if (!granted) {
        Alert.alert('権限エラー', 'カメラロールへのアクセスが必要です。設定から許可してください。');
        return;
      }
      const uri = await captureRef(cardRef, { format: 'png', quality: 1.0 });
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('保存しました', '画像をカメラロールに保存しました');
    } catch {
      Alert.alert('エラー', '画像の保存に失敗しました');
    }
  }

  async function handleShare() {
    try {
      const { weeksAgo } = weekData;
      const weekTitle = weeksAgo === 0 ? '今週' : weeksAgo === 1 ? '先週' : `${weeksAgo}週前`;
      const year = mondayDate.getFullYear();
      const dateRange = `${year}/${mondayDate.getMonth() + 1}/${mondayDate.getDate()} 〜 ${sundayDate.getMonth() + 1}/${sundayDate.getDate()}`;
      const separator = '━━━━━━━━━━━';
      const savingsLine = savings >= 0 ? `+${formatCost(savings)} お得！` : formatCost(savings);
      const shareText = [
        `${weekTitle}の自炊記録 🍳`,
        separator,
        `👑 称号：${rank.title}`,
        `📅 ${dateRange}`,
        `🍱 自炊回数：${stats.meal_count}食`,
        `💰 自炊費用：${formatCost(stats.total_cost)}`,
        `💸 節約額：${savingsLine}`,
        separator,
        '#自炊記録 #節約 #料理 #つくろご',
      ].join('\n');
      await Share.share({ message: shareText });
    } catch {
      Alert.alert('エラー', 'シェアに失敗しました');
    }
  }

  return (
    <View style={{ width: STATS_CARD_WIDTH }} collapsable={false}>
      {/* ViewShotはカードコンテンツのみを囲む（ボタンは外側） */}
      <ViewShot ref={cardRef} options={{ format: 'png', quality: 1.0 }}>
        <View style={cardStyles.card}>
          {/* 背景イラスト（カード全体） */}
          <View style={cardStyles.illustrationWrap} pointerEvents="none">
            <RankIllustration themeName={themeName} rankLevel={rankLevel} asBackground />
          </View>
          {/* コンテンツ（イラストの上） */}
          <View style={cardStyles.cardContent}>
            {/* 日付 + 称号バッジ */}
            <View style={cardStyles.titleRow}>
              <Text style={cardStyles.title}>{weekLabel}</Text>
              <Pressable
                style={cardStyles.rankBadge}
                onPress={() => router.push('/ranks')}
                hitSlop={8}
              >
                <Text style={cardStyles.rankBadgeText}>{rank.emoji} {rank.title}</Text>
              </Pressable>
            </View>
            <View>
              <Text style={[cardStyles.savingsMain, { color: savings < 0 ? '#E24B4A' : cardText }]}>
                {savings > 0 ? `+${formatCost(savings)}` : formatCost(savings)}
              </Text>
              <Text style={cardStyles.savingsLabel}>節約額</Text>
            </View>
            <View style={cardStyles.divider} />
            <View style={cardStyles.subRow}>
              <Text style={cardStyles.subText}>{formatCost(stats.total_cost)}</Text>
              <Text style={cardStyles.subDot}>·</Text>
              <Text style={cardStyles.subText}>{stats.meal_count}食</Text>
              <Text style={cardStyles.subDot}>·</Text>
              <Text style={cardStyles.subText}>{formatCost(stats.avg_cost_per_meal)}/食</Text>
            </View>
          </View>
        </View>
      </ViewShot>

      {/* ボタン群：ViewShot外側に絶対配置（キャプチャ範囲外） */}
      <View style={[cardStyles.floatingButtons, { opacity: 0.75 }]}>
        <Pressable onPress={handleSave} hitSlop={10}>
          <Ionicons name="download-outline" size={22} color={cardText} />
        </Pressable>
        <Pressable onPress={handleShare} hitSlop={10}>
          <Ionicons name="share-social-outline" size={22} color={cardText} />
        </Pressable>
      </View>
    </View>
  );
}

function createCardStyles(theme: AppTheme, cardBg: string, cardText: string) {
  const isLight = cardText !== '#ffffff';
  const textOpacity70 = isLight ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.7)';
  const textOpacity40 = isLight ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.4)';
  const dividerColor = isLight ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.3)';
  const badgeBg = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.22)';
  return StyleSheet.create({
    card: {
      backgroundColor: cardBg,
      overflow: 'hidden',
    },
    cardContent: {
      padding: 20,
      gap: 12,
      zIndex: 1,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
      paddingRight: 72,
    },
    floatingButtons: {
      position: 'absolute',
      top: 20,
      right: 20,
      flexDirection: 'row',
      gap: 12,
    },
    title: { fontSize: 14, fontWeight: '600', color: textOpacity70 },
    savingsMain: { fontSize: 40, fontWeight: '800' },
    savingsLabel: { fontSize: 12, color: textOpacity70, marginTop: 2 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: dividerColor },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    subText: { fontSize: 13, fontWeight: '600', color: cardText },
    subDot: { fontSize: 13, color: textOpacity40 },
    rankBadge: {
      backgroundColor: badgeBg,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    rankBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: cardText,
    },
    illustrationWrap: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
  });
}

// --- お気に入りセクション ---

type FavoritesSectionProps = {
  items: Recipe[];
  thumbnails: Map<string, string>;
  onPress: (id: string) => void;
  onReorder: (newItems: Recipe[]) => Promise<void>;
  theme: AppTheme;
};

function FavoritesSection({ items, thumbnails, onPress, onReorder, theme }: FavoritesSectionProps) {
  const favStyles = createFavStyles(theme);
  const [localItems, setLocalItems] = useState<Recipe[]>(items);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const localItemsRef = useRef<Recipe[]>(localItems);

  const activeIndex = useSharedValue(-1);
  const dragOffsetX = useSharedValue(0);

  useEffect(() => {
    setLocalItems(items);
    localItemsRef.current = items;
  }, [items]);

  useEffect(() => {
    localItemsRef.current = localItems;
  }, [localItems]);

  function handleDrop(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return;
    const current = localItemsRef.current;
    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setLocalItems(next);
    onReorder(next);
  }

  return (
    <View style={favStyles.scrollWrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={scrollEnabled}
        contentContainerStyle={favStyles.list}
      >
        {localItems.map((item, index) => (
          <DraggableCard
            key={item.id}
            item={item}
            index={index}
            totalCount={localItems.length}
            thumbnailUri={thumbnails.get(item.id)}
            activeIndex={activeIndex}
            dragOffsetX={dragOffsetX}
            onPress={() => onPress(item.id)}
            onDragStart={() => setScrollEnabled(false)}
            onDragEnd={(from, to) => {
              setScrollEnabled(true);
              handleDrop(from, to);
            }}
            theme={theme}
          />
        ))}
      </ScrollView>
    </View>
  );
}

// --- ドラッグ可能カード ---

type DraggableCardProps = {
  item: Recipe;
  index: number;
  totalCount: number;
  thumbnailUri?: string;
  activeIndex: SharedValue<number>;
  dragOffsetX: SharedValue<number>;
  onPress: () => void;
  onDragStart: () => void;
  onDragEnd: (fromIndex: number, toIndex: number) => void;
  theme: AppTheme;
};

function DraggableCard({
  item,
  index,
  totalCount,
  thumbnailUri,
  activeIndex,
  dragOffsetX,
  onPress,
  onDragStart,
  onDragEnd,
  theme,
}: DraggableCardProps) {
  const favStyles = createFavStyles(theme);
  const scale = useSharedValue(1);
  const shiftX = useSharedValue(0);

  useAnimatedReaction(
    () => ({ active: activeIndex.value, offset: dragOffsetX.value }),
    ({ active, offset }) => {
      if (active < 0) {
        shiftX.value = withSpring(0, { damping: 20, stiffness: 80, mass: 1.2 });
        return;
      }
      if (active === index) {
        shiftX.value = withTiming(0, { duration: 150 });
        return;
      }
      const steps = Math.round(offset / CARD_STEP);
      const target = Math.max(0, Math.min(totalCount - 1, active + steps));
      let newShift = 0;
      if (active < target && index > active && index <= target) newShift = -CARD_STEP;
      else if (active > target && index >= target && index < active) newShift = CARD_STEP;
      shiftX.value = withTiming(newShift, { duration: 150 });
    },
    [index, totalCount],
  );

  const gesture = Gesture.Pan()
    .activateAfterLongPress(400)
    .onStart(() => {
      activeIndex.value = index;
      dragOffsetX.value = 0;
      scale.value = withSpring(1.03, { stiffness: 400, damping: 20 });
      runOnJS(onDragStart)();
    })
    .onUpdate((e) => {
      dragOffsetX.value = e.translationX * 0.6;
    })
    .onEnd((e) => {
      const steps = Math.round((e.translationX * 0.6) / CARD_STEP);
      const targetIndex = Math.max(0, Math.min(totalCount - 1, index + steps));
      activeIndex.value = -1;
      dragOffsetX.value = 0;
      runOnJS(onDragEnd)(index, targetIndex);
    })
    .onFinalize(() => {
      scale.value = withSpring(1, { damping: 20, stiffness: 80, mass: 1.2 });
      if (activeIndex.value === index) {
        activeIndex.value = -1;
        dragOffsetX.value = 0;
        runOnJS(onDragEnd)(index, index);
      }
    });

  const animatedStyle = useAnimatedStyle(() => {
    const isActive = activeIndex.value === index;
    return {
      transform: [
        { translateX: isActive ? dragOffsetX.value : shiftX.value },
        { scale: scale.value },
      ],
      zIndex: isActive ? 100 : 1,
      shadowOpacity: isActive ? 0.28 : 0.06,
      shadowRadius: isActive ? 10 : 4,
      elevation: isActive ? 14 : 2,
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[favStyles.card, animatedStyle]}>
        <Pressable onPress={onPress} style={favStyles.cardInner}>
          <View>
            {thumbnailUri ? (
              <Image source={{ uri: thumbnailUri }} style={favStyles.photo} />
            ) : (
              <View style={[favStyles.photo, favStyles.photoPlaceholder]}>
                <Ionicons name="restaurant-outline" size={26} color="#C0C0C0" />
              </View>
            )}
            <View style={favStyles.starBadge}>
              <Ionicons name="star" size={12} color="#FFD700" />
            </View>
          </View>
          <Text style={favStyles.name} numberOfLines={2}>{item.name}</Text>
          <Text style={favStyles.cost}>{formatCost(item.cost_per_serving)}/人</Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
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
    loader: { flex: 1 },
    list: { flex: 1 },
    listContent: { paddingBottom: 96 },
    statsCardOuter: {
      marginHorizontal: 16,
      marginTop: 16,
      marginBottom: 4,
    },
    statsCardInner: {
      borderRadius: 16,
      overflow: 'hidden',
    },
    dotRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.primary,
      opacity: 0.25,
    },
    dotActive: {
      opacity: 1,
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: '#555',
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    separator: { height: 0.5, backgroundColor: theme.primary, opacity: 0.3 },
    emptyRecipes: { paddingVertical: 40, alignItems: 'center', gap: 8 },
    emptyText: { fontSize: 14, color: '#999' },
    emptySubText: { fontSize: 13, color: '#BBB' },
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

function createFavStyles(theme: AppTheme) {
  return StyleSheet.create({
    scrollWrapper: {
      overflow: 'visible',
      marginTop: -12,
      paddingTop: 12,
    },
    list: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: CARD_GAP },
    card: {
      width: CARD_WIDTH,
      backgroundColor: '#fff',
      borderRadius: 12,
      borderWidth: 2,
      borderColor: theme.primary,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
    },
    cardInner: { padding: 10, gap: 6 },
    photo: { width: '100%', aspectRatio: 1, borderRadius: 8 },
    photoPlaceholder: { backgroundColor: '#F0F0F0', alignItems: 'center', justifyContent: 'center' },
    starBadge: { position: 'absolute', top: 4, right: 4 },
    name: { fontSize: 13, fontWeight: '600', color: '#1A1A1A', lineHeight: 18 },
    cost: { fontSize: 12, fontWeight: '700', color: theme.primary },
  });
}
