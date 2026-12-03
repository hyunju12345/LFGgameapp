export type PartyPreferences = {
  goal: "casual" | "competitive" | "practice";
  microphone: "optional" | "required" | "off";
  rounds: number | null;
};
export const defaultPartyPreferences: PartyPreferences = { goal: "casual", microphone: "optional", rounds: null };
export function normalizePartyPreferences(value: unknown): PartyPreferences {
  if (value === undefined || value === null) return { ...defaultPartyPreferences };
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Choose valid party preferences.");
  const p = value as Record<string, unknown>;
  if (!["casual", "competitive", "practice"].includes(p.goal as string)) throw new Error("Choose a play goal.");
  if (!["optional", "required", "off"].includes(p.microphone as string)) throw new Error("Choose a microphone preference.");
  if (p.rounds !== null && (!Number.isInteger(p.rounds) || Number(p.rounds) < 1 || Number(p.rounds) > 99)) throw new Error("Enter 1–99 rounds, or choose Flexible.");
  return { goal: p.goal, microphone: p.microphone, rounds: p.rounds } as PartyPreferences;
}
export const goalLabels = { casual: "Casual", competitive: "Competitive", practice: "Practice" };
export const microphoneLabels = { optional: "Mic optional", required: "Mic required", off: "No voice chat" };
