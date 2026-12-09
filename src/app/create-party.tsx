import { journeyGame, modeLabelFor } from "../game-definitions";
import { withoutPartyMember } from "../party-members";
import { rememberGameContext, useRecommendationMemory } from "../recommendation-memory";
import { PartyMemberSheet } from "../party-member-sheet";
import { normalizeMemberDetails, memberGameSummary, memberPositions } from "../party-member-details";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { SvgUri } from "react-native-svg";
import { Asset } from "expo-asset";
import { GlassSurface, invitePhotos } from "../invite-picker";
import { addDraftInvitee, removeDraftInvitee, clearInviteDraft, createInviteDraft, useDraftInvitees } from "../party-invite-draft";
import { deletePreviewParty, savePreviewParty } from "../party-preview";
import { normalizeDiscordLink } from "../discord-link";
import { RecommendedProfile } from "../recommended-profile";
import { PartyOptions } from "../party-options";
import { PartyGamePicker } from "../party-game-picker";
import { Party, Player } from "../data";
import { DesignIcon, DesignSwitch, PreviewStatusBar } from "../figma-screens";
import { useResolvedGame } from "../game-library";
import { useStore } from "../store";
import { Avatar, ErrorText, Field, GameBanner, colors, styles } from "../ui";

import { PartyPreferencesForm } from "../party-preferences-form";
import { normalizePartyPreferences } from "../party-preferences";

const playstyleOptions = [
  "Chill", "For fun", "Every night",
  "Beginner friendly", "Co-op",
  "Learning", "Practice", "Questing", "Achievement hunting",
  "Quick session", "Long session", "Weekends", "Teamwork", "No pressure", "Adults only",
];

const modeDetails: Record<string, string> = {
  "Normal Draft": "Summoner’s Rift • 5v5",
  ARAM: "Howling Abyss • 5v5",
  "Ranked Solo/Duo": "Competitive • Summoner’s Rift",
};
const crown = Asset.fromModule(require("../../assets/figma/80311.svg")).uri;
const chevron = Asset.fromModule(require("../../assets/figma/42bbd.svg")).uri;
const dropdown = Asset.fromModule(require("../../assets/figma/7209e.svg")).uri;
const plus = Asset.fromModule(require("../../assets/figma/c54d1.svg")).uri;

export default function CreateParty({ existingParty }: { existingParty?: Party } = {}) {
  const { width, height } = useWindowDimensions();
  const heldSpot = useRef(false);
  const memberAnchor = useRef<React.ComponentRef<typeof View>>(null);
  const [draft] = useState(createInviteDraft);
  const draftInvitees = useDraftInvitees(draft);
  const [newPartyId] = useState(() => `created-${Date.now()}`);
  const [memberPlayer, setMemberPlayer] = useState<Player | null>(null);
  const [memberDetails, setMemberDetails] = useState(existingParty?.memberDetails);
  const [profilePlayer, setProfilePlayer] = useState<Player | null>(null);
  const [popover, setPopover] = useState({ left: 20, top: 300 });
  const params = useLocalSearchParams<{ game: string; invitee?: string; fromHome?: string; invite?: string }>();
  const [selectedGame, setSelectedGame] = useState(existingParty?.game || params.game || "");
  const [gamePicker, setGamePicker] = useState(false);
  const { game, error: gameError } = useResolvedGame(selectedGame);
  const [mode, setMode] = useState(existingParty?.mode || game.modes[0]);
  const [name, setName] = useState(existingParty?.name || "");
  const [discordLink, setDiscordLink] = useState(existingParty?.discord_url || "");
  const [capacity, setCapacity] = useState(existingParty?.capacity || journeyGame(params.game || "")?.capacity || 5);
  const [open, setOpen] = useState(existingParty?.is_open || false);
  const [preferences, setPreferences] = useState(() => normalizePartyPreferences(existingParty?.preferences));
  const [tags, setTags] = useState((existingParty?.tags || ["Chill", "For fun"]).filter(tag => !["Voice chat", "No mic", "Competitive", "Ranked", "Casual"].includes(tag)));
  const [menu, setMenu] = useState<"map" | "remove-spot" | "tags" | null>(null);
  const [error, setError] = useState("");
  const [cancelledInvites, setCancelledInvites] = useState<string[]>([]);
  const invited = draftInvitees.filter(player => !existingParty?.members.some(member => member.id === player.id) && !existingParty?.pendingPlayers?.some(pending => pending.id === player.id && !cancelledInvites.includes(player.id)));
  const [busy, setBusy] = useState(false);
  const [customTag, setCustomTag] = useState("");
  const [tagError, setTagError] = useState("");
  function toggleTag(value: string) {
    const normalized = value.trim().replace(/\s+/g, " ");
    if (!normalized) { setTagError("Enter a playstyle."); return; }
    if (normalized.length > 30) { setTagError("Use 30 characters or fewer."); return; }
    const existing = tags.find(tag => tag.toLowerCase() === normalized.toLowerCase());
    if (existing) {
      setTags(values => values.filter(tag => tag !== existing));
    } else {
      if (tags.length >= 5) { setTagError("Choose up to 5 playstyles. Remove one to add another."); return; }
      setTags(values => [...values, normalized]);
    }
    setTagError("");
  }
  function addCustomTag() {
    const normalized = customTag.trim().replace(/\s+/g, " ");
    if (tags.some(tag => tag.toLowerCase() === normalized.toLowerCase())) {
      setTagError("This playstyle is already selected."); return;
    }
    if (!normalized || normalized.length > 30 || tags.length >= 5) { toggleTag(normalized); return; }
    toggleTag(normalized);
    setCustomTag("");
  }
  const { data, demo, request, refresh } = useStore();
  const remembered = useRecommendationMemory(data.user.id);
  useEffect(() => { if (selectedGame) void rememberGameContext(data.user.id, selectedGame); }, [data.user.id, selectedGame]);
  const [removedMembers, setRemovedMembers] = useState<string[]>([]);
  const baseMembers = ( existingParty ? [...existingParty.members].sort((a, b) => Number(b.id === data.user.id) - Number(a.id === data.user.id)).map(member => ({ id: member.id === data.user.id ? "me" : member.id, name: member.id === data.user.id ? "Me" : member.name, image: demo ? member.id === data.user.id ? require("../../assets/figma/0ae32.png") : member.id === "ian" ? require("../../assets/figma/1d51b.png") : member.id === "martin" ? require("../../assets/figma/fc5bb.png") : invitePhotos[member.name] : undefined })) : demo
    ? [{ id: "me", name: "Me", image: require("../../assets/figma/0ae32.png") }, ...(selectedGame ? (selectedGame === "mario-kart" ? ["toad", "coco"] : selectedGame === "super-smash-bros" ? ["rex", "nico"] : ["ian", "martin"]).map(id => ({ id, name: data.users.find(player => player.id === id)?.name || (id === "martin" ? "Martin" : "Ian"), image: undefined })) : [])]
    : [{ id: "me", name: "Me", image: undefined }]).filter(member => !removedMembers.includes(member.id));

  const effectiveMemberDetails = memberDetails?.game === game.id ? memberDetails : { game: game.id, players: {} };
  const rememberedOwnPositions = remembered.positions[game.id];
  const visibleMemberDetails = { game: game.id, players: { ...(rememberedOwnPositions ? { [data.user.id]: { position: rememberedOwnPositions[0] || "", positions: rememberedOwnPositions, character: "" } } : {}), ...effectiveMemberDetails.players } };
  const members = baseMembers;
  const pendingPlayers = (existingParty?.pendingPlayers || []).filter(player => !cancelledInvites.includes(player.id));
  const pendingInvites = Math.max(0, (existingParty?.pendingInvites || 0) - cancelledInvites.length);
  const limit = Math.max(0, capacity - baseMembers.length - pendingInvites);
  function openInviteScreen() {
    router.push({ pathname: "/players", params: { game: selectedGame || "", draft, limit: String(limit), excluded: JSON.stringify([...members.map(member => member.id === "me" ? data.user.id : member.id), ...pendingPlayers.map(player => player.id)]) } });
  }
  const autoInvited = useRef(false);
  useEffect(() => {
    if (params.invite === "1" && !autoInvited.current && limit > 0) {
      autoInvited.current = true;
      router.push({ pathname: "/players", params: { game: selectedGame || "", draft, limit: String(limit), excluded: JSON.stringify(baseMembers.map(member => member.id === "me" ? data.user.id : member.id)) } });
    }
  }, [params.invite, limit, selectedGame, draft, baseMembers, data.user.id]);
  async function removeMember() {
    if (!memberPlayer || memberPlayer.id === data.user.id) return;
    if (existingParty) {
      if (demo) await savePreviewParty(withoutPartyMember(existingParty, memberPlayer.id, data.user.id));
      else { await request(`/parties/${existingParty.id}/members/${memberPlayer.id}`, "DELETE"); await refresh(); }
    }
    setRemovedMembers(current => [...current, memberPlayer.id]);
    setMemberDetails(current => current ? { ...current, players: Object.fromEntries(Object.entries(current.players).filter(([id]) => id !== memberPlayer.id)) } : current);
  }
  const seededInvitee = useRef<string | undefined>(undefined);
  useEffect(() => {
    const player = data.users.find(player => player.id === params.invitee);
    if (player && seededInvitee.current !== player.id && limit > 0) {
      seededInvitee.current = player.id;
      addDraftInvitee(draft, player, limit);
    }
  }, [params.invitee, data.users, draft, limit]);
  function openSpotMenu() {
    memberAnchor.current?.measureInWindow((x, y, cardWidth, cardHeight) => {
      const desiredTop = y + cardHeight + 16;
      setPopover({ left: Math.max(16, Math.min(width - 200, x + cardWidth - 184)), top: desiredTop + 53 <= height - 16 ? desiredTop : Math.max(16, y - 69) });
      setMenu("remove-spot");
    });
  }

  async function submit() {
    if (busy) return;
    if (name.trim().length < 2) { setError("Enter a party name with at least 2 characters."); return; }
    if (!selectedGame) { setError("Choose a game to play."); return; }
    try { normalizePartyPreferences(preferences); } catch (e) { setError((e as Error).message); return; }
    let discordUrl: string;
    try { discordUrl = normalizeDiscordLink(discordLink); } catch (e) { setError((e as Error).message); return; }
    const memberIds = baseMembers.map(member => member.id === "me" ? data.user.id : member.id);
    const gameDetails = normalizeMemberDetails({ ...visibleMemberDetails, players: Object.fromEntries(Object.entries(visibleMemberDetails.players).filter(([id]) => memberIds.includes(id))) }, game.id, memberIds);
    if (demo) {
      setBusy(true); setError("");
      try {
        const party: Party = { ...existingParty, memberDetails: gameDetails, preferences, discord_url: discordUrl, id: existingParty?.id || newPartyId, owner: data.user.id, name: name.trim(), game: game.id, gameInfo: { id: game.id, name: game.name, modes: game.modes, steamId: game.steamId, imageUrl: typeof game.image === "object" && "uri" in game.image ? game.image.uri : undefined }, mode, tags, capacity, is_open: open, active: existingParty?.active ?? true, status: existingParty?.status || "Ready to play", members: [...(existingParty?.members.filter(member => !removedMembers.includes(member.id)) || baseMembers.map(member => ({ id: member.id === "me" ? data.user.id : member.id, name: member.id === "me" ? data.user.name : member.name, game: game.id, style: "Chill", rank: "Casual", online: true })))], pendingPlayers: [...pendingPlayers, ...invited], pendingInvites: pendingInvites + invited.length };
        await savePreviewParty({ ...party, members: [...new Map(party.members.map(member => [member.id, member])).values()] });
        clearInviteDraft(draft);
        router.replace({ pathname: "/connect-discord", params: { id: party.id, notice: existingParty ? "updated" : "created", ...(params.fromHome ? { fromHome: "1" } : {}) } });
      } catch (e) { setError((e as Error).message); }
      finally { setBusy(false); }
      return;
    }
    setBusy(true); setError("");
    try {
      const party = await request<Party>(existingParty ? `/parties/${existingParty.id}` : "/parties", existingParty ? "PATCH" : "POST", {
        memberDetails: gameDetails, preferences, cancel_invitees: cancelledInvites, discord_url: discordUrl, name, game: game.id, mode, tags, capacity, is_open: open, invitees: invited.map(player => player.id),
      });
      clearInviteDraft(draft);
      await refresh();
      router.replace({ pathname: "/connect-discord", params: { id: party.id, notice: existingParty ? "updated" : "created", ...(params.fromHome ? { fromHome: "1" } : {}) } });
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (existingParty) {
      if (demo) await deletePreviewParty(existingParty.id, data.user.id);
      else { await request(`/parties/${existingParty.id}`, "DELETE"); await refresh(); }
    }
    clearInviteDraft(draft);
    router.replace(params.fromHome ? "/" : "/games");
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.page}>
      <PreviewStatusBar />
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => params.fromHome ? router.replace("/") : existingParty ? router.replace({ pathname: "/connect-discord", params: { id: existingParty.id } }) : router.replace(params.fromHome ? "/" : "/games")} style={s.back}>
          <View style={{ transform: [{ rotate: "180deg" }] }}><SvgUri uri={chevron} width={36} height={36} /></View>
        </Pressable>
        <Text style={[styles.title, { flex: 1 }]}>{existingParty ? "Edit party" : "Make party"}</Text>
        <PartyOptions disabled={busy} onOpenChat={existingParty ? () => router.push({ pathname: "/connect-discord", params: { id: existingParty.id } }) : undefined} onDelete={remove} title={existingParty ? "Delete party?" : "Discard this party?"} detail={existingParty ? "This party will be deleted from Tomoru. Its Discord server and channel will stay." : "Your party name, game selection and invited players will be discarded."} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <View style={s.fields}>
          <View style={s.section}>
            <Text style={s.label}>Name</Text>
            <Field accessibilityLabel="Party name" placeholder="Enter party name" value={name} onChangeText={setName} maxLength={50} style={s.name} />
          </View>
          <View style={s.section}>
            <Text style={s.label}>Game to play</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose game to play" onPress={() => setGamePicker(true)}>
              {selectedGame ? <GameBanner game={game.id} height={160} /> : <View style={s.gameSearch}><DesignIcon name="search" size={16} /><Text style={s.gameSearchText}>Search</Text></View>}
            </Pressable>
          </View>
          <View style={s.section}>
            <View style={styles.spread}>
              <Text style={s.label}>Party members</Text>
              <Pressable accessibilityRole="button" disabled={capacity >= 10} onPress={() => setCapacity(v => Math.min(10, v + 1))} hitSlop={10}><Text style={[styles.link, capacity >= 10 && { opacity: .4 }]}>+ add spot</Text></Pressable>
            </View>
            <View ref={memberAnchor} collapsable={false}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.membersCard} contentContainerStyle={s.members}>
              {members.map((member, index) => <Pressable key={member.id} accessibilityRole="button" accessibilityLabel={`View ${member.name} game details`} onPress={() => setMemberPlayer(member.id === "me" ? data.user : data.users.find(player => player.id === member.id) || existingParty?.members.find(player => player.id === member.id) || invited.find(player => player.id === member.id) || { id: member.id, name: member.name, game: game.id, online: false, style: "Not provided", rank: "Not provided" })} style={s.member}>
                <View><Avatar name={index === 0 ? data.user.name : member.name} source={member.image} size={48} />{index === 0 && <View style={s.crown}><SvgUri uri={crown} width={13} height={10} /></View>}</View>
                <Text style={s.memberName}>{member.name}</Text>
                {!!selectedGame && <Text numberOfLines={1} style={[styles.muted, { maxWidth: 72, textAlign: "center" }]}>{memberGameSummary(game.id, visibleMemberDetails.players[member.id === "me" ? data.user.id : member.id])}</Text>}
              </Pressable>)}
              {Array.from({ length: Math.max(0, capacity - members.length - pendingInvites - invited.length) }, (_, index) => <Pressable key={`invite-${index}`} accessibilityRole="button" accessibilityLabel="Invite player" accessibilityHint="Tap to invite. Hold to remove this spot." delayLongPress={500} onPressIn={() => { heldSpot.current = false; }} onLongPress={() => { heldSpot.current = true; openSpotMenu(); }} onPress={() => { if (!heldSpot.current) openInviteScreen(); }} style={s.member}>
                <View style={s.inviteCircle}><SvgUri uri={plus} width={16} height={16} /></View>
                <Text style={[s.memberName, { color: colors.muted }]}>Invite</Text>
              </Pressable>)}
            </ScrollView></View>
            <Text accessibilityLiveRegion="polite" style={[styles.muted, styles.cardTextInset]}>{baseMembers.length}/{capacity} joined{pendingInvites + invited.length > 0 ? ` · ${pendingInvites} awaiting acceptance · ${invited.length} invitations ready` : ""}. {members.length + pendingInvites + invited.length >= capacity ? "All spots are taken or reserved. Add a spot to invite more players." : "Invited players join after accepting your invitation."}</Text>
          </View>
          {(pendingPlayers.length > 0 || invited.length > 0) && <View style={s.section}>
            <Text style={s.label}>Invitations</Text>
            <Text style={[styles.muted, styles.cardTextInset]}>Invited players haven’t joined yet. Changes apply when you save.</Text>
            {[...pendingPlayers.map(player => ({ player, sent: true })), ...invited.map(player => ({ player, sent: false }))].map(({ player, sent }) => <View key={player.id} style={[styles.card, styles.spread]}>
              <View style={{ flex: 1, gap: 4 }}><Text style={styles.text}>{player.name}</Text><Text style={styles.muted}>{sent ? "Awaiting acceptance" : "Invitation ready to send"}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Cancel invitation for ${player.name}`} onPress={() => sent ? setCancelledInvites(values => [...values, player.id]) : removeDraftInvitee(draft, player.id)} style={{ padding: 8 }}><Text style={styles.link}>Cancel invite</Text></Pressable>
            </View>)}
          </View>}
          <View style={s.section}>
            <Text style={s.label}>Discord channel</Text>
            <Field accessibilityLabel="Discord invite or channel link" placeholder="https://discord.gg/your-invite" value={discordLink} onChangeText={setDiscordLink} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <Text style={[styles.muted, styles.cardTextInset]}>Paste this party’s Discord invite or channel link. Channel links require members to already have server access.</Text>
          </View>
          {!!selectedGame && <View style={s.section}>
            <Text style={s.label}>{modeLabelFor(game.id)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose game map" onPress={() => setMenu("map")} style={s.map}>
              <View style={{ flex: 1, gap: 4 }}><Text style={s.mapName}>{mode}</Text><Text style={s.description}>{modeDetails[mode] || game.name}</Text></View>
              <SvgUri uri={dropdown} width={24} height={24} />
            </Pressable>
          </View>}
          <View style={s.section}>
            <PartyPreferencesForm value={preferences} onChange={setPreferences} />
            <Text style={s.label}>Extra playstyle tags</Text>
            <View style={s.tags}>
              {tags.map(tag => <Pressable key={tag} accessibilityRole="button" accessibilityLabel={`Remove ${tag}`} onPress={() => setTags(values => values.filter(value => value !== tag))} style={s.tag}><Text style={s.tagText}>{tag}</Text></Pressable>)}
              <Pressable accessibilityRole="button" accessibilityLabel="Add playstyle" onPress={() => { setTagError(""); setMenu("tags"); }} style={s.tag}><Text style={s.tagText}>+</Text></Pressable>
            </View>
          </View>
          <View style={s.section}>
            <Text style={s.label}>Party visibility</Text>
            <View style={s.visibility}>
              <View style={{ flex: 1, gap: 4 }}><Text style={s.mapName}>Open party</Text><Text style={s.description}>Let other players find your party and request to join.</Text></View>
              <DesignSwitch label="Open party" value={open} onChange={setOpen} />
            </View>
          </View>
        </View>
        <ErrorText message={error || gameError} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={s.submit}>{busy ? <ActivityIndicator color="white" /> : <Text style={s.submitText}>{existingParty ? "Save changes" : "Make party"}</Text>}</Pressable>
      </ScrollView>
      <Modal visible={menu === "map" || menu === "tags"} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={s.overlay} onPress={() => setMenu(null)}>
          <Pressable style={s.sheet} onPress={() => {}} accessibilityViewIsModal>
            <Text style={styles.title}>{menu === "map" ? modeLabelFor(game.id) : menu === "tags" ? "Party’s playstyle" : "Invite"}</Text>
            {menu === "map" && game.modes.map(value => <Pressable key={value} style={s.option} onPress={() => { setMode(value); setMenu(null); }}><Text style={[s.mapName, value === mode && { color: colors.brand }]}>{value}</Text><Text style={s.description}>{modeDetails[value] || game.name}</Text></Pressable>)}
            {menu === "tags" && <>
              <Text style={s.description}>Choose up to 5 playstyles · {tags.length}/5 selected</Text>
              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: height * .36 }} contentContainerStyle={s.playstyleChoices}>
                {[...playstyleOptions, ...tags.filter(tag => !playstyleOptions.includes(tag))].map(value => <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked: tags.includes(value) }} onPress={() => toggleTag(value)} style={[s.tag, tags.includes(value) && s.selectedTag]}><Text style={[s.tagText, tags.includes(value) && { color: colors.bg }]}>{value}</Text></Pressable>)}
              </ScrollView>
              <View style={{ gap: 8 }}>
                <Text style={s.mapName}>Custom playstyle</Text>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Field accessibilityLabel="Custom playstyle" placeholder="Write your own playstyle" value={customTag} onChangeText={value => { setCustomTag(value); setTagError(""); }} maxLength={30} returnKeyType="done" onSubmitEditing={addCustomTag} style={{ flex: 1, minWidth: 0 }} />
                  <Pressable accessibilityRole="button" onPress={addCustomTag} style={s.tag}><Text style={s.tagText}>Add</Text></Pressable>
                </View>
                <ErrorText message={tagError} />
              </View>
              <Pressable accessibilityRole="button" onPress={() => setMenu(null)} style={s.submit}><Text style={s.submitText}>Done</Text></Pressable>
            </>}

          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={menu === "remove-spot"} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <Pressable accessibilityRole="button" accessibilityLabel="Close spot options" onPress={() => setMenu(null)} style={StyleSheet.absoluteFill} />
          <GlassSurface style={[s.invitePopover, { left: popover.left, top: popover.top }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove spot" onPress={() => { setCapacity(value => Math.max(members.length + pendingInvites + invited.length, 1, value - 1)); setMenu(null); }} style={s.inviteOption}><Text style={[s.inviteText, { color: "#ff6b6b" }]}>Remove spot</Text></Pressable>
          </GlassSurface>
        </View>
      </Modal>
      <PartyGamePicker visible={gamePicker} onClose={() => setGamePicker(false)} onSelect={next => { setSelectedGame(next.id); setMode(next.modes[0]); setCapacity(Math.max(journeyGame(next.id)?.capacity || 5, baseMembers.length + pendingInvites + invited.length)); }} />
      {memberPlayer && selectedGame && <PartyMemberSheet key={`${memberPlayer.id}:${game.id}`} name={memberPlayer.name} game={game.id} detail={visibleMemberDetails.players[memberPlayer.id]} onClose={() => setMemberPlayer(null)} onRemove={memberPlayer.id !== data.user.id && (!existingParty || existingParty.owner === data.user.id) ? removeMember : undefined} onSave={value => { setMemberDetails(current => ({ game: game.id, players: { ...(current?.game === game.id ? current.players : {}), [memberPlayer.id]: value } })); if (memberPlayer.id === data.user.id) void rememberGameContext(data.user.id, game.id, memberPositions(value)); }} onProfile={() => { setProfilePlayer(memberPlayer); setMemberPlayer(null); }} />}
      {memberPlayer && !selectedGame && <Modal visible animationType="slide" onRequestClose={() => setMemberPlayer(null)}><RecommendedProfile player={memberPlayer} onBack={() => setMemberPlayer(null)} /></Modal>}
      <Modal visible={!!profilePlayer} animationType="slide" onRequestClose={() => setProfilePlayer(null)}>{profilePlayer && <RecommendedProfile player={profilePlayer} onBack={() => setProfilePlayer(null)} />}</Modal>

    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  gameSearch: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.field, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, minHeight: 38 },
  gameSearchText: { color: colors.muted, fontFamily: "Pretendard-Bold", fontSize: 16, lineHeight: 22 },
  invitePopover: { position: "absolute", width: 184, paddingHorizontal: 16, paddingVertical: 8 },
  inviteOption: { paddingVertical: 8 },
  inviteText: { color: "white", fontFamily: "Pretendard-Regular", fontSize: 16, lineHeight: 19 },
  header: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.card, flexDirection: "row", gap: 4, alignItems: "center" },
  back: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 32 },
  fields: { gap: 24 },
  section: { gap: 16 },
  label: { color: "white", fontFamily: "Pretendard-Bold", fontSize: 16, ...styles.cardTextInset },
  name: { minHeight: 38, height: 38, paddingVertical: 8, lineHeight: 22, fontFamily: "Pretendard-Bold" },
  membersCard: { backgroundColor: colors.card, borderRadius: 12 },
  members: { flexGrow: 1, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", padding: 16, gap: 16 },
  member: { width: 48, alignItems: "center", gap: 8 },
  crown: { position: "absolute", top: -2, left: 0 },
  memberName: { color: "white", fontFamily: "Pretendard-Medium", fontSize: 12 },
  inviteCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderStyle: "dashed", borderColor: "#959595", alignItems: "center", justifyContent: "center" },
  map: { backgroundColor: colors.card, borderRadius: 12, padding: 16, minHeight: 72, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  mapName: { color: "white", fontFamily: "Pretendard-Bold", fontSize: 16 },
  description: { color: "#959595", fontFamily: "Pretendard-Medium", fontSize: 12, lineHeight: 15 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tag: { borderWidth: 1, borderColor: colors.brand, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, minWidth: 40, alignItems: "center", justifyContent: "center" },
  tagText: { color: colors.brand, fontFamily: "Pretendard-Bold", fontSize: 12, lineHeight: 17 },
  visibility: { backgroundColor: colors.card, borderRadius: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 20 },
  submit: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  submitText: { color: "#191919", fontFamily: "Pretendard-Bold", fontSize: 16 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,.6)", justifyContent: "flex-end", alignItems: "center" },
  sheet: { backgroundColor: colors.bg, width: "100%", maxWidth: 402, padding: 24, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 16 },
  playstyleChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 8 },
  selectedTag: { backgroundColor: colors.brand },
  option: { paddingVertical: 12, gap: 4 },
});
