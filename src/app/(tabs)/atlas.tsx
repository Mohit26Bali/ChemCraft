// Screen 6: Chemistry Atlas. Search by name, formula, functional group or reaction type.
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { prettyFormula } from "../../chem/formula";
import { db, FAMILY_LABELS } from "../../engine/db";
import { REACTION_TYPE_LABELS } from "../../game/challenges";
import { inventory, reactionAllowed } from "../../game/state";
import { useGame } from "../../game/store";
import { Badge, Chip, EmptyState, GlassCard, Muted, Screen, SectionTitle } from "../../ui/components";
import { colors, familyColor } from "../../ui/theme";

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-()]/g, "").replace(/[₀-₉]/g, (d) => String(d.charCodeAt(0) - 8320));

export default function Atlas() {
  const g = useGame();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"compounds" | "reactions">("compounds");
  const inv = useMemo(() => inventory(g), [g]);
  const query = norm(q);

  const compounds = db.raw.compounds.filter((c) => {
    if (!inv.has(c.id)) return false;
    if (!query) return true;
    return [c.name, c.formula, c.condensed ?? "", ...c.functionalGroups, c.family, FAMILY_LABELS[c.family] ?? ""].some((x) => norm(x).includes(query));
  });
  const reactions = db.playable.filter((r) => {
    if (!g.discoveredReactions.includes(r.id) || !reactionAllowed(g, r)) return false;
    if (!query) return true;
    const names = [...r.reactants, ...r.products].map((id) => db.compounds.get(id)?.name ?? "");
    return [REACTION_TYPE_LABELS[r.reactionType], r.reactionType, r.subtype ?? "", r.explanation, ...names, ...r.tags].some((x) => norm(x).includes(query));
  });
  const undiscovered = db.raw.compounds.filter((c) => !inv.has(c.id)).length;

  return (
    <Screen tabScreen title="Chemistry Atlas" subtitle="Everything you have discovered">
      <View style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search name, formula, functional group, reaction type"
          placeholderTextColor={colors.faint}
          autoCorrect={false}
          autoCapitalize="none"
          style={{ color: colors.text, fontSize: 15, minHeight: 48 }}
          accessibilityLabel="Search the atlas"
        />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label={`Compounds (${compounds.length})`} selected={tab === "compounds"} onPress={() => setTab("compounds")} />
        <Chip label={`Reactions (${reactions.length})`} selected={tab === "reactions"} onPress={() => setTab("reactions")} />
      </View>

      {tab === "compounds" ? (
        <>
          {compounds.length === 0 ? <EmptyState title="No matches" text="Try a name like 'ethanol', a formula like C2H6O, or a group like 'alcohol'." /> : null}
          {compounds.map((c) => (
            <GlassCard key={c.id} accent={familyColor[c.family]} onPress={() => router.push(`/compound/${c.id}`)}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800", flex: 1 }}>{c.name}</Text>
                <Text style={{ color: colors.cyan, fontWeight: "700" }}>{prettyFormula(c.condensed ?? c.formula)}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {c.functionalGroups.slice(0, 3).map((f) => (
                  <Badge key={f} label={f} color={familyColor[c.family]} />
                ))}
              </View>
            </GlassCard>
          ))}
          {undiscovered > 0 && !query ? <Muted style={{ textAlign: "center" }}>{undiscovered} more compounds waiting to be discovered</Muted> : null}
        </>
      ) : (
        <>
          <SectionTitle>Discovered reactions</SectionTitle>
          {reactions.length === 0 ? <EmptyState icon="beaker-outline" title="Nothing here yet" text="Run reactions in the lab to fill your atlas." /> : null}
          {reactions.map((r) => (
            <GlassCard key={r.id}>
              <Badge label={REACTION_TYPE_LABELS[r.reactionType]} color={colors.cyan} />
              <Text style={{ color: colors.text, marginTop: 6 }}>
                {r.reactants.map((x) => db.compounds.get(x)?.name).join(" + ")} → {r.products.map((x) => db.compounds.get(x)?.name).join(" + ")}
              </Text>
              <Muted>{r.explanation}</Muted>
            </GlassCard>
          ))}
        </>
      )}
    </Screen>
  );
}
