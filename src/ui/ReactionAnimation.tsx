// A small beaker animation: bubbles while reacting, colour shift on success, shake on failure.
import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { colors } from "./theme";

export type Phase = "idle" | "running" | "success" | "fail";

const BUBBLES = [0.18, 0.34, 0.5, 0.66, 0.8];

export function ReactionAnimation({ phase, height = 150 }: { phase: Phase; height?: number }) {
  const bubble = useRef(BUBBLES.map(() => new Animated.Value(0))).current;
  const tone = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loops = bubble.map((v, i) => {
      v.setValue(0);
      return Animated.loop(Animated.timing(v, { toValue: 1, duration: 900 + i * 170, delay: i * 120, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    });
    if (phase === "running" || phase === "success") loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [phase, bubble]);

  useEffect(() => {
    Animated.timing(tone, { toValue: phase === "success" ? 1 : phase === "fail" ? 2 : phase === "running" ? 0.5 : 0, duration: 700, useNativeDriver: false }).start();
    if (phase === "fail") {
      Animated.sequence([6, -6, 4, -4, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 70, useNativeDriver: true }))).start();
    }
  }, [phase, tone, shake]);

  const liquid = tone.interpolate({ inputRange: [0, 0.5, 1, 2], outputRange: ["#1E4E78", "#22D3EE", "#34D399", "#F87171"] });
  const w = height * 0.8;
  return (
    <Animated.View style={{ alignSelf: "center", transform: [{ translateX: shake }] }} accessibilityLabel={`Reaction ${phase}`}>
      <View style={{ width: w, height, borderWidth: 3, borderColor: colors.muted, borderTopWidth: 0, borderBottomLeftRadius: w * 0.35, borderBottomRightRadius: w * 0.35, overflow: "hidden", justifyContent: "flex-end" }}>
        <Animated.View style={{ height: height * 0.62, backgroundColor: liquid, opacity: 0.85 }} />
        {BUBBLES.map((x, i) => (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: w * x - 4,
              bottom: 6,
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: "rgba(255,255,255,0.85)",
              opacity: bubble[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.9, 0.6, 0] }),
              transform: [{ translateY: bubble[i].interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.58] }) }],
            }}
          />
        ))}
      </View>
    </Animated.View>
  );
}
