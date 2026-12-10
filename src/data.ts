import { journeyGames } from "./game-definitions";
import { previewMatchFor } from "./preview-match";
import type { ImageSourcePropType } from "react-native";
export type Player = {
  demoRoles?: string[];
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
export type AppNotification = { id: string; kind: "friend" | "party" | "join-request" | "friend-accepted" | "invite-accepted" | "request-accepted"; targetId: string; name: string; title: string; detail: string };
export type Party = {
  joinRequests?: Player[];
  requested?: boolean;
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
export type Bootstrap = { notifications?: AppNotification[]; user: Player; users: Player[]; parties: Party[]; currentPartyId?: string | null; gameCatalog?: CatalogueGame[] };
export const games: Game[] = [
  ...journeyGames.filter(game => game.id !== "lol").map(game => ({ id: game.id, name: game.name, modes: game.modes, image: game.id === "mario-kart" ? require("../assets/figma/b14d6.png") : require("../assets/games/super-smash-bros.jpg") })),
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
export const libraryDefaults: Game[] = [
  ...journeyGames.map(item => games.find(game => game.id === item.id)!),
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
export const gameById = (id?: string): Game => catalogue.get(id || "lol") || (id?.startsWith("steam:") ? registerGames([{id}])[0] : games.find(game => game.id === "lol")!);
export function updateCatalogueGame(item: CatalogueGame): Game {
  if (libraryDefaults.some(game => game.id === item.id)) return gameById(item.id);
  catalogue.delete(item.id);
  return registerGames([item])[0];
}
export const avatars = {
  lia: require("../assets/figma/5e79b.png"),
  mochi: require("../assets/avatars/unique/mochi.png"),
  boo: require("../assets/avatars/unique/boo.png"),
  rooky: require("../assets/avatars/unique/rooky.png"),
  sage: require("../assets/avatars/unique/sage.png"),
  rio: require("../assets/avatars/unique/rio.png"),
  nova: require("../assets/avatars/web/green.jpeg"),
  kai: require("../assets/avatars/web/fox.png"),
  sora: require("../assets/avatars/web/penguin.webp"),
  milo: require("../assets/avatars/web/bear.png"),
  yuna: require("../assets/avatars/unique/yuna.png"),
  ren: require("../assets/figma/928a7.png"),
  eli: require("../assets/avatars/unique/eli.png"),
  ari: require("../assets/avatars/unique/ari.png"),
  finn: require("../assets/figma/97223.png"),
  theo: require("../assets/avatars/unique/theo.png"),
  mario: require("../assets/figma/join-requests/mario.png"),
  jinwoo: require("../assets/figma/join-requests/jinwoo.png"),
  peach: require("../assets/avatars/unique/peach.png"),
  toad: require("../assets/avatars/unique/toad.png"),
  coco: require("../assets/avatars/unique/coco.png"),
  rex: require("../assets/avatars/unique/rex.png"),
  luna: require("../assets/avatars/unique/luna.png"),
  zane: require("../assets/avatars/unique/zane.png"),
  nico: require("../assets/avatars/unique/nico.png"),
  ivy: require("../assets/avatars/unique/ivy.png"),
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
    ...[
      ["valorant", "Nova", "Duelist"], ["valorant", "Kai", "Initiator"], ["valorant", "Yuna", "Controller"], ["valorant", "Ren", "Sentinel"], ["valorant", "Eli", "Fill"],
      ["overwatch", "Sora", "Tank"], ["overwatch", "Milo", "Support"], ["overwatch", "Ari", "Damage"], ["overwatch", "Finn", "Support"], ["overwatch", "Theo", "Tank"],
      ["mario-kart", "Mario", ""], ["mario-kart", "Jinwoo", ""], ["mario-kart", "Peach", ""], ["mario-kart", "Toad", ""], ["mario-kart", "Coco", ""], ["mario-kart", "Boo", ""], ["mario-kart", "Rooky", ""],
      ["super-smash-bros", "Rex", ""], ["super-smash-bros", "Luna", ""], ["super-smash-bros", "Zane", ""], ["super-smash-bros", "Nico", ""], ["super-smash-bros", "Ivy", ""], ["super-smash-bros", "Sage", ""], ["super-smash-bros", "Rio", ""],
    ].map(([game, name, role], index) => ({ ...player(name.toLowerCase(), name, game), friendStatus: ["Toad", "Luna", "Peach", "Rex"].includes(name) ? "accepted" : null, style: index % 3 === 0 ? "Competitive" : "Chill", rank: game === "valorant" ? "Gold" : "Casual", demoRoles: role ? [role] : [], playPreferences: [index % 3 === 0 ? "Competitive" : "For fun", index % 3 === 0 ? "22:00–24:00" : index % 3 === 1 ? "19:00–23:00" : "14:00–18:00", index % 2 ? "No mic" : "Voice chat"] })),
    { ...player("lia", "Lia"), online: false },
    player("mochi", "Mochi", "valorant"),
    player("ian", "Ian"),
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
