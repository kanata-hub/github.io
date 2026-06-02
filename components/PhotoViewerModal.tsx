import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library';

type Props = {
  uri: string | null;
  onClose: () => void;
};

export default function PhotoViewerModal({ uri, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = savedScale.value * e.scale;
    })
    .onEnd(() => {
      'worklet';
      if (scale.value < 1) {
        scale.value = withSpring(1);
        savedScale.value = 1;
      } else {
        savedScale.value = scale.value;
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  async function handleSave() {
    if (!uri) return;
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('権限エラー', 'カメラロールへのアクセスを許可してください');
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('保存完了', 'カメラロールに保存しました');
    } catch {
      Alert.alert('エラー', '保存に失敗しました');
    }
  }

  function handleClose() {
    scale.value = 1;
    savedScale.value = 1;
    onClose();
  }

  return (
    <Modal visible={uri !== null} transparent={false} animationType="fade" statusBarTranslucent>
      <View style={styles.container}>
        <TouchableOpacity
          onPress={handleClose}
          style={[styles.closeBtn, { top: insets.top + 12 }]}
          hitSlop={8}
        >
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>

        <GestureDetector gesture={pinchGesture}>
          <Animated.Image
            source={{ uri: uri ?? '' }}
            style={[styles.image, animatedStyle]}
            resizeMode="contain"
          />
        </GestureDetector>

        <TouchableOpacity
          onPress={handleSave}
          style={[styles.saveBtn, { bottom: insets.bottom + 20 }]}
        >
          <Text style={styles.saveBtnText}>カメラロールに保存</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    padding: 4,
  },
  image: {
    flex: 1,
  },
  saveBtn: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 14,
  },
});
