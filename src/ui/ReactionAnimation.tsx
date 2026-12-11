// A small beaker animation that shows what would be observed: the colour
// change, gas bubbles, a solid settling out or a flame. A failed setup only
// shakes, because nothing happens in the beaker.
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import type { Observation } from "../data/types";
import { colors } from "./theme";

export type Phase = "idle" | "running" | "success" | "fail";

const BUBBLES = [0.18, 0.34, 0.5, 0.66, 0.8];
const GRAINS = [0.2, 0.3, 0.4, 0.48, 0.56, 0.64, 0.74];
const IDLE = "#1E4E78";
// in a browser there is no native driver, and asking for one stops loops after one pass
const NATIVE = Platform.OS !== "web";
const CLEAR_GAS = "#8FB8DE";

export function ReactionAnimation({ phase, height = 150, look }: { phase: Phase; height?: number; look?: Observation }) {
  const bubble = useRef(BUBBLES.map(() => new Animated.Value(0))).current;
  const tone = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const flicker = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  const active = phase === "running" || phase === "success";
  const has = (e: Observation["effects"][number]) => active && !!look?.effects.includes(e);

  useEffect(() => {
    const loops = bubble.map((v, i) => {
      v.setValue(0);
      return Animated.loop(Animated.timing(v, { toValue: 1, duration: 900 + i * 170, delay: i * 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }));
    });
    loops.push(
      Animated.loop(
        Animated.sequence([
          Animated.timing(flicker, { toValue: 1, duration: 180, useNativeDriver: NATIVE }),
          Animated.timing(flicker, { toValue: 0, duration: 240, useNativeDriver: NATIVE }),
        ]),
      ),
    );
    if (active) loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [active, bubble, flicker]);

  useEffect(() => {
    tone.setValue(0);
    fall.setValue(0);
    if (active) {
      Animated.timing(tone, { toValue: 1, duration: 1400, useNativeDriver: false }).start();
      Animated.timing(fall, { toValue: 1, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
    }
    if (phase === "fail") {
      Animated.sequence([6, -6, 4, -4, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 70, useNativeDriver: true }))).start();
    }
  }, [phase, active, look, tone, fall, shake]);

  const liquid = tone.interpolate({ inputRange: [0, 1], outputRange: [look?.from ?? IDLE, look?.to ?? IDLE] });
  const w = height * 0.8;
  // gases fill the whole vessel faintly; colourless ones are barely visible
  const gas = active && look?.vessel === "gas";
  const surface = height * 0.62;
  return (
    <Animated.View style={{ alignSelf: "center", alignItems: "center", transform: [{ translateX: shake }] }} accessibilityLabel={look && active ? look.text : `Reaction ${phase}`}>
      {look?.effects.includes("flame") ? (
        <View style={{ height: 34, justifyContent: "flex-end" }}>
          {has("flame") ? (
            <Animated.View style={{ width: 22, height: 28, backgroundColor: look.flame, borderTopLeftRadius: 4, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, transform: [{ scaleY: flicker.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.15] }) }, { rotate: "-45deg" }] }} />
          ) : null}
        </View>
      ) : null}
      <View style={{ width: w, height, borderWidth: has("mirror") ? 9 : 3, borderColor: has("mirror") ? "#E5E7EB" : colors.muted, borderTopWidth: 0, borderBottomLeftRadius: w * 0.35, borderBottomRightRadius: w * 0.35, overflow: "hidden", justifyContent: "flex-end" }}>
        <Animated.View style={{ height: gas ? height : surface, backgroundColor: liquid, opacity: gas ? (look!.from === look!.to && look!.from === CLEAR_GAS ? 0.08 : 0.4) : 0.85 }} />
        {has("gas")
          ? BUBBLES.map((x, i) => (
              <Animated.View
                key={i}
                style={{ position: "absolute", left: w * x - 4, bottom: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.85)", opacity: bubble[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.9, 0.6, 0] }), transform: [{ translateY: bubble[i].interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.58] }) }] }}
              />
            ))
          : null}
        {has("solid")
          ? GRAINS.map((x, i) => (
              <Animated.View
                key={i}
                style={{ position: "absolute", left: w * x - 5, bottom: 4 + (i % 3) * 5, width: 10, height: 8, borderRadius: 3, backgroundColor: look!.solid, borderWidth: 1, borderColor: "rgba(0,0,0,0.25)", transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-surface * (0.5 + (i % 3) * 0.15), 0] }) }] }}
              />
            ))
          : null}
      </View>
    </Animated.View>
  );
}
