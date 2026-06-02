import { useEffect, useState } from 'react';
import { AppState, ActivityIndicator, Alert, Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { initDatabase } from '../db/schema';
import { ThemeProvider } from '../contexts/ThemeContext';
import { configureGoogleSignIn, autoBackup } from '../utils/googleBackup';
import { setupNotificationHandler, initNotifications } from '../utils/notifications';
import mobileAds from 'react-native-google-mobile-ads';

SplashScreen.preventAutoHideAsync();
setupNotificationHandler();

// AppState が 'active' になるまで待つ
// SplashScreen 表示中など active でないタイミングで ATT を呼ぶと
// ダイアログが出ずに denied が返るため、active を確認してから実行する
function waitForActiveState(): Promise<void> {
  return new Promise((resolve) => {
    if (AppState.currentState === 'active') {
      resolve();
      return;
    }
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sub.remove();
        resolve();
      }
    });
  });
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    configureGoogleSignIn();
    (async () => {
      try {
        await initDatabase();

        // iOS: active 確認 → ATT許可ダイアログ → 広告SDK初期化 の順を保証する
        // Appleの審査要件: mobileAds().initialize()の前にATTの結果を待つ必要がある
        if (Platform.OS === 'ios') {
          await waitForActiveState();
          await requestTrackingPermissionsAsync();
        }
        mobileAds().initialize().catch(() => {});

        autoBackup();
        initNotifications();
        await new Promise(resolve => setTimeout(resolve, 1000));
        await SplashScreen.hideAsync();
        setReady(true);
      } catch (error: unknown) {
        console.error('[initDatabase] 初期化失敗:', error);
        Alert.alert('エラー', 'データベースの初期化に失敗しました');
        await SplashScreen.hideAsync();
        setReady(true);
      }
    })();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {!ready ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#888" />
        </View>
      ) : (
        <ThemeProvider>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="ingredient/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="pantry-add" options={{ headerShown: false }} />
            <Stack.Screen name="recipe/new" options={{ headerShown: false }} />
            <Stack.Screen name="recipe/[id]/index" options={{ headerShown: false }} />
            <Stack.Screen name="recipe/[id]/edit" options={{ headerShown: false }} />
            <Stack.Screen name="ranks" options={{ headerShown: false }} />
            <Stack.Screen name="privacy-policy" options={{ headerShown: false }} />
            <Stack.Screen name="terms-of-service" options={{ headerShown: false }} />
            <Stack.Screen
              name="receipt-scan"
              options={{ headerShown: false, presentation: 'modal' }}
            />
          </Stack>
        </ThemeProvider>
      )}
    </GestureHandlerRootView>
  );
}
