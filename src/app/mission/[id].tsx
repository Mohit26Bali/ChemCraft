// Screen 13: mission detail and pathway builder.
import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import { Alert, Text, View } from "react-native";
import { db } from "../../engine/db";
import { engine } from "../../engine/engine";
import { REACTION_TYPE_LABELS } from "../../game/challenges";
import { hintCost, missionProgress, missionUnlocked, missionWithinLevel } from "../../game/state";
import { actions, useGame } from "../../game/store";
import { Badge, Body, Button, DifficultyBadge, GlassCard, Muted, Screen, SectionTitle } from "../../ui/components";
import { CompoundVisual } from "../../ui/CompoundVisual";
import { colors } from "../../ui/theme";

const nm = (id: string) => db.compounds.get(id)?.name ?? id;

export default function MissionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const g = useGame();
  const m = db.missions.find((x) => x.id === id);
  if (!m) {
    return (
      <Screen title="Mission" back>
        <Muted>Mission not found.</Muted>
      </Screen>
    );
  }
  const complete = g.completedMissions.includes(m.id);
  const locked = !missionUnlocked(g, m) || !missionWithinLevel(g, m);
  const pw = g.pathways[m.id];
  const started = !!pw;
  const prog = missionProgress(g, m);
  const used = g.hintsUsed[m.id] ?? 0;
  const cost = hintCost(g, m);
  const current = pw?.pool[pw.pool.length - 1] ?? m.startingCompounds[0];
  const routes = complete && m.kind === "pathway" ? engine.findPathways(m.startingCompounds, m.targetCompounds[0], { maxDifficulty: m.difficulty, limit: 6 }) : [];

  const takeHint = () => {
    if (actions.hint(m) === null) Alert.alert("Hint unavailable", used >= m.hints.length ? "No more hints for this mission." : `You need ${cost} credits for the next hint.`);
  };
  const confirmReset = () =>
    Alert.alert("Reset pathway?", "Your steps for this mission will be cleared. Discovered reactions and XP are kept.", [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: () => actions.resetPathway(m) },
    ]);

  return (
    <Screen title={`${m.number}. ${m.title}`} back>
      <GlassCard accent={complete ? colors.green : colors.amber}>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
          <DifficultyBadge difficulty={m.difficulty} />
          <Badge label={`+${m.reward.xp} XP`} color={colors.cyan} />
          <Badge label={`+${m.reward.credits} credits`} color={colors.amber} />
          {complete ? <Badge label="Complete" color={colors.green} icon="checkmark" /> : null}
        </View>
        <Body>{m.brief}</Body>
        <Muted style={{ marginTop: 6 }}>Goal: {m.completion}</Muted>
      </GlassCard>

      {m.kind === "pathway" ? (
        <View style={{ flexDirection: "row", justifyContent: "space-around", alignItems: "center" }}>
          {[m.startingCompounds[0], m.targetCompounds[0]].map((cid, i) => (
            <React.Fragment key={cid}>
              <View style={{ alignItems: "center" }}>
                <CompoundVisual compound={db.compounds.get(cid)!} width={130} height={80} />
                <Text style={{ color: colors.text, fontWeight: "700" }}>{nm(cid)}</Text>
                <Muted>{i === 0 ? "start" : "target"}</Muted>
              </View>
              {i === 0 ? <Text style={{ color: colors.cyan, fontSize: 28 }}>→</Text> : null}
            </React.Fragment>
          ))}
        </View>
      ) : null}

      <SectionTitle>Objectives</SectionTitle>
      <GlassCard>
        {prog.map((p, i) => (
          <Text key={i} style={{ color: p.done ? colors.green : colors.text, paddingVertical: 2 }}>
            {p.done ? "✓" : "○"} {p.label}
          </Text>
        ))}
      </GlassCard>

      {pw && pw.steps.length > 0 ? (
        <>
          <SectionTitle>Your pathway</SectionTitle>
          {pw.steps.map((s, i) => {
            const r = db.reactionById.get(s.reactionId);
            return (
              <GlassCard key={i}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  {i + 1}. {nm(s.substrate)} → {s.products.map(nm).join(" + ")}
                </Text>
                <Muted>{r ? REACTION_TYPE_LABELS[r.reactionType] : ""}</Muted>
              </GlassCard>
            );
          })}
        </>
      ) : null}

      {used > 0 ? (
        <GlassCard accent={colors.amber}>
          {m.hints.slice(0, used).map((h, i) => (
            <Text key={i} style={{ color: colors.amber, lineHeight: 20 }}>💡 {h}</Text>
          ))}
        </GlassCard>
      ) : null}

      {routes.length > 0 ? (
        <>
          <SectionTitle>Valid routes ({routes.length})</SectionTitle>
          {routes.map((rt, i) => (
            <Muted key={i}>
              {i + 1}. {rt.map((rid) => REACTION_TYPE_LABELS[db.reactionById.get(rid)!.reactionType]).join(" → ")}
            </Muted>
          ))}
        </>
      ) : null}

      <View style={{ gap: 10 }}>
        {locked ? (
          <Muted>This mission is locked. Complete the earlier missions or raise the difficulty.</Muted>
        ) : (
          <>
            {!started ? (
              <Button label="Start mission" icon="play" onPress={() => actions.startMission(m)} />
            ) : (
              <Button label={complete ? "Keep experimenting" : "Go to the bench"} icon="flask" onPress={() => router.push({ pathname: "/experiment", params: { substrate: current, missionId: m.id } })} />
            )}
            {started && !complete ? (
              <>
                <Button label={used >= m.hints.length ? "No more hints" : cost === 0 ? "Get a hint (free)" : `Get a hint (${cost} credits)`} kind="secondary" icon="bulb-outline" disabled={used >= m.hints.length} onPress={takeHint} />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button label="Undo last step" kind="ghost" style={{ flex: 1 }} disabled={!pw || pw.steps.length === 0} onPress={() => actions.undoStep(m)} />
                  <Button label="Reset pathway" kind="danger" style={{ flex: 1 }} onPress={confirmReset} />
                </View>
              </>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
