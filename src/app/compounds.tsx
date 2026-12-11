// Screen 8: compound selection (pick the starting compound).
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db, FAMILY_LABELS, FAMILY_ORDER } from "../engine/db";
import { engine } from "../engine/engine";
import { inventory } from "../game/state";
import { useGame } from "../game/store";
import { Badge, EmptyState, GlassCard, Muted, Screen, SectionTitle } from "../ui/components";
import { CompoundVisual, Formula } from "../ui/CompoundVisual";
import { colors, familyColor } from "../ui/theme";

export default function Compounds() {
  const g = useGame();
  const [q, setQ] = useState("");
  const inv = useMemo(() => inventory(g), [g]);
  const query = q.trim().toLowerCase();
  const list = db.raw.compounds.filter((c) => inv.has(c.id) && (!query || c.name.toLowerCase().includes(query) || c.formula.toLowerCase().includes(query) || c.functionalGroups.some((f) => f.toLowerCase().includes(query))));
  return (
    <Screen title="Choose a starting compound" subtitle="Tap a card to experiment, or ⓘ for details" back>
      <View style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
        <TextInput value={q} onChangeText={setQ} placeholder="Search compounds" placeholderTextColor={colors.faint} autoCorrect={false} autoCapitalize="none" style={{ color: colors.text, fontSize: 15, minHeight: 48 }} accessibilityLabel="Search compounds" />
      </View>
      {list.length === 0 ? <EmptyState title="No compounds match" /> : null}
      {FAMILY_ORDER.map((f) => {
        const items = list.filter((c) => c.family === f);
        if (!items.length) return null;
        return (
          <View key={f} style={{ gap: 10 }}>
            <SectionTitle>{FAMILY_LABELS[f]}</SectionTitle>
            {items.map((c) => {
              const n = engine.reactionsForSubstrate(c.id, g.difficulty).length;
              return (
                <View key={c.id}>
                <GlassCard accent={familyColor[f]} onPress={() => router.push({ pathname: "/experiment", params: { substrate: c.id } })}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <CompoundVisual compound={c} width={96} height={60} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>{c.name}</Text>
                      <Formula compound={c} size={13} />
                      <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                        <Badge label={n > 0 ? "Ready to react" : "Product only"} color={n > 0 ? colors.green : colors.faint} />
                      </View>
                    </View>
                  </View>
                </GlassCard>
                <Pressable accessibilityRole="button" accessibilityLabel={`Details of ${c.name}`} onPress={() => router.push(`/compound/${c.id}`)} style={{ position: "absolute", top: 4, right: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="information-circle-outline" size={24} color={colors.muted} />
                </Pressable>
                </View>
              );
            })}
          </View>
        );
      })}
      <Muted>Compounds you make in the lab are added here automatically.</Muted>
    </Screen>
  );
}
