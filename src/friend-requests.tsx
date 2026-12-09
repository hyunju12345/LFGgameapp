import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SvgUri } from "react-native-svg";
import { Asset } from "expo-asset";
import { router } from "expo-router";
import { useStore } from "./store";
import { resolvePreviewFriend } from "./preview-friends";
import { requestStyles as s } from "./join-requests";
import { Avatar, ErrorText, colors, styles } from "./ui";
export function FriendRequests() {
  const { data, demo, request, refresh } = useStore();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(""); const [error, setError] = useState("");
  const incoming = data.users.filter(player => player.friendStatus === "pending" && player.incoming);
  if (!incoming.length) return null;
  async function review(id: string, accept: boolean) {
    setBusy(id); setError("");
    try { if (demo) await resolvePreviewFriend(id, accept); else { await request(accept ? "/friends" : "/friends/reject", "POST", { userId: id }); await refresh(); } }
    catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  }
  return <View style={s.card}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Friends request, ${incoming.length} pending`} accessibilityState={{ expanded }} onPress={() => { setExpanded(!expanded); setError(""); }} style={styles.spread}>
      <View style={[styles.row, { gap: 8 }]}><Text style={s.title}>Friends request</Text><Text style={[s.title, { color: colors.brand }]}>{incoming.length}</Text></View>
      <SvgUri uri={Asset.fromModule(require("../assets/figma/join-requests/chevron.svg")).uri} width={24} height={24} style={{ transform: [{ rotate: expanded ? "-90deg" : "90deg" }] }} />
    </Pressable>
    {expanded && incoming.map(player => <View key={player.id} style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${player.name} profile`} onPress={() => router.push({ pathname: "/friends/[id]", params: { id: player.id, fromInvite: "1" } })}><Avatar name={player.name} size={40} /></Pressable>
      <Text numberOfLines={1} style={[s.title, { flex: 1 }]}>{player.name}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Reject ${player.name} friend request`} disabled={!!busy} onPress={() => void review(player.id, false)} style={[s.action, { backgroundColor: "#e7e7e7" }]}><Text style={[s.actionText, { color: "#666" }]}>Reject</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Accept ${player.name} friend request`} disabled={!!busy} onPress={() => void review(player.id, true)} style={s.action}>{busy === player.id ? <ActivityIndicator color="white" /> : <Text style={s.actionText}>Accept</Text>}</Pressable>
      </View>
    </View>)}
    {!!error && <ErrorText message={error} />}
  </View>;
}
