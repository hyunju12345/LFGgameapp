import { PendingRequests } from "../../pending-requests";
import { JoinRequests } from "../../join-requests";
import { SearchField } from "../../search-field";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { PreviewStatusBar } from "../../figma-screens";
import { ActivePartyCard } from "../../active-party-card";
import { usePreviewParties } from "../../party-preview";
import { useStore } from "../../store";
import { gameById } from "../../data";
import { Empty, colors, styles } from "../../ui";
export default function Parties() {
  const { data, demo } = useStore();
  const previewParties = usePreviewParties();
  const [query, setQuery] = useState("");
  const parties = (demo ? previewParties : data.parties).filter(party => party.requested || party.is_open || party.owner === data.user.id || party.invited || party.members.some(member => member.id === data.user.id) || data.users.some(friend => friend.id === party.owner && friend.friendStatus === "accepted"));
  const hasRequests = (demo ? previewParties : data.parties).some(party => (party.requested && !party.members.some(member => member.id === data.user.id)) || (party.owner === data.user.id && !!party.joinRequests?.length));
  const filtered = parties.filter(party => `${party.name} ${gameById(party.game).name}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <SafeAreaView edges={["top"]} style={styles.page}>
    <PreviewStatusBar />
    <View style={s.header}><Text style={styles.title}>Parties</Text></View>
    <ScrollView contentContainerStyle={[s.content, !parties.length && s.emptyContent]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <SearchField accessibilityLabel="Search parties" value={query} onChangeText={setQuery} />
      {!parties.length ? <View style={s.empty}>
        <Text style={s.emptyTitle}>No Parties Available</Text>
        <Text style={s.emptyDescription}>Create your own party to get started.</Text>
      </View> : <>
        {hasRequests && <View style={{ gap: 12 }}>
          <PendingRequests kind="party" />
          <JoinRequests />
        </View>}
        <View style={{ gap: 16 }}>{filtered.map(party => <ActivePartyCard key={party.id} party={{ ...party, active: demo ? party.active : party.id === data.currentPartyId }} demo={demo} compact />)}</View>
        {!filtered.length && <Empty title="No matching parties" detail="Try a party or game name." />}
      </>}
    </ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel="Make Party" onPress={() => router.push("/create-party")} style={s.make}>
      <SvgUri uri={Asset.fromModule(require("../../../assets/figma/97dc5.svg")).uri} width={16} height={16} /><Text style={s.makeText}>Make Party</Text>
    </Pressable>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  emptyContent: { flexGrow: 1 },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12, paddingBottom: 32 },
  emptyTitle: { color: "white", fontFamily: "Pretendard-Bold", fontSize: 20, lineHeight: 24, textAlign: "center" },
  emptyDescription: { color: "white", fontFamily: "Pretendard-Regular", fontSize: 12, lineHeight: 16, textAlign: "center" },
  header: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.card },
  content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 96, gap: 24 },
  make: { position: "absolute", bottom: 24, right: 20, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.brand, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12 },
  makeText: { color: "black", fontFamily: "Pretendard-Medium", fontSize: 16, lineHeight: 19 },
});
