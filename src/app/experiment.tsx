// Screens 9-10: experiment builder (reagents + conditions) and reaction run.
import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { ConditionGroup } from "../data/types";
import { db } from "../engine/db";
import { engine, GROUP_LABELS, type Failure } from "../engine/engine";
import { REACTION_TYPE_LABELS } from "../game/challenges";
import { setLastResult } from "../game/session";
import { inventory, missionAvailable } from "../game/state";
import { actions, getState, useGame } from "../game/store";
import { Badge, Body, Button, Chip, GlassCard, Muted, Screen, SectionTitle } from "../ui/components";
import { CompoundVisual, Formula } from "../ui/CompoundVisual";
import { haptic } from "../ui/haptics";
import { ReactionAnimation, type Phase } from "../ui/ReactionAnimation";
import { colors } from "../ui/theme";

const GROUPS: ConditionGroup[] = ["setup", "energy", "medium", "ratio"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Experiment() {
  const params = useLocalSearchParams<{ substrate?: string; missionId?: string }>();
  const g = useGame();
  const mission = params.missionId ? db.missions.find((m) => m.id === params.missionId) : undefined;
  const available = useMemo(() => (mission ? missionAvailable(g, mission.id) : inventory(g)), [g, mission]);
  const list = useMemo(() => [...available].map((id) => db.compounds.get(id)).filter((c): c is NonNullable<typeof c> => !!c).sort((a, b) => a.name.localeCompare(b.name)), [available]);

  const [substrate, setSubstrate] = useState<string>(params.substrate && available.has(params.substrate) ? params.substrate : list[0]?.id ?? "c_ethene");
  const [reagents, setReagents] = useState<string[]>([]);
  const [conds, setConds] = useState<Partial<Record<ConditionGroup, string>>>({});
  const [phase, setPhase] = useState<Phase>("idle");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [busy, setBusy] = useState(false);

  const sub = db.compounds.get(substrate)!;
  const toggleReagent = (id: string) => setReagents((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  const pickSubstrate = (id: string) => {
    setSubstrate(id);
    setReagents((r) => r.filter((x) => x !== id));
    setFailure(null);
    setPhase("idle");
  };
  const conditionIds = Object.values(conds).filter(Boolean) as string[];
  const guide = engine.reactionsForSubstrate(substrate, g.difficulty);

  const reset = () => {
    setReagents([]);
    setConds({});
    setFailure(null);
    setPhase("idle");
  };

  const run = async () => {
    if (busy) return;
    const res = engine.attempt({ substrate, reagents, conditions: conditionIds }, { available, maxDifficulty: g.difficulty });
    setFailure(null);
    setHintShown(false);
    setBusy(true);
    setPhase("running");
    haptic("tap");
    await sleep(res.ok ? 1500 : 800);
    if (!res.ok) {
      actions.failure();
      setFailure(res);
      setPhase("fail");
      haptic("error");
      setBusy(false);
      return;
    }
    const missionId = mission && getState().pathways[mission.id] ? mission.id : null;
    const reward = actions.applyResult(res, { missionId, selection: { substrate, reagents, conditions: conditionIds } });
    setLastResult({ success: res, substrate, reagents, conditions: conditionIds, reward, missionId, at: Date.now() });
    setPhase("success");
    haptic("success");
    await sleep(350);
    setBusy(false);
    router.push("/result");
  };

  const hint = () => {
    const cost = g.difficulty === "beginner" ? 0 : 5;
    if (cost > 0 && !actions.spend(cost)) {
      Alert.alert("Not enough credits", `A lab-notebook hint costs ${cost} credits.`);
      return;
    }
    setHintShown(true);
  };

  const catalog = db.raw.reagents;
  const compoundReagents = list.filter((c) => c.id !== substrate);

  return (
    <Screen title="Experiment" subtitle={mission ? `Mission: ${mission.title}` : "Free Lab"} back>
      <GlassCard accent={colors.cyan}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <CompoundVisual compound={sub} width={120} height={72} />
          <View style={{ flex: 1 }}>
            <Muted>Starting compound</Muted>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{sub.name}</Text>
            <Formula compound={sub} size={14} />
          </View>
        </View>
      </GlassCard>

      <ReactionAnimation phase={phase} />

      <SectionTitle>1 · Starting compound</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {list.map((c) => (
          <Chip key={c.id} label={c.name} selected={substrate === c.id} onPress={() => pickSubstrate(c.id)} />
        ))}
      </View>

      {g.difficulty !== "advanced" ? (
        <GlassCard accent={colors.amber}>
          <Text style={{ color: colors.amber, fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>{g.difficulty === "beginner" ? "GUIDED LAB" : "LAB NOTEBOOK"}</Text>
          {guide.length === 0 ? (
            <Muted>{sub.name} is a product here. It has no reactions of its own at your level.</Muted>
          ) : (
            guide.map((r) => {
              const needs = [...r.reactants.filter((x) => x !== substrate), ...r.reagents].map((id) => db.compounds.get(id)?.name ?? db.reagents.get(id)?.name ?? id);
              return (
                <Body key={r.id} style={{ fontSize: 14 }}>
                  • {REACTION_TYPE_LABELS[r.reactionType]}
                  {g.difficulty === "beginner" && needs.length ? ` — needs ${needs.join(" + ")}` : ""}
                </Body>
              );
            })
          )}
          {g.difficulty === "intermediate" ? <Muted>You must pick the right reagents and the right conditions.</Muted> : null}
        </GlassCard>
      ) : null}

      <SectionTitle>2 · Reagents and catalysts</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {catalog.map((r) => (
          <Chip key={r.id} label={r.name} sub={r.role} selected={reagents.includes(r.id)} onPress={() => toggleReagent(r.id)} color={colors.violet} />
        ))}
      </View>
      <SectionTitle>Compounds on hand</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {compoundReagents.map((c) => (
          <Chip key={c.id} label={c.name} selected={reagents.includes(c.id)} onPress={() => toggleReagent(c.id)} color={colors.teal} />
        ))}
      </View>

      <SectionTitle>3 · Conditions</SectionTitle>
      {GROUPS.map((grp) => (
        <View key={grp} style={{ gap: 6 }}>
          <Text style={{ color: colors.muted, fontWeight: "700", fontSize: 13 }}>{GROUP_LABELS[grp]}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {db.raw.conditions
              .filter((c) => c.group === grp)
              .map((c) => (
                <Chip key={c.id} label={c.name} selected={conds[grp] === c.id} color={colors.amber} onPress={() => setConds((s) => ({ ...s, [grp]: s[grp] === c.id ? undefined : c.id }))} />
              ))}
          </View>
        </View>
      ))}

      {failure ? (
        <GlassCard accent={colors.red}>
          <Text style={{ color: colors.red, fontSize: 16, fontWeight: "800" }}>{failure.title}</Text>
          <Body>{failure.message}</Body>
          {failure.details.map((d, i) => (
            <Muted key={i}>• {d}</Muted>
          ))}
          {failure.hint.length > 0 ? (
            hintShown ? (
              failure.hint.map((h, i) => (
                <Text key={i} style={{ color: colors.amber, lineHeight: 20 }}>
                  💡 {h}
                </Text>
              ))
            ) : (
              <Button label={g.difficulty === "beginner" ? "Open lab notebook (free)" : "Open lab notebook (5 credits)"} kind="secondary" icon="bulb-outline" onPress={hint} />
            )
          ) : null}
        </GlassCard>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <Badge label={`${reagents.length} reagent${reagents.length === 1 ? "" : "s"}`} color={colors.violet} />
        <Badge label={`${conditionIds.length} condition${conditionIds.length === 1 ? "" : "s"}`} color={colors.amber} />
      </View>
      <Button label={busy ? "Reacting…" : "Run reaction"} icon="flask" disabled={busy} onPress={run} />
      <Button label="Clear bench" kind="ghost" onPress={reset} disabled={busy} />
    </Screen>
  );
}
