import { useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PhotoViewerModal from './PhotoViewerModal';

export type PhotoItem = {
  id: string;
  uri: string;
};

type Props = {
  photos: PhotoItem[];
  editMode?: boolean;
  onDelete?: (id: string) => void;
  onAdd?: () => void;
  maxPhotos?: number;
};

export default function PhotoGallery({ photos, editMode = false, onDelete, onAdd, maxPhotos = 3 }: Props) {
  const [viewingUri, setViewingUri] = useState<string | null>(null);
  const canAdd = editMode && !!onAdd && photos.length < maxPhotos;
  const items: (PhotoItem | 'add')[] = canAdd ? [...photos, 'add'] : photos;

  if (!editMode && photos.length === 0) return null;

  return (
    <>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => (typeof item === 'string' ? '__add__' : item.id)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => {
          if (item === 'add') {
            return (
              <Pressable style={styles.addBtn} onPress={onAdd}>
                <Ionicons name="camera-outline" size={26} color="#888" />
                <Text style={styles.addText}>写真を追加</Text>
              </Pressable>
            );
          }
          return (
            <View style={styles.photoWrap}>
              <Pressable onPress={() => !editMode && setViewingUri(item.uri)}>
                <Image source={{ uri: item.uri }} style={styles.photo} resizeMode="cover" />
              </Pressable>
              {editMode && onDelete && (
                <Pressable style={styles.deleteBtn} onPress={() => onDelete(item.id)} hitSlop={4}>
                  <Ionicons name="close-circle" size={22} color="#fff" />
                </Pressable>
              )}
            </View>
          );
        }}
      />
      <PhotoViewerModal uri={viewingUri} onClose={() => setViewingUri(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 4, gap: 8 },
  photoWrap: { position: 'relative' },
  photo: { width: 100, height: 100, borderRadius: 10 },
  deleteBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  addBtn: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addText: { fontSize: 11, color: '#888' },
});
