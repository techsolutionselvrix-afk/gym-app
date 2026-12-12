import { useWindowDimensions } from 'react-native';

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const wide = width >= 768;
  return {
    wide,
    sidebar: width >= 1024 && height >= 480,
    gutter: width >= 1200 ? 32 : wide ? 24 : 16,
  };
}
