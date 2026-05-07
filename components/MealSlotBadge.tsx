import { StyleSheet, Text, View } from 'react-native';
import type { MealSlot } from '../db/schema';
import { MEAL_SLOT_LABELS, MEAL_SLOT_COLORS } from '../constants/mealSlots';

type Props = {
  slot: MealSlot;
  size?: 'sm' | 'md';
};

export default function MealSlotBadge({ slot, size = 'md' }: Props) {
  return (
    <View style={[styles.badge, { backgroundColor: MEAL_SLOT_COLORS[slot] }, size === 'sm' && styles.sm]}>
      <Text style={[styles.text, size === 'sm' && styles.textSm]}>
        {MEAL_SLOT_LABELS[slot]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  textSm: {
    fontSize: 11,
  },
});
