// Screens 9-10: experiment builder and reaction run. One card shows the whole
// setup; each row opens its own list of choices, and Run stays on screen.
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, Text, View, type ScrollViewInstance } from "react-native";
import type { ConditionGroup, Observation } from "../data/types";
import { db } from "../engine/db";
import { engine, GROUP_LABELS, resolveRoute, type Failure } from "../engine/engine";
import { closestChecklist, goalLabel, rowForFailure, type BenchRow, type Lookup } from "../game/bench";
import { setLastResult } from "../game/session";
import { inventory, missionAvailable } from "../game/state";
import { actions, getState, useGame } from "../game/store";
import { Body, Button, Chip, GlassCard, Muted, Screen } from "../ui/components";
import { Checklist, GoalList } from "../ui/Checklist";
import { Formula } from "../ui/CompoundVisual";
import { haptic } from "../ui/haptics";
import { ReactionAnimation, type Phase } from "../ui/ReactionAnimation";
import { Sheet } from "../ui/Sheet";
import { colors } from "../ui/theme";

const GROUPS: ConditionGroup[] = ["setup", "energy", "medium", "ratio"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chipRow = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
const groupTitle = { color: colors.muted, fontWeight: "700", fontSize: 13 } as const;
const lookup: Lookup = { name: engine.nameOf, description: (id) => db.reagents.get(id)?.description ?? db.conditions.get(id)?.description };
const CHECKLIST_COST = 5;

function SetupRow({ label, value, empty, mark, onPress, children }: { label: string; value: string; empty?: boolean; mark?: string; onPress: () => void; children?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      onPress={() => { haptic("tap"); onPress(); }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: mark ?? colors.border, backgroundColor: mark ? mark + "1A" : colors.surface, opacity: pressed ? 0.8 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>{label.toUpperCase()}</Text>
        <Text style={{ color: empty ? colors.muted : colors.text, fontSize: 16, fontWeight: empty ? "400" : "800" }}>{value}</Text>
        {children}
      </View>
      <Text style={{ color: colors.cyan, fontWeight: "800" }}>Change</Text>
    </Pressable>
  );
}

export default function Experiment() {
  const params = useLocalSearchParams<{ substrate?: string; missionId?: string; run?: string }>();
  const g = useGame();
  const mission = params.missionId ? db.missions.find((m) => m.id === params.missionId) : undefined;
  const available = useMemo(() => (mission ? missionAvailable(g, mission.id) : inventory(g)), [g, mission]);
  const list = useMemo(() => [...available].map((id) => db.compounds.get(id)).filter((c): c is NonNullable<typeof c> => !!c).sort((a, b) => a.name.localeCompare(b.name)), [available]);
  const canReact = (id: string) => engine.reactionsForSubstrate(id, g.difficulty).length > 0;

  const [substrate, setSubstrate] = useState<string>(() => (params.substrate && available.has(params.substrate) ? params.substrate : (list.find((c) => canReact(c.id)) ?? list[0])?.id ?? "c_ethene"));
  const [reagents, setReagents] = useState<string[]>([]);
  const [conds, setConds] = useState<Partial<Record<ConditionGroup, string>>>({});
  const [phase, setPhase] = useState<Phase>("idle");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<BenchRow | null>(null);
  const [query, setQuery] = useState("");
  // each list opens with an empty search
  useEffect(() => setQuery(""), [sheet]);
  const matches = (...texts: (string | undefined)[]) => !query.trim() || texts.some((t) => t?.toLowerCase().includes(query.trim().toLowerCase()));
  const found = list.filter((c) => matches(c.name, c.formula, c.condensed));
  const foundReagents = db.raw.reagents.filter((r) => matches(r.name, r.formula));
  const scroll = useRef<ScrollViewInstance>(null);
  // leaving the screen cancels a reaction that is still running
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const [look, setLook] = useState<Observation | undefined>();
  // "Continue with ..." comes back to this screen with a new starting compound
  useEffect(() => {
    if (!params.run) return;
    if (params.substrate && available.has(params.substrate)) setSubstrate(params.substrate);
    setGoalId(null);
    setReagents([]);
    setConds({});
    setFailure(null);
    setPhase("idle");
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.run]);

  const sub = db.compounds.get(substrate)!;
  const conditionIds = Object.values(conds).filter(Boolean) as string[];
  const guide = engine.reactionsForSubstrate(substrate, g.difficulty);

  const changed = () => {
    setFailure(null);
    setPhase("idle");
  };
  const toggleReagent = (id: string) => {
    setReagents((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
    changed();
  };
  const toggleCondition = (group: ConditionGroup, id: string) => {
    setConds((s) => ({ ...s, [group]: s[group] === id ? undefined : id }));
    changed();
  };
  const pickSubstrate = (id: string) => {
    setSubstrate(id);
    setGoalId(null);
    setReagents((r) => r.filter((x) => x !== id));
    changed();
    setSheet(null);
  };
  const clear = () => {
    setReagents([]);
    setConds({});
    changed();
  };

  // beginners get the checklist free; intermediates pay to open it; advanced have none
  const [goalId, setGoalId] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const checklistOn = g.difficulty === "beginner" || (g.difficulty === "intermediate" && unlocked);
  const goal = checklistOn ? (guide.find((r) => r.id === goalId) ?? (guide.length === 1 ? guide[0] : undefined)) : undefined;
  const items = goal ? closestChecklist(goal, substrate, { reagents, conditions: conditionIds }, lookup) : [];
  const nextItem = items.find((i) => !i.done);
  const failedRow = failure ? rowForFailure(failure.kind) : null;
  const mark = (row: BenchRow) => (failedRow === row ? colors.red : nextItem?.row === row ? colors.amber : undefined);

  const fill = () => {
    if (!goal || busy) return;
    setReagents([...goal.reactants.filter((id) => id !== substrate && available.has(id)), ...goal.reagents]);
    const next: Partial<Record<ConditionGroup, string>> = {};
    for (const id of goal.conditions) {
      const group = db.conditions.get(id)?.group;
      if (group && id !== "cond_rt") next[group] = id;
    }
    setConds(next);
    changed();
  };

  const unlock = () => {
    if (!actions.spend(CHECKLIST_COST)) {
      Alert.alert("Not enough credits", `A checklist costs ${CHECKLIST_COST} credits.`);
      return;
    }
    setUnlocked(true);
  };

  const run = async () => {
    if (busy) return;
    const res = engine.attempt({ substrate, reagents, conditions: conditionIds }, { available, maxDifficulty: g.difficulty });
    setFailure(null);
    setHintShown(false);
    setBusy(true);
    setPhase("running");
    setLook(res.ok ? resolveRoute(res.reaction, res.optionIndex).observation : undefined);
    haptic("tap");
    scroll.current?.scrollTo({ y: 0, animated: true });
    await sleep(res.ok ? 1500 : 800);
    if (!alive.current) return;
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
    if (!alive.current) return;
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

  const startGroups = [
    { title: "Can react at your level", items: found.filter((c) => canReact(c.id)) },
    { title: "Nothing recorded to start from", items: found.filter((c) => !canReact(c.id)) },
  ].filter((x) => x.items.length);

  return (
    <Screen
      title="Experiment"
      subtitle={mission ? `Mission: ${mission.title}` : "Free Lab"}
      back
      scrollRef={scroll}
      footer={<Button label={busy ? "Reacting…" : "Run reaction"} icon="flask" loading={busy} onPress={run} />}
    >
      <GlassCard accent={colors.cyan}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>Your experiment</Text>
            {reagents.length || conditionIds.length ? (
              <Pressable accessibilityRole="button" onPress={clear} disabled={busy} hitSlop={10}>
                <Text style={{ color: colors.muted, fontWeight: "700" }}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
          <SetupRow label="Start with" value={sub.name} mark={mark("start")} onPress={() => !busy && setSheet("start")}>
            <Formula compound={sub} size={13} />
          </SetupRow>
          <SetupRow label="Add" value={reagents.length ? reagents.map(engine.nameOf).join(" + ") : "Nothing added"} empty={!reagents.length} mark={mark("reagents")} onPress={() => !busy && setSheet("reagents")} />
          <SetupRow label="Conditions" value={conditionIds.length ? conditionIds.map(engine.nameOf).join(", ") : "Room temperature"} empty={!conditionIds.length} mark={mark("conditions")} onPress={() => !busy && setSheet("conditions")} />
        </View>
      </GlassCard>

      {failure && !goal ? (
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
      ) : failure || (goal && phase === "idle") ? null : (
        <ReactionAnimation phase={phase} height={120} look={phase === "idle" ? undefined : look} />
      )}

      {goal ? (
        <Checklist
          key={goal.id}
          title={goalLabel(goal, substrate, lookup)}
          items={items}
          problem={failure?.message}
          onFill={fill}
          onChangeGoal={guide.length > 1 ? () => { setGoalId(null); changed(); } : undefined}
        />
      ) : checklistOn && guide.length > 1 ? (
        <GoalList compound={sub.name} goals={guide.map((r) => ({ id: r.id, label: goalLabel(r, substrate, lookup) }))} onPick={(id) => { setGoalId(id); changed(); }} />
      ) : g.difficulty === "intermediate" && guide.length > 0 && !unlocked ? (
        <Button label={`Stuck? Show a checklist (${CHECKLIST_COST} credits)`} kind="secondary" icon="list-outline" onPress={unlock} />
      ) : g.difficulty !== "advanced" && guide.length === 0 ? (
        <Muted>{sub.name} has no reactions of its own at your level. Change the starting compound.</Muted>
      ) : null}

      <Sheet visible={sheet === "start"} title="Start with" rule="Pick one compound." onClose={() => setSheet(null)} search={{ value: query, onChange: setQuery }}>
        {startGroups.length === 0 ? <Muted>Nothing matches "{query}".</Muted> : null}
        {startGroups.map((group) => (
          <View key={group.title} style={{ gap: 8 }}>
            <Text style={groupTitle}>{group.title}</Text>
            <View style={chipRow}>
              {group.items.map((c) => (
                <Chip key={c.id} label={c.name} selected={substrate === c.id} onPress={() => pickSubstrate(c.id)} />
              ))}
            </View>
          </View>
        ))}
      </Sheet>

      <Sheet visible={sheet === "reagents"} title="Add" rule="Pick as many as the reaction needs, or none. Tap again to remove." onClose={() => setSheet(null)} search={{ value: query, onChange: setQuery }}>
        {reagents.length ? (
          <View style={{ gap: 8 }}>
            <Text style={groupTitle}>Added (tap to remove)</Text>
            <View style={chipRow}>
              {reagents.map((id) => (
                <Chip key={id} label={engine.nameOf(id)} selected onPress={() => toggleReagent(id)} color={colors.green} />
              ))}
            </View>
          </View>
        ) : null}
        {found.length + foundReagents.length === 0 ? <Muted>Nothing matches "{query}".</Muted> : null}
        <Text style={groupTitle}>Compounds you have</Text>
        <View style={chipRow}>
          {found.filter((c) => c.id !== substrate).map((c) => (
            <Chip key={c.id} label={c.name} selected={reagents.includes(c.id)} onPress={() => toggleReagent(c.id)} color={colors.teal} />
          ))}
        </View>
        <Text style={groupTitle}>Reagents and catalysts</Text>
        <View style={chipRow}>
          {foundReagents.map((r) => (
            <Chip key={r.id} label={r.name} sub={r.role} selected={reagents.includes(r.id)} onPress={() => toggleReagent(r.id)} color={colors.violet} />
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === "conditions"} title="Conditions" rule="At most one from each group; tap again to remove. With no temperature chosen, the mixture is at room temperature." onClose={() => setSheet(null)}>
        {GROUPS.map((grp) => (
          <View key={grp} style={{ gap: 8 }}>
            <Text style={groupTitle}>{GROUP_LABELS[grp]}</Text>
            <View style={chipRow}>
              {db.raw.conditions
                .filter((c) => c.group === grp && c.id !== "cond_rt")
                .map((c) => (
                  <Chip key={c.id} label={c.name} selected={conds[grp] === c.id} color={colors.amber} onPress={() => toggleCondition(grp, c.id)} />
                ))}
            </View>
          </View>
        ))}
      </Sheet>
    </Screen>
  );
}
