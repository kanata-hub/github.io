import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { getWeeklyStats } from '../db/recipes';
import { getRank, getRankLevel } from '../utils/rankUtils';
import { RANK_DEFINITIONS } from '../constants/ranks';
import RankIllustration from '../components/RankIllustration';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

function getConditionText(index: number): string {
  const def = RANK_DEFINITIONS[index];
  if (index === 0) return `週${def.minMeals}食以上`;
  if (def.minMeals === 0) return '週0食';
  return `週${def.minMeals}〜${RANK_DEFINITIONS[index - 1].minMeals - 1}食`;
}

export default function RanksScreen() {
  const router = useRouter();
  const { theme, themeName } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme);

  const [mealCount, setMealCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWeeklyStats()
      .then((stats) => setMealCount(stats.meal_count))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentRank = getRank(mealCount);
  const currentLevel = getRankLevel(mealCount);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar backgroundColor={theme.primary} style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backButton}>
          <Ionicons name="chevron-back" size={20} color="#fff" />
          <Text style={styles.backButtonText}>称号一覧</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" color={theme.primary} />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 現在の称号 */}
          <View style={styles.currentSection}>
            <Text style={styles.currentLabel}>現在の称号</Text>
            <Text style={styles.currentTitle}>{currentRank.emoji} {currentRank.title}</Text>
            <Text style={styles.currentMeals}>今週 {mealCount}食達成</Text>
          </View>

          {/* 全称号リスト */}
          <View style={styles.listSection}>
            {RANK_DEFINITIONS.map((def, index) => {
              const level = RANK_DEFINITIONS.length - 1 - index;
              const isCurrent = level === currentLevel;
              const isAchieved = mealCount >= def.minMeals;
              const condition = getConditionText(index);
              return (
                <View
                  key={def.title}
                  style={[
                    styles.rankRow,
                    isCurrent && styles.rankRowCurrent,
                    !isAchieved && styles.rankRowLocked,
                  ]}
                >
                  <View style={styles.illustrationWrap}>
                    <RankIllustration themeName={themeName} rankLevel={level} width={64} height={52} />
                  </View>
                  <View style={styles.rankInfo}>
                    <Text style={[styles.rankTitle, !isAchieved && styles.textGray]}>
                      {def.emoji} {def.title}
                    </Text>
                    <Text style={[styles.rankCondition, !isAchieved && styles.textConditionGray]}>
                      {condition}
                    </Text>
                  </View>
                  {isCurrent ? (
                    <View style={[styles.badge, { backgroundColor: theme.primary }]}>
                      <Text style={styles.badgeCurrentText}>現在</Text>
                    </View>
                  ) : isAchieved ? (
                    <View style={[styles.badge, styles.badgeAchieved]}>
                      <Text style={styles.badgeAchievedText}>達成済 ✓</Text>
                    </View>
                  ) : (
                    <Ionicons name="lock-closed-outline" size={18} color="#C0C0C0" />
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    backButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    backButtonText: { fontSize: 17, color: '#fff' },
    scrollContent: { paddingBottom: 40 },
    currentSection: {
      backgroundColor: theme.primary,
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 32,
      gap: 6,
    },
    currentLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: 'rgba(255,255,255,0.6)',
      letterSpacing: 1.5,
      textTransform: 'uppercase',
      marginBottom: 4,
    },
    currentTitle: { fontSize: 26, fontWeight: '800', color: '#fff' },
    currentMeals: { fontSize: 13, color: 'rgba(255,255,255,0.65)' },
    listSection: { padding: 16, gap: 8 },
    rankRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 12,
      gap: 12,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    rankRowCurrent: { borderColor: theme.primary },
    rankRowLocked: { opacity: 0.45 },
    illustrationWrap: { width: 64, height: 52 },
    rankInfo: { flex: 1, gap: 3 },
    rankTitle: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
    rankCondition: { fontSize: 12, color: '#888' },
    textGray: { color: '#999' },
    textConditionGray: { color: '#BBB' },
    badge: {
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeCurrentText: { fontSize: 12, fontWeight: '700', color: '#fff' },
    badgeAchieved: { backgroundColor: '#E8F5E9' },
    badgeAchievedText: { fontSize: 12, fontWeight: '600', color: '#27AE60' },
  });
}
