import type { Party, Player } from "./data";
export type MatchContext = { game: string; positions: string[]; style: string; rank?: string };
// Explicit prototype game profiles, not inferred live game activity.
const demoProfiles: Record<string, Record<string, string[]>> = {
  alex: { lol: ["Bot"], valorant: ["Duelist"], "mario-kart": [] },
  hailey: { lol: ["Support"], valorant: ["Controller"], "super-smash-bros": [] },
  eric: { lol: ["Jungle", "Mid"], overwatch: ["Damage"], "mario-kart": [] },
  phill: { lol: ["Top"], "super-smash-bros": [] },
  luke: { lol: ["Mid"], valorant: ["Initiator"], "super-smash-bros": [] },
  gloria: { valorant: ["Sentinel"], overwatch: ["Support"], "mario-kart": [] },
  may: { lol: ["Mid"], "mario-kart": [] },
  jessica: { valorant: ["Duelist"] }, lemon: { overwatch: ["Tank"], "super-smash-bros": [] },
};
// Short card copy uses observed preferences, never setup instructions or invented traits.
function recommendationReason(player: Player, context: MatchContext, sameStyle: boolean, roleReason: string, roleMatch: boolean) {
  const preferences = player.playPreferences || [];
  const hours = preferences.find(value => /\d{1,2}:\d{2}.*\d{1,2}:\d{2}/.test(value));
  const voice = preferences.includes("Voice chat") ? "enjoys voice chat" : preferences.includes("No mic") ? "prefers games without voice chat" : "";
  const casual = /chill|casual|fun/i.test(player.style);
  const goalLabel = /competitive/i.test(player.style) ? "Competitive play" : casual ? "Casual play" : "Same game";
  const voiceLabel = voice ? preferences.includes("No mic") ? "No mic" : "Voice chat" : "";
  const hourStart = hours ? Number(hours.split(":")[0]) : undefined;
  const schedule = hourStart === undefined ? "" : hourStart >= 22 ? "Late-night player" : hourStart >= 17 ? "Evening player" : "Daytime player";
  if (voiceLabel) return `${schedule || goalLabel} · ${voiceLabel}`;
  if (schedule) return `${goalLabel} · ${schedule.replace(" player", "")}`;
  const sameRank = player.game === context.game && context.rank && !/casual|unranked|unknown/i.test(context.rank) && player.rank === context.rank;
  if (sameRank) return "Similar rank · Shared game";
  if (roleMatch && sameStyle) return "Similar style · Roles fit";
  return `${goalLabel} · ${player.online ? "Online now" : "Shared game"}`;
}
export function contextualPlayer(player: Player, context: MatchContext, parties: Party[], demo = false): Player | null {
  const knownParty = parties.find(p => p.game === context.game && p.members.some(m => m.id === player.id));
  const sample = demo ? demoProfiles[player.id]?.[context.game] ?? (player.game === context.game ? player.demoRoles : undefined) : undefined;
  if (demo && demoProfiles[player.id] && sample === undefined && !knownParty) return null;
  if (sample === undefined && player.game !== context.game && !knownParty) return null;
  const detail = knownParty?.memberDetails?.game === context.game ? knownParty.memberDetails.players[player.id] : undefined;
  const theirs = detail ? detail.positions ?? (detail.position ? [detail.position] : []) : sample || [];
  const yours = context.positions;
  const positionGame = ["lol", "valorant", "overwatch"].includes(context.game);
  const flexible = yours.includes("Fill") || theirs.includes("Fill");
  const complementary = yours.length > 0 && theirs.some(role => !yours.includes(role));
  const differentOnly = complementary && !theirs.some(role => yours.includes(role));
  const roleKnown = yours.length > 0 && theirs.length > 0;
  const lanePair = context.game === "lol" && (yours.includes("Support") && theirs.includes("Bot") || yours.includes("Bot") && theirs.includes("Support"));
  const roleScore = !positionGame ? 35 : !roleKnown ? 0 : flexible ? 28 : lanePair ? 35 : differentOnly ? 30 : complementary ? 25 : 10;
  const casual = (style: string) => /chill|casual|fun/i.test(style);
  const otherStyle = demo && player.id === "luke" ? "Competitive" : player.style;
  const sameStyle = otherStyle === context.style || casual(otherStyle) && casual(context.style);
  const roleReason = !positionGame ? "Same game" : !yours.length ? "Set your position to compare roles" : !theirs.length ? "Their position isn’t set yet" : flexible ? "Flexible roles fit your party" : complementary ? `${theirs.join(" / ")} complements your ${yours.join(" / ")}` : `Both prefer ${theirs.join(" / ")}`;
  const compatibility: NonNullable<Player["compatibility"]> = [
    { label: "Plays the selected game", status: "match" },
    ...(positionGame ? [{ label: roleReason, status: !roleKnown ? "partial" as const : complementary || flexible ? "match" as const : "different" as const }] : []),
    { label: sameStyle ? "Similar playstyle" : "Different playstyles", status: sameStyle ? "match" : "different" },
    { label: player.online ? "Online now" : "Currently offline", status: player.online ? "match" : "different" },
  ];
  return { ...player, style: otherStyle, game: context.game, match: 40 + roleScore + (sameStyle ? 15 : 0) + (player.online ? 10 : 0), reason: recommendationReason({ ...player, style: otherStyle }, context, sameStyle, roleReason, roleKnown && (complementary || flexible)), compatibility };
}
export function recommendPlayers(players: Player[], context: MatchContext, parties: Party[], demo = false) {
  const primary = players.filter(player => player.game === context.game);
  const pool = demo && primary.filter(player => player.friendStatus !== "accepted").length >= 5 ? primary : players;
  return pool.map(player => contextualPlayer(player, context, parties, demo)).filter((player): player is Player => player !== null).sort((a, b) => (b.match || 0) - (a.match || 0) || a.name.localeCompare(b.name));
}
