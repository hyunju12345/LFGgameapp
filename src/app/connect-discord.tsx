import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useStore } from "../store";
import { deletePreviewParty, savePreviewParty, usePreviewParties } from "../party-preview";
import { TeamPartyOptions } from "../team-party-options";
import { normalizeDiscordLink } from "../discord-link";
import { Avatar, Button, Empty, ErrorText, GameBanner, Screen, styles } from "../ui";
export default function ConnectDiscord() {
  const { id, notice } = useLocalSearchParams<{ id: string; notice?: string }>();
  const { data, demo, request, refresh } = useStore();
  const previews = usePreviewParties();
  const party = (demo ? previews : data.parties).find(p => p.id === id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const joined = party?.members.some(member => member.id === data.user.id);
  const owner = party?.owner === data.user.id;
  const pending = party?.pendingInvites || 0;
  const full = !!party && party.members.length >= party.capacity;
  const reserved = !!party && !party.invited && party.members.length + pending >= party.capacity;
  const privateParty = !!party && !party.is_open && !party.invited;
  const canJoin = !joined && !full && !reserved && !privateParty;
  async function join() {
    if (!party || busy || !canJoin) return;
    setBusy(true); setError("");
    try {
      if (demo) await savePreviewParty({ ...party, members: [...party.members, data.user], pendingPlayers: party.pendingPlayers?.filter(player => player.id !== data.user.id), pendingInvites: party.invited ? Math.max(0, pending - 1) : pending, invited: false, active: true });
      else { await request(`/parties/${party.id}/join`, "POST"); await refresh(); }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function leave() {
    if (!party || busy || !joined) return;
    setBusy(true); setError("");
    try {
      if (demo) {
        const remaining = party.members.filter(member => member.id !== data.user.id);
        if (!remaining.length) await deletePreviewParty(party.id, data.user.id);
        else await savePreviewParty({ ...party, members: remaining, owner: owner ? remaining[0].id : party.owner, active: false });
      } else { await request(`/parties/${party.id}/leave`, "POST"); await refresh(); }
      router.replace("/games");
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
    } catch { setError("Couldn’t open Discord. Ask the owner to check the invite link and try again."); }
    finally { setBusy(false); }
  }
  return <Screen title="Party" onBack={() => router.replace("/games")}>
    {!party ? <><Empty title="Party unavailable" detail="This party may have closed. Choose another party." /><Button title="View parties" onPress={() => router.replace("/games")} /></> : <>
      {(notice === "created" || notice === "updated") && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice === "created" ? "Party created. Your squad is ready to get started." : "Changes saved."}</Text>}
      <View style={styles.spread}><Text style={[styles.title, { flex: 1 }]}>{party.name}</Text><TeamPartyOptions party={party} onDeleted={() => router.replace("/games")} /></View>
      <GameBanner game={party.game} subtitle={party.mode} />
      <View style={{ gap: 8 }}><Text style={styles.label}>Party members · {party.members.length}/{party.capacity}</Text><Text accessibilityLiveRegion="polite" style={styles.muted}>{party.members.length} joined · {pending} awaiting acceptance · {Math.max(0, party.capacity - party.members.length - pending)} open spots</Text></View>
      <View style={[styles.row, { flexWrap: "wrap", gap: 16 }]}>{party.members.map(member => <View key={member.id} style={{ alignItems: "center", gap: 8 }}><Avatar name={member.name} /><Text style={styles.muted}>{member.name}</Text></View>)}</View>
      <View style={styles.card}>
        <Text style={styles.label}>Discord channel</Text>
        <Text style={styles.text}>{!party.discord_url ? owner ? "Add your server invite or channel link so your party can meet on Discord." : "The owner hasn’t connected a channel yet. You can stay in the party while they add one." : joined ? "Your party’s channel is ready. Continue to Discord to chat and use voice." : "Join the party to open its Discord channel."}</Text>
        {joined ? party.discord_url ? <Button title="Connect to Discord" busy={busy} onPress={() => void connect()} /> : owner ? <Button title="Add Discord link" onPress={() => router.push(`/party/${party.id}`)} /> : <Button title="Waiting for Discord link" disabled onPress={() => {}} /> : <>
          <Text style={styles.muted}>{full ? "This party is full. Choose another party." : reserved ? "The remaining spots are reserved for invited players." : privateParty ? "This party is private. Ask the owner for an invitation." : party.invited ? "You’re invited. Accept to join this party." : "There’s room for you. Join to meet your teammates."}</Text>
          <Button title={full ? "Party full" : reserved ? "Spots reserved" : privateParty ? "Invitation required" : party.invited ? "Accept invitation" : "Join party"} disabled={!canJoin} busy={busy} onPress={() => void join()} />
        </>}
      </View>
      <ErrorText message={error} />
      {!joined && !canJoin && <Button secondary title="Find another party" onPress={() => router.replace("/games")} />}
      {joined && (!confirmLeave ? <Button secondary title="Leave party" onPress={() => setConfirmLeave(true)} /> : <View style={styles.card}>
        <Text style={styles.label}>Leave this party?</Text><Text style={styles.muted}>{owner ? party.members.length === 1 ? "You’re the last member. Leaving removes this party from Tomoru." : "Another member will become the owner." : "You’ll need an open spot or invitation to join again."} Your Discord server membership won’t change.</Text>
        <Button title="Leave party now" busy={busy} onPress={() => void leave()} /><Button secondary title="Stay in party" disabled={busy} onPress={() => setConfirmLeave(false)} />
      </View>)}
      <Text style={styles.muted}>Discord handles sign-in and server access. A channel link works after you’ve joined its server.</Text>
    </>}
  </Screen>;
}
