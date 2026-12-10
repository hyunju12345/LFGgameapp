import { FriendOptions } from "../../../friend-options";
import { resolvePreviewFriend } from "../../../preview-friends";
import { friendPartyFor } from "../../../friend-party";
import { usePreviewParties } from "../../../party-preview";
import { useRecommendations } from "../../../use-recommendations";
import React from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { DiscordProfileLink } from "../../../discord-profile-link";
import { RecommendedProfile } from "../../../recommended-profile";
import { gameById } from "../../../data";
import { DesignHeader, PreviewStatusBar, GameRow, Portrait, design, friendPhotos, portraits } from "../../../figma-screens";
import { useStore } from "../../../store";
import { Empty, Tags, colors, styles } from "../../../ui";

export default function FriendProfile() {
  const { id, game: selectedGame, fromInvite, fromHome } = useLocalSearchParams<{ id: string; game?: string; fromInvite?: string; fromHome?: string }>();
  const { data, demo, request, refresh } = useStore();
  const suggestions = useRecommendations(selectedGame);

  const player = data.users.find(p => p.id === id) ?? (demo && id === "lia"
    ? { id: "lia", name: "Lia", online: false, game: "lol", style: "Chill", rank: "Casual" }
    : undefined);
  const previewParties = usePreviewParties();
  const party = friendPartyFor(demo ? previewParties : data.parties, id);
  const shared = party?.members.some(m => m.id === data.user.id);
  const partyFull = !!party && party.members.length >= party.capacity;
  const partyActionDisabled = !shared && (!!party?.requested || partyFull);
  const game = gameById(party?.game ?? player?.game);
  const isMay = demo && player?.name === "May";

  if (player && player.friendStatus !== "accepted") return <RecommendedProfile player={suggestions.forPlayer(player) || { ...player, match: undefined, compatibility: undefined, reason: undefined }} onBack={fromHome ? () => router.replace("/") : fromInvite ? () => router.back() : undefined} />;
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.page}>
      <PreviewStatusBar />
      <DesignHeader onBack={() => fromHome ? router.replace("/") : fromInvite ? router.back() : router.replace("/friends")} title={player?.name ?? "Friend"} action={player?.friendStatus === "accepted" ? <FriendOptions name={player.name} onRemove={async () => {
        if (demo) await resolvePreviewFriend(player.id, false);
        else { await request("/friends/remove", "POST", { userId: player.id }); await refresh(); }
        router.replace(fromHome ? "/" : "/friends");
      }} /> : undefined} />
      <ScrollView contentContainerStyle={[design.content, { paddingTop: 21.5 }]}>
        {!player ? <Empty title="Player unavailable" detail="This player is no longer in your list." /> : (
          <>
            <View style={[design.identity, { gap: 13.5, marginBottom: 8 }]}>
              <Portrait name={player.name} source={isMay ? portraits.May : friendPhotos[player.name]} online={player.online && (!demo || player.name !== "Lemon")} />
              <Text style={design.identityName}>{player.name}</Text>
              <DiscordProfileLink compact name={player.name} link={player.discord_url} />
            </View>
            {party && (
              <View style={styles.section}>
                <Text style={design.title}>Current party</Text>
                <View style={styles.card}>
                  <View style={[styles.row, { gap: 16, alignItems: "flex-start" }]}>
                    <Image source={game.image} style={{ width: 80, height: 80, borderRadius: 8 }} />
                    <View style={{ flex: 1, gap: 8 }}>
                      <Text style={design.rowText}>{game.name}</Text>
                      <Text style={styles.muted}>{isMay ? "In Lobby • Summoner’s Rift" : party.mode}</Text>
                      <Text style={[design.badge, { alignSelf: "flex-start", color: colors.brand, backgroundColor: "#624b7a" }]}>{party.is_open ? "Open party" : "Private party"}</Text>
                    </View>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityState={{ disabled: partyActionDisabled }} disabled={partyActionDisabled} onPress={() => router.push({ pathname: "/connect-discord", params: { id: party.id, ...(fromHome ? { fromHome: "1" } : {}) } })} style={{ backgroundColor: partyActionDisabled ? "#474747" : colors.brand, borderRadius: 15, alignItems: "center", paddingVertical: 6, marginTop: 10 }}>
                    <Text style={[styles.link, { color: partyActionDisabled ? colors.muted : "white" }]}>{shared ? "View party" : party.requested ? "Pending party" : partyFull ? "Party full" : "Join"}</Text>
                  </Pressable>
                </View>
              </View>
            )}
            <View style={styles.section}>
              <Text style={design.title}>Play preferences</Text>
              <Tags tags={isMay ? ["Chill", "Every night", "For fun", "Voice chat"] : [player.style]} />
            </View>
            <View style={styles.section}>
              <Text style={design.title}>Games</Text>
              <GameRow image={gameById(player.game).image} name={gameById(player.game).name} tags={isMay ? ["Iron 3", "ADC"] : [player.rank]} />
              {isMay && <GameRow image={gameById("valorant").image} name="VALORANT" tags={["Unranked"]} />}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
