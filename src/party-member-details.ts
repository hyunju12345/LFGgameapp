import { hasPositions, journeyGame } from "./game-definitions.ts";
export type MemberGameDetails = { position: string; positions?: string[]; character: string };
export function memberPositions(detail?: MemberGameDetails): string[] {
  return detail?.positions ?? (detail?.position ? [detail.position] : []);
}
export function memberPositionSummary(detail?: MemberGameDetails): string {
  const positions = memberPositions(detail);
  return positions.length ? positions[0] + (positions.length > 1 ? ` +${positions.length - 1}` : "") : "Not set";
}
export function memberGameSummary(game: string, detail?: MemberGameDetails): string {
  if (hasPositions(game)) return memberPositionSummary(detail);
  return detail?.character || `Choose ${(journeyGame(game)?.characterLabel || "character").toLowerCase()}`;
}
export type PartyMemberDetails = { game: string; players: Record<string, MemberGameDetails> };
// Keep choices small and allow a custom value: games and modes use different roles.
export function memberDetailLabels(game: string) {
  if (game === "lol") return { position: "Position", character: "Champion", positions: ["Top", "Jungle", "Mid", "Bot", "Support", "Fill"] };
  if (game === "valorant") return { position: "Role", character: "Agent", positions: ["Duelist", "Initiator", "Controller", "Sentinel", "Fill"] };
  if (game === "overwatch") return { position: "Role", character: "Hero", positions: ["Tank", "Damage", "Support", "Fill"] };
  if (game === "mario-kart") return { position: "Race role", character: "Character", positions: [] as string[] };
  if (game === "super-smash-bros") return { position: "Team role", character: "Fighter", positions: [] as string[] };
  return { position: "Role", character: "Character", positions: [] as string[] };
}
export function normalizeMemberDetails(value: unknown, game: string, memberIds: string[]): PartyMemberDetails {
  if (value === undefined || value === null) return { game, players: {} };
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Choose valid member details.");
  const data = value as Record<string, unknown>;
  if (data.game !== game) return { game, players: {} };
  if (!data.players || typeof data.players !== "object" || Array.isArray(data.players)) throw new Error("Choose valid member details.");
  const players: Record<string, MemberGameDetails> = {};
  for (const [id, detail] of Object.entries(data.players)) {
    if (!memberIds.includes(id)) throw new Error("Only joined party members can have game details.");
    if (!detail || typeof detail !== "object" || Array.isArray(detail)) throw new Error("Choose valid member details.");
    const d = detail as Record<string, unknown>;
    if (typeof d.position !== "string" || typeof d.character !== "string" || d.position.trim().length > 40 || d.character.trim().length > 40) throw new Error("Use 40 characters or fewer for each member detail.");
    const rawPositions = d.positions ?? (d.position.trim() ? [d.position] : []);
    if (!Array.isArray(rawPositions) || rawPositions.length > 10 || rawPositions.some(value => typeof value !== "string" || value.trim().length > 40)) throw new Error("Choose up to 10 positions, each 40 characters or fewer.");
    const positions = [...new Set((rawPositions as string[]).map(value => value.trim()).filter(Boolean))];
    players[id] = { position: positions[0] || "", positions, character: d.character.trim() };
  }
  return { game, players };
}
