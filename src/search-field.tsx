import React from "react";
import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { DesignIcon } from "./figma-screens";
import { colors } from "./ui";
// Figma 438:7969: 8px horizontal / 4px vertical padding, 16px icon, 8px gap.
// Keep this separate from Field so the general 48px input minimum never enlarges search.
export function SearchField(props: TextInputProps) {
  return <View style={s.container}>
    <DesignIcon name="search" size={16} />
    <TextInput placeholder="Search" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="search" {...props} style={[s.input, props.style]} />
  </View>;
}
const s = StyleSheet.create({
  container: { height: 27, flexShrink: 0, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.field, flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, minWidth: 0, height: 19, minHeight: 0, paddingHorizontal: 0, paddingVertical: 0, margin: 0, borderWidth: 0, backgroundColor: "transparent", color: colors.text, fontFamily: "Pretendard-SemiBold", fontSize: 16, lineHeight: 19, includeFontPadding: false, textAlignVertical: "center" },
});
