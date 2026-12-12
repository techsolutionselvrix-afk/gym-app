import { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { useResponsiveLayout } from '@/lib/layout';
import { goBack } from '@/lib/nav';

export type IconName = keyof typeof Ionicons.glyphMap;
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

/** Type scale. Every text style in the app should map to one of these. */
export const Type = {
  display: { fontSize: 52, fontWeight: '900' as const, letterSpacing: -2, lineHeight: 56 },
  title1: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.6 },
  title2: { fontSize: 20, fontWeight: '800' as const, letterSpacing: -0.3 },
  title3: { fontSize: 17, fontWeight: '800' as const, letterSpacing: -0.2 },
  headline: { fontSize: 15, fontWeight: '800' as const },
  body: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
  callout: { fontSize: 13, fontWeight: '600' as const },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 17 },
  micro: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 0.2 },
  stat: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.6 },
};

const webNoOutline = Platform.select({ web: { outlineStyle: 'none' } as object, default: {} });

function useToneColors(tone: Tone) {
  const { theme } = useAppTheme();
  switch (tone) {
    case 'accent': return { fg: theme.primary, bg: theme.primarySoft };
    case 'success': return { fg: theme.success, bg: theme.successSurface };
    case 'warning': return { fg: theme.warning, bg: theme.warningSurface };
    case 'danger': return { fg: theme.danger, bg: theme.dangerSurface };
    case 'info': return { fg: theme.info, bg: theme.infoSurface };
    default: return { fg: theme.secondaryText, bg: theme.elevated };
  }
}

/* ───────────────────────────── Layout ───────────────────────────── */

/**
 * Page shell: safe area, background, scroll, and an optional pinned footer
 * (for a primary action that must stay reachable while the list scrolls).
 */
export function Screen({
  children,
  scroll = true,
  footer,
  refreshing,
  onRefresh,
  edges = ['top'],
  contentStyle,
  narrow = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom')[];
  narrow?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { theme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const body = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.screenContent,
        { paddingHorizontal: gutter },
        footer ? { paddingBottom: 104 } : null,
        contentStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, { flex: 1, paddingHorizontal: gutter }, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]} edges={[...edges, 'left', 'right']}>
      <KeyboardAvoidingView
        style={[styles.page, { maxWidth: narrow ? 560 : 1440 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {body}
        {footer ? (
          <View style={[styles.footer, { backgroundColor: theme.background }]}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Header for pushed screens: back button, centered title, optional action. */
export function TopBar({
  title,
  backTo,
  right,
}: {
  title?: string;
  backTo?: string;
  right?: ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.topBar}>
      <View style={styles.topBarSide}>
        {backTo !== undefined && (
          <IconButton icon="chevron-back" onPress={() => goBack(backTo)} accessibilityLabel="Back" />
        )}
      </View>
      <Text style={[Type.title3, { color: theme.text, flex: 1, textAlign: 'center' }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.topBarSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/** Large left-aligned header for tab roots. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  right,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.pageHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={[Type.micro, { color: theme.primary, marginBottom: 4 }]}>{eyebrow}</Text> : null}
        <Text style={[Type.title1, { color: theme.text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 4 }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right ? <View style={styles.pageHeaderRight}>{right}</View> : null}
    </View>
  );
}

export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[Type.headline, { color: theme.text }]}>{title}</Text>
      {right}
    </View>
  );
}

export function Row({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap }, style]}>{children}</View>;
}

export function Columns({ children }: { children: [ReactNode, ReactNode] }) {
  const { wide } = useResponsiveLayout();
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
      {children.map((child, index) => (
        <View key={index} style={wide && { flex: 1, minWidth: 0 }}>{child}</View>
      ))}
    </View>
  );
}

export function Spacer({ h = 12 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function BrandMark({ size = 40 }: { size?: number }) {
  const { theme } = useAppTheme();
  return (
    <View
      style={{
        width: size, height: size, borderRadius: Radius.md, backgroundColor: theme.primary,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Ionicons name="flash" size={Math.round(size * 0.55)} color={theme.onPrimary} />
    </View>
  );
}

/* ───────────────────────────── Surfaces ───────────────────────────── */

export function Card({
  children,
  style,
  onPress,
  tone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  tone?: Tone;
}) {
  const { theme } = useAppTheme();
  const toneBg = useToneColors(tone ?? 'neutral').bg;
  const base = [styles.card, { backgroundColor: tone && tone !== 'neutral' ? toneBg : theme.card }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/** Small rounded square holding an icon — the visual anchor of tiles and rows. */
export function IconWell({
  name,
  color,
  accent = false,
  tone,
  size = 34,
}: {
  name: IconName;
  color?: string;
  accent?: boolean;
  tone?: Tone;
  size?: number;
}) {
  const { theme } = useAppTheme();
  const t = useToneColors(tone ?? (accent ? 'accent' : 'neutral'));
  return (
    <View style={[styles.iconWell, { width: size, height: size, backgroundColor: t.bg }]}>
      <Ionicons
        name={name}
        size={Math.round(size * 0.5)}
        color={color ?? (tone || accent ? t.fg : theme.secondaryText)}
      />
    </View>
  );
}

export function StatTile({
  icon,
  value,
  label,
  valueColor,
  onPress,
}: {
  icon: IconName;
  value: string | number;
  label: string;
  valueColor?: string;
  onPress?: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <Card style={styles.statTile} onPress={onPress}>
      <IconWell name={icon} accent />
      <Text style={[Type.stat, { color: valueColor ?? theme.text, marginTop: 14 }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]} numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

/** Compact square shortcut; `accent` fills it with the brand color. */
export function ActionTile({
  icon,
  label,
  onPress,
  accent = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  accent?: boolean;
}) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionTile,
        { backgroundColor: accent ? theme.primary : theme.card },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={20} color={accent ? theme.onPrimary : theme.text} />
      <Text style={[Type.micro, { color: accent ? theme.onPrimary : theme.text }]}>{label}</Text>
    </Pressable>
  );
}

/* ───────────────────────────── Lists ───────────────────────────── */

/** A card holding rows separated by hairlines. */
export function ListGroup({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useAppTheme();
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={[styles.listGroup, { backgroundColor: theme.card }, style]}>
      {items.map((child, i) => (
        <View key={i}>
          {child}
          {i < items.length - 1 && <View style={[styles.hairline, { backgroundColor: theme.border }]} />}
        </View>
      ))}
    </View>
  );
}

export function ListRow({
  icon,
  iconTone,
  leading,
  title,
  subtitle,
  value,
  valueColor,
  right,
  onPress,
  chevron,
  destructive = false,
}: {
  icon?: IconName;
  iconTone?: Tone;
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  value?: string | number;
  valueColor?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
}) {
  const { theme } = useAppTheme();
  const content = (
    <>
      {leading ?? (icon ? <IconWell name={icon} tone={destructive ? 'danger' : iconTone} /> : null)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[Type.callout, { color: destructive ? theme.danger : theme.text }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value !== undefined ? (
        <Text style={[Type.headline, { color: valueColor ?? theme.text }]}>{value}</Text>
      ) : null}
      {right}
      {(chevron ?? !!onPress) && !destructive ? (
        <Ionicons name="chevron-forward" size={16} color={theme.secondaryText} />
      ) : null}
    </>
  );
  if (!onPress) return <View style={styles.listRow}>{content}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listRow, pressed && { opacity: 0.65 }]}>
      {content}
    </Pressable>
  );
}

export function Avatar({ name, size = 42, accent = false }: { name?: string | null; size?: number; accent?: boolean }) {
  const { theme } = useAppTheme();
  const letter = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          backgroundColor: accent ? theme.primarySoft : theme.elevated,
          borderColor: accent ? theme.primary : 'transparent',
        },
      ]}
    >
      <Text style={{ color: accent ? theme.primary : theme.text, fontSize: size * 0.4, fontWeight: '800' }}>
        {letter}
      </Text>
    </View>
  );
}

/* ───────────────────────────── Status ───────────────────────────── */

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const t = useToneColors(tone);
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[Type.micro, { color: tone === 'neutral' ? t.fg : t.fg, textTransform: 'uppercase' }]}>
        {label}
      </Text>
    </View>
  );
}

/** Rounded chip, e.g. "18 check-ins" or "23 days left on plan". */
export function Chip({ label, icon, accent = false }: { label: string; icon?: IconName; accent?: boolean }) {
  const { theme } = useAppTheme();
  return (
    <View style={[styles.chip, { backgroundColor: accent ? theme.primarySoft : theme.elevated }]}>
      {icon && <Ionicons name={icon} size={12} color={accent ? theme.primary : theme.text} />}
      <Text style={[Type.micro, { color: accent ? theme.primary : theme.text }]}>{label}</Text>
    </View>
  );
}

export function Banner({
  tone = 'info',
  icon,
  title,
  body,
  action,
  onPress,
}: {
  tone?: Tone;
  icon?: IconName;
  title: string;
  body?: string;
  action?: string;
  onPress?: () => void;
}) {
  const { theme } = useAppTheme();
  const t = useToneColors(tone);
  const inner = (
    <>
      <Ionicons name={icon ?? 'information-circle'} size={20} color={t.fg} />
      <View style={{ flex: 1 }}>
        <Text style={[Type.callout, { color: theme.text }]}>{title}</Text>
        {body ? <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]}>{body}</Text> : null}
      </View>
      {action ? <Text style={[Type.micro, { color: t.fg }]}>{action}</Text> : null}
    </>
  );
  const base = [styles.banner, { backgroundColor: t.bg }];
  if (!onPress) return <View style={base}>{inner}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && styles.pressed]}>
      {inner}
    </Pressable>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <Card style={styles.empty}>
      <IconWell name={icon} size={52} accent />
      <Text style={[Type.headline, { color: theme.text, marginTop: 14, textAlign: 'center' }]}>{title}</Text>
      {body ? (
        <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 6, textAlign: 'center' }]}>{body}</Text>
      ) : null}
      {action ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{action}</View> : null}
    </Card>
  );
}

export function Loading({ label }: { label?: string }) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={theme.primary} />
      {label ? <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 10 }]}>{label}</Text> : null}
    </View>
  );
}

/* ───────────────────────────── Controls ───────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  size = 'lg',
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'lg' | 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useAppTheme();
  const palette = {
    primary: { bg: theme.primary, fg: theme.onPrimary, border: 'transparent' },
    secondary: { bg: theme.card, fg: theme.text, border: theme.border },
    ghost: { bg: 'transparent', fg: theme.primary, border: 'transparent' },
    danger: { bg: theme.dangerSurface, fg: theme.danger, border: 'transparent' },
  }[variant];
  const height = size === 'lg' ? 54 : size === 'md' ? 46 : 36;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'secondary' ? 1 : 0,
          paddingHorizontal: size === 'sm' ? 12 : 18,
          opacity: inactive ? 0.55 : 1,
        },
        pressed && !inactive && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 19} color={palette.fg} /> : null}
          <Text style={[size === 'sm' ? Type.micro : Type.headline, { color: palette.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Full-width primary call to action (kept for existing callers). */
export function PrimaryButton(props: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return <Button {...props} variant="primary" />;
}

export function IconButton({
  icon,
  onPress,
  badge = false,
  accessibilityLabel,
  accent = false,
}: {
  icon: IconName;
  onPress: () => void;
  badge?: boolean;
  accessibilityLabel?: string;
  accent?: boolean;
}) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: accent ? theme.primary : theme.card },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={20} color={accent ? theme.onPrimary : theme.text} />
      {badge && <View style={[styles.badge, { backgroundColor: theme.primary, borderColor: theme.card }]} />}
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  hint,
  icon,
  secureTextEntry,
  style,
  ...input
}: TextInputProps & {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
}) {
  const { theme } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const borderColor = error ? theme.danger : focused ? theme.primary : 'transparent';
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={[Type.micro, styles.fieldLabel, { color: theme.secondaryText }]}>{label}</Text> : null}
      <View style={[styles.field, { backgroundColor: theme.inputBackground, borderColor }]}>
        {icon ? <Ionicons name={icon} size={18} color={theme.secondaryText} /> : null}
        {/* Spread first so our focus handlers and styles can't be overridden. */}
        <TextInput
          {...input}
          placeholderTextColor={theme.secondaryText}
          secureTextEntry={secureTextEntry && !reveal}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[styles.fieldInput, { color: theme.text }, webNoOutline, style]}
        />
        {secureTextEntry ? (
          <Pressable onPress={() => setReveal((v) => !v)} hitSlop={8} accessibilityLabel="Show password">
            <Ionicons name={reveal ? 'eye-off-outline' : 'eye-outline'} size={18} color={theme.secondaryText} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[Type.caption, { color: theme.danger, marginTop: 6 }]}>{error}</Text>
      ) : hint ? (
        <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 6 }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Label for a non-text control (chips, pickers) so it lines up with TextField labels. */
export function FieldLabel({ children }: { children: string }) {
  const { theme } = useAppTheme();
  return <Text style={[Type.micro, styles.fieldLabel, { color: theme.secondaryText }]}>{children}</Text>;
}

export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={[styles.field, { backgroundColor: theme.card, borderColor: 'transparent', marginBottom: 14 }]}>
      <Ionicons name="search" size={18} color={theme.secondaryText} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.secondaryText}
        autoCapitalize="none"
        style={[styles.fieldInput, { color: theme.text }, webNoOutline]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={theme.secondaryText} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Pill-style single choice, e.g. Active / Expired / All. */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.card }]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[styles.segment, on && { backgroundColor: theme.primary }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[Type.micro, { color: on ? theme.onPrimary : theme.secondaryText }]} numberOfLines={1}>
              {o.label}
              {o.count !== undefined ? ` · ${o.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontally scrolling chip filter, for when there are more options than fit. */
export function FilterChips<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const { theme } = useAppTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
    >
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[styles.filterChip, { backgroundColor: on ? theme.primary : theme.card }]}
          >
            <Text style={[Type.micro, { color: on ? theme.onPrimary : theme.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Choice chips that wrap, for forms (gender, duration, trainer). */
export function ChoiceChips<K extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K | null;
  onChange: (k: K) => void;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.choiceWrap}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={String(o.key)}
            onPress={() => onChange(o.key)}
            style={[
              styles.filterChip,
              { backgroundColor: on ? theme.primary : theme.inputBackground },
            ]}
          >
            <Text style={[Type.micro, { color: on ? theme.onPrimary : theme.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────────────────────────── Overlays ───────────────────────────── */

/**
 * Modal sheet: bottom-anchored in narrow windows and centered in wide windows.
 * `footer` stays fixed under the scrollable body so actions are always visible.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { wide: centered } = useResponsiveLayout();
  return (
    <Modal visible={visible} transparent animationType={centered ? 'fade' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.sheetBackdrop, { justifyContent: centered ? 'center' : 'flex-end' }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.card },
            centered
              ? { borderRadius: Radius.lg, marginHorizontal: 16 }
              : { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {!centered && <View style={[styles.grabber, { backgroundColor: theme.border }]} />}
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[Type.title3, { color: theme.text }]}>{title}</Text>
              {subtitle ? (
                <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[styles.sheetClose, { backgroundColor: theme.elevated }]}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </Pressable>
          </View>
          <ScrollView
            style={{ maxHeight: 520 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ marginTop: 6 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flex: 1, width: '100%', alignSelf: 'center' },
  screenContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingVertical: 12 },

  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, minHeight: 44 },
  topBarSide: { width: 88, flexDirection: 'row' },
  pageHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18, marginTop: 4 },
  pageHeaderRight: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 10, marginTop: 6,
  },

  card: { borderRadius: Radius.lg, padding: 16 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  iconWell: { borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  statTile: { flex: 1, minHeight: 124, justifyContent: 'space-between' },
  actionTile: {
    flex: 1, borderRadius: Radius.md, paddingVertical: 14,
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },

  listGroup: { borderRadius: Radius.lg, paddingHorizontal: 14, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: 46 },
  avatar: { borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },

  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, alignSelf: 'flex-start' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.sm,
  },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderRadius: Radius.md, marginBottom: 12,
  },
  empty: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24 },
  loading: { paddingVertical: 48, alignItems: 'center' },

  button: {
    borderRadius: Radius.md, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  iconButton: {
    width: 40, height: 40, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  badge: {
    position: 'absolute', top: 9, right: 9, width: 8, height: 8,
    borderRadius: 4, borderWidth: 1.5,
  },

  fieldLabel: { marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.6 },
  field: {
    minHeight: 50, borderRadius: Radius.md, borderWidth: 1.5,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
  },
  fieldInput: { flex: 1, fontSize: 15, fontWeight: '500', paddingVertical: 12 },

  segmented: { flexDirection: 'row', borderRadius: Radius.md, padding: 4, gap: 4, marginBottom: 14 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: Radius.sm },
  filterChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: Radius.sm },
  choiceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },

  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { maxHeight: '94%', padding: 20, width: '100%', maxWidth: 520, alignSelf: 'center' },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14, marginTop: -6 },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  sheetClose: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
});
