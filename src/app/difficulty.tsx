// Screen 3: difficulty selection.
import { router } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import type { Difficulty } from "../data/types";
import { db, DIFFICULTY_RANK } from "../engine/db";
import { actions, useGame } from "../game/store";
import { Body, Button, GlassCard, Muted, Screen } from "../ui/components";
import { colors, difficultyColor } from "../ui/theme";

const LEVELS: { id: Difficulty; title: string; audience: string; content: string[]; mechanics: string[] }[] = [
  {
    id: "beginner",
    title: "Level 1 · Beginner",
    audience: "Learning fundamental reactions",
    content: ["Combustion, acid–base, precipitation, displacement", "Ethene addition and hydration", "Equation balancing"],
    mechanics: ["Guided reaction cards show what each compound can do", "Free lab-notebook hints", "Simplified structures and clear explanations"],
  },
  {
    id: "intermediate",
    title: "Level 2 · Intermediate",
    audience: "Organic functional groups and pathways",
    content: ["Alcohols, aldehydes, acids, esters, haloalkanes, amines", "Oxidation, reduction, substitution, elimination", "Benzene nitration"],
    mechanics: ["You choose reagents AND conditions", "Controlled vs. full oxidation: wrong conditions are rejected", "Oxidation states shown for redox reactions"],
  },
  {
    id: "advanced",
    title: "Level 3 · Advanced",
    audience: "Demanding organic and inorganic chemistry",
    content: ["Multistep synthesis and competing pathways", "Grignard reagents, aromatic substitution", "Coordination compounds, disproportionation"],
    mechanics: ["No reaction hints: you recall the chemistry", "Limiting reagent and yield calculations", "Mechanism identification, selectivity notes"],
  },
];

export default function DifficultyScreen() {
  const g = useGame();
  return (
    <Screen title="Select difficulty" subtitle="You can change this any time in Settings" back>
      {LEVELS.map((l) => {
        const count = db.playable.filter((r) => DIFFICULTY_RANK[r.difficulty] <= DIFFICULTY_RANK[l.id]).length;
        const missions = db.missions.filter((m) => DIFFICULTY_RANK[m.difficulty] <= DIFFICULTY_RANK[l.id]).length;
        const active = g.difficulty === l.id;
        return (
          <GlassCard key={l.id} accent={difficultyColor[l.id]} style={active ? { backgroundColor: difficultyColor[l.id] + "18" } : undefined}>
            <Text style={{ color: difficultyColor[l.id], fontSize: 18, fontWeight: "900" }}>
              {l.title} {active ? "  ✓ current" : ""}
            </Text>
            <Muted style={{ marginBottom: 6 }}>{l.audience}</Muted>
            <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>CHEMISTRY</Text>
            {l.content.map((c) => (
              <Body key={c} style={{ fontSize: 14 }}>• {c}</Body>
            ))}
            <Text style={{ color: colors.faint, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: 6 }}>HOW IT PLAYS</Text>
            {l.mechanics.map((c) => (
              <Body key={c} style={{ fontSize: 14 }}>• {c}</Body>
            ))}
            <Muted style={{ marginTop: 6 }}>
              {count} reactions · {missions} missions available at this level
            </Muted>
            <View style={{ marginTop: 10 }}>
              <Button
                label={active ? "Keep this level" : `Play ${l.title.split(" · ")[1]}`}
                color={difficultyColor[l.id]}
                onPress={() => {
                  actions.setDifficulty(l.id);
                  actions.setOnboarded();
                  actions.refreshMissions();
                  router.replace("/(tabs)/lab");
                }}
              />
            </View>
          </GlassCard>
        );
      })}
    </Screen>
  );
}
