// Screen 11: reaction result, rewards and one-time lab challenges.
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { molarMass, prettyFormula } from "../chem/formula";
import { stoichiometry } from "../chem/stoich";
import { MECHANISMS } from "../data/mechanisms";
import { NCERT, ncertLabel } from "../data/ncert";
import type { Mission, Reaction } from "../data/types";
import { db } from "../engine/db";
import { resolveRoute } from "../engine/engine";
import {
  balanceTerms,
  checkCoefficients,
  classifyQuestion,
  hashString,
  mechanismQuestion,
  mulberry32,
  REACTION_TYPE_LABELS,
  redoxQuestion,
  type Question,
} from "../game/challenges";
import { getLastResult } from "../game/session";
import { shouldShowOxidationStates, type Reward } from "../game/state";
import { actions, useGame } from "../game/store";
import { Badge, Body, Button, Chip, GlassCard, Muted, Screen, SectionTitle } from "../ui/components";
import { CompoundVisual, Formula } from "../ui/CompoundVisual";
import { Equation } from "../ui/Equation";
import { haptic } from "../ui/haptics";
import { MechanismPlayer } from "../ui/MechanismPlayer";
import { ReactionAnimation } from "../ui/ReactionAnimation";
import { colors } from "../ui/theme";

type Kind = "balance" | "classify" | "redox" | "mechanism" | "yield";

function Quiz({ q, solvedKey, kind, reactionId, onReward, title }: { q: Question; solvedKey: string; kind: Kind; reactionId: string; onReward: (r: Reward) => void; title: string }) {
  const g = useGame();
  const solved = g.solved.includes(solvedKey);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const choose = (id: string) => {
    if (solved) return;
    setPicked(id);
    if (id === q.answerId) {
      haptic("success");
      setWrong(false);
      onReward(actions.solve(reactionId, kind));
    } else {
      haptic("error");
      setWrong(true);
    }
  };
  return (
    <GlassCard accent={solved ? colors.green : colors.violet}>
      <Text style={{ color: solved ? colors.green : colors.violet, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>
        {title.toUpperCase()} {solved ? "· SOLVED ✓" : "· BONUS XP"}
      </Text>
      <Body style={{ fontWeight: "700" }}>{q.prompt}</Body>
      <View style={{ gap: 8 }}>
        {q.options.map((o) => (
          <Chip key={o.id} label={o.label} disabled={solved && o.id !== q.answerId} selected={solved ? o.id === q.answerId : picked === o.id} color={solved || (picked === o.id && o.id === q.answerId) ? colors.green : picked === o.id ? colors.red : colors.violet} onPress={() => choose(o.id)} />
        ))}
      </View>
      {wrong && !solved ? <Text style={{ color: colors.red }}>Not quite. Try again; there is no penalty.</Text> : null}
    </GlassCard>
  );
}

function BalanceCard({ reaction: r, onReward }: { reaction: Reaction; onReward: (r: Reward) => void }) {
  const g = useGame();
  const reactionId = r.id;
  const terms = balanceTerms(r);
  const [coefs, setCoefs] = useState<number[]>(() => (terms ?? []).map(() => 0));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const key = `${reactionId}:balance`;
  const solved = g.solved.includes(key);
  if (!terms) return null;
  const bump = (i: number, d: number) => setCoefs((c) => c.map((x, j) => (j === i ? Math.max(0, Math.min(12, x + d)) : x)));
  const check = () => {
    const res = checkCoefficients(r, coefs);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      haptic("success");
      onReward(actions.solve(reactionId, "balance"));
    } else haptic("error");
  };
  const shown = solved ? terms.map((t) => t.target) : coefs;
  const lhs = terms.map((t, i) => ({ t, i })).filter((x) => x.t.side === "lhs");
  const rhs = terms.map((t, i) => ({ t, i })).filter((x) => x.t.side === "rhs");
  const Term = ({ t, i }: { t: (typeof terms)[number]; i: number }) => (
    <View style={{ alignItems: "center", marginRight: 8, marginBottom: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        {!solved && (
          <Pressable accessibilityLabel={`Decrease ${t.pretty}`} onPress={() => bump(i, -1)} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.surfaceStrong }}>
            <Text style={{ color: colors.text, fontSize: 20 }}>−</Text>
          </Pressable>
        )}
        <Text style={{ color: colors.cyan, fontSize: 20, fontWeight: "800", minWidth: 22, textAlign: "center" }}>{shown[i] || "?"}</Text>
        {!solved && (
          <Pressable accessibilityLabel={`Increase ${t.pretty}`} onPress={() => bump(i, 1)} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.surfaceStrong }}>
            <Text style={{ color: colors.text, fontSize: 20 }}>+</Text>
          </Pressable>
        )}
      </View>
      <Text style={{ color: colors.text, fontSize: 14 }}>{t.pretty}</Text>
    </View>
  );
  return (
    <GlassCard accent={solved ? colors.green : colors.violet}>
      <Text style={{ color: solved ? colors.green : colors.violet, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>BALANCE THE EQUATION {solved ? "· SOLVED ✓" : "· BONUS XP"}</Text>
      <Muted>Set whole-number coefficients so atoms (and charge) balance, in the simplest ratio. Include the 1s.</Muted>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end" }}>
        {lhs.map((x, k) => (
          <React.Fragment key={x.i}>
            <Term {...x} />
            {k < lhs.length - 1 ? <Text style={{ color: colors.muted, fontSize: 18, marginRight: 8, marginBottom: 22 }}>+</Text> : null}
          </React.Fragment>
        ))}
        <Text style={{ color: colors.muted, fontSize: 18, marginRight: 8, marginBottom: 22 }}>→</Text>
        {rhs.map((x, k) => (
          <React.Fragment key={x.i}>
            <Term {...x} />
            {k < rhs.length - 1 ? <Text style={{ color: colors.muted, fontSize: 18, marginRight: 8, marginBottom: 22 }}>+</Text> : null}
          </React.Fragment>
        ))}
      </View>
      {msg && !solved ? <Text style={{ color: msg.ok ? colors.green : colors.red }}>{msg.text}</Text> : null}
      {!solved ? <Button label="Check balance" kind="secondary" onPress={check} /> : null}
    </GlassCard>
  );
}

export default function Result() {
  const g = useGame();
  const last = getLastResult();
  const [bonus, setBonus] = useState<Reward[]>([]);
  const [modal, setModal] = useState(true);
  const reaction = useMemo(() => (last ? resolveRoute(last.success.reaction, last.success.optionIndex) : undefined), [last]);

  const yieldQ = useMemo(() => {
    if (!reaction || g.difficulty !== "advanced" || reaction.reactants.length < 2) return null;
    const rng = mulberry32(hashString(reaction.id + ":yieldq"));
    const grams: Record<string, number> = {};
    for (const id of reaction.reactants) {
      const c = db.compounds.get(id);
      if (!c) return null;
      grams[id] = Math.round(molarMass(c.formula) * [0.5, 1, 1.5, 2, 3][Math.floor(rng() * 5)] * 10) / 10;
    }
    const st = stoichiometry(reaction, db.compounds, grams);
    if (!st) return null;
    const options = reaction.reactants.map((id) => ({ id, label: db.compounds.get(id)!.name }));
    return { grams, st, q: { prompt: "Which reactant is the limiting reagent?", options, answerId: st.limitingId } as Question };
  }, [reaction, g.difficulty]);

  if (!last || !reaction) {
    return (
      <Screen title="Result" back>
        <Muted>No recent reaction. Run one from the lab.</Muted>
        <Button label="Back to lab" onPress={() => router.replace("/(tabs)/lab")} />
      </Screen>
    );
  }

  const addBonus = (r: Reward) => setBonus((b) => (r.xp || r.completedMissions.length ? [...b, r] : b));
  const totalXp = last.reward.xp + bonus.reduce((a, b) => a + b.xp, 0);
  const totalCr = last.reward.credits + bonus.reduce((a, b) => a + b.credits, 0);
  const completed: Mission[] = [...last.reward.completedMissions, ...bonus.flatMap((b) => b.completedMissions)];
  const levelUp = last.reward.levelUp || bonus.some((b) => b.levelUp);
  const mission = last.missionId ? db.missions.find((m) => m.id === last.missionId) : undefined;
  const mainProduct = last.success.carry;
  const showOx = shouldShowOxidationStates(g) && reaction.oxidationStates?.length;
  const redoxQ = g.difficulty !== "beginner" ? redoxQuestion(reaction) : null;
  const mechQ = g.difficulty === "advanced" ? mechanismQuestion(reaction) : null;
  const optionName = last.success.optionIndex >= 0 ? "alternative route" : null;
  const repeat = !last.reward.newReaction;
  const route = last.success.reaction.acceptedAlternatives?.[last.success.optionIndex];
  const mechanism = !route || route.sameMechanism ? MECHANISMS[reaction.id] : undefined;

  return (
    <Screen title={repeat ? "Reaction repeated" : "Reaction successful"} subtitle={REACTION_TYPE_LABELS[reaction.reactionType] + (reaction.subtype && !(mechQ && !g.solved.includes(`${reaction.id}:mechanism`)) ? ` · ${reaction.subtype}` : "")} back>
      <GlassCard accent={colors.green}>
        <Text style={{ color: colors.green, fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>{repeat ? "KNOWN REACTION · NO NEW PROGRESS" : "NEW DISCOVERY"}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 6 }}>
          {totalXp > 0 ? <Badge label={`+${totalXp} XP`} color={colors.cyan} icon="flash" /> : null}
          {totalCr > 0 ? <Badge label={`+${totalCr} credits`} color={colors.amber} /> : null}
          {levelUp ? <Badge label={`Level ${g.level}!`} color={colors.violet} icon="arrow-up" /> : null}
          {last.reward.newCompounds.map((id) => (
            <Badge key={id} label={`New: ${db.compounds.get(id)?.name}`} color={colors.green} />
          ))}
          {optionName ? <Badge label="Alternative route" color={colors.blue} /> : null}
        </View>
        {repeat ? <Muted>You have already discovered this reaction, so it gives no XP or credits.</Muted> : null}
      </GlassCard>

      <SectionTitle>Products</SectionTitle>
      {last.success.products.map((id) => {
        const c = db.compounds.get(id);
        if (!c) return null;
        return (
          <GlassCard key={id} onPress={() => router.push(`/compound/${id}`)}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <CompoundVisual compound={c} width={130} height={80} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>{c.name}</Text>
                <Formula compound={c} size={14} />
              </View>
            </View>
          </GlassCard>
        );
      })}
      {last.success.byproducts.length > 0 ? <Muted>Also formed: {last.success.byproducts.map(prettyFormula).join(", ")}</Muted> : null}

      {reaction.balancedEquation ? (
        <GlassCard>
          {reaction.displayEquation ? <Body style={{ fontWeight: "700" }}>{reaction.displayEquation}</Body> : <Equation equation={reaction.stateEquation ?? reaction.balancedEquation} label="Balanced equation" />}
          <Muted style={{ fontSize: 12 }}>(s) solid · (l) liquid · (g) gas · (aq) in water · (alc) in ethanol · (ether) in ether</Muted>
          {reaction.netIonicEquation ? <Equation equation={reaction.netIonicEquation} label="Net ionic equation" size={14} color={colors.cyan} /> : null}
        </GlassCard>
      ) : null}

      {reaction.observation ? (
        <GlassCard>
          <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>WHAT YOU WOULD SEE</Text>
          <View style={{ marginVertical: 10 }}>
            <ReactionAnimation phase="success" height={110} look={reaction.observation} />
          </View>
          <Body>{reaction.observation.text}</Body>
        </GlassCard>
      ) : null}

      <GlassCard>
        <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>WHY IT WORKS</Text>
        <Body>{reaction.explanation}</Body>
        {NCERT[reaction.id] ? <Muted style={{ fontSize: 12 }}>{ncertLabel(NCERT[reaction.id])}</Muted> : null}
        {last.conditions.map((c) => (reaction.conditionNotes?.[c] ? <Muted key={c}>• {db.conditions.get(c)?.name}: {reaction.conditionNotes[c]}</Muted> : null))}
        {reaction.competing?.map((n, i) => (
          <Muted key={i}>⚖ {n}</Muted>
        ))}
      </GlassCard>

      {mechanism ? (
        <GlassCard accent={colors.violet}>
          <Text style={{ color: colors.violet, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>HOW IT HAPPENS</Text>
          {/* the name is a quiz answer at advanced level until it is solved */}
          {!mechQ || g.solved.includes(`${reaction.id}:mechanism`) ? <Body style={{ fontWeight: "700" }}>{mechanism.title}</Body> : null}
          <MechanismPlayer key={reaction.id} mechanism={mechanism} />
        </GlassCard>
      ) : null}

      {showOx ? (
        <GlassCard accent={colors.orange}>
          <Text style={{ color: colors.orange, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>OXIDATION STATES</Text>
          {reaction.oxidationStates!.map((s, i) => (
            <Body key={i} style={{ fontSize: 14 }}>
              {s.element} in {prettyFormula(s.species)}: {s.before > 0 ? "+" : ""}{s.before} → {s.after > 0 ? "+" : ""}{s.after} <Text style={{ color: s.after > s.before ? colors.red : colors.green }}>({s.after > s.before ? "oxidised" : "reduced"})</Text>
            </Body>
          ))}
        </GlassCard>
      ) : null}

      <SectionTitle>Lab challenges</SectionTitle>
      <Quiz q={classifyQuestion(reaction)} solvedKey={`${reaction.id}:classify`} kind="classify" reactionId={reaction.id} onReward={addBonus} title="Classify" />
      {reaction.displayEquation ? null : <BalanceCard reaction={reaction} onReward={addBonus} />}
      {redoxQ ? <Quiz q={redoxQ} solvedKey={`${reaction.id}:redox`} kind="redox" reactionId={reaction.id} onReward={addBonus} title="Redox" /> : null}
      {mechQ ? <Quiz q={mechQ} solvedKey={`${reaction.id}:mechanism`} kind="mechanism" reactionId={reaction.id} onReward={addBonus} title="Mechanism" /> : null}
      {yieldQ ? (
        <>
          <GlassCard>
            <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>QUANTITIES</Text>
            {yieldQ.st.rows.map((r) => (
              <Muted key={r.id}>{r.name}: {r.grams} g = {r.moles.toFixed(2)} mol (coefficient {r.coef})</Muted>
            ))}
          </GlassCard>
          <Quiz q={yieldQ.q} solvedKey={`${reaction.id}:yield`} kind="yield" reactionId={reaction.id} onReward={addBonus} title="Limiting reagent" />
          {g.solved.includes(`${reaction.id}:yield`) ? (
            <GlassCard accent={colors.green}>
              {yieldQ.st.products.map((p) => (
                <Body key={p.id} style={{ fontSize: 14 }}>
                  Theoretical {p.name}: {p.theoreticalGrams.toFixed(1)} g
                  {reaction.yieldPercent ? ` · typical isolated yield ${reaction.yieldPercent}% ≈ ${((p.theoreticalGrams * reaction.yieldPercent) / 100).toFixed(1)} g` : ""}
                </Body>
              ))}
            </GlassCard>
          ) : null}
        </>
      ) : null}

      <View style={{ gap: 10, marginTop: 6 }}>
        {mainProduct && db.compounds.has(mainProduct) ? (
          <Button
            label={`Continue with ${db.compounds.get(mainProduct)!.name}`}
            icon="arrow-forward"
            onPress={() => router.dismissTo({ pathname: "/experiment", params: { substrate: mainProduct, run: String(Date.now()), ...(last.missionId ? { missionId: last.missionId } : {}) } })}
          />
        ) : null}
        {mission ? <Button label="Back to mission" kind="secondary" onPress={() => router.dismissTo(`/mission/${mission.id}`)} /> : null}
        <Button label="Back to the lab" kind="secondary" onPress={() => router.dismissTo("/(tabs)/lab")} />
      </View>

      <Modal visible={completed.length > 0 && modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <View style={{ backgroundColor: "#0E1B38", borderRadius: 22, padding: 22, width: "100%", borderWidth: 1, borderColor: colors.amber, gap: 8 }}>
            <Text style={{ fontSize: 40, textAlign: "center" }}>🏆</Text>
            <Text style={{ color: colors.amber, fontSize: 20, fontWeight: "900", textAlign: "center" }}>Mission complete!</Text>
            {completed.map((m) => (
              <View key={m.id} style={{ alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>{m.title}</Text>
                <Muted>+{m.reward.xp} XP · +{m.reward.credits} credits</Muted>
                {m.unlocksFamilies.length ? <Muted>Unlocked: {m.unlocksFamilies.join(", ")}</Muted> : null}
              </View>
            ))}
            <Button label="Continue" onPress={() => setModal(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
