import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useStore } from "../store";
import { savePreviewParty, usePreviewParties } from "../party-preview";
import { normalizeDiscordLink } from "../discord-link";
import { Avatar, Button, Empty, ErrorText, GameBanner, Screen, styles } from "../ui";
export default function ConnectDiscord() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, demo, request, refresh } = useStore();
  const previews = usePreviewParties();
  const party = (demo ? previews : data.parties).find(p => p.id === id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const joined = party?.members.some(member => member.id === data.user.id);
  async function join() {
    if (!party || busy || party.members.length >= party.capacity) return;
    setBusy(true); setError("");
    try {
      if (demo) await savePreviewParty({ ...party, members: [...party.members, data.user], active: true });
      else { await request(`/parties/${party.id}/join`, "POST"); await refresh(); }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function connect() {
    if (!party || !joined || busy) return;
    setBusy(true); setError("");
    try {
      const url = normalizeDiscordLink(party.discord_url);
      if (!url) throw new Error("The party owner hasn’t added a Discord link yet.");
      await Linking.openURL(url);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <Screen title="Connect to Discord" onBack={() => router.replace("/games")}>
    {!party ? <><Empty title="Party unavailable" detail="This party may have closed. Choose another party." /><Button title="View parties" onPress={() => router.replace("/games")} /></> : <>
      <Text style={styles.title}>{party.name}</Text>
      <GameBanner game={party.game} subtitle={party.mode} />
      <Text style={styles.label}>Party members · {party.members.length}/{party.capacity}</Text>
      <View style={[styles.row, { flexWrap: "wrap", gap: 16 }]}>{party.members.map(member => <View key={member.id} style={{ alignItems: "center", gap: 8 }}><Avatar name={member.name} /><Text style={styles.muted}>{member.name}</Text></View>)}</View>
      <Text style={styles.text}>{!joined ? "Join the party to connect with its members on Discord." : party.discord_url ? "Continue to this party’s Discord server or channel to chat and use voice." : "The party owner hasn’t added a Discord link yet."}</Text>
      <ErrorText message={error} />
      {joined ? <Button title="Connect to Discord" disabled={!party.discord_url} busy={busy} onPress={() => void connect()} /> : <Button title={party.members.length >= party.capacity ? "Party full" : party.invited ? "Accept invitation" : "Join party"} disabled={party.members.length >= party.capacity} busy={busy} onPress={() => void join()} />}
      {party.owner === data.user.id && <Button secondary title={party.discord_url ? "Edit party" : "Add Discord link"} onPress={() => router.push(`/party/${party.id}`)} />}
      <Text style={styles.muted}>Discord handles sign-in and server access. A channel link works after you’ve joined its server.</Text>
    </>}
  </Screen>;
}
