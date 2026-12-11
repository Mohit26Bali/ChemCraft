// Screen 2: main menu.
import { router } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import { actions, useGame } from "../game/store";
import { levelFromXp, xpForLevel } from "../game/state";
import { Button, GlassCard, Muted, ProgressBar, Screen } from "../ui/components";
import { colors, difficultyColor, difficultyLabel } from "../ui/theme";
import { Logo } from "./index";

export default function Menu() {
  const g = useGame();
  const level = levelFromXp(g.xp);
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return (
    <Screen>
      <View style={{ alignItems: "center", marginTop: 8 }}>
        <Logo size={96} />
        <Text style={{ color: colors.text, fontSize: 30, fontWeight: "900", marginTop: 8 }}>ChemCraft</Text>
        <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: "800", letterSpacing: 4 }}>THE REACTION LAB</Text>
      </View>

      <GlassCard accent={difficultyColor[g.difficulty]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>Researcher level {level}</Text>
          <Text style={{ color: colors.amber, fontWeight: "700" }}>⚗ {g.credits} credits</Text>
        </View>
        <View style={{ marginVertical: 8 }}>
          <ProgressBar value={(g.xp - cur) / (next - cur)} />
        </View>
        <Muted>
          {g.xp} XP · {next - g.xp} to level {level + 1} · {difficultyLabel[g.difficulty]}
        </Muted>
      </GlassCard>

      <View style={{ gap: 10 }}>
        <Button
          label={g.onboarded ? "Enter the laboratory" : "Start your first experiment"}
          icon="flask"
          onPress={() => {
            if (!g.onboarded) router.push("/difficulty");
            else router.replace("/(tabs)/lab");
          }}
        />
        <Button label="Choose difficulty" icon="speedometer-outline" kind="secondary" onPress={() => router.push("/difficulty")} />
        <Button label="Progress dashboard" icon="stats-chart-outline" kind="secondary" onPress={() => router.push("/progress")} />
        <Button label="Settings" icon="settings-outline" kind="secondary" onPress={() => router.push("/settings")} />
      </View>
      <Muted style={{ textAlign: "center", marginTop: 8 }}>Works fully offline · progress saved on this device</Muted>
    </Screen>
  );
}
