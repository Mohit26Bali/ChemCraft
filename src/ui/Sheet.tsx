// Bottom sheet: one list of choices at a time, with the selection rule on top.
import React from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Muted } from "./components";
import { colors, radius, space } from "./theme";

export function Sheet({ visible, title, rule, onClose, search, children }: { visible: boolean; title: string; rule: string; onClose: () => void; search?: { value: string; onChange: (v: string) => void }; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.65)" }} />
        <View style={{ maxHeight: "82%", backgroundColor: colors.bg2, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: 1, borderColor: colors.border, padding: space.lg, paddingBottom: space.lg + insets.bottom, gap: space.md }}>
          <View>
            <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 19, fontWeight: "800" }}>{title}</Text>
            <Muted>{rule}</Muted>
          </View>
          {search ? (
            <TextInput
              value={search.value}
              onChangeText={search.onChange}
              placeholder="Search by name or formula"
              placeholderTextColor={colors.faint}
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel={`Search ${title}`}
              style={{ color: colors.text, fontSize: 15, minHeight: 46, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
            />
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.md }}>
            {children}
          </ScrollView>
          <Button label="Done" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
