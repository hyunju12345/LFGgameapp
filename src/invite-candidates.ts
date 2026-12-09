import type { Player } from "./data";
export function eligibleInvitePlayers(players: Player[], self: string, excluded: string[]) {
  const ids = new Set<string>([self, ...excluded]);
  return players.filter(player => { if (ids.has(player.id)) return false; ids.add(player.id); return true; });
}
export function parseExcludedPlayers(value?: string): string[] {
  try { const parsed: unknown = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []; } catch { return []; }
}
