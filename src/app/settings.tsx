// Screen 16: settings, data info and reset.
import { router } from "expo-router";
import React from "react";
import { Alert, Switch, Text, View } from "react-native";
import { db } from "../engine/db";
import { actions, useGame } from "../game/store";
import { Body, Button, Chip, GlassCard, Muted, Screen, SectionTitle } from "../ui/components";
import { colors, difficultyColor } from "../ui/theme";

function Toggle({ label, text, value, onChange }: { label: string; text: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{label}</Text>
        <Muted style={{ fontSize: 13 }}>{text}</Muted>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.cyan, false: colors.faint }} accessibilityLabel={label} />
    </View>
  );
}

export default function Settings() {
  const g = useGame();
  const errors = db.issues.filter((i) => i.level === "error").length;
  const warnings = db.issues.filter((i) => i.level === "warning").length;
  const confirmReset = () =>
    Alert.alert("Reset all progress?", "This erases XP, credits, discoveries, missions and settings on this device. It cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Erase everything",
        style: "destructive",
        onPress: async () => {
          await actions.resetProgress();
          router.replace("/menu");
        },
      },
    ]);
  return (
    <Screen title="Settings" back>
      <SectionTitle>Difficulty</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["beginner", "intermediate", "advanced"] as const).map((d) => (
          <Chip key={d} label={d[0].toUpperCase() + d.slice(1)} selected={g.difficulty === d} color={difficultyColor[d]} onPress={() => { actions.setDifficulty(d); actions.refreshMissions(); }} />
        ))}
      </View>
      <Muted>Progress is kept when you change difficulty. Missions above your level stay locked.</Muted>

      <SectionTitle>Preferences</SectionTitle>
      <GlassCard>
        <Toggle label="Haptic feedback" text="Short vibrations on success and errors." value={g.settings.haptics} onChange={(v) => actions.updateSettings({ haptics: v })} />
        <Toggle label="Show undiscovered names" text="Reveal compound names in the reaction network." value={g.settings.showLockedNames} onChange={(v) => actions.updateSettings({ showLockedNames: v })} />
        <Toggle label="Always show oxidation states" text="Otherwise only from Intermediate up." value={g.settings.oxidationStates === "always"} onChange={(v) => actions.updateSettings({ oxidationStates: v ? "always" : "auto" })} />
      </GlassCard>

      <SectionTitle>Laboratory database</SectionTitle>
      <GlassCard>
        <Body style={{ fontSize: 14 }}>
          {db.raw.compounds.length} compounds · {db.playable.length} verified reactions · {db.missions.length} missions
        </Body>
        <Muted>Validation: {errors} errors, {warnings} warnings. {db.excluded.length} reactions excluded from play.</Muted>
        <Muted>All reactions are hand-curated and checked for atom and charge balance. Nothing is fetched at play time. Optional PubChem lookups only add compound properties.</Muted>
      </GlassCard>

      {__DEV__ ? (
        <>
          <SectionTitle>Testing (development only)</SectionTitle>
          <Button label="Unlock every compound" kind="secondary" icon="key-outline" onPress={() => { actions.unlockAll(db.raw.compounds.filter((c) => !c.stock).map((c) => c.id)); Alert.alert("Unlocked", "Every compound is now in your inventory."); }} />
        </>
      ) : null}

      <SectionTitle>Danger zone</SectionTitle>
      <Button label="Reset all progress" kind="danger" icon="trash-outline" onPress={confirmReset} />
    </Screen>
  );
}
