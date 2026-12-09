import { hasPositions } from "./game-definitions";
import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MemberGameDetails, memberDetailLabels, memberPositions } from "./party-member-details";
import { Avatar, Button, Field, ErrorText, colors, styles } from "./ui";
export function PartyMemberSheet({ name, game, detail, onClose, onSave, onProfile, onRemove }: { name: string; game: string; detail?: MemberGameDetails; onClose: () => void; onSave?: (value: MemberGameDetails) => void | Promise<void>; onProfile?: () => void; onRemove?: () => Promise<void> }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const labels = memberDetailLabels(game);
  const [positions, setPositions] = useState(() => memberPositions(detail));
  const [customMode, setCustomMode] = useState(() => memberPositions(detail).some(value => !labels.positions.includes(value)));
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
        {confirmRemove ? <View style={{ padding: 24, gap: 16 }}>
          <Text style={[styles.title, { color: "#ff6969" }]}>Remove {name}?</Text>
          <Text style={styles.text}>They’ll leave this party. The spot stays open for a new teammate.</Text>
          {!!error && <ErrorText message={error} />}
          <Pressable accessibilityRole="button" accessibilityLabel={`Confirm remove ${name}`} disabled={saving} onPress={() => { void (async () => { setSaving(true); setError(""); try { await onRemove?.(); onClose(); } catch (e) { setError((e as Error).message); } finally { setSaving(false); } })(); }} style={{ backgroundColor: "#d94343", padding: 12, borderRadius: 12, alignItems: "center" }}><Text style={[styles.label, { color: "white" }]}>{saving ? "Removing…" : "Remove member"}</Text></Pressable>
          <Button secondary title="Cancel" disabled={saving} onPress={() => setConfirmRemove(false)} />
        </View> : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 24 }}>
          <View style={[styles.row, { gap: 16 }]}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${name} profile`} disabled={!onProfile} onPress={onProfile}><Avatar name={name} size={48} /></Pressable><View style={{ flex: 1, gap: 4 }}><Text style={styles.title}>{name}</Text><Text style={styles.muted}>Party game details</Text></View></View>
          {hasPositions(game) && <View style={{ gap: 8 }}><Text style={[styles.label, onSave && styles.cardTextInset]}>{labels.position}</Text>
            {onSave ? <>
              <Text style={[styles.muted, styles.cardTextInset]}>Select all positions you can play. Tap again to deselect.</Text>
              {<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{labels.positions.map(value => <Pressable key={value} accessibilityRole="checkbox" aria-checked={positions.includes(value)} accessibilityLabel={value} disabled={customMode} accessibilityState={{ checked: positions.includes(value), disabled: customMode }} onPress={() => setPositions(current => current.includes(value) ? current.filter(item => item !== value) : current.length < 10 ? [...current, value] : current)} style={{ opacity: customMode ? .35 : 1, minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: positions.includes(value) ? colors.brand : colors.field, backgroundColor: positions.includes(value) ? colors.brand : colors.bg }}><Text style={[styles.text, { color: positions.includes(value) ? colors.bg : colors.text }]}>{value}</Text></Pressable>)}<Pressable accessibilityRole="checkbox" accessibilityLabel="Custom position" accessibilityState={{ checked: customMode }} onPress={() => setCustomMode(value => !value)} style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.brand, backgroundColor: customMode ? "#514061" : "transparent" }}><Text style={[styles.label, { color: colors.brand }]}>+ Custom</Text></Pressable></View>}
              {customMode && positions.filter(value => !labels.positions.includes(value)).map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Remove custom position ${value}`} onPress={() => setPositions(current => current.filter(item => item !== value))}><Text style={[styles.text, { color: colors.brand }]}>{value} ×</Text></Pressable>)}
              {customMode && <View style={{ flexDirection: "row", gap: 8 }}><Field accessibilityLabel={`${name} custom position`} placeholder="Custom position" value={customPosition} onChangeText={setCustomPosition} maxLength={40} onSubmitEditing={addCustom} returnKeyType="done" style={{ flex: 1, minWidth: 0 }} /><Button secondary title="Add" disabled={!customPosition.trim() || positions.length >= 10} onPress={addCustom} /></View>}
            </> : <Text style={styles.text}>{positions.join(" · ") || "Not set"}</Text>}
          </View>}
          <View style={{ gap: 8 }}><Text style={[styles.label, onSave && styles.cardTextInset]}>{labels.character}</Text>{onSave ? <Field accessibilityLabel={`${name} ${labels.character}`} placeholder={`Enter ${labels.character.toLowerCase()} name`} value={character} onChangeText={setCharacter} maxLength={40} /> : <Text style={styles.text}>{character || "Not set"}</Text>}</View>
          {onSave && <Text style={styles.muted}>Planned picks for this party. These aren’t live in-game selections. Changes are saved with the party.</Text>}
          {onRemove && <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${name} from party`} onPress={() => { setError(""); setConfirmRemove(true); }} style={{ borderWidth: 1, borderColor: "#ff6969", padding: 12, borderRadius: 12, alignItems: "center" }}><Text style={[styles.label, { color: "#ff6969" }]}>Remove member</Text></Pressable>}
          <ErrorText message={error} />
          <Button title={onSave ? "Done" : "Close"} busy={saving} onPress={() => { void (async () => { setSaving(true); setError(""); try { if (onSave) {
                  const chosen = !hasPositions(game) ? [] : customMode ? [...new Set([...positions.filter(value => !labels.positions.includes(value)), ...(customPosition.trim() ? [customPosition.trim()] : [])])] : positions.filter(value => labels.positions.includes(value));
                  if (hasPositions(game) && customMode && !chosen.length) throw new Error("Enter a custom position.");
                  await onSave({ position: chosen[0] || "", positions: chosen, character: character.trim() });
                } onClose(); } catch (e) { setError((e as Error).message); } finally { setSaving(false); } })(); }} />
        </ScrollView>}
      </View>
    </View>
  </Modal>;
}
const s = StyleSheet.create({ backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.72)", alignItems: "center", justifyContent: "center", padding: 24 }, dialog: { width: "100%", maxWidth: 402, maxHeight: "90%", backgroundColor: colors.card, borderRadius: 24, overflow: "hidden" } });
