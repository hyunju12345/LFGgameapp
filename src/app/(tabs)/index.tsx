import { friendPartyFor } from "../../friend-party";
import { useRecommendations } from "../../use-recommendations";
import React, { useState } from "react";
import { ActivityIndicator, Image, ImageSourcePropType, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { Avatar, Empty, ErrorText, Icon, colors, styles } from "../../ui";
import { PreviewStatusBar } from "../../figma-screens";
import { useStore } from "../../store";
import { usePreviewParties } from "../../party-preview";
import { ActivePartyCard } from "../../active-party-card";
import { useGameLibrary } from "../../game-library";
import { useNotifications } from "../../notifications";
import { gameById } from "../../data";

// Re-enable this section when game discovery returns to the home screen.
const SHOW_HOME_GAMES = false;

const homePhotos: Record<string, ImageSourcePropType> = {
  May: require("../../../assets/figma/8177c.png"), Jessica: require("../../../assets/figma/548c0.png"),
  Lemon: require("../../../assets/figma/0013e.png"), Alex: require("../../../assets/figma/47017.png"),
  Hailey: require("../../../assets/figma/99fd1.png"), Eric: require("../../../assets/figma/153be.png"),
  Phill: require("../../../assets/figma/2be18.png"), Luke: require("../../../assets/figma/f17e2.png"),
};
const divider = require("../../../assets/figma/99ebb.svg");
const next = require("../../../assets/figma/ba678.svg");
const dot = require("../../../assets/figma/bc2ed.svg");
const online = require("../../../assets/figma/37861.svg");
function SectionHeading({ title, count, onPress }: { title: string; count?: number; onPress: () => void }) {
  return <View style={[styles.spread, { paddingHorizontal: 4 }]}>
    <View style={[styles.row, { gap: 4 }]}><Text style={home.heading}>{title}</Text>
      {count !== undefined && <Text style={[home.heading, { color: colors.muted }]}>{count}</Text>}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={`View all ${title}`} onPress={onPress} style={[styles.row, { gap: 0 }]}>
      <Text style={home.link}>View all</Text><SvgUri uri={Asset.fromModule(next).uri} width={12} height={12} />
    </Pressable>
  </View>;
}
export default function Home() {
  const { data, demo, loading, error, refresh, request } = useStore();
  const { games } = useGameLibrary();
  const previewParties = usePreviewParties();
  const { notifications } = useNotifications();
  const [pending, setPending] = useState("");
  const [addError, setAddError] = useState("");
  const friends = data.users.filter(p => p.friendStatus === "accepted" && p.online);
  const availableParties = demo ? previewParties : data.parties;
  const cards = friends.map(friend => ({ friend, party: friendPartyFor(availableParties, friend.id) })).filter(item => item.party !== undefined);
  const suggestions = useRecommendations();
  const recommended = suggestions.players.filter(p => p.friendStatus !== "accepted").slice(0, 5);
  const mine = data.parties.filter(p => p.members.some(m => m.id === data.user.id));
  async function add(id: string) {
    if (demo) { router.push("/auth"); return; }
    setPending(id); setAddError("");
    try { await request("/friends", "POST", { userId: id }); await refresh(); }
    catch (e) { setAddError((e as Error).message); }
    finally { setPending(""); }
  }
  return <SafeAreaView edges={["top"]} style={styles.page}>
    <PreviewStatusBar />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={home.content}>
      <View style={home.header}>
        <View style={[styles.spread, { width: "100%" }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={() => router.push("/profile")} style={[styles.row, { flex: 1, gap: 16 }]}>
            <Avatar name={data.user.name} size={56} />
            <View style={{ flex: 1 }}><Text style={styles.title}>Hello, {data.user.name}</Text>
              <Text style={[styles.muted, { color: "#b7b7b7", lineHeight: 17 }]}>Who are you playing with today?</Text></View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${notifications.length} pending`} onPress={() => router.push("/notifications")} style={home.bell}>
            <Icon name="bell" size={24.44} height={26.07} />
            {notifications.length > 0 && <View style={home.notificationBadge}><Text style={home.notificationCount}>{notifications.length > 9 ? "9+" : notifications.length}</Text></View>}
          </Pressable>
        </View>
        <View style={home.divider}><SvgUri uri={Asset.fromModule(divider).uri} width={1} height={370} style={{ position: "absolute", left: 184.5, top: -185, transform: [{ rotate: "90deg" }] }} /></View>
      </View>
      <View style={home.main}>
        <ActivePartyCard party={demo ? previewParties.find(p => p.active && p.members.some(member => member.id === data.user.id)) : mine.find(p => p.id === data.currentPartyId) || mine[0]} demo={demo} fromHome />
        {loading && <ActivityIndicator color={colors.brand} />}
        {Boolean(error) && <Pressable onPress={() => void refresh()}><ErrorText message={error + " Tap to retry."} /></Pressable>}
        <View style={home.section}>
          <SectionHeading title="Join friend’s game" count={cards.length} onPress={() => router.push("/friends")} />
          {!cards.length ? <Empty title="Your squad starts here" detail="Find players and add friends to see who’s online." /> :
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {cards.map(({ friend, party }, index) => {
                return <Pressable key={`${friend.id}-${index}`} accessibilityRole="button" accessibilityLabel={`View party: ${friend.name}`}
                  onPress={() => party && router.push(`/connect-discord?id=${encodeURIComponent(party.id)}&fromHome=1`)} style={home.friendCard}>
                  <Avatar name={friend.name} source={homePhotos[friend.name]} size={32} />
                  <View style={{ alignItems: "center", gap: 4, alignSelf: "stretch", minWidth: 0 }}>
                    <View style={[styles.row, { gap: 4 }]}><Text numberOfLines={1} ellipsizeMode="tail" style={[home.heading, { flexShrink: 1 }]}>{friend.name}</Text><SvgUri uri={Asset.fromModule(dot).uri} width={6} height={6} /></View>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={home.gameCaption}>{gameById(party?.game || friend.game).name}</Text>
                    <Text style={[home.friendStatus, { color: colors.brand }]}>View party ›</Text>
                  </View>
                </Pressable>;
              })}
            </ScrollView>}
        </View>
        <View style={home.section}>
          <View style={{ gap: 8 }}>
          <SectionHeading title="Suggestion" onPress={() => router.push({ pathname: "/players", params: { game: suggestions.game, fromHome: "1" } })} />
          <Text style={[styles.muted, styles.cardTextInset]}>{gameById(suggestions.game).name}{suggestions.positions.length ? ` · You: ${suggestions.positions.join(" / ")}` : ""}{demo ? " · Preview matches" : ""}</Text>
          </View>
          {!recommended.length && <Empty title="No matches for this game yet" detail="Players who share this game will appear here." />}
          {!!addError && <ErrorText message={addError} />}
          <View style={{ gap: 12 }}>
            {recommended.map(p => <View key={p.id} style={home.recommendation}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${p.name} profile`} onPress={() => router.push(`/friends/${p.id}?fromHome=1`)} style={[styles.row, { flex: 1, gap: 12 }]}>
                <View style={{ width: 32, height: 32 }}><Avatar name={p.name} source={homePhotos[p.name]} size={32} />
                  {p.online && <View style={home.online}><SvgUri uri={Asset.fromModule(online).uri} width={9.333} height={9.333} /></View>}</View>
                <View style={{ flex: 1, gap: 4 }}><View style={[styles.row, { gap: 12 }]}>
                  <Text style={home.heading}>{p.name}</Text>{p.match !== undefined && <Text style={home.match}>{p.match}% match</Text>}</View>
                  <Text numberOfLines={1} style={home.reason}>{p.reason || gameById(p.game).name}</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} onPress={() => void add(p.id)}
                disabled={!!pending || (p.friendStatus === "pending" && !p.incoming)} style={home.add}>
                <Text style={home.addText}>{pending === p.id ? "…" : p.friendStatus === "pending" ? p.incoming ? "Accept" : "Requested" : "add"}</Text>
              </Pressable>
            </View>)}
          </View>
        </View>
        {SHOW_HOME_GAMES && <View style={home.section}>
          <SectionHeading title="Pick a game to play" onPress={() => router.push("/games")} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            {games.map((game, index) => {
              const count = friends.filter(p => p.game === game.id).length;
              return <Pressable accessibilityRole="button" accessibilityLabel={`Play ${game.name}`} key={`${game.id}-${index}`} style={{ width: 112, gap: 4 }}
                onPress={() => router.push({ pathname: "/create-party", params: { game: game.id } })}>
                <View style={home.gameImage}><Image source={game.image} style={{ width: 112, height: 112 }} resizeMode="cover" />
                  <LinearGradient colors={["rgba(102,102,102,0)", "rgba(0,0,0,0.5)"]} style={StyleSheet.absoluteFill} /></View>
                <Text numberOfLines={1} style={home.gameName}>{game.id === "overwatch" ? "OVERWATCH" : game.name}</Text>
                <Text style={home.playing}>{count} {count === 1 ? "friend" : "friends"} playing</Text>
              </Pressable>;
            })}
          </ScrollView>
        </View>}
        {!demo && mine.length > 0 && <View style={home.section}>
          <SectionHeading title="Your parties" onPress={() => router.push("/games")} />
          {mine.map(p => <Pressable key={p.id} style={styles.card} onPress={() => router.push(`/party/${p.id}?fromHome=1`)}><Text style={styles.label}>{p.name}</Text><Text style={styles.muted}>{gameById(p.game).name} · {p.members.length}/{p.capacity}</Text></Pressable>)}
        </View>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}
const home = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 32, gap: 20 },
  header: { paddingHorizontal: 20, gap: 16, alignItems: "center" },
  notificationBadge: { position: "absolute", right: 0, top: 0, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, borderColor: colors.bg, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  notificationCount: { color: colors.bg, fontSize: 10, fontFamily: "Pretendard-Bold" },
  bell: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  divider: { height: 0, width: 370, alignSelf: "center" },
  main: { paddingHorizontal: 20, gap: 24 },
  section: { gap: 16 },
  heading: { fontFamily: "Pretendard-SemiBold", color: "white", fontSize: 16, lineHeight: 19 },
  link: { fontFamily: "Pretendard-SemiBold", color: colors.brand, fontSize: 12, lineHeight: 14 },
  friendCard: { width: 104, height: 112, padding: 12, overflow: "hidden", borderRadius: 8, backgroundColor: colors.card, gap: 8, justifyContent: "center", alignItems: "center" },
  gameCaption: { width: "100%", minWidth: 0, textAlign: "center", fontFamily: "Pretendard-Medium", color: "white", fontSize: 8, lineHeight: 10 },
  friendStatus: { fontFamily: "Pretendard-Light", color: colors.muted, fontSize: 8, lineHeight: 10 },
  gameImage: { width: 112, height: 112, borderRadius: 8, overflow: "hidden" },
  gameName: { fontFamily: "Pretendard-SemiBold", color: "white", fontSize: 12, lineHeight: 14 },
  playing: { fontFamily: "Pretendard-Medium", color: colors.muted, fontSize: 8, lineHeight: 10 },
  recommendation: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, padding: 12, minHeight: 61, borderRadius: 12, backgroundColor: colors.card },
  online: { position: "absolute", left: 23.333, top: 23.333 },
  match: { fontFamily: "Pretendard-Bold", color: colors.brand, fontSize: 12, lineHeight: 14 },
  reason: { fontFamily: "Pretendard-Medium", color: "#959595", fontSize: 12, lineHeight: 14 },
  add: { backgroundColor: colors.brand, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  addText: { fontFamily: "Pretendard-Bold", color: "white", fontSize: 12, lineHeight: 14 },
});
