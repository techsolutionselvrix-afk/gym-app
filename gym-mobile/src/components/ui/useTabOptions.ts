import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/context/ThemeContext';
import { useResponsiveLayout } from '@/lib/layout';

export function useTabOptions() {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { sidebar } = useResponsiveLayout();

  return {
    headerShown: false,
    sceneStyle: { backgroundColor: theme.background },
    tabBarActiveTintColor: theme.primary,
    tabBarInactiveTintColor: theme.secondaryText,
    tabBarPosition: sidebar ? 'left' as const : 'bottom' as const,
    tabBarLabelPosition: sidebar ? 'beside-icon' as const : 'below-icon' as const,
    tabBarLabelStyle: { fontSize: sidebar ? 14 : 10, fontWeight: '700' as const },
    tabBarStyle: sidebar ? {
      backgroundColor: theme.card,
      borderRightColor: theme.border,
      width: 200,
      minWidth: 200,
      paddingTop: Math.max(insets.top, 20),
    } : {
      backgroundColor: theme.card,
      borderTopColor: theme.border,
      height: 62 + Math.max(insets.bottom, 6),
      paddingTop: 8,
      paddingBottom: Math.max(insets.bottom, 10),
    },
  };
}
