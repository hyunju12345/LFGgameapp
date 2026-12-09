import { resolvePreviewFriend } from "../preview-friends";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useNotifications } from "../notifications";
import { useStore } from "../store";
import { NotificationIcon } from "../notification-icon";
import { Button, Empty, ErrorText, Screen, styles } from "../ui";
export default function NotificationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notifications, completePreview } = useNotifications();
  const { demo, request, refresh } = useStore();
  const item = notifications.find(item => item.id === id);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [accepted, setAccepted] = useState(false);
  async function accept() {
    if (!item) return; setBusy(true); setError("");
    try { if (demo) { await resolvePreviewFriend(item.targetId, true); completePreview(item.id); } else { await request("/friends", "POST", { userId: item.targetId }); await refresh(); } setAccepted(true); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Screen title="Friend request" onBack={() => router.replace("/notifications")}>
    {accepted ? <><Text style={styles.title}>Friend request accepted</Text><Text style={styles.muted}>You can invite each other to a party.</Text></> : item ? <>
      <View style={[styles.row, { alignItems: "flex-start" }]}><NotificationIcon kind={item.kind} /><View style={{ flex: 1, gap: 8 }}><Text style={styles.label}>{item.title}</Text><Text style={styles.muted}>{item.detail}</Text></View></View>
      <ErrorText message={error} /><Button title="Accept friend request" busy={busy} onPress={() => void accept()} />
      <Button secondary title="View profile" onPress={() => router.push(`/friends/${item.targetId}?fromInvite=1`)} />
    </> : <Empty title="Request handled" detail="This request is no longer pending." />}
  </Screen>;
}
