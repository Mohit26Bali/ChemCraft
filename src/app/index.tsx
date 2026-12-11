// Screen 1: splash.
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../ui/theme";

export function Logo({ size = 120 }: { size?: number }) {
  // a stylised molecule: hexagon of atoms with one oxygen
  const c = size / 2;
  const r = size * 0.32;
  const pts = Array.from({ length: 6 }, (_, i) => [c + r * Math.cos((Math.PI / 3) * i - Math.PI / 2), c + r * Math.sin((Math.PI / 3) * i - Math.PI / 2)] as const);
  return (
    <Svg width={size} height={size}>
      {pts.map((p, i) => {
        const q = pts[(i + 1) % 6];
        return <Line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={colors.cyan} strokeWidth={size * 0.03} strokeLinecap="round" />;
      })}
      {pts.map((p, i) => (
        <Circle key={i} cx={p[0]} cy={p[1]} r={size * (i === 0 ? 0.075 : 0.05)} fill={i === 0 ? colors.red : i % 2 ? colors.teal : colors.text} />
      ))}
      <Circle cx={c} cy={c} r={size * 0.1} fill={colors.amber} opacity={0.9} />
    </Svg>
  );
}

export default function Splash() {
  const fade = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 700, useNativeDriver: true }).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })).start();
    const t = setTimeout(() => router.replace("/menu"), 1900);
    return () => clearTimeout(t);
  }, [fade, spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <LinearGradient colors={["#0C1A3A", colors.bg]} style={{ flex: 1 }}>
      <Pressable style={styles.center} onPress={() => router.replace("/menu")} accessibilityLabel="Tap to continue">
        <Animated.View style={{ opacity: fade, alignItems: "center" }}>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Logo size={150} />
          </Animated.View>
          <Text style={styles.title}>ChemCraft</Text>
          <Text style={styles.sub}>THE REACTION LAB</Text>
        </Animated.View>
        <View style={{ position: "absolute", bottom: 48 }}>
          <Text style={{ color: colors.faint, fontSize: 12 }}>Tap to enter the lab</Text>
        </View>
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { color: colors.text, fontSize: 42, fontWeight: "900", letterSpacing: 1, marginTop: 20 },
  sub: { color: colors.cyan, fontSize: 14, fontWeight: "800", letterSpacing: 5, marginTop: 6 },
});
