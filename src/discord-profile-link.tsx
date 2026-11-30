import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { normalizeDiscordLink } from "./discord-link";
import { Button, ErrorText, styles } from "./ui";
export function DiscordProfileLink({ link }: { link?: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true); setError("");
    try { const url = normalizeDiscordLink(link); if (url) await Linking.openURL(url); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <View style={styles.section}>
    <Text style={styles.label}>Discord channel</Text>
    {link ? <><Text selectable style={styles.muted}>{link}</Text><Button secondary title="Open Discord channel" busy={busy} onPress={() => void open()} /></> : <Text style={styles.muted}>No Discord channel added yet.</Text>}
    <ErrorText message={error} />
  </View>;
}
