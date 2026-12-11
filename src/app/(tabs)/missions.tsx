// Screen 7: missions list.
import { router } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { db } from "../../engine/db";
import { missionProgress, missionUnlocked, missionWithinLevel } from "../../game/state";
import { useGame } from "../../game/store";
import { Badge, DifficultyBadge, GlassCard, Muted, ProgressBar, Screen } from "../../ui/components";
import { colors, familyColor } from "../../ui/theme";

export default function Missions() {
  const g = useGame();
  const done = g.completedMissions.length;
  return (
    <Screen tabScreen title="Missions" subtitle={`${done} of ${db.missions.length} complete · Synthesis Challenge`}>
      {db.missions.map((m) => {
        const complete = g.completedMissions.includes(m.id);
        const unlocked = missionUnlocked(g, m);
        const within = missionWithinLevel(g, m);
        const prog = missionProgress(g, m);
        const frac = prog.length ? prog.filter((p) => p.done).length / prog.length : 0;
        const locked = !unlocked || !within;
        return (
          <GlassCard key={m.id} accent={complete ? colors.green : familyColor[m.family]} onPress={locked ? undefined : () => router.push(`/mission/${m.id}`)} style={{ opacity: locked ? 0.55 : 1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800", flex: 1 }}>
                {m.number}. {m.title}
              </Text>
              {complete ? <Badge label="Done" color={colors.green} icon="checkmark" /> : locked ? <Badge label="Locked" color={colors.faint} icon="lock-closed" /> : null}
            </View>
            <Muted numberOfLines={2}>{m.brief}</Muted>
            <View style={{ flexDirection: "row", gap: 8, marginVertical: 6, flexWrap: "wrap" }}>
              <DifficultyBadge difficulty={m.difficulty} />
              <Badge label={`+${m.reward.xp} XP`} color={colors.cyan} />
              <Badge label={`+${m.reward.credits} credits`} color={colors.amber} />
            </View>
            {!within ? (
              <Muted>Needs {m.difficulty} difficulty. Change it in Settings.</Muted>
            ) : !unlocked ? (
              <Muted>Complete: {m.requires.map((id) => db.missions.find((x) => x.id === id)?.title).join(", ")}</Muted>
            ) : (
              <ProgressBar value={complete ? 1 : frac} color={complete ? colors.green : colors.cyan} />
            )}
          </GlassCard>
        );
      })}
    </Screen>
  );
}
