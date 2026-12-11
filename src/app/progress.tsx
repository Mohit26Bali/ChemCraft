// Screen 15: progress dashboard.
import React from "react";
import { Text, View } from "react-native";
import { db, DIFFICULTY_RANK, FAMILY_LABELS, FAMILY_ORDER } from "../engine/db";
import { levelFromXp, xpForLevel } from "../game/state";
import { useGame } from "../game/store";
import { Body, GlassCard, Muted, ProgressBar, Screen, SectionTitle } from "../ui/components";
import { colors, familyColor } from "../ui/theme";

function Stat({ label, value, color = colors.cyan }: { label: string; value: string | number; color?: string }) {
  return (
    <View style={{ width: "48.5%" }}>
      <GlassCard>
        <Text style={{ color, fontSize: 24, fontWeight: "900" }}>{value}</Text>
        <Muted style={{ fontSize: 12 }}>{label}</Muted>
      </GlassCard>
    </View>
  );
}

export default function Progress() {
  const g = useGame();
  const level = levelFromXp(g.xp);
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const total = db.playable.filter((r) => DIFFICULTY_RANK[r.difficulty] <= DIFFICULTY_RANK[g.difficulty]);
  const acc = g.stats.experiments ? Math.round((g.stats.successes / g.stats.experiments) * 100) : 0;
  return (
    <Screen title="Progress" subtitle="Your research record" back>
      <GlassCard accent={colors.cyan}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>Level {level}</Text>
        <View style={{ marginVertical: 8 }}>
          <ProgressBar value={(g.xp - cur) / (next - cur)} />
        </View>
        <Muted>{g.xp} XP · {next - g.xp} XP to level {level + 1}</Muted>
      </GlassCard>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}>
        <Stat label="Credits" value={g.credits} color={colors.amber} />
        <Stat label="Missions complete" value={`${g.completedMissions.length}/${db.missions.length}`} color={colors.green} />
        <Stat label="Reactions discovered" value={`${g.discoveredReactions.length}/${total.length}`} />
        <Stat label="Compounds discovered" value={g.discoveredCompounds.length} color={colors.violet} />
        <Stat label="Experiments run" value={g.stats.experiments} color={colors.blue} />
        <Stat label="Success rate" value={`${acc}%`} color={colors.teal} />
        <Stat label="Rush high score" value={g.rushHighScore} color={colors.red} />
        <Stat label="Challenges solved" value={g.solved.length} color={colors.orange} />
      </View>
      <SectionTitle>By family</SectionTitle>
      {FAMILY_ORDER.map((f) => {
        const rs = total.filter((r) => (db.compounds.get(r.substrates?.[0] ?? r.reactants[0])?.family ?? "inorganic") === f);
        if (!rs.length) return null;
        const done = rs.filter((r) => g.discoveredReactions.includes(r.id)).length;
        return (
          <View key={f} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Body style={{ fontSize: 14 }}>{FAMILY_LABELS[f]}</Body>
              <Muted>{done}/{rs.length}</Muted>
            </View>
            <ProgressBar value={done / rs.length} color={familyColor[f]} />
          </View>
        );
      })}
    </Screen>
  );
}
