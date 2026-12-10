import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Asset } from "expo-asset";
import Svg, { Circle, Path, SvgUri } from "react-native-svg";
import { useStore } from "./store";
import { savePreviewParty, usePreviewParties } from "./party-preview";
import { resolvePreviewFriend } from "./preview-friends";
import { gameById } from "./data";
import { requestStyles as s } from "./join-requests";
import { Avatar, ErrorText, colors, styles } from "./ui";

export function PendingRequests({ kind }: { kind: "party" | "friend" }) {
  const { data, demo, request, refresh } = useStore();
  const previews = usePreviewParties();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const parties = (demo ? previews : data.parties).filter(p => p.requested && !p.members.some(m => m.id === data.user.id));
  const friends = data.users.filter(p => p.friendStatus === "pending" && !p.incoming);
  const rows = kind === "party" ? parties.map(p => ({ id: p.id, name: p.name, game: p.game })) : friends;
  if (!rows.length) return null;
  async function cancel(id: string) {
    setBusy(id); setError("");
    try {
      if (demo) {
        if (kind === "friend") await resolvePreviewFriend(id, false);
        else { const party = parties.find(p => p.id === id)!; await savePreviewParty({ ...party, requested: false, joinRequests: party.joinRequests?.filter(p => p.id !== data.user.id) }); }
      } else {
        await request(kind === "party" ? `/parties/${id}/requests` : "/friends/cancel", kind === "party" ? "DELETE" : "POST", kind === "friend" ? { userId: id } : undefined);
        await refresh();
      }
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  }
  return <View style={s.card}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${kind === "party" ? "Party" : "Friend"} pending, ${rows.length} requests`} accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.spread}>
      <View style={[styles.row, { gap: 8 }]}><Svg aria-hidden width={20} height={20} viewBox="0 0 24 24" fill="none"><Circle cx={12} cy={12} r={9} stroke={colors.muted} strokeWidth={1.8} /><Path d="M12 6v6l-4 3" stroke={colors.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg><Text style={s.title}>Pending</Text><Text style={[s.title, { color: colors.muted }]}>{rows.length}</Text></View>
      <SvgUri uri={Asset.fromModule(require("../assets/figma/join-requests/chevron.svg")).uri} width={24} height={24} style={{ transform: [{ rotate: expanded ? "-90deg" : "90deg" }] }} />
    </Pressable>
    {expanded && rows.map(row => <View key={row.id} style={[s.row, { flexWrap: "nowrap" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={kind === "party" ? `Open pending party ${row.name}` : `Open ${row.name} profile`} onPress={() => router.push(kind === "party" ? { pathname: "/connect-discord", params: { id: row.id } } : { pathname: "/friends/[id]", params: { id: row.id, fromInvite: "1" } })} style={[styles.row, { flex: 1, minWidth: 0, gap: 12 }]}>
        {kind === "party" ? <Image source={gameById(row.game).image} style={{ width: 40, height: 40, borderRadius: 20 }} /> : <Avatar name={row.name} size={40} />}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}><Text numberOfLines={1} style={s.title}>{row.name}</Text>{kind === "party" && <Text numberOfLines={1} style={s.detail}>{gameById(row.game).name}</Text>}</View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Cancel ${kind === "party" ? "join" : "friend"} request for ${row.name}`} disabled={!!busy} onPress={() => void cancel(row.id)} style={[s.action, { backgroundColor: "#e7e7e7" }]}>{busy === row.id ? <ActivityIndicator color="#191919" /> : <Text style={[s.actionText, { color: "#191919" }]}>Cancel</Text>}</Pressable>
    </View>)}
    {!!error && <ErrorText message={error} />}
  </View>;
}
