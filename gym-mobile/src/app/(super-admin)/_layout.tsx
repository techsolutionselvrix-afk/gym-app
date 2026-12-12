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

export default function SuperAdminLayout() {
  const { theme } = useAppTheme();
  const options = useTabOptions();
  const guard = useRoleGuard('super_admin');

  if (guard !== 'authorized') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="dashboard" options={{ title: 'Overview', tabBarIcon: tabIcon('grid-outline', 'grid') }} />
      <Tabs.Screen name="gyms" options={{ title: 'Gyms', tabBarIcon: tabIcon('business-outline', 'business') }} />
      <Tabs.Screen name="billing" options={{ title: 'Billing', tabBarIcon: tabIcon('wallet-outline', 'wallet') }} />
      <Tabs.Screen name="plans" options={{ title: 'Pricing', tabBarIcon: tabIcon('pricetags-outline', 'pricetags') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon('menu-outline', 'menu') }} />
    </Tabs>
  );
}
