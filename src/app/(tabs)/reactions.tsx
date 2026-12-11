// Screen 5: reaction network (family map + focus graph).
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import type { Reaction } from "../../data/types";
import { NCERT, ncertLabel, type NcertClass } from "../../data/ncert";
import { db, DIFFICULTY_RANK, FAMILY_LABELS, FAMILY_ORDER } from "../../engine/db";
import { engine } from "../../engine/engine";
import { REACTION_TYPE_LABELS } from "../../game/challenges";
import { familyUnlocked, inventory, reactionAllowed } from "../../game/state";
import { useGame } from "../../game/store";
import { Badge, Body, Chip, GlassCard, Muted, Screen, SectionTitle } from "../../ui/components";
import { Equation } from "../../ui/Equation";
import { colors, familyColor } from "../../ui/theme";

const familyOf = (r: Reaction) => db.compounds.get(r.substrates?.[0] ?? r.reactants[0])?.family ?? "inorganic";

export default function Reactions() {
  const g = useGame();
  const { width } = useWindowDimensions();
  const [family, setFamily] = useState<string | null>(null);
  const [focus, setFocus] = useState<string>("c_ethene");
  const inv = useMemo(() => inventory(g), [g]);
  const known = (id: string) => inv.has(id) || g.discoveredCompounds.includes(id);

  const [cls, setCls] = useState<NcertClass | "other" | null>(null);
  const inClass = (r: Reaction) => !cls || (NCERT[r.id]?.cls ?? "other") === cls;
  const allowed = db.playable.filter((r) => reactionAllowed(g, r) && inClass(r));
  const byFamily = (f: string) => allowed.filter((r) => familyOf(r) === f);

  const prod = engine.producers(focus).filter((r) => reactionAllowed(g, r));
  const next = engine.nextCompounds(focus, g.difficulty);
  const left = [...new Set(prod.flatMap((r) => r.reactants.filter((x) => x !== focus && x !== "c_h2o")))].slice(0, 5);
  const right = next.slice(0, 6);

  const W = width - 32;
  const rows = Math.max(left.length, right.length, 1);
  const H = Math.max(150, rows * 56 + 20);
  const nodeW = Math.min(112, W * 0.3);
  const label = (id: string) => (known(id) || g.settings.showLockedNames ? db.compounds.get(id)?.name ?? id : "???");
  const cy = H / 2;
  const y = (i: number, n: number) => (H / (n + 1)) * (i + 1);

  const shown = family ? byFamily(family) : [];

  return (
    <Screen tabScreen title="Reaction network" subtitle={`${g.discoveredReactions.length} of ${allowed.length} reactions discovered at this level`}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {([[null, "All"], ["XI", "Class XI"], ["XII", "Class XII"], ["other", "Not in XI / XII"]] as const).map(([value, text]) => (
          <Chip key={text} label={text} selected={cls === value} onPress={() => setCls(value)} />
        ))}
      </View>
      <SectionTitle>Families</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}>
        {FAMILY_ORDER.map((f) => {
          const unlocked = familyUnlocked(g, f);
          const rs = byFamily(f);
          const done = rs.filter((r) => g.discoveredReactions.includes(r.id)).length;
          return (
            <View key={f} style={{ width: "48.5%" }}>
              <GlassCard accent={unlocked ? familyColor[f] : undefined} onPress={() => setFamily(family === f ? null : f)} style={family === f ? { backgroundColor: familyColor[f] + "22" } : { opacity: unlocked ? 1 : 0.55 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name={unlocked ? "git-network" : "lock-closed"} size={16} color={unlocked ? familyColor[f] : colors.faint} />
                  <Text style={{ color: colors.text, fontWeight: "800", flex: 1 }} numberOfLines={2}>{FAMILY_LABELS[f]}</Text>
                </View>
                <Muted style={{ fontSize: 12 }}>{unlocked ? `${done}/${rs.length} reactions` : "Locked · complete missions"}</Muted>
              </GlassCard>
            </View>
          );
        })}
      </View>

      {family ? (
        <>
          <SectionTitle>{FAMILY_LABELS[family]}</SectionTitle>
          {!familyUnlocked(g, family as any) ? (
            <Muted>This family unlocks as you complete missions. Reactions stay hidden until you discover them.</Muted>
          ) : shown.length === 0 ? (
            <Muted>No reactions here at your difficulty level{cls ? " and class" : ""}.</Muted>
          ) : (
            shown.map((r) => {
              const found = g.discoveredReactions.includes(r.id);
              return (
                <GlassCard key={r.id} accent={found ? familyColor[family] : undefined}>
                  {found ? (
                    <>
                      <View style={{ flexDirection: "row", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                        <Badge label={REACTION_TYPE_LABELS[r.reactionType]} color={familyColor[family]} />
                        <Badge label={r.difficulty} color={colors.muted} />
                      </View>
                      {r.displayEquation ? <Body>{r.displayEquation}</Body> : r.balancedEquation ? <Equation equation={r.balancedEquation} size={15} /> : null}
                      <Muted style={{ marginTop: 4 }}>{r.explanation}</Muted>
                      {NCERT[r.id] ? <Muted style={{ fontSize: 12, marginTop: 4 }}>{ncertLabel(NCERT[r.id])}</Muted> : null}
                    </>
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Ionicons name="help-circle-outline" size={20} color={colors.faint} />
                      <Text style={{ color: colors.faint }}>Undiscovered {REACTION_TYPE_LABELS[r.reactionType].toLowerCase()} · {r.difficulty}</Text>
                    </View>
                  )}
                </GlassCard>
              );
            })
          )}
        </>
      ) : null}

      <SectionTitle>Focus graph</SectionTitle>
      <Muted>Tap a compound to re-centre. Left: what makes it. Right: what it can become.</Muted>
      <ScrollChips focus={focus} setFocus={setFocus} known={known} />
      <GlassCard>
        <Svg width={W - 28} height={H}>
          {left.map((id, i) => (
            <Line key={"l" + id} x1={nodeW} y1={y(i, left.length)} x2={(W - 28) / 2 - nodeW / 2} y2={cy} stroke={colors.faint} strokeWidth={1.5} />
          ))}
          {right.map((n, i) => (
            <Line key={"r" + n.reaction.id + n.product} x1={(W - 28) / 2 + nodeW / 2} y1={cy} x2={W - 28 - nodeW} y2={y(i, right.length)} stroke={known(n.product) ? colors.cyan : colors.faint} strokeWidth={1.5} strokeDasharray={g.discoveredReactions.includes(n.reaction.id) ? undefined : "4 4"} />
          ))}
          <Rect x={(W - 28) / 2 - nodeW / 2} y={cy - 18} width={nodeW} height={36} rx={10} fill={colors.cyan + "33"} stroke={colors.cyan} />
          <SvgText x={(W - 28) / 2} y={cy + 4} fill={colors.text} fontSize={12} fontWeight="700" textAnchor="middle">{label(focus).slice(0, 16)}</SvgText>
          {left.map((id, i) => (
            <React.Fragment key={"ln" + id}>
              <Rect x={0} y={y(i, left.length) - 16} width={nodeW} height={32} rx={9} fill={colors.surface} stroke={colors.border} onPress={() => known(id) && setFocus(id)} />
              <SvgText x={nodeW / 2} y={y(i, left.length) + 4} fill={known(id) ? colors.text : colors.faint} fontSize={11} textAnchor="middle" onPress={() => known(id) && setFocus(id)}>{label(id).slice(0, 15)}</SvgText>
            </React.Fragment>
          ))}
          {right.map((n, i) => (
            <React.Fragment key={"rn" + n.reaction.id + n.product}>
              <Rect x={W - 28 - nodeW} y={y(i, right.length) - 16} width={nodeW} height={32} rx={9} fill={colors.surface} stroke={known(n.product) ? colors.cyan : colors.border} onPress={() => known(n.product) && setFocus(n.product)} />
              <SvgText x={W - 28 - nodeW / 2} y={y(i, right.length) + 4} fill={known(n.product) ? colors.text : colors.faint} fontSize={11} textAnchor="middle" onPress={() => known(n.product) && setFocus(n.product)}>{label(n.product).slice(0, 15)}</SvgText>
            </React.Fragment>
          ))}
        </Svg>
        {left.length === 0 && right.length === 0 ? <Muted>No recorded reactions for this compound at your level.</Muted> : null}
      </GlassCard>

      {next.length > 0 ? <SectionTitle>From {label(focus)}</SectionTitle> : null}
      {next.map((n) => {
        const missing = engine.missingCompoundReagents(n.reaction, focus, inv);
        const found = g.discoveredReactions.includes(n.reaction.id);
        return (
          <GlassCard key={n.reaction.id + n.product}>
            <Body>
              {found ? "✓ " : ""}
              {REACTION_TYPE_LABELS[n.reaction.reactionType]} → {label(n.product)}
            </Body>
            {missing.length > 0 ? (
              <Muted>Needs another compound first: {missing.map(label).join(", ")}</Muted>
            ) : (
              <Muted>All compounds on hand. Choose reagents and conditions in the lab.</Muted>
            )}
          </GlassCard>
        );
      })}
      {known(focus) ? (
        <Pressable onPress={() => router.push({ pathname: "/experiment", params: { substrate: focus } })} style={{ alignSelf: "flex-start", paddingVertical: 8 }}>
          <Text style={{ color: colors.cyan, fontWeight: "800" }}>Experiment with {label(focus)} →</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

function ScrollChips({ focus, setFocus, known }: { focus: string; setFocus: (id: string) => void; known: (id: string) => boolean }) {
  const ids = db.raw.compounds.filter((c) => known(c.id)).map((c) => c.id);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {ids.map((id) => (
        <Chip key={id} label={db.compounds.get(id)!.name} selected={focus === id} onPress={() => setFocus(id)} />
      ))}
    </View>
  );
}
