import { useEffect, useRef, useState, type ComponentProps, type ReactNode, type ComponentRef, type RefObject } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { money } from '../lib/format';
import { useT } from '../lib/i18n';
import { photoUri } from '../lib/photos';
import { isLow, isOut, type Product } from '../lib/repo';
import { useTheme, type Theme } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

export function Txt({ children, muted, bold, size = 15, color, lines, style }: {
  children: ReactNode; muted?: boolean; bold?: boolean; size?: number; color?: string; lines?: number;
  style?: ComponentProps<typeof Text>['style'];
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={lines} style={[{ color: color ?? (muted ? t.muted : t.text), fontSize: size, fontWeight: bold ? '700' : '400' }, style]}>
      {children}
    </Text>
  );
}

/** How much of the bottom of `ref` the keyboard covers (0 when it is closed or the window already resized). */
function useKeyboardOverlap(ref: RefObject<ComponentRef<typeof View> | null>) {
  const [overlap, setOverlap] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      ref.current?.measureInWindow((_x, y, _w, h) => setOverlap(Math.max(0, Math.round(y + h - e.endCoordinates.screenY)))),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setOverlap(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [ref]);
  return overlap;
}

export function Page({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(ref);
  return (
    <View ref={ref} collapsable={false} style={{ flex: 1, backgroundColor: t.bg, paddingBottom: keyboard }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, { paddingBottom: footer ? 16 : bottom + 24 }]}>
        {children}
      </ScrollView>
      {footer ? (
        <View style={[s.footer, { borderColor: t.border, backgroundColor: t.card, paddingBottom: (keyboard ? 0 : bottom) + 12 }]}>{footer}</View>
      ) : null}
    </View>
  );
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const base = [s.card, { backgroundColor: t.card, borderColor: t.border }, style];
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={base}>{children}</View>
  );
}

export function Button({ title, icon, onPress, kind = 'primary', disabled, loading, style }: {
  title: string; icon?: IconName; onPress: () => void; kind?: 'primary' | 'soft' | 'danger';
  disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.primary : kind === 'soft' ? t.primarySoft : 'transparent';
  const fg = kind === 'primary' ? t.onPrimary : kind === 'soft' ? t.primary : t.danger;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: kind === 'danger' ? t.danger : bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <Text style={{ color: fg, fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'center' }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, color }: { icon: IconName; onPress: () => void; label: string; color?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.5 }]}>
      <Ionicons name={icon} size={24} color={color ?? t.text} />
    </Pressable>
  );
}

export function Field({ label, right, ...props }: TextInputProps & { label?: string; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4, alignSelf: 'stretch' }}>
      {label ? <Txt muted size={13}>{label}</Txt> : null}
      <View style={[s.field, { backgroundColor: t.card, borderColor: t.border }]}>
        <TextInput placeholderTextColor={t.muted} {...props} style={[s.input, { color: t.text }]} />
        {right}
      </View>
    </View>
  );
}

export function Chips<V extends string>({ options, value, onChange, scroll }: {
  options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void; scroll?: boolean;
}) {
  const t = useTheme();
  const chips = options.map(([key, label]) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }} onPress={() => onChange(key)}
      style={[s.chip, { backgroundColor: key === value ? t.primary : t.primarySoft }]}>
      <Text style={{ color: key === value ? t.onPrimary : t.primary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  ));
  return scroll ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
      {chips}
    </ScrollView>
  ) : (
    <View style={s.chips}>{chips}</View>
  );
}

/** A compact toggle for the quick-filter row; `badge` shows how many filters it stands for. */
export function Pill({ label, icon, selected, badge, onPress }: {
  label: string; icon?: IconName; selected?: boolean; badge?: number; onPress: () => void;
}) {
  const t = useTheme();
  const fg = selected ? t.onPrimary : t.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: selected ? t.primary : t.card, borderColor: selected ? t.primary : t.border, opacity: pressed ? 0.7 : 1 }]}>
      {icon ? <Ionicons name={icon} size={16} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '600' }}>{label}</Text>
      {badge ? (
        <View style={[s.badge, { backgroundColor: t.primary }]}>
          <Text style={{ color: t.onPrimary, fontSize: 12, fontWeight: '700' }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Empty({ icon, text, children }: { icon: IconName; text: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={56} color={t.muted} />
      <Txt muted style={{ textAlign: 'center' }}>{text}</Txt>
      {children}
    </View>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="close" onPress={onClose} style={s.backdrop} />
        <View style={[s.sheet, { backgroundColor: t.bg, paddingBottom: bottom + 16 }]}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Thumb({ name, size = 52 }: { name: string | null; size?: number }) {
  const t = useTheme();
  const box = { width: size, height: size, borderRadius: 10, backgroundColor: t.primarySoft } as const;
  return name ? (
    <Image source={{ uri: photoUri(name) }} style={box} contentFit="cover" />
  ) : (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
      <Ionicons name="cube-outline" size={size / 2} color={t.primary} />
    </View>
  );
}

export function stockState(p: Product, t: Theme) {
  if (isOut(p)) return { color: t.danger, key: 'outOfStock' as const };
  if (isLow(p)) return { color: t.warn, key: 'lowStock' as const };
  return { color: t.good, key: 'inStock' as const };
}

export function ProductRow({ product, onPress }: { product: Product; onPress: () => void }) {
  const theme = useTheme();
  const t = useT();
  const state = stockState(product, theme);
  return (
    <Card onPress={onPress} style={s.row}>
      <Thumb name={product.image_path} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold lines={1}>{product.name}</Txt>
        {product.category ? <Txt muted size={13} lines={1}>{product.category}</Txt> : null}
        <Txt size={13} color={state.color} bold>{product.stock} · {t(state.key)}</Txt>
      </View>
      <Txt bold>{money(product.price)}</Txt>
    </Card>
  );
}

export const s = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  footer: { padding: 12, gap: 10, borderTopWidth: 1 },
  card: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btn: { minHeight: 48, flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, gap: 8 },
  input: { flex: 1, minHeight: 46, fontSize: 16, paddingVertical: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: 19, borderWidth: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 38, borderRadius: 19, justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#0008' },
  sheet: { maxHeight: '85%', padding: 16, gap: 12, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
});
