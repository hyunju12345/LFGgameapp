import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MemberGameDetails, memberDetailLabels, memberPositions } from "./party-member-details";
import { Avatar, Button, Field, ErrorText, colors, styles } from "./ui";
export function PartyMemberSheet({ name, game, detail, onClose, onSave, onProfile }: { name: string; game: string; detail?: MemberGameDetails; onClose: () => void; onSave?: (value: MemberGameDetails) => void | Promise<void>; onProfile?: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const labels = memberDetailLabels(game);
  const [positions, setPositions] = useState(() => memberPositions(detail));
  const [customPosition, setCustomPosition] = useState("");
  const addCustom = () => {
    const value = customPosition.trim();
    if (value && positions.length < 10) setPositions(current => current.includes(value) ? current : [...current, value]);
    setCustomPosition("");
  };
  const [character, setCharacter] = useState(detail?.character || "");
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!saving) onClose(); }}>
    <View style={s.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close member details" disabled={saving} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View style={s.dialog} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 24 }}>
          <View style={[styles.row, { gap: 16 }]}><Avatar name={name} size={48} /><View style={{ flex: 1, gap: 4 }}><Text style={styles.title}>{name}</Text><Text style={styles.muted}>Party game details</Text></View></View>
          <View style={{ gap: 8 }}><Text style={[styles.label, onSave && styles.cardTextInset]}>{labels.position}</Text>
            {onSave ? <>
              <Text style={[styles.muted, styles.cardTextInset]}>Select all positions you can play. Tap again to deselect.</Text>
              {<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{[...new Set([...labels.positions, ...positions])].map(value => <Pressable key={value} accessibilityRole="checkbox" aria-checked={positions.includes(value)} accessibilityLabel={value} accessibilityState={{ checked: positions.includes(value) }} onPress={() => setPositions(current => current.includes(value) ? current.filter(item => item !== value) : current.length < 10 ? [...current, value] : current)} style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: positions.includes(value) ? colors.brand : colors.field, backgroundColor: positions.includes(value) ? colors.brand : colors.bg }}><Text style={[styles.text, { color: positions.includes(value) ? colors.bg : colors.text }]}>{value}</Text></Pressable>)}</View>}
              <View style={{ flexDirection: "row", gap: 8 }}><Field accessibilityLabel={`${name} custom position`} placeholder="Custom position" value={customPosition} onChangeText={setCustomPosition} maxLength={40} onSubmitEditing={addCustom} returnKeyType="done" style={{ flex: 1, minWidth: 0 }} /><Button secondary title="Add" disabled={!customPosition.trim() || positions.length >= 10} onPress={addCustom} /></View>
            </> : <Text style={styles.text}>{positions.join(" · ") || "Not set"}</Text>}
          </View>
          <View style={{ gap: 8 }}><Text style={[styles.label, onSave && styles.cardTextInset]}>{labels.character}</Text>{onSave ? <Field accessibilityLabel={`${name} ${labels.character}`} placeholder={`Enter ${labels.character.toLowerCase()} name`} value={character} onChangeText={setCharacter} maxLength={40} /> : <Text style={styles.text}>{character || "Not set"}</Text>}</View>
          {onSave && <Text style={styles.muted}>Planned picks for this party. These aren’t live in-game selections. Changes are saved with the party.</Text>}
          {onProfile && <Button secondary title="View profile" onPress={onProfile} />}
          <ErrorText message={error} />
          <Button title={onSave ? "Done" : "Close"} busy={saving} onPress={() => { void (async () => { setSaving(true); setError(""); try { if (onSave) await onSave({ position: positions[0] || "", positions, character: character.trim() }); onClose(); } catch (e) { setError((e as Error).message); } finally { setSaving(false); } })(); }} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
const s = StyleSheet.create({ backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.72)", alignItems: "center", justifyContent: "center", padding: 24 }, dialog: { width: "100%", maxWidth: 402, maxHeight: "90%", backgroundColor: colors.card, borderRadius: 24, overflow: "hidden" } });
