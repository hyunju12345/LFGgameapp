import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MemberGameDetails, memberDetailLabels } from "./party-member-details";
import { Avatar, Button, Field, colors, styles } from "./ui";
export function PartyMemberSheet({ name, game, detail, onClose, onSave, onProfile }: { name: string; game: string; detail?: MemberGameDetails; onClose: () => void; onSave?: (value: MemberGameDetails) => void; onProfile?: () => void }) {
  const labels = memberDetailLabels(game);
  const [position, setPosition] = useState(detail?.position || "");
  const [character, setCharacter] = useState(detail?.character || "");
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close member details" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View style={s.dialog} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 24 }}>
          <View style={[styles.row, { gap: 16 }]}><Avatar name={name} size={48} /><View style={{ flex: 1, gap: 4 }}><Text style={styles.title}>{name}</Text><Text style={styles.muted}>Party game details</Text></View></View>
          <View style={{ gap: 8 }}><Text style={styles.label}>{labels.position}</Text>
            {onSave ? <>
              {labels.positions.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{labels.positions.map(value => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={value} accessibilityState={{ checked: position === value }} onPress={() => setPosition(position === value ? "" : value)} style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: position === value ? colors.brand : colors.field, backgroundColor: position === value ? colors.brand : colors.bg }}><Text style={[styles.text, { color: position === value ? colors.bg : colors.text }]}>{value}</Text></Pressable>)}</View>}
              <Field accessibilityLabel={`${name} ${labels.position}`} placeholder="Enter a role or leave blank" value={position} onChangeText={setPosition} maxLength={40} />
            </> : <Text style={styles.text}>{position || "Not set"}</Text>}
          </View>
          <View style={{ gap: 8 }}><Text style={styles.label}>{labels.character}</Text>{onSave ? <Field accessibilityLabel={`${name} ${labels.character}`} placeholder={`Enter ${labels.character.toLowerCase()} name`} value={character} onChangeText={setCharacter} maxLength={40} /> : <Text style={styles.text}>{character || "Not set"}</Text>}</View>
          {onSave && <Text style={styles.muted}>Planned picks for this party. These aren’t live in-game selections. Changes are saved with the party.</Text>}
          {onProfile && <Button secondary title="View profile" onPress={onProfile} />}
          <Button title={onSave ? "Done" : "Close"} onPress={() => { if (onSave) onSave({ position: position.trim(), character: character.trim() }); onClose(); }} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
const s = StyleSheet.create({ backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.72)", alignItems: "center", justifyContent: "center", padding: 24 }, dialog: { width: "100%", maxWidth: 402, maxHeight: "90%", backgroundColor: colors.card, borderRadius: 24, overflow: "hidden" } });
