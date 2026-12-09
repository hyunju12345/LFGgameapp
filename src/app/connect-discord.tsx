import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { withoutPartyMember } from "../party-members";
import { JoinRequests } from "../join-requests";
import { rememberGameContext } from "../recommendation-memory";
import type { MemberGameDetails } from "../party-member-details";
import { memberGameSummary, memberPositions } from "../party-member-details";
import { PartyMemberSheet } from "../party-member-sheet";
import type { Player } from "../data";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useStore } from "../store";
import { deletePreviewParty, savePreviewParty, usePreviewParties } from "../party-preview";
import { TeamPartyOptions } from "../team-party-options";
import { normalizeDiscordLink } from "../discord-link";
import { Avatar, Button, Empty, ErrorText, GameBanner, Screen, colors, styles } from "../ui";
import { goalLabels, microphoneLabels } from "../party-preferences";
export default function ConnectDiscord() {
  const { id, notice, fromHome, requests } = useLocalSearchParams<{ id: string; notice?: string; fromHome?: string; requests?: string }>();
  const { data, demo, request, refresh } = useStore();
  const previews = usePreviewParties();
  const party = (demo ? previews : data.parties).find(p => p.id === id);
  const [memberPlayer, setMemberPlayer] = useState<Player | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const joined = party?.members.some(member => member.id === data.user.id);
  const owner = party?.owner === data.user.id;
  useEffect(() => {
    if (!party || !joined) return;
    const own = party.memberDetails?.game === party.game ? party.memberDetails.players[data.user.id] : undefined;
    void rememberGameContext(data.user.id, party.game, own ? memberPositions(own) : undefined);
  }, [party, joined, data.user.id]);
  const pending = party?.pendingInvites || 0;
  const full = !!party && party.members.length >= party.capacity;
  const reserved = !!party && !party.invited && party.members.length + pending >= party.capacity;
  const privateParty = !!party && !party.is_open && !party.invited;
  const canJoin = !joined && !full && !reserved && !privateParty;
  async function saveMemberDetail(detail: MemberGameDetails) {
    if (!party || !memberPlayer || !joined || (!owner && memberPlayer.id !== data.user.id)) throw new Error("You can only change your own game details.");
    if (demo) await savePreviewParty({ ...party, memberDetails: { game: party.game, players: { ...(party.memberDetails?.game === party.game ? party.memberDetails.players : {}), [memberPlayer.id]: detail } } });
    else { await request(`/parties/${party.id}/member-details`, "PATCH", { userId: memberPlayer.id, detail }); await refresh(); }
    if (memberPlayer.id === data.user.id) await rememberGameContext(data.user.id, party.game, memberPositions(detail));
  }
  async function removeMember() {
    if (!party || !memberPlayer) return;
    if (demo) await savePreviewParty(withoutPartyMember(party, memberPlayer.id, data.user.id));
    else { await request(`/parties/${party.id}/members/${memberPlayer.id}`, "DELETE"); await refresh(); }
  }
  async function askToJoin() {
    if (!party || busy || party.requested) return;
    setBusy(true); setError("");
    try {
      if (demo) await savePreviewParty({ ...party, requested: true, joinRequests: [...(party.joinRequests || []), data.user] });
      else { await request(`/parties/${party.id}/requests`, "POST"); await refresh(); }
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function join() {
    if (!party || busy || !canJoin) return;
    setBusy(true); setError("");
    try {
      if (demo) await savePreviewParty({ ...party, requested: false, members: [...party.members, data.user], pendingPlayers: party.pendingPlayers?.filter(player => player.id !== data.user.id), pendingInvites: party.invited ? Math.max(0, pending - 1) : pending, invited: false, active: true });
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
      setConfirmLeave(false);
      router.replace(fromHome ? "/" : "/games");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function connect() {
    if (!party || !joined || busy) return;
    setBusy(true); setError("");
    try {
      const own = party.memberDetails?.game === party.game ? party.memberDetails.players[data.user.id] : undefined;
      await rememberGameContext(data.user.id, party.game, own ? memberPositions(own) : undefined);
      const url = normalizeDiscordLink(party.discord_url);
      if (!url) throw new Error("The party owner hasn’t added a Discord link yet.");
      await Linking.openURL(url);
    } catch { setError("Couldn’t open Discord. Ask the owner to check the invite link and try again."); }
    finally { setBusy(false); }
  }
  return <Screen title="Party" onBack={() => router.replace(fromHome ? "/" : "/games")}>
    {!party ? <><Empty title="Party unavailable" detail="This party may have closed. Choose another party." /><Button title="View parties" onPress={() => router.replace(fromHome ? "/" : "/games")} /></> : <>
      {(notice === "created" || notice === "updated") && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice === "created" ? "Party created. Your squad is ready to get started." : "Changes saved."}</Text>}
      <View style={styles.spread}><Text style={[styles.title, { flex: 1 }]}>{party.name}</Text><TeamPartyOptions party={party} fromHome={!!fromHome} onDeleted={() => router.replace(fromHome ? "/" : "/games")} /></View>
      {owner && <JoinRequests partyId={party.id} initiallyExpanded={requests === "1"} />}
      <GameBanner game={party.game} subtitle={party.mode} />
      {party.preferences && <View style={styles.card}><Text style={styles.label}>Party Preferences</Text><Text style={styles.text}>{goalLabels[party.preferences.goal]} · {microphoneLabels[party.preferences.microphone]}</Text><Text style={styles.muted}>{party.preferences.rounds === null ? "Flexible session" : `${party.preferences.rounds} planned round${party.preferences.rounds === 1 ? "" : "s"}`}</Text></View>}
      <View style={{ gap: 8 }}><Text style={[styles.label, styles.cardTextInset]}>Party members · {party.members.length}/{party.capacity}</Text><Text accessibilityLiveRegion="polite" style={[styles.muted, styles.cardTextInset]}>{party.members.length} joined · {pending} awaiting acceptance · {Math.max(0, party.capacity - party.members.length - pending)} open spots</Text></View>
      <View style={[styles.row, { flexWrap: "wrap", gap: 16, alignItems: "flex-start" }]}>{party.members.map(member => <Pressable key={member.id} accessibilityRole="button" accessibilityLabel={`View ${member.name} game details`} onPress={() => setMemberPlayer(member)} style={{ width: 48, alignItems: "center", gap: 8 }}><Avatar name={member.name} /><Text style={styles.muted}>{member.name}</Text><Text numberOfLines={1} style={[styles.muted, { maxWidth: 72 }]}>{memberGameSummary(party.game, party.memberDetails?.game === party.game ? party.memberDetails.players[member.id] : undefined)}</Text></Pressable>)}
        {owner && Array.from({ length: Math.max(0, party.capacity - party.members.length - pending) }, (_, index) => <Pressable key={`empty-${index}`} accessibilityRole="button" accessibilityLabel="Invite player" onPress={() => router.push({ pathname: "/party/[id]", params: { id: party.id, invite: "1", ...(fromHome ? { fromHome: "1" } : {}) } })} style={{ width: 48, alignItems: "center", gap: 8 }}><View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderStyle: "dashed", borderColor: "#959595", alignItems: "center", justifyContent: "center" }}><SvgUri uri={Asset.fromModule(require("../../assets/figma/c54d1.svg")).uri} width={16} height={16} /></View><Text style={styles.muted}>Invite</Text></Pressable>)}
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Discord channel</Text>
        <Text style={styles.text}>{!party.discord_url ? owner ? "Add your server invite or channel link so your party can meet on Discord." : "The owner hasn’t connected a channel yet. You can stay in the party while they add one." : joined ? "Your party’s channel is ready. Continue to Discord to chat and use voice." : "Join the party to open its Discord channel."}</Text>
        {joined ? party.discord_url ? <Button title="Connect to Discord" busy={busy} onPress={() => void connect()} /> : owner ? <Button title="Add Discord link" onPress={() => router.push({ pathname: "/party/[id]", params: { id: party.id, ...(fromHome ? { fromHome: "1" } : {}) } })} /> : <Button title="Waiting for Discord link" disabled onPress={() => {}} /> : <>
          <Text style={styles.muted}>{full ? "This party is full. Choose another party." : reserved ? "The remaining spots are reserved for invited players." : privateParty ? "This party is private. Request to join and wait for the owner’s approval." : party.invited ? "You’re invited. Accept to join this party." : "There’s room for you. Join to meet your teammates."}</Text>
          <Button title={full ? "Party full" : reserved ? "Spots reserved" : privateParty ? party.requested ? "Request pending" : "Request to Join" : party.invited ? "Accept invitation" : "Join party"} disabled={full || reserved || !!party.requested} busy={busy} onPress={() => void (privateParty ? askToJoin() : join())} />
        </>}
      </View>
      {memberPlayer && <PartyMemberSheet key={`${memberPlayer.id}:${party.game}`} name={memberPlayer.name} game={party.game} detail={party.memberDetails?.game === party.game ? party.memberDetails.players[memberPlayer.id] : undefined} onClose={() => setMemberPlayer(null)} onProfile={() => { const selected = memberPlayer; setMemberPlayer(null); router.push(selected.id === data.user.id ? "/profile" : { pathname: "/friends/[id]", params: { id: selected.id, fromInvite: "1" } }); }} onRemove={owner && memberPlayer.id !== data.user.id ? removeMember : undefined} onSave={joined && (owner || memberPlayer.id === data.user.id) ? saveMemberDetail : undefined} />}
      <ErrorText message={error} />
      {!joined && !canJoin && <Button secondary title="Find another party" onPress={() => router.replace(fromHome ? "/" : "/games")} />}
      {joined && <Pressable accessibilityRole="button" accessibilityLabel="Leave party" onPress={() => { setError(""); setConfirmLeave(true); }} style={s.leaveLink}><Text style={s.leaveLinkText}>Leave party</Text></Pressable>}
      <Modal visible={confirmLeave && !!joined} transparent animationType="fade" onRequestClose={() => { if (!busy) setConfirmLeave(false); }}>
        <View style={s.overlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss leave confirmation" disabled={busy} onPress={() => setConfirmLeave(false)} style={StyleSheet.absoluteFill} />
          <View style={s.dialog} accessibilityViewIsModal accessibilityLabel="Leave party confirmation">
            <ScrollView contentContainerStyle={s.dialogContent} keyboardShouldPersistTaps="handled">
              <View style={s.warningIcon}><Text accessible={false} style={s.warningMark}>!</Text></View>
              <Text style={s.dialogTitle}>Leave this party?</Text>
              <Text style={s.dialogDescription}>{owner ? party.members.length === 1 ? "You’re the last member. Leaving removes this party from Tomoru." : "Another member will become the owner." : "You’ll need an open spot or invitation to join again."} Your Discord server membership won’t change.</Text>
              <ErrorText message={error} />
              <Pressable accessibilityRole="button" accessibilityLabel="Leave party now" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void leave()} style={({ pressed }) => [s.dangerButton, (pressed || busy) && { opacity: .7 }]}>{busy ? <ActivityIndicator color="white" /> : <Text style={s.dangerText}>Leave party</Text>}</Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Stay in party" disabled={busy} onPress={() => setConfirmLeave(false)} style={s.cancelButton}><Text style={s.cancelText}>Stay in party</Text></Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Text style={styles.muted}>Discord handles sign-in and server access. A channel link works after you’ve joined its server.</Text>
    </>}
  </Screen>;
}

const s = StyleSheet.create({
  leaveLink: { minHeight: 48, borderWidth: 1, borderColor: "#754044", borderRadius: 16, alignItems: "center", justifyContent: "center", padding: 12 },
  leaveLinkText: { color: "#ff8585", fontFamily: "Pretendard-SemiBold", fontSize: 16 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,.76)", alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 354, maxHeight: "90%", borderRadius: 24, borderWidth: 1, borderColor: "#644044", backgroundColor: colors.card, overflow: "hidden" },
  dialogContent: { padding: 24, gap: 16, alignItems: "center" },
  warningIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#512e32", borderWidth: 1, borderColor: "#8c474c", alignItems: "center", justifyContent: "center" },
  warningMark: { color: "#ff8585", fontFamily: "Pretendard-Bold", fontSize: 32, lineHeight: 40 },
  dialogTitle: { color: "#ff8585", fontFamily: "Pretendard-Bold", fontSize: 20, lineHeight: 28, textAlign: "center" },
  dialogDescription: { color: "#d0c6c7", fontFamily: "Pretendard-Regular", fontSize: 14, lineHeight: 22, textAlign: "center" },
  dangerButton: { width: "100%", minHeight: 48, borderRadius: 16, backgroundColor: "#b62f3c", alignItems: "center", justifyContent: "center", padding: 12 },
  dangerText: { color: "white", fontFamily: "Pretendard-Bold", fontSize: 16 },
  cancelButton: { width: "100%", minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: "#686166", alignItems: "center", justifyContent: "center", padding: 12 },
  cancelText: { color: "white", fontFamily: "Pretendard-SemiBold", fontSize: 16 },
});
