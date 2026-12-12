
export const Colors = {
  light: {
    background: '#F3F4EE',
    card: '#FFFFFF',
    // Raised surface inside a card (stat tiles, list rows, icon wells).
    elevated: '#F0F1EA',
    // Lime is unreadable as text on white, so light mode uses a deep olive
    // from the same hue for anything drawn with `primary`.
    primary: '#4F6F00',
    primarySoft: 'rgba(79,111,0,0.10)',
    text: '#111214',
    secondaryText: '#6B6E73',
    border: '#E3E5DC',
    inputBackground: '#F0F1EA',
    // Text/icons drawn ON TOP of `primary`.
    onPrimary: '#FFFFFF',
    danger: '#D92D20',
    dangerSurface: '#FDECEA',
    warning: '#C2410C',
    warningSurface: '#FFF1E6',
    success: '#2F8F2F',
    successSurface: '#E8F5E4',
    info: '#1D63D8',
    infoSurface: '#E7EFFD',
  },

  dark: {
    background: '#0B0B0C',
    card: '#17181A',
    elevated: '#202124',
    primary: '#D4F94E',
    primarySoft: 'rgba(212,249,78,0.12)',
    text: '#F4F4F5',
    secondaryText: '#8B8D92',
    border: '#26272B',
    inputBackground: '#202124',
    onPrimary: '#0B0B0C',
    danger: '#FF6B6B',
    dangerSurface: '#2A1617',
    warning: '#FF9F43',
    warningSurface: '#2B1E10',
    success: '#D4F94E',
    successSurface: 'rgba(212,249,78,0.12)',
    info: '#6AA8FF',
    infoSurface: '#14213A',
  },
};

export type ThemeColors = typeof Colors.light;

/** Corner radii used across the app, matched to the card-heavy design. */
export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
};

export const Spacing = {
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
};
export const BottomTabInset = 60;
export const MaxContentWidth = 960;
