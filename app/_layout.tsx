import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initDatabase } from '../db/schema';

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initDatabase()
      .then(() => setReady(true))
      .catch((error: unknown) => {
        console.error('[initDatabase] 初期化失敗:', error);
        Alert.alert('エラー', 'データベースの初期化に失敗しました');
        setReady(true);
      });
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {!ready ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1D9E75" />
        </View>
      ) : (
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="ingredient/[id]" options={{ title: '食材詳細' }} />
          <Stack.Screen name="pantry-add" options={{ headerShown: false }} />
          <Stack.Screen name="recipe/new" options={{ title: '料理を記録' }} />
          <Stack.Screen name="recipe/[id]/index" options={{ title: '料理詳細' }} />
          <Stack.Screen name="recipe/[id]/edit" options={{ title: '料理を編集' }} />
          <Stack.Screen
            name="receipt-scan"
            options={{ headerShown: false, presentation: 'modal' }}
          />
        </Stack>
      )}
    </GestureHandlerRootView>
  );
}
