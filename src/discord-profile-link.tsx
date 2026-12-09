import React, { useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { normalizeDiscordLink } from "./discord-link";
import { useStore } from "./store";
import { ErrorText, colors } from "./ui";
const discordIcon = Asset.fromModule(require("../assets/discord.svg")).uri;
export function DiscordProfileLink({ link, name, compact = false }: { link?: string; name: string; compact?: boolean }) {
  const { demo } = useStore();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const handle = name === "Raina" ? "rainaryu" : name.toLowerCase().replace(/\s+/g, "");
  const connected = demo || !!link;
  const action = link ? "Open channel" : "Open Discord";
  async function open() {
    if (busy) return;
    setBusy(true); setError("");
    try { await Linking.openURL(normalizeDiscordLink(link) || "https://discord.com/app"); }
    catch { setError("Couldn’t open Discord. Please try again."); }
    finally { setBusy(false); }
  }
  if (compact) return <View style={{ alignItems: "center", gap: 4 }}>
    <Pressable accessibilityRole="link" accessibilityLabel={`Open ${name}’s Discord`} accessibilityHint={link ? "Opens the linked Discord destination." : "Opens Discord."} disabled={busy} onPress={() => void open()} style={({ pressed }) => [s.pill, pressed && { opacity: .7 }]}>
      <Text style={s.pillText}>Discord</Text>{busy ? <ActivityIndicator size="small" color="white" /> : <Text accessible={false} style={s.pillArrow}>↗</Text>}
    </Pressable>
    {!!error && <ErrorText message={error} />}
  </View>;
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="link" accessibilityLabel={`${action}${demo ? ` as @${handle}, prototype` : ""}`} accessibilityHint={link ? "Opens this channel in Discord." : "Opens Discord. No channel link has been added yet."} accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void open()} style={({ pressed }) => [s.card, pressed && s.pressed]}>
      <View style={s.identity}>
        <View style={s.logo}><SvgUri uri={discordIcon} width={28} height={23} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={s.heading}><Text style={s.title}>Discord</Text>{demo && <Text style={s.preview}>Preview</Text>}</View>
          <Text numberOfLines={1} style={s.handle}>{demo ? `@${handle}` : link ? "Your Discord channel" : "Chat and play together"}</Text>
        </View>
      </View>
      <View style={s.footer}>
        <View style={s.status}><View style={[s.dot, !connected && { backgroundColor: colors.muted }]} /><Text style={s.statusText}>{demo ? "Connected" : link ? "Channel linked" : "Not connected"}</Text></View>
        <View style={s.action}>{busy ? <ActivityIndicator size="small" color="#c6caff" /> : <><Text style={s.actionText}>{action}</Text><Text accessible={false} style={s.arrow}>↗</Text></>}</View>
      </View>
    </Pressable>
    <ErrorText message={error} />
  </View>;
}
const s = StyleSheet.create({
  pill: { minHeight: 32, borderWidth: 1, borderColor: "white", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pillText: { color: "white", fontSize: 12, lineHeight: 14, fontFamily: "Pretendard-SemiBold" },
  pillArrow: { color: "white", fontSize: 16, lineHeight: 16 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: "#454558", borderRadius: 16, padding: 16, gap: 16 },
  pressed: { backgroundColor: "#393947", borderColor: "#858cff", opacity: .92 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#5865f2", alignItems: "center", justifyContent: "center" },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { color: colors.text, fontSize: 16, lineHeight: 20, fontFamily: "Pretendard-Bold" },
  preview: { color: "#b8bac8", fontSize: 10, fontFamily: "Pretendard-Medium", backgroundColor: "#41414f", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  handle: { color: "#bfc0cc", fontSize: 14, lineHeight: 20, fontFamily: "Pretendard-Regular" },
  footer: { borderTopWidth: 1, borderTopColor: "#454550", paddingTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#85e4a7" },
  statusText: { color: "#c5c6d0", fontSize: 12, lineHeight: 16, fontFamily: "Pretendard-Medium" },
  action: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 24 },
  actionText: { color: "#c6caff", fontSize: 12, lineHeight: 16, fontFamily: "Pretendard-SemiBold" },
  arrow: { color: "#c6caff", fontSize: 18, lineHeight: 24 },
});
