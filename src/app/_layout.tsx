import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { hydrate, useHydrated } from "../game/store";
import { Body, Button, Muted } from "../ui/components";
import { LoadingScreen } from "../ui/Skeleton";
import { colors } from "../ui/theme";

void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Shown by Expo Router instead of a blank screen if a page crashes. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: "center", padding: 24, gap: 12 }}>
      <Body style={{ fontSize: 20, fontWeight: "800" }}>Something went wrong</Body>
      <Muted>Your progress is saved. Try again, or close and reopen the app.</Muted>
      <Muted style={{ fontSize: 12 }}>{error.message}</Muted>
      <Button label="Try again" icon="refresh" onPress={retry} />
    </View>
  );
}

export default function RootLayout() {
  const hydrated = useHydrated();
  useEffect(() => {
    void hydrate();
  }, []);
  useEffect(() => {
    if (hydrated) void SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);
  if (!hydrated) return <LoadingScreen />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: colors.bg } }} />
    </SafeAreaProvider>
  );
}
