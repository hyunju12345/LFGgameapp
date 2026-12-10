import React, { useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { DesignIcon } from "./figma-screens";
import { colors, styles } from "./ui";
export function FriendOptions({ name, onRemove }: { name: string; onRemove: () => Promise<void> }) {
  const [mode, setMode] = useState<"menu" | "confirm" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!busy) { setMode(null); setError(""); } };
  async function remove() {
    if (busy) return;
    setBusy(true); setError("");
    try { await onRemove(); setMode(null); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Profile options" onPress={() => setMode("menu")} hitSlop={8}><DesignIcon name="more" /></Pressable>
    <Modal transparent visible={mode !== null} animationType="fade" onRequestClose={close}>
      <View style={[StyleSheet.absoluteFill, mode === "confirm" && s.overlay]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close friend options" onPress={close} style={StyleSheet.absoluteFill} />
        {mode === "menu" ? <View style={s.menu}>
          <Pressable accessibilityRole="button" accessibilityLabel="Remove friend" onPress={() => setMode("confirm")} style={{ padding: 16 }}><Text style={s.danger}>Remove friend</Text></Pressable>
        </View> : <View accessibilityViewIsModal accessibilityLabel="Remove friend confirmation" style={s.dialog}>
          <Text style={styles.title}>Remove friend?</Text>
          <Text style={styles.muted}>Are you sure you want to remove {name} from your friends?</Text>
          {!!error && <Text accessibilityLiveRegion="polite" style={s.danger}>{error}</Text>}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancel friend removal" disabled={busy} onPress={close} style={s.button}><Text style={styles.text}>Cancel</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Confirm remove friend" disabled={busy} onPress={() => void remove()} style={[s.button, { backgroundColor: "#ff7575" }]}>{busy ? <ActivityIndicator color="black" /> : <Text style={[styles.text, { color: "#191919" }]}>Remove</Text>}</Pressable>
          </View>
        </View>}
      </View>
    </Modal>
  </>;
}
const s = StyleSheet.create({
  menu: { position: "absolute", top: 96, right: 20, minWidth: 180, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: "#474747" },
  danger: { color: "#ff7575", fontFamily: "Pretendard-Medium", fontSize: 16 },
  overlay: { alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.6)", padding: 24 },
  dialog: { width: "100%", maxWidth: 354, backgroundColor: colors.card, borderRadius: 16, padding: 24, gap: 16 },
  button: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 16, padding: 8 },
});
