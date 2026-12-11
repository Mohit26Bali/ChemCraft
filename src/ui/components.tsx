import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Difficulty } from "../data/types";
import { haptic } from "./haptics";
import { colors, difficultyColor, MIN_TOUCH, radius, space } from "./theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Full-screen dark laboratory background with optional header and scrolling. */
export function Screen({
  children,
  title,
  subtitle,
  back,
  scroll = true,
  tabScreen = false,
  right,
  contentStyle,
  footer,
  scrollRef,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  back?: boolean;
  scroll?: boolean;
  tabScreen?: boolean;
  right?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** stays visible below the scrolling content */
  footer?: React.ReactNode;
  scrollRef?: React.Ref<ScrollViewInstance>;
}) {
  const body = (
    <>
      {(title || back) && (
        <View style={styles.header}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/menu"))} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      )}
      {children}
    </>
  );
  return (
    <LinearGradient colors={[colors.bg2, colors.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={tabScreen ? ["top", "left", "right"] : ["top", "left", "right", "bottom"]}>
        {scroll ? (
          <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={[styles.scroll, contentStyle]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.fixed, contentStyle]}>{body}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
    </LinearGradient>
  );
}

export function GlassCard({ children, style, accent, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; accent?: string; onPress?: () => void }) {
  const inner = (
    <View style={[styles.card, accent ? { borderColor: accent + "88" } : null, style]}>
      {accent ? <View style={[styles.cardAccent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable accessibilityRole="button" onPress={() => { haptic("tap"); onPress(); }} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {inner}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  icon,
  disabled,
  style,
  color,
  loading,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "ghost" | "danger";
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  color?: string;
  /** shows a spinner and ignores taps */
  loading?: boolean;
}) {
  const fg = kind === "primary" ? "#04141C" : kind === "danger" ? colors.red : colors.text;
  const content = (
    <View style={styles.btnInner}>
      {loading ? <ActivityIndicator size="small" color={fg} style={{ marginRight: 8 }} /> : icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptic("tap");
        onPress();
      }}
      style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {kind === "primary" ? (
        <LinearGradient colors={[color ?? colors.cyan, colors.teal]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btn}>
          {content}
        </LinearGradient>
      ) : (
        <View style={[styles.btn, kind === "secondary" && styles.btnSecondary, kind === "ghost" && styles.btnGhost, kind === "danger" && styles.btnDanger]}>{content}</View>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color = colors.cyan,
  icon,
  disabled,
  sub,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: IconName;
  disabled?: boolean;
  sub?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled || !onPress}
      onPress={() => {
        haptic("tap");
        onPress?.();
      }}
      style={({ pressed }) => [styles.chip, selected && { backgroundColor: color + "26", borderColor: color }, { opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? color : colors.muted} style={{ marginRight: 6 }} /> : null}
      <View>
        <Text style={[styles.chipText, selected && { color }]} numberOfLines={2}>
          {label}
        </Text>
        {sub ? <Text style={styles.chipSub}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

export function Badge({ label, color = colors.cyan, icon }: { label: string; color?: string; icon?: IconName }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + "22", borderColor: color + "66" }]}>
      {icon ? <Ionicons name={icon} size={11} color={color} style={{ marginRight: 4 }} /> : null}
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const label = difficulty === "beginner" ? "Beginner" : difficulty === "intermediate" ? "Intermediate" : "Advanced";
  return <Badge label={label} color={difficultyColor[difficulty]} />;
}

export function ProgressBar({ value, color = colors.cyan, height = 8 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={[styles.barTrack, { height }]}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section}>{children}</Text>
      {right}
    </View>
  );
}

export function Muted({ children, style, numberOfLines }: { children: React.ReactNode; style?: StyleProp<any>; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[{ color: colors.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}

export function Body({ children, style, numberOfLines }: { children: React.ReactNode; style?: StyleProp<any>; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[{ color: colors.text, fontSize: 15, lineHeight: 22 }, style]}>{children}</Text>;
}

export function EmptyState({ icon = "flask-outline", title, text }: { icon?: IconName; title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", padding: space.xl }}>
      <Ionicons name={icon} size={40} color={colors.faint} />
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700", marginTop: 8 }}>{title}</Text>
      {text ? <Muted style={{ textAlign: "center", marginTop: 4 }}>{text}</Muted> : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  scroll: { padding: space.lg, paddingBottom: 40, gap: space.md },
  fixed: { flex: 1, padding: space.lg, gap: space.md },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: 1, borderColor: colors.border },
  header: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.xs },
  backBtn: { width: MIN_TOUCH - 8, height: MIN_TOUCH - 8, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.text, fontSize: 24, fontWeight: "800", letterSpacing: 0.2 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, overflow: "hidden" },
  cardAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  btn: { minHeight: MIN_TOUCH, paddingHorizontal: space.lg, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  btnInner: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 15, fontWeight: "800", letterSpacing: 0.3 },
  btnSecondary: { backgroundColor: colors.surfaceStrong, borderWidth: 1, borderColor: colors.border },
  btnGhost: { backgroundColor: "transparent" },
  btnDanger: { backgroundColor: "rgba(248,113,113,0.12)", borderWidth: 1, borderColor: "rgba(248,113,113,0.45)" },
  chip: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center" },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  chipSub: { color: colors.faint, fontSize: 10, marginTop: 1 },
  badge: { flexDirection: "row", alignItems: "center", borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
  barTrack: { backgroundColor: "rgba(255,255,255,0.09)", borderRadius: 99, overflow: "hidden" },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.sm },
  section: { color: colors.text, fontSize: 17, fontWeight: "800" },
});
