// Screen 12: compound detail with structure viewer.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { molarMass, prettyEquation, prettyFormula } from "../../chem/formula";
import { STRUCTURES } from "../../data/structures";
import { db, FAMILY_LABELS } from "../../engine/db";
import { engine } from "../../engine/engine";
import { REACTION_TYPE_LABELS } from "../../game/challenges";
import { inventory } from "../../game/state";
import { useGame } from "../../game/store";
import { getCached, lookupCompound, type LookupResult, type PubChemData } from "../../services/pubchem";
import { Badge, Body, Button, Chip, DifficultyBadge, GlassCard, Muted, Screen, SectionTitle } from "../../ui/components";
import { CompoundVisual, Formula } from "../../ui/CompoundVisual";
import { SkeletonRows } from "../../ui/Skeleton";
import { colors, familyColor } from "../../ui/theme";

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 3 }}>
      <Text style={{ color: colors.muted }}>{k}</Text>
      <Text style={{ color: colors.text, flexShrink: 1, textAlign: "right" }} selectable>{v}</Text>
    </View>
  );
}

export default function CompoundDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const g = useGame();
  const c = id ? db.compounds.get(id) : undefined;
  const [hl, setHl] = useState<string | null>(null);
  const [pub, setPub] = useState<PubChemData | null>(null);
  const [pubMsg, setPubMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (c) getCached(c, AsyncStorage).then(setPub).catch(() => {});
  }, [c]);

  if (!c) {
    return (
      <Screen title="Compound" back>
        <Muted>Compound not found.</Muted>
      </Screen>
    );
  }
  const owned = inventory(g).has(c.id);
  const groups = Object.keys(STRUCTURES[c.id]?.groups ?? {});
  let mass = "";
  try {
    mass = `${molarMass(c.formula).toFixed(2)} g/mol`;
  } catch {
    mass = "n/a";
  }
  const next = engine.nextCompounds(c.id, g.difficulty);
  const made = engine.producers(c.id).filter((r) => g.discoveredReactions.includes(r.id));

  const fetchPub = async (force = false) => {
    setLoading(true);
    setPubMsg(null);
    let res: LookupResult;
    try {
      res = await lookupCompound(c, { fetch: (u, i) => fetch(u, i) as any, kv: AsyncStorage, forceRefresh: force });
    } catch {
      res = { ok: false, reason: "offline", message: "Lookup failed. The game works fully offline." };
    }
    setLoading(false);
    if (res.ok) {
      setPub(res.data);
      setPubMsg(res.formulaMatches ? (res.cached ? "Loaded from local cache." : "Fetched from PubChem and cached.") : `Warning: PubChem formula (${res.data.formula}) differs from the stored formula (${c.formula}). Check the data.`);
    } else setPubMsg(res.message);
  };

  return (
    <Screen title={c.name} subtitle={FAMILY_LABELS[c.family]} back>
      <GlassCard accent={familyColor[c.family]}>
        <View style={{ alignItems: "center" }}>
          <CompoundVisual compound={c} width={300} height={190} highlight={hl} />
          <Formula compound={c} size={22} />
        </View>
        {groups.length > 0 ? (
          <>
            <Muted>Tap a functional group to highlight it</Muted>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {groups.map((gr) => (
                <Chip key={gr} label={gr} selected={hl === gr} onPress={() => setHl(hl === gr ? null : gr)} color={familyColor[c.family]} />
              ))}
            </View>
          </>
        ) : null}
      </GlassCard>

      <GlassCard>
        <Row k="Molecular formula" v={prettyFormula(c.formula)} />
        <Row k="Molar mass" v={c.polymer ? "Depends on chain length" : mass} />
        <Row k="Category" v={c.category} />
        <Row k="Functional groups" v={c.functionalGroups.join(", ") || "none"} />
        {c.smiles ? <Row k="SMILES" v={c.smiles} /> : null}
        {c.ions ? <Row k="Ions" v={prettyEquation(c.ions)} /> : null}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
          <DifficultyBadge difficulty={c.difficulty} />
          {c.stock ? <Badge label="Stockroom" color={colors.teal} /> : null}
          {!owned ? <Badge label="Not yet discovered" color={colors.faint} /> : null}
        </View>
        {c.note ? <Body style={{ marginTop: 8, fontSize: 14 }}>{c.note}</Body> : null}
      </GlassCard>

      {owned && next.length > 0 ? (
        <Button label="Experiment with this compound" icon="flask" onPress={() => router.push({ pathname: "/experiment", params: { substrate: c.id } })} />
      ) : null}

      {made.length > 0 ? (
        <>
          <SectionTitle>How you made it</SectionTitle>
          {made.map((r) => (
            <Muted key={r.id}>• {REACTION_TYPE_LABELS[r.reactionType]} from {r.reactants.filter((x) => x !== c.id).map((x) => db.compounds.get(x)?.name).join(" + ")}</Muted>
          ))}
        </>
      ) : null}

      <SectionTitle>Optional PubChem data</SectionTitle>
      <GlassCard>
        {loading ? (
          <SkeletonRows rows={4} />
        ) : pub ? (
          <>
            <Row k="PubChem formula" v={prettyFormula(pub.formula)} />
            <Row k="Molecular weight" v={`${pub.molecularWeight} g/mol`} />
            {pub.iupacName ? <Row k="IUPAC name" v={pub.iupacName} /> : null}
            {pub.inchiKey ? <Row k="InChIKey" v={pub.inchiKey} /> : null}
          </>
        ) : (
          <Muted>Not loaded. This is optional; the game never needs the internet.</Muted>
        )}
        {pubMsg ? <Text style={{ color: pubMsg.startsWith("Warning") ? colors.amber : colors.muted, marginTop: 6 }}>{pubMsg}</Text> : null}
        <View style={{ marginTop: 8 }}>
          <Button label={loading ? "Loading…" : pub ? "Refresh from PubChem" : pubMsg ? "Try again" : "Look up on PubChem"} kind="secondary" icon="cloud-download-outline" loading={loading} onPress={() => fetchPub(!!pub)} />
        </View>
      </GlassCard>
    </Screen>
  );
}
