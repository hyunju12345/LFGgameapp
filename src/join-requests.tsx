import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { useStore } from "./store";
import { savePreviewParty, usePreviewParties } from "./party-preview";
import { Avatar, ErrorText, colors, styles } from "./ui";
import type { Party, Player } from "./data";
const photos: Record<string, number> = { mario: require("../assets/figma/join-requests/mario.png"), jinwoo: require("../assets/figma/join-requests/jinwoo.png") };
export function useJoinRequests() {
  const { data, demo, request, refresh } = useStore();
  const previews = usePreviewParties();
  const parties = demo ? previews : data.parties;
  const pending = parties.filter(party => party.owner === data.user.id).flatMap(party => (party.joinRequests || []).map(player => ({ party, player })));
  async function review(party: Party, player: Player, accept: boolean) {
    if (party.owner !== data.user.id) throw new Error("Only the owner can review requests.");
    if (accept && party.members.length + (party.pendingInvites || 0) >= party.capacity) throw new Error("Party full. Add a spot in Edit party before accepting.");
    if (demo) await savePreviewParty({ ...party, joinRequests: (party.joinRequests || []).filter(item => item.id !== player.id), members: accept ? [...party.members, player] : party.members });
    else { await request(`/parties/${party.id}/requests`, "PATCH", { userId: player.id, action: accept ? "accept" : "reject" }); await refresh(); }
  }
  return { pending, review };
}
export function JoinRequests({ partyId, initiallyExpanded = false }: { partyId?: string; initiallyExpanded?: boolean }) {
  const { pending, review } = useJoinRequests();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const requests = pending.filter(item => !partyId || item.party.id === partyId);
  if (!requests.length) return null;
  async function act(party: Party, player: Player, accept: boolean) {
    setBusy(`${party.id}:${player.id}`); setError("");
    try { await review(party, player, accept); } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  }
  return <View style={requestStyles.card}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Request to Join, ${requests.length} pending`} accessibilityState={{ expanded }} onPress={() => { setExpanded(!expanded); setError(""); }} style={styles.spread}>
      <View style={[styles.row, { gap: 8 }]}><Text style={requestStyles.title}>Request to Join</Text><Text style={[requestStyles.title, { color: colors.brand }]}>{requests.length}</Text></View>
      <SvgUri uri={Asset.fromModule(require("../assets/figma/join-requests/chevron.svg")).uri} width={24} height={24} style={{ transform: [{ rotate: expanded ? "-90deg" : "90deg" }] }} />
    </Pressable>
    {expanded && requests.map(({ party, player }) => <View key={`${party.id}:${player.id}`} style={requestStyles.row}>
      <Avatar name={player.name} source={photos[player.id]} size={40} />
      <View style={{ flex: 1, gap: 4 }}><Text numberOfLines={1} style={requestStyles.title}>{player.name}</Text><Text numberOfLines={1} style={requestStyles.detail}>{party.name}</Text></View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Reject ${player.name} for ${party.name}`} disabled={!!busy} onPress={() => void act(party, player, false)} style={[requestStyles.action, { backgroundColor: "#e7e7e7" }]}><Text style={[requestStyles.actionText, { color: "#666" }]}>Reject</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Accept ${player.name} for ${party.name}`} disabled={!!busy} onPress={() => void act(party, player, true)} style={requestStyles.action}>{busy === `${party.id}:${player.id}` ? <ActivityIndicator color="white" /> : <Text style={requestStyles.actionText}>Accept</Text>}</Pressable>
      </View>
    </View>)}
    {!!error && <ErrorText message={error} />}
  </View>;
}
export const requestStyles = StyleSheet.create({ card: { backgroundColor: colors.card, padding: 16, borderRadius: 12, gap: 24 }, row: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }, title: { fontFamily: "Pretendard-SemiBold", fontSize: 16, lineHeight: 19, color: "white" }, detail: { fontFamily: "Pretendard-Medium", fontSize: 12, color: colors.muted }, action: { backgroundColor: colors.brand, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, minHeight: 32, justifyContent: "center" }, actionText: { fontFamily: "Pretendard-SemiBold", fontSize: 14, color: "white" } });
