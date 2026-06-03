import { useEffect, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

// 無効な Date・エポック以前の Date を undefined に変換する
function safeDate(d?: Date): Date | undefined {
  if (!d) return undefined;
  const t = d.getTime();
  if (isNaN(t)) return undefined;   // Invalid Date
  if (t < 0) return undefined;      // 1970/1/1 UTC より前は無効扱い
  return d;
}

type Props = {
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
};

export function DateField({ value, onChange, placeholder = '未設定', minimumDate, maximumDate }: Props) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Date>(value ?? new Date());

  const safeMin = safeDate(minimumDate);
  const safeMax = safeDate(maximumDate);

  // value が外から変わったとき（クリア・復元など）に temp を追従させる
  useEffect(() => {
    if (value) setTemp(value);
  }, [value]);

  function openPicker() {
    const nextTemp = value ?? new Date();
    setTemp(nextTemp);
    console.log(
      '[DateField] opening picker: temp=', nextTemp.toISOString(),
      'min=', safeMin?.toISOString(),
      'max=', safeMax?.toISOString(),
    );
    setOpen(true);
  }

  // Android: 選択と同時に確定して閉じる
  function handleAndroidChange(event: DateTimePickerEvent, date?: Date) {
    setOpen(false);
    if (event.type === 'set' && date) onChange(date);
  }

  // iOS: temp に溜めて「完了」で確定
  function handleIosChange(_: DateTimePickerEvent, date?: Date) {
    if (date) setTemp(date);
  }

  return (
    <>
      <Pressable style={styles.dateRow} onPress={openPicker}>
        <Text style={value ? styles.dateText : styles.placeholder}>
          {value ? value.toLocaleDateString('ja-JP') : placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={20} color="#555" />
      </Pressable>

      {Platform.OS === 'android' && open && (
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          display="default"
          minimumDate={safeMin}
          maximumDate={safeMax}
          onChange={handleAndroidChange}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
            <Pressable style={styles.sheet} onPress={() => {}}>
              <View style={styles.sheetHeader}>
                <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                  <Text style={styles.cancel}>キャンセル</Text>
                </Pressable>
                <Pressable onPress={() => { onChange(temp); setOpen(false); }} hitSlop={8}>
                  <Text style={[styles.done, { color: theme.primary }]}>完了</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={temp}
                mode="date"
                display="inline"
                locale="ja-JP"
                minimumDate={safeMin}
                maximumDate={safeMax}
                onChange={handleIosChange}
              />
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateText: { fontSize: 15, color: '#1A1A1A' },
  placeholder: { fontSize: 15, color: '#C0C0C0' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  cancel: { fontSize: 15, color: '#888' },
  done: { fontSize: 15, fontWeight: '700' },
});
