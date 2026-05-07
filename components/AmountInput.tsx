import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { Unit, InputUnit, Category } from '../db/schema';
import { getCompatibleInputUnits, INPUT_UNIT_LABELS, FIXED_AMOUNT_UNITS } from '../utils/unitConverter';

type Props = {
  amount: string;
  onAmountChange: (v: string) => void;
  inputUnit: InputUnit;
  onInputUnitChange: (v: InputUnit) => void;
  ingredientUnit: Unit;
  ingredientCategory?: Category;
};

export default function AmountInput({
  amount,
  onAmountChange,
  inputUnit,
  onInputUnitChange,
  ingredientUnit,
  ingredientCategory,
}: Props) {
  const units = getCompatibleInputUnits(ingredientUnit, ingredientCategory);
  const isFixed = FIXED_AMOUNT_UNITS.includes(inputUnit);

  return (
    <View style={styles.container}>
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

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  input: {
    backgroundColor: '#F7F7F7',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: '#1A1A1A',
    textAlign: 'right',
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
    backgroundColor: '#1D9E75',
    borderColor: '#1D9E75',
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
