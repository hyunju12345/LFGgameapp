import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Avatar, colors, styles } from "./ui";
import { DesignIcon } from "./figma-screens";
import { TeamPartyOptions } from "./team-party-options";
import { useStore } from "./store";
import { Party, gameById } from "./data";
export function ActivePartyCard({ party, demo = false, compact = false, fromHome = false }: { party?: Party; demo?: boolean; compact?: boolean; fromHome?: boolean }) {
  const { data } = useStore();
  if (!party) return null;
  const owner = party.owner === data.user.id;
  const game = gameById(party?.game || "lol");
  const isActive = party?.active ?? !compact;
  const name = party?.name || "Team Korea";
  const ownerName = [data.user, ...data.users, ...party.members].find(player => player.id === party.owner)?.name || "Player";
  return <View style={{ position: "relative" }}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${name}`}
    onPress={() => router.push({ pathname: "/connect-discord", params: { id: party?.id || "team-korea", ...(fromHome ? { fromHome: "1" } : {}) } })} style={[s.card, compact && { minHeight: 120 }]}>
    <Image source={party?.game === "mario-kart" ? require("../assets/figma/b14d6.png") : game.image} style={s.background} resizeMode="cover" />
    <LinearGradient colors={[isActive ? colors.brand : "black", "rgba(0,0,0,.3)"]} start={{ x: 0, y: .5 }} end={{ x: 1, y: .5 }} style={StyleSheet.absoluteFill} />
    <View style={{ flex: 1, gap: 16, paddingRight: owner ? 28 : 0 }}>
      <View style={{ gap: 4 }}>
        {compact ? <View style={[styles.row, { gap: 4 }]}>{isActive && <SvgUri uri={Asset.fromModule(require("../assets/figma/ddc35.svg")).uri} width={6} height={6} />}<Text style={s.name}>{name}</Text></View> : <><View style={[styles.row, { gap: 4 }]}><SvgUri uri={Asset.fromModule(require("../assets/figma/ddc35.svg")).uri} width={6} height={6} /><Text style={s.live}>Live</Text></View><Text style={s.name}>{name}</Text></>}
        <View style={{ gap: 4, opacity: .8 }}><Text style={s.subtitle}>{party && party.owner !== "preview" && demo ? `${ownerName}’s party` : "Your party"} • {game.name}</Text><Text style={s.caption}>{`${party.members.length}/${party.capacity} players${party.invited ? " · Invited" : ""}`}</Text></View>
      </View>
      <View style={[styles.row, { gap: 6 }]}>
        <View style={[styles.row, { gap: 0 }]}>{party.members.slice(0, 4).map((member, i) => <View key={member.id} style={i < 3 ? { marginRight: -4 } : undefined}><Avatar name={member.name} size={24} /></View>)}</View>
        {((party?.members.length || 0) > 4) && <View style={s.more}><Text style={s.moreText}>+{party!.members.length - 4}</Text></View>}
      </View>
    </View>
    <DesignIcon name="editNext" size={24} />
  </Pressable>{owner && <View style={{ position: "absolute", right: 8, top: 8 }}><TeamPartyOptions party={party} fromHome={fromHome} /></View>}</View>;
}
const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: "black", borderRadius: 8, padding: 12, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 138 },
  background: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#00ff22" },
  live: { fontFamily: "Pretendard-Bold", fontSize: 12, lineHeight: 14, color: "white" },
  name: { fontFamily: "Pretendard-Black", fontSize: 16, lineHeight: 19, color: "white" },
  subtitle: { fontFamily: "Pretendard-Medium", fontSize: 12, lineHeight: 16.8, color: "white" },
  caption: { fontFamily: "Pretendard-Light", fontSize: 8, lineHeight: 10, color: "white" },
  avatar: { width: 24, height: 24, borderRadius: 12 },
  more: { backgroundColor: "white", borderRadius: 16, paddingHorizontal: 8, paddingVertical: 4 },
  moreText: { color: colors.brand, fontFamily: "Pretendard-Bold", fontSize: 10, lineHeight: 12 },
});
