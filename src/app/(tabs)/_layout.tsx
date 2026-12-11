import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../ui/theme";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const icon = (name: React.ComponentProps<typeof Ionicons>["name"]) => ({ color, size }: { color: any; size: number }) => <Ionicons name={name} size={size} color={color} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.cyan,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "700" },
        tabBarStyle: {
          backgroundColor: "#0A1226",
          borderTopColor: colors.border,
          height: 66 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, Platform.OS === "android" ? 8 : 4),
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen name="lab" options={{ title: "Lab", tabBarIcon: icon("flask") }} />
      <Tabs.Screen name="reactions" options={{ title: "Reactions", tabBarIcon: icon("git-network") }} />
      <Tabs.Screen name="atlas" options={{ title: "Atlas", tabBarIcon: icon("library") }} />
      <Tabs.Screen name="missions" options={{ title: "Missions", tabBarIcon: icon("trophy") }} />
    </Tabs>
  );
}
