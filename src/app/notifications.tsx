import { NotificationIcon } from "../notification-icon";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesignHeader, DesignIcon, PreviewStatusBar } from "../figma-screens";
import { useNotifications } from "../notifications";
import { useStore } from "../store";
import { Empty, ErrorText, colors, styles } from "../ui";
export default function Notifications() {
  const { notifications, completePreview } = useNotifications();
  const { demo, request, refresh } = useStore();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function act(item: (typeof notifications)[number]) {
    setBusy(item.id); setError("");
    try {
      if (item.kind.endsWith("accepted")) {
        if (demo) completePreview(item.id);
        else { await request(`/notifications/${item.id}`, "DELETE"); await refresh(); }
      }
      if (item.kind === "friend") router.push({ pathname: "/notification-detail", params: { id: item.id } });
      else if (item.kind === "friend-accepted") router.push(`/friends/${item.targetId}?fromHome=1`);
      else router.push({ pathname: "/connect-discord", params: { id: item.targetId, fromHome: "1", ...(item.kind === "join-request" ? { requests: "1" } : {}) } });
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  }
  return <SafeAreaView edges={["top", "bottom"]} style={styles.page}>
    <PreviewStatusBar /><DesignHeader title="Notifications" onBack={() => router.replace("/")} />
    <ScrollView contentContainerStyle={s.content}>
      {demo && <Text style={[styles.muted, styles.cardTextInset]}>Preview notifications</Text>}
      {!!error && <ErrorText message={error} />}
      {!notifications.length && <Empty title="You’re all caught up" detail="Requests and accepted invitations will appear here." />}
      {notifications.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title} disabled={!!busy} onPress={() => void act(item)} style={s.card}>
        <NotificationIcon kind={item.kind} />
        <View style={s.copy}><Text style={s.title}>{item.title}</Text><Text numberOfLines={1} style={s.detail}>{item.detail}</Text></View>
        <DesignIcon name="next" size={24} />
      </Pressable>)}
    </ScrollView>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1, gap: 4 }, title: { color: "white", fontFamily: "Pretendard-SemiBold", fontSize: 14, lineHeight: 19 },
  detail: { color: colors.muted, fontFamily: "Pretendard-Medium", fontSize: 12, lineHeight: 16 },
  action: { backgroundColor: colors.brand, borderRadius: 12, paddingHorizontal: 12, minHeight: 36, alignItems: "center", justifyContent: "center" },
  actionText: { color: "white", fontFamily: "Pretendard-SemiBold", fontSize: 12 },
});
