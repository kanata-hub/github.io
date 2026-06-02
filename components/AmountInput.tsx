import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { Unit, InputUnit, Category } from '../db/schema';
import { getCompatibleInputUnits, INPUT_UNIT_LABELS, FIXED_AMOUNT_UNITS } from '../utils/unitConverter';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

type Props = {
  amount: string;
  onAmountChange: (v: string) => void;
  inputUnit: InputUnit;
  onInputUnitChange: (v: InputUnit) => void;
  ingredientUnit: Unit;
  ingredientCategory?: Category;
  totalAmount?: number;
  onQuickFill?: (amount: string, unit: InputUnit) => void;
};

export default function AmountInput({
  amount,
  onAmountChange,
  inputUnit,
  onInputUnitChange,
  ingredientUnit,
  ingredientCategory,
  totalAmount,
  onQuickFill,
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const units = getCompatibleInputUnits(ingredientUnit, ingredientCategory);
  const isFixed = FIXED_AMOUNT_UNITS.includes(inputUnit);
  const showQuick = totalAmount !== undefined && onQuickFill !== undefined;

  function handleHalf() {
    if (!onQuickFill || totalAmount === undefined) return;
    if (ingredientUnit === 'piece') {
      onQuickFill('', 'half');
    } else {
      onQuickFill(String(totalAmount / 2), ingredientUnit);
    }
  }

  function handleAll() {
    if (!onQuickFill || totalAmount === undefined) return;
    onQuickFill(String(totalAmount), ingredientUnit === 'piece' ? 'piece' : ingredientUnit);
  }

  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        {!isFixed && (
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={onAmountChange}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#C0C0C0"
          />
        )}
        {showQuick && (
          <View style={styles.quickBtns}>
            <Pressable style={styles.quickBtn} onPress={handleHalf}>
              <Text style={[styles.quickBtnText, { color: theme.primary }]}>半分</Text>
            </Pressable>
            <Pressable style={styles.quickBtn} onPress={handleAll}>
              <Text style={[styles.quickBtnText, { color: theme.primary }]}>全部</Text>
            </Pressable>
          </View>
        )}
      </View>
      <View style={styles.unitRow}>
        {units.map((u) => (
          <Pressable
            key={u}
            style={[styles.unitBtn, inputUnit === u && styles.unitBtnActive]}
            onPress={() => onInputUnitChange(u)}
          >
            <Text style={[styles.unitText, inputUnit === u && styles.unitTextActive]}>
              {INPUT_UNIT_LABELS[u]}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: 6,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    input: {
      flex: 1,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 15,
      color: '#1A1A1A',
      textAlign: 'right',
    },
    quickBtns: {
      flexDirection: 'row',
      gap: 4,
    },
    quickBtn: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: theme.secondary + '22',
    },
    quickBtnText: {
      fontSize: 11,
      fontWeight: '600',
    },
    unitRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    unitBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#fff',
    },
    unitBtnActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    unitText: {
      fontSize: 12,
      fontWeight: '500',
      color: '#555',
    },
    unitTextActive: {
      color: '#fff',
      fontWeight: '600',
    },
  });
}
