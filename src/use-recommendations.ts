import { useStore } from "./store";
import { usePreviewParties } from "./party-preview";
import { useRecommendationMemory } from "./recommendation-memory";
import { recommendPlayers, contextualPlayer } from "./contextual-match";
import { memberPositions } from "./party-member-details";
import type { Player } from "./data";
export function useRecommendations(selectedGame?: string) {
  const { data, demo } = useStore();
  const previews = usePreviewParties();
  const memory = useRecommendationMemory(data.user.id);
  const parties = demo ? [...previews, ...data.parties] : data.parties;
  const current = parties.find(p => p.id === data.currentPartyId && p.members.some(m => m.id === data.user.id)) || parties.find(p => p.active && p.members.some(m => m.id === data.user.id));
  const game = selectedGame ?? memory.game ?? current?.game ?? data.user.game;
  const party = parties.find(p => p.game === game && p.members.some(m => m.id === data.user.id));
  const detail = party?.memberDetails?.game === game ? party.memberDetails.players[data.user.id] : undefined;
  const positions = memory.positions[game] ?? memberPositions(detail);
  const style = party?.preferences?.goal === "competitive" ? "Competitive" : party?.preferences?.goal === "casual" ? "Chill" : data.user.style;
  const context = { game, positions, style, rank: data.user.game === game ? data.user.rank : undefined };
  const players = recommendPlayers(data.users.filter(p => p.id !== data.user.id), context, parties, demo);
  return { game, positions, players, context, forPlayer: (player: Player) => contextualPlayer(player, context, parties, demo) };
}
