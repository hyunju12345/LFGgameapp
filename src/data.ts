import { previewMatchFor } from "./preview-match";
import type { ImageSourcePropType } from "react-native";
export type Player = {
  friendCode?: string;
  discord_url?: string;
  id: string;
  name: string;
  game: string;
  style: string;
  rank: string;
  online: boolean;
  friendStatus?: string | null;
  incoming?: boolean;
  match?: number;
  reason?: string;
  playPreferences?: string[];
  compatibility?: { label: string; status: "match" | "partial" | "different" }[];
};
export type Party = {
  memberDetails?: import("./party-member-details").PartyMemberDetails;
  preferences?: import("./party-preferences").PartyPreferences;
  id: string;
  owner: string;
  name: string;
  game: string;
  mode: string;
  tags: string[];
  capacity: number;
  is_open: boolean;
  invited?: boolean;
  pendingInvites?: number;
  pendingPlayers?: Player[];
  discord_url?: string;
  status?: string;
  active?: boolean;
  gameInfo?: CatalogueGame;
  members: Player[];
};
export type Message = {
  id: string;
  user_id: string;
  name: string;
  body: string;
  created: number;
};
export type CatalogueGame = { id: string; steamId?: number; name?: string; imageUrl?: string; modes?: string[] };
export type Game = { id: string; steamId?: number; name: string; image: ImageSourcePropType; modes: string[] };
export type Bootstrap = { user: Player; users: Player[]; parties: Party[]; currentPartyId?: string | null; gameCatalog?: CatalogueGame[] };
export const games: Game[] = [
  {
    id: "lol",
    name: "League of Legends",
    image: require("../assets/figma/b64d6.png"),
    modes: ["Normal Draft", "ARAM", "Ranked Solo/Duo"],
  },
  {
    id: "valorant",
    name: "VALORANT",
    image: require("../assets/figma/dc830.png"),
    modes: ["Unrated", "Competitive", "Swiftplay"],
  },
  {
    id: "overwatch",
    name: "Overwatch",
    image: require("../assets/figma/66292.png"),
    modes: ["Quick Play", "Competitive", "Arcade"],
  },
  {
    id: "minecraft",
    name: "Minecraft",
    image: require("../assets/figma/68de9.png"),
    modes: ["Survival", "Creative", "Adventure"],
  },
  {
    id: "stardew",
    name: "Stardew Valley",
    image: require("../assets/figma/46416.png"),
    modes: ["Co-op Farm", "New Farm"],
  },
  {
    id: "roblox",
    name: "Roblox",
    image: require("../assets/figma/e312f.png"),
    modes: ["Discover", "Friends"],
  },
];
export const libraryDefaults: Game[] = [games[0],
  { id: "steam:477160", steamId: 477160, name: "Human: Fall Flat", image: require("../assets/figma/85abf.png"), modes: ["Default"] },
  { id: "steam:1262540", steamId: 1262540, name: "Need for speed", image: require("../assets/figma/a0440.png"), modes: ["Default"] },
  { id: "steam:467360", steamId: 467360, name: "Off-peak", image: require("../assets/figma/ce94e.png"), modes: ["Default"] },
];
const catalogue = new Map<string, Game>([...games, ...libraryDefaults].map(game => [game.id, game]));
catalogue.set("mario-kart", { id: "mario-kart", name: "Mario Kart", image: require("../assets/figma/b14d6.png"), modes: ["Grand Prix", "VS Race", "Battle"] });
export function registerGames(items: CatalogueGame[]): Game[] {
  return items.map(item => {
    const existing = catalogue.get(item.id);
    if (existing) {
      if (!libraryDefaults.some(game => game.id === item.id) && !games.some(game => game.id === item.id)) {
        const updated = { ...existing, name: item.name || existing.name, image: item.imageUrl ? { uri: item.imageUrl } : existing.image, modes: item.modes?.length ? item.modes : existing.modes };
        catalogue.set(item.id, updated);
        return updated;
      }
      return existing;
    }
    const game: Game = { id: item.id, steamId: item.steamId, name: item.name || "Steam game", image: item.imageUrl ? { uri: item.imageUrl } : { uri: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id.slice(6)}/header.jpg` }, modes: item.modes?.length ? item.modes : ["Default"] };
    catalogue.set(game.id, game);
    return game;
  });
}
export const gameById = (id?: string): Game => catalogue.get(id || "lol") || (id?.startsWith("steam:") ? registerGames([{id}])[0] : games[0]);
export function updateCatalogueGame(item: CatalogueGame): Game {
  if (libraryDefaults.some(game => game.id === item.id)) return gameById(item.id);
  catalogue.delete(item.id);
  return registerGames([item])[0];
}
export const avatars = {
  ian: require("../assets/figma/1d51b.png"),
  martin: require("../assets/figma/fc5bb.png"),
  raina: require("../assets/figma/6cacd.png"),
  may: require("../assets/figma/96ea3.png"),
  jessica: require("../assets/figma/08549.png"),
  lemon: require("../assets/figma/61e34.png"),
  alex: require("../assets/figma/f5448.png"),
  hailey: require("../assets/figma/2dc40.png"),
  eric: require("../assets/figma/ba89a.png"),
  phill: require("../assets/figma/94d7a.png"),
  luke: require("../assets/figma/6f074.png"),
  gloria: require("../assets/figma/1303b.png"),
  sam: require("../assets/figma/fa532.png"),
  jun: require("../assets/figma/f0722.png"),
  partyMay: require("../assets/figma/b71a8.png"),
  partyAlex: require("../assets/figma/b5f22.png"),
};
export const avatarFor = (name: string) =>
  avatars[name.toLowerCase() as keyof typeof avatars] || avatars.raina;
const player = (id: string, name: string, game = "lol"): Player => ({
  id,
  name,
  game,
  style: "Chill",
  rank: "Casual",
  online: true,
  friendStatus: "accepted",
});
export const preview: Bootstrap = {
  user: player("preview", "Raina"),
  users: [
    player("may", "May"),
    player("jessica", "Jessica", "valorant"),
    player("lemon", "Lemon", "overwatch"),
    ...["Alex", "Hailey", "Eric", "Phill", "Luke", "Gloria"].map(name => ({
      ...player(name.toLowerCase(), name),
      friendStatus: null,
      ...previewMatchFor(name.toLowerCase()),
    })),
  ],
  parties: [
    {
      id: "preview-party",
      owner: "may",
      name: "May’s game",
      game: "lol",
      mode: "ARAM",
      tags: ["Chill", "Every night", "For fun", "Voice chat"],
      capacity: 5,
      is_open: true,
      members: [
        player("may", "May"),
        player("alex", "Alex"),
        player("sam", "Sam"),
        player("jun", "Jun"),
      ],
    },
  ],
};
