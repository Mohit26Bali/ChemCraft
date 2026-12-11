// One card that replaces separate hints: pick a goal, then tick off what it
// needs. "why?" explains each line.
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { CheckItem } from "../game/bench";
import { Body, Button, GlassCard, Muted } from "./components";
import { colors } from "./theme";

const heading = { color: colors.amber, fontWeight: "800", fontSize: 12, letterSpacing: 1 } as const;

export function GoalList({ compound, goals, onPick }: { compound: string; goals: { id: string; label: string }[]; onPick: (id: string) => void }) {
  return (
    <GlassCard accent={colors.amber}>
      <View style={{ gap: 8 }}>
        <Text style={heading}>WHAT DO YOU WANT TO DO WITH {compound.toUpperCase()}?</Text>
        {goals.map((g) => (
          <Button key={g.id} label={g.label} kind="secondary" onPress={() => onPick(g.id)} />
        ))}
      </View>
    </GlassCard>
  );
}

export function Checklist({ title, items, problem, onFill, onChangeGoal }: { title: string; items: CheckItem[]; problem?: string; onFill: () => void; onChangeGoal?: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const ready = items.every((i) => i.done);
  return (
    <GlassCard accent={problem ? colors.red : colors.amber}>
      <View style={{ gap: 6 }}>
        <Text style={heading}>{title.toUpperCase()}</Text>
        {problem ? <Body style={{ color: colors.red, fontSize: 14 }}>{problem}</Body> : null}
        {items.map((i) => (
          <View key={i.row + i.id}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 }}>
              <Ionicons name={i.done ? "checkbox" : "square-outline"} size={20} color={i.done ? colors.green : colors.muted} />
              <Text style={{ flex: 1, color: i.done ? colors.muted : colors.text, fontSize: 15 }}>{i.label}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Why: ${i.label}`} hitSlop={10} onPress={() => setOpen(open === i.id ? null : i.id)}>
                <Text style={{ color: colors.cyan, fontWeight: "700" }}>why?</Text>
              </Pressable>
            </View>
            {open === i.id ? <Muted style={{ marginLeft: 28 }}>{i.why}</Muted> : null}
          </View>
        ))}
        {ready ? <Body style={{ color: colors.green, fontWeight: "700" }}>Ready. Tap Run reaction.</Body> : <Button label="Fill it in for me" kind="secondary" onPress={onFill} />}
        {onChangeGoal ? <Button label="Choose a different goal" kind="ghost" onPress={onChangeGoal} /> : null}
      </View>
    </GlassCard>
  );
}
