export const journeyGames = [
  { id: "lol", name: "League of Legends", modes: ["Normal Draft", "ARAM", "Ranked Solo/Duo"], capacity: 5, modeLabel: "Game map", characterLabel: "Champion" },
  { id: "mario-kart", name: "Mario Kart", modes: ["Grand Prix", "VS Race", "Battle"], capacity: 4, modeLabel: "Race mode", characterLabel: "Character" },
  { id: "super-smash-bros", name: "Super Smash Bros. Ultimate", modes: ["Free-for-All", "Team Battle", "1-on-1"], capacity: 4, modeLabel: "Battle mode", characterLabel: "Fighter" },
];
export const journeyGame = (id: string) => journeyGames.find(game => game.id === id);
export const modeLabelFor = (id: string) => journeyGame(id)?.modeLabel || "Game mode";
export const hasPositions = (id: string) => ["lol", "valorant", "overwatch"].includes(id);
// Add the new defaults once, while allowing players to deselect them afterward.
export function migrateJourneyLibrary<T extends { id: string }>(saved: T[], defaults: T[]) {
  return [...saved, ...defaults.filter(game => ["mario-kart", "super-smash-bros"].includes(game.id) && !saved.some(item => item.id === game.id))];
}
