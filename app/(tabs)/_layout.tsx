import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/themes';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

type TabIconProps = { focused: boolean; color: string; size: number };

function makeIcon(base: string) {
  return ({ focused, color, size }: TabIconProps) => (
    <Ionicons
      name={(focused ? base : `${base}-outline`) as IoniconName}
      size={size}
      color={color}
    />
  );
}

function TabBarBackground({ theme }: { theme: AppTheme }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      {/* アイコン部分のみ白。safe area（ホームインジケーター領域）は透過して外側のprimaryカラーを表示 */}
      <View
        style={{
          flex: 1,
          marginBottom: insets.bottom,
          backgroundColor: 'white',
          borderTopWidth: 0.5,
          borderTopColor: theme.primary,
        }}
      />
    </View>
  );
}

export default function TabLayout() {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.primary }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: '#888',
          tabBarStyle: {
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            elevation: 0,
          },
          tabBarBackground: () => <TabBarBackground theme={theme} />,
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'ホーム', tabBarIcon: makeIcon('home') }}
        />
        <Tabs.Screen
          name="pantry"
          options={{ title: 'パントリー', tabBarIcon: makeIcon('list') }}
        />
        <Tabs.Screen
          name="history"
          options={{ title: '料理', tabBarIcon: makeIcon('restaurant') }}
        />
        <Tabs.Screen
          name="settings"
          options={{ title: '設定', tabBarIcon: makeIcon('settings') }}
        />
      </Tabs>
    </View>
  );
}
