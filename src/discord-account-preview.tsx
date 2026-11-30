import React from "react";
import { Text, View } from "react-native";
import { useStore } from "./store";
import { colors, styles } from "./ui";
export function DiscordAccountPreview({ name }: { name: string }) {
  const { demo } = useStore();
  if (!demo) return null;
  const handle = name === "Raina" ? "rainaryu" : name.toLowerCase().replace(/\s+/g, "");
  return <View style={[styles.card, { gap: 8 }]} accessibilityLabel={`Discord @${handle}, connected prototype`}>
    <View style={styles.spread}><Text style={styles.label}>Discord</Text><Text style={[styles.link, { color: colors.green }]}>Connected</Text></View>
    <Text style={styles.text}>@{handle}</Text>
    <Text style={styles.muted}>Prototype</Text>
  </View>;
}
