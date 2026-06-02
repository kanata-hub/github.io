import { StyleSheet, Text, View } from 'react-native';
import type { MealSlot } from '../db/schema';
import { MEAL_SLOT_LABELS } from '../constants/mealSlots';
import { getContrastColor } from '../constants/themes';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
  slot: MealSlot;
  size?: 'sm' | 'md';
};

export default function MealSlotBadge({ slot, size = 'md' }: Props) {
  const { theme } = useTheme();
  const bgColor =
    slot === 'breakfast'
      ? theme.mealSlotBreakfast
      : slot === 'lunch'
        ? theme.mealSlotLunch
        : theme.mealSlotDinner;
  const textColor = getContrastColor(bgColor, theme.text);

  return (
    <View style={[styles.badge, { backgroundColor: bgColor }, size === 'sm' && styles.sm]}>
      <Text style={[styles.text, size === 'sm' && styles.textSm, { color: textColor }]}>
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
  },
  textSm: {
    fontSize: 11,
  },
});
