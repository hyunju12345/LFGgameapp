import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Player } from "../data";
import { useStore } from "../store";
import { PreviewStatusBar } from "../figma-screens";
import { useRecommendations } from "../use-recommendations";
import { InvitePlayerRow } from "../invite-picker";
import { addDraftInvitee, removeDraftInvitee, useDraftInvitees } from "../party-invite-draft";
import { eligibleInvitePlayers, parseExcludedPlayers } from "../invite-candidates";
import { Avatar, Empty, colors, styles } from "../ui";
const back = Asset.fromModule(require("../../assets/figma/unified-invite/back.svg")).uri;
const addFriend = Asset.fromModule(require("../../assets/figma/unified-invite/add-friend.svg")).uri;
const friendPhotos: Record<string, React.ComponentProps<typeof Avatar>["source"]> = {
  May: require("../../assets/figma/unified-invite/may.png"), Jessica: require("../../assets/figma/unified-invite/jessica.png"), Lemon: require("../../assets/figma/unified-invite/lemon.png"),
};
export default function Players() {
  const { game: selectedGame, draft = "", limit = "4", excluded, fromHome } = useLocalSearchParams<{ game?: string; draft?: string; limit?: string; excluded?: string; fromHome?: string }>();
  const { data, demo } = useStore();
  const suggestions = useRecommendations(selectedGame || undefined);
  const hasGame = !draft || !!selectedGame;
  const invited = useDraftInvitees(draft);
  const capacity = Number.isFinite(Number(limit)) ? Math.max(0, Math.min(10, Number(limit))) : 0;
  const blocked = parseExcludedPlayers(excluded);
  const friends = eligibleInvitePlayers(data.users, data.user.id, blocked).filter(player => player.friendStatus === "accepted" && player.online);
  const candidates = hasGame ? suggestions.players : data.users.map(player => ({ ...player, match: undefined, compatibility: undefined, reason: player.style }));
  const players = eligibleInvitePlayers(candidates, data.user.id, blocked).filter(player => player.friendStatus !== "accepted");
  const isSelected = (player: Player) => invited.some(item => item.id === player.id);
  function toggle(player: Player) {
    if (!draft) { router.push({ pathname: "/create-party", params: { game: hasGame ? suggestions.game : "", invitee: player.id, ...(fromHome ? { fromHome: "1" } : {}) } }); return; }
    if (isSelected(player)) removeDraftInvitee(draft, player.id);
    else addDraftInvitee(draft, player, capacity);
  }
  function profile(player: Player) {
    router.push({ pathname: "/friends/[id]", params: { id: player.id, ...(hasGame ? { game: suggestions.game } : {}), fromInvite: "1", ...(fromHome ? { fromHome: "1" } : {}) } });
  }
  return <SafeAreaView edges={["top", "bottom"]} style={styles.page}>
    <PreviewStatusBar />
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => fromHome ? router.replace("/") : router.canGoBack() ? router.back() : router.replace("/games")}><View style={{ transform: [{ rotate: "180deg" }] }}><SvgUri uri={back} width={36} height={36} /></View></Pressable><Text style={[styles.title, { flex: 1 }]}>Recommended teammates</Text></View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View style={s.section}>
        <View style={[styles.row, styles.cardTextInset, { gap: 4 }]}><Text style={s.sectionTitle}>Online Friends</Text><Text style={[s.sectionTitle, { color: colors.muted }]}>{friends.length}</Text></View>
        {!friends.length ? <Empty title="No online friends" detail="Your available online friends will appear here." /> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.friends}>
          {friends.map(player => { const selected = isSelected(player); const disabled = !!draft && !selected && invited.length >= capacity; return <View key={player.id} style={s.friend}>
            <View style={{ width: 52, height: 52 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${player.name} profile`} onPress={() => profile(player)}><Avatar name={player.name} size={48} source={demo ? friendPhotos[player.name] : undefined} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${selected ? "Remove" : "Invite"} ${player.name}`} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => toggle(player)} hitSlop={8} style={[s.friendAdd, disabled && { opacity: .4 }]}>
                {selected ? <View style={s.selectedFriend}><Text style={s.check}>✓</Text></View> : <SvgUri uri={addFriend} width={24} height={24} />}
              </Pressable>
            </View><Text style={s.friendName}>{player.name}</Text>
          </View>; })}
        </ScrollView>}
      </View>
      <View style={s.section}>
        <Text style={[s.sectionTitle, styles.cardTextInset]}>Find Similar Players</Text>
        {!!draft && invited.length >= capacity && <Text accessibilityLiveRegion="polite" style={[styles.muted, styles.cardTextInset]}>All spots are selected. Remove a selection to invite someone else.</Text>}
        {!players.length && <Empty title="No teammates yet" detail={hasGame ? "Players who choose this game will appear here." : "Recommended players will appear here."} />}
        <View style={{ gap: 24 }}>{players.map(player => <InvitePlayerRow key={player.id} player={player} selected={isSelected(player)} disabled={!!draft && !isSelected(player) && invited.length >= capacity} onAdd={() => toggle(player)} onRemove={draft ? () => removeDraftInvitee(draft, player.id) : undefined} onProfile={() => profile(player)} />)}</View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingTop: 24.8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.card, flexDirection: "row", alignItems: "center", gap: 4 },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 32 },
  section: { gap: 24 }, sectionTitle: { color: colors.text, fontFamily: "Pretendard-Bold", fontSize: 16, lineHeight: 19 },
  friends: { gap: 16, paddingRight: 8 }, friend: { alignItems: "center", gap: 8, minWidth: 52 },
  friendName: { color: colors.text, fontFamily: "Pretendard-SemiBold", fontSize: 16, lineHeight: 19 },
  friendAdd: { position: "absolute", left: 28, top: 28, width: 24, height: 24, borderRadius: 12 },
  selectedFriend: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand },
  check: { color: colors.bg, fontSize: 16, fontFamily: "Pretendard-Bold" },
});
