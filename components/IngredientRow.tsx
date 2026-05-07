import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Ingredient } from '../db/ingredients';
import { formatDate, getDaysSincePurchase } from '../utils/dateUtils';
import { formatCost, formatUnitPrice } from '../utils/costCalculator';
import { UNIT_LABELS } from '../utils/unitConverter';

type Badge = { label: string; color: string };

function resolveBadge(
  ingredient: Ingredient,
  warningDays1: number,
  warningDays2: number,
): Badge | null {
  if (ingredient.status === 'used_up') {
    return { label: '使い切り', color: '#9CA3AF' };
  }
  if (ingredient.status === 'needs_review') {
    return { label: '要確認', color: '#EF9F27' };
  }
  const days = getDaysSincePurchase(ingredient.purchased_at);
  if (days > warningDays2) return { label: '期限注意', color: '#E53E3E' };
  if (days > warningDays1) return { label: '残量少',   color: '#EF9F27' };
  return null;
}

type Props = {
  ingredient: Ingredient;
  warningDays1: number;
  warningDays2: number;
  onPress: () => void;
};

export default function IngredientRow({ ingredient, warningDays1, warningDays2, onPress }: Props) {
  const badge = resolveBadge(ingredient, warningDays1, warningDays2);
  const unitLabel = UNIT_LABELS[ingredient.unit];
  const isUsedUp = ingredient.status === 'used_up';

  return (
    <Pressable
      style={({ pressed }) => [styles.container, isUsedUp && styles.containerUsedUp, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, isUsedUp && styles.muted]} numberOfLines={1}>{ingredient.name}</Text>
          {badge && (
            <View style={[styles.badge, { backgroundColor: badge.color }]}>
              <Text style={styles.badgeText}>{badge.label}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.detail, isUsedUp && styles.muted]}>
          {ingredient.total_amount}{unitLabel}　·　{formatCost(ingredient.total_price)}　·　{formatUnitPrice(ingredient.price_per_unit)}/{unitLabel}
        </Text>
        <Text style={[styles.date, isUsedUp && styles.muted]}>購入日: {formatDate(ingredient.purchased_at)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#C0C0C0" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  pressed: {
    backgroundColor: '#F5F5F5',
  },
  body: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  detail: {
    fontSize: 13,
    color: '#555',
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  containerUsedUp: {
    backgroundColor: '#F3F4F6',
  },
  muted: {
    color: '#9CA3AF',
  },
});
