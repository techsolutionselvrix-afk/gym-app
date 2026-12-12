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

export default function MemberTabLayout() {
  const { theme } = useAppTheme();
  const options = useTabOptions();
  const guard = useRoleGuard('member');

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
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: tabIcon('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="membership" options={{ title: 'Plan', tabBarIcon: tabIcon('card-outline', 'card') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person-outline', 'person') }} />
      <Tabs.Screen name="calendar" options={{ href: null }} />
      <Tabs.Screen name="diet-plan" options={{ href: null }} />
      <Tabs.Screen name="scan" options={{ href: null }} />
    </Tabs>
  );
}
