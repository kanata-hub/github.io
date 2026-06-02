import { StyleSheet } from 'react-native';

export const CATEGORY_CHIP_BASE = {
  filterScroll: {
    backgroundColor: '#fff' as const,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0' as const,
    maxHeight: 52,
  },
  filterContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F0F0F0' as const,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500' as const,
    color: '#555' as const,
  },
  chipTextActive: {
    color: '#fff' as const,
  },
};
