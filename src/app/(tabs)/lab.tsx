// Screen 4: laboratory dashboard.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { db } from "../../engine/db";
import { actions, useGame } from "../../game/store";
import { inventory, levelFromXp, missionUnlocked, missionWithinLevel, xpForLevel } from "../../game/state";
import { Badge, Body, Button, GlassCard, Muted, ProgressBar, Screen, SectionTitle } from "../../ui/components";
import { CompoundVisual, Formula } from "../../ui/CompoundVisual";
import { colors, difficultyColor, difficultyLabel, familyColor } from "../../ui/theme";

function ModeTile({ icon, title, text, color, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; text: string; color: string; onPress: () => void }) {
  return (
    <View style={{ width: "48.5%" }}>
      <GlassCard onPress={onPress} style={{ minHeight: 132 }}>
        <Ionicons name={icon} size={26} color={color} />
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800", marginTop: 8 }}>{title}</Text>
        <Muted style={{ fontSize: 12, lineHeight: 17 }}>{text}</Muted>
      </GlassCard>
    </View>
  );
}

export default function Lab() {
  const g = useGame();
  const level = levelFromXp(g.xp);
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const inv = [...inventory(g)].map((id) => db.compounds.get(id)!).filter(Boolean);
  const active = g.activeMissionId ? db.missions.find((m) => m.id === g.activeMissionId) : null;
  const suggested = db.missions.find((m) => !g.completedMissions.includes(m.id) && missionUnlocked(g, m) && missionWithinLevel(g, m));
  const mission = active && !g.completedMissions.includes(active.id) ? active : suggested;

  return (
    <Screen
      tabScreen
      title="Laboratory"
      subtitle={difficultyLabel[g.difficulty]}
      right={
        <Pressable accessibilityLabel="Settings" onPress={() => router.push("/settings")} hitSlop={8} style={{ padding: 8 }}>
          <Ionicons name="settings-outline" size={24} color={colors.muted} />
        </Pressable>
      }
    >
      <GlassCard accent={difficultyColor[g.difficulty]} onPress={() => router.push("/progress")}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>Level {level}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Badge label={`${g.xp} XP`} color={colors.cyan} icon="flash" />
            <Badge label={`${g.credits} credits`} color={colors.amber} icon="logo-bitcoin" />
          </View>
        </View>
        <View style={{ marginTop: 8 }}>
          <ProgressBar value={(g.xp - cur) / (next - cur)} />
        </View>
      </GlassCard>

      {mission ? (
        <GlassCard accent={colors.amber} onPress={() => router.push(`/mission/${mission.id}`)}>
          <Text style={{ color: colors.amber, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>{active && active.id === mission.id ? "CURRENT MISSION" : "SUGGESTED MISSION"}</Text>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800", marginTop: 2 }}>{mission.title}</Text>
          <Muted numberOfLines={2}>{mission.brief}</Muted>
        </GlassCard>
      ) : null}

      <SectionTitle>Game modes</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}>
        <ModeTile icon="flask" title="Free Lab" text="Experiment with any compound. No timer." color={colors.cyan} onPress={() => { actions.setMode("free"); router.push("/compounds"); }} />
        <ModeTile icon="git-merge" title="Synthesis" text="Build a route from a start to a target compound." color={colors.amber} onPress={() => { actions.setMode("synthesis"); router.push("/(tabs)/missions"); }} />
        <ModeTile icon="timer" title="Reaction Rush" text="Name the product against the clock." color={colors.red} onPress={() => { actions.setMode("rush"); router.push("/rush"); }} />
        <ModeTile icon="library" title="Chemistry Atlas" text="Your encyclopedia of discoveries." color={colors.violet} onPress={() => { actions.setMode("atlas"); router.push("/(tabs)/atlas"); }} />
      </View>

      <SectionTitle right={<Muted>{inv.length} compounds</Muted>}>Your inventory</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
        {inv.map((c) => (
          <GlassCard key={c.id} onPress={() => router.push(`/compound/${c.id}`)} style={{ width: 150, padding: 10, borderColor: familyColor[c.family] + "66" }}>
            <View style={{ alignItems: "center" }}>
              <CompoundVisual compound={c} width={128} height={72} />
            </View>
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700", textAlign: "center" }} numberOfLines={1}>{c.name}</Text>
            <View style={{ alignItems: "center" }}>
              <Formula compound={c} size={12} />
            </View>
          </GlassCard>
        ))}
      </ScrollView>
      <Button label="Start an experiment" icon="play" onPress={() => { actions.setMode("free"); router.push("/compounds"); }} />
    </Screen>
  );
}
