// Pulsing placeholders shown while something is loading.
import React, { useEffect, useRef } from "react";
import { Animated, Platform, View, type DimensionValue } from "react-native";
import { colors, radius, space } from "./theme";

// in a browser there is no native driver, and asking for one stops loops after one pass
const NATIVE = Platform.OS !== "web";

export function Skeleton({ width = "100%", height = 14, round = 8 }: { width?: DimensionValue; height?: number; round?: number }) {
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: NATIVE }),
        Animated.timing(pulse, { toValue: 0.45, duration: 650, useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={{ width, height, borderRadius: round, backgroundColor: colors.surfaceStrong, opacity: pulse }} />;
}

/** Placeholder rows for a label and value table. */
export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 10, paddingVertical: 4 }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Skeleton width="34%" />
          <Skeleton width={i % 2 ? "46%" : "30%"} />
        </View>
      ))}
    </View>
  );
}

/** The shape of the lab screen, shown while saved progress is read. */
export function LoadingScreen() {
  return (
    <View accessibilityLabel="Loading ChemCraft" style={{ flex: 1, backgroundColor: colors.bg, padding: space.lg, paddingTop: 56, gap: space.lg }}>
      <Skeleton width="55%" height={28} />
      <Skeleton height={76} round={radius.lg} />
      <Skeleton height={104} round={radius.lg} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width="48.5%" height={120} round={radius.lg} />
        ))}
      </View>
    </View>
  );
}
