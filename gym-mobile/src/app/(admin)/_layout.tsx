import { Tabs } from 'expo-router';
import { View, ActivityIndicator, type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTabOptions } from '@/components/ui/useTabOptions';
import { useAppTheme } from '@/context/ThemeContext';
import { useRoleGuard } from '@/lib/useRoleGuard';

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon = (outline: IconName, filled: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? filled : outline} size={22} color={String(color)} />
  );

export default function OwnerTabLayout() {
  const { theme } = useAppTheme();
  const options = useTabOptions();
  const guard = useRoleGuard('admin');

  if (guard !== 'authorized') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="dashboard" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen name="members" options={{ title: 'Members', tabBarIcon: tabIcon('people-outline', 'people') }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: tabIcon('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="classes" options={{ title: 'Classes', tabBarIcon: tabIcon('barbell-outline', 'barbell') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon('menu-outline', 'menu') }} />

      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}
