import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '../db/recipes';
import { formatDate } from '../utils/dateUtils';
import { formatCost } from '../utils/costCalculator';
import MealSlotBadge from './MealSlotBadge';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
  recipe: Recipe;
  thumbnailUri?: string | null;
  onPress: () => void;
};

export default function RecipeCard({ recipe, thumbnailUri, onPress }: Props) {
  const { theme } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={onPress}
    >
      {thumbnailUri ? (
        <Image source={{ uri: thumbnailUri }} style={styles.thumbnail} />
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
          <Ionicons name="restaurant-outline" size={22} color="#C0C0C0" />
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={styles.badgeRow}>
            {recipe.is_eating_out ? (
              <View style={styles.eatingOutBadge}>
                <Text style={styles.eatingOutBadgeText}>外食</Text>
              </View>
            ) : (
              recipe.meal_slot.map((slot) => (
                <MealSlotBadge key={slot} slot={slot} size="sm" />
              ))
            )}
          </View>
          <Text style={styles.date}>{formatDate(recipe.meal_date)}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>{recipe.name}</Text>
        {recipe.is_eating_out && recipe.eating_out_name ? (
          <Text style={styles.storeName} numberOfLines={1}>{recipe.eating_out_name}</Text>
        ) : null}
        <View style={styles.bottomRow}>
          {recipe.is_eating_out ? (
            <Text style={styles.eatingOutPrice}>
              {formatCost(recipe.eating_out_price ?? 0)}
            </Text>
          ) : (
            <>
              <Text style={styles.servings}>{recipe.servings * recipe.meal_slot.length}食</Text>
              <Text style={[styles.cost, { color: theme.primary }]}>{formatCost(recipe.cost_per_serving)}/人</Text>
            </>
          )}
        </View>
      </View>

      <Ionicons name="chevron-forward" size={18} color="#C0C0C0" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
    gap: 12,
  },
  pressed: {
    backgroundColor: '#F5F5F5',
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  thumbnailPlaceholder: {
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 4,
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  name: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  bottomRow: {
    flexDirection: 'row',
    gap: 10,
  },
  servings: {
    fontSize: 12,
    color: '#888',
  },
  cost: {
    fontSize: 13,
    fontWeight: '600',
  },
  eatingOutBadge: {
    backgroundColor: '#E8E8E8',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  eatingOutBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
  },
  storeName: {
    fontSize: 12,
    color: '#888',
  },
  eatingOutPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888',
  },
});
