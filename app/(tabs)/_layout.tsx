import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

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

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#1D9E75',
        tabBarInactiveTintColor: '#888',
        tabBarStyle: { borderTopColor: '#E0E0E0' },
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
  );
}
