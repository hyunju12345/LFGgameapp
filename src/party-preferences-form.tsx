import React from "react";
import { Pressable, Text, View } from "react-native";
import { Field, colors, styles } from "./ui";
import { PartyPreferences, goalLabels, microphoneLabels } from "./party-preferences";
export function PartyPreferencesForm({ value, onChange }: { value: PartyPreferences; onChange: (value: PartyPreferences) => void }) {
  function choices<T extends string>(label: string, options: Record<T, string>, selected: T, select: (key: T) => void) {
    return <View style={{ gap: 8 }}><Text style={[styles.label, styles.cardTextInset]}>{label}</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(Object.keys(options) as T[]).map(key => <Pressable key={key} accessibilityRole="radio" accessibilityLabel={options[key]} accessibilityState={{ checked: key === selected }} onPress={() => select(key)} style={{ minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: key === selected ? colors.brand : colors.field, backgroundColor: key === selected ? colors.brand : colors.card }}><Text style={[styles.text, { color: key === selected ? colors.bg : colors.text }]}>{options[key]}</Text></Pressable>)}</View></View>;
  }
  return <View style={{ gap: 24 }}>
    <View style={{ gap: 8 }}><Text style={[styles.title, styles.cardTextInset]}>Party Preferences</Text><Text style={[styles.muted, styles.cardTextInset]}>Let teammates know what to expect before they join.</Text></View>
    {choices("Play goal", goalLabels, value.goal, goal => onChange({ ...value, goal }))}
    <Text style={[styles.muted, styles.cardTextInset]}>{value.goal === "competitive" ? "Play to win. Coordinate and focus on the result." : value.goal === "practice" ? "Learn, try new strategies and improve together." : "Relax and have fun. Winning is a bonus."}</Text>
    {choices("Microphone", microphoneLabels, value.microphone, microphone => onChange({ ...value, microphone }))}
    <Text style={[styles.muted, styles.cardTextInset]}>{value.microphone === "required" ? "Everyone should be ready to speak on Discord." : value.microphone === "off" ? "No microphone needed. This party won’t use voice chat." : "Voice is welcome, but speaking is not required."}</Text>
    {choices("How many rounds?", { flexible: "Flexible", "1": "1 round", "3": "3 rounds", "5": "5 rounds", custom: "Custom" }, value.rounds === null ? "flexible" : [1, 3, 5].includes(value.rounds) ? String(value.rounds) : "custom", key => onChange({ ...value, rounds: key === "flexible" ? null : key === "custom" ? 2 : Number(key) }))}
    {value.rounds !== null && <Field accessibilityLabel="Planned round count" placeholder="1–99 rounds" keyboardType="number-pad" maxLength={2} value={value.rounds === 0 ? "" : String(value.rounds)} onChangeText={text => onChange({ ...value, rounds: Number(text.replace(/[^0-9]/g, "")) })} />}
    <Text style={[styles.muted, styles.cardTextInset]}>A session plan, not a limit. You can agree to keep playing together.</Text>
  </View>;
}
