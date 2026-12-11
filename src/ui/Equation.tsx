import React from "react";
import { Text, View } from "react-native";
import { prettyEquation } from "../chem/formula";
import { colors, mono } from "./theme";

export function Equation({ equation, label, size = 16, color = colors.text }: { equation: string; label?: string; size?: number; color?: string }) {
  return (
    <View style={{ gap: 2 }}>
      {label ? <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase" }}>{label}</Text> : null}
      <Text selectable style={{ color, fontFamily: mono, fontSize: size, lineHeight: size * 1.5 }}>
        {prettyEquation(equation)}
      </Text>
    </View>
  );
}
