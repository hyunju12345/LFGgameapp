import { useEffect, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { clearPreviewMessages } from "./conversation-preview";
import { Party, Player, preview, registerGames } from "./data";
const member = (id: string, name: string): Player => ({ id, name, game: "lol", style: "Chill", rank: "Casual", online: true });
const squad = [preview.user, member("ian", "Ian"), member("martin", "Martin"), preview.users.find(player => player.id === "jessica")!, preview.users.find(player => player.id === "may")!];
const person = (id: string): Player => preview.users.find(player => player.id === id) || member(id, id);
const picks = (game: string, characters: Record<string, string>) => ({ game, players: Object.fromEntries(Object.entries(characters).map(([id, character]) => [id, { position: "", positions: [], character }])) });
export const demoParties: Party[] = [
  ...preview.parties,
  { id: "pending-lol-demo", owner: "alex", name: "Team Faker", game: "lol", mode: "Normal Draft", tags: ["For fun"], capacity: 5, is_open: false, members: [person("alex"), person("eric")], requested: true, joinRequests: [preview.user] },
  { id: "mochi-full-party", owner: "mochi", name: "Mochi’s Full Squad", game: "valorant", mode: "Unrated", tags: ["For fun"], capacity: 5, is_open: true, members: [person("mochi"), person("kai"), person("yuna"), person("ren"), person("eli")], status: "Full · 5/5" },
  { id: "team-korea", owner: "preview", name: "Team Korea", game: "lol", mode: "Normal Draft", tags: ["Chill", "For fun"], capacity: 5, is_open: false, members: squad.slice(0, 3), joinRequests: [member("mario", "Mario"), member("jinwoo", "Jinwoo")], status: "Ready to play", active: true },
  { id: "team-parsons", owner: "harry", name: "Team Parsons", game: "valorant", mode: "Unrated", tags: ["For fun"], capacity: 5, is_open: false, members: [squad[1], squad[0], member("harry", "Harry")], status: "Last played 3d ago" },
  { id: "toad-lover", owner: "toad", name: "Rainbow Racers", game: "mario-kart", mode: "VS Race", tags: ["For fun"], capacity: 4, is_open: true, members: [person("toad"), person("coco")], memberDetails: picks("mario-kart", { "toad": "Toad", coco: "Yoshi" }), status: "Lobby · 2/4" },
  { id: "smash-luna", owner: "luna", name: "Smash After Class", game: "super-smash-bros", mode: "Free-for-All", tags: ["Chill"], capacity: 4, is_open: true, members: [person("luna"), person("nico")], memberDetails: picks("super-smash-bros", { "luna": "Kirby", nico: "Link" }), status: "Lobby · 2/4" },
  { id: "private-lol", owner: "ian", name: "Ian’s Ranked Squad", game: "lol", mode: "Ranked Solo/Duo", tags: ["Competitive"], capacity: 5, is_open: false, members: [person("ian"), person("eric")], status: "Approval required · 2/5" },
  { id: "private-kart", owner: "peach", name: "Peach’s Kart Club", game: "mario-kart", mode: "Grand Prix", tags: ["For fun"], capacity: 4, is_open: false, members: [person("peach"), person("jinwoo")], memberDetails: picks("mario-kart", { "peach": "Peach", jinwoo: "Mario" }), status: "Approval required · 2/4" },
  { id: "private-smash", owner: "rex", name: "Rex’s Team Battle", game: "super-smash-bros", mode: "Team Battle", tags: ["Practice"], capacity: 4, is_open: false, members: [person("rex"), person("zane")], memberDetails: picks("super-smash-bros", { "rex": "Fox", zane: "Pikachu" }), status: "Approval required · 2/4" },
  { id: "owned-kart", owner: "preview", name: "My Kart Crew", game: "mario-kart", mode: "VS Race", tags: ["For fun"], capacity: 4, is_open: false, members: [preview.user, person("coco")], joinRequests: [person("boo"), person("rooky")], memberDetails: picks("mario-kart", { preview: "Yoshi", coco: "Toad" }), status: "Ready to play" },
  { id: "owned-smash", owner: "preview", name: "My Smash Squad", game: "super-smash-bros", mode: "Team Battle", tags: ["Practice"], capacity: 4, is_open: false, members: [preview.user, person("nico")], joinRequests: [person("sage"), person("rio")], memberDetails: picks("super-smash-bros", { preview: "Kirby", nico: "Link" }), status: "Ready to play" },
  ...[
    { id: "invite-lol", owner: "hailey", name: "Hailey’s ARAM Night", game: "lol", mode: "ARAM", capacity: 5 },
    { id: "invite-kart", owner: "coco", name: "Coco’s Battle Room", game: "mario-kart", mode: "Battle", capacity: 4 },
    { id: "invite-smash", owner: "ivy", name: "Ivy’s Smash Arena", game: "super-smash-bros", mode: "Free-for-All", capacity: 4 },
  ].map(room => ({ ...room, is_open: false, invited: true, pendingInvites: 1, pendingPlayers: [preview.user], tags: ["For fun"], members: [person(room.owner)], status: `Invitation · 1/${room.capacity}` })),

];
registerGames([{ id: "mario-kart", name: "Mario Kart", modes: ["Grand Prix", "VS Race", "Battle"] }]);
const key = "tomoru.preview.parties.v1";
type StoredParty = Party & { deleted?: boolean };
let saved: StoredParty[] = [];
let hydrated = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
const snapshot = () => saved;
async function hydrate() {
  if (hydrated) return;
  hydrated = true;
  try {
    let value: string | null = null;
    if (Platform.OS === "web") value = localStorage.getItem(key);
    else {
      const count = Number(await SecureStore.getItemAsync(key + ".count")) || 0;
      if (count) value = (await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)))).join("");
    }
    if (value) { const parsed = JSON.parse(value); if (Array.isArray(parsed)) saved = [...saved, ...parsed.filter((party: Party) => !saved.some(item => item.id === party.id))]; }
    saved.forEach(party => { if (party.gameInfo) registerGames([party.gameInfo]); });
    listeners.forEach(listener => listener());
  } catch {}
}
export function usePreviewParties() {
  const created = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { void hydrate(); }, []);
  return [...created.filter(party => !party.deleted), ...demoParties.filter(party => !created.some(item => item.id === party.id))];
}
async function persist(next: StoredParty[]) {
  const value = JSON.stringify(next);
  if (Platform.OS === "web") localStorage.setItem(key, value);
  else {
    const chunks = value.match(/[\s\S]{1,450}/g) || ["[]"];
    for (let i = 0; i < chunks.length; i++) await SecureStore.setItemAsync(`${key}.${i}`, chunks[i]);
    await SecureStore.setItemAsync(key + ".count", String(chunks.length));
  }
  saved = next;
  listeners.forEach(listener => listener());
}
export async function savePreviewParty(party: Party) {
  await hydrate();
  await persist([party, ...saved.filter(item => item.id !== party.id)]);
}
export async function deletePreviewParty(id: string, owner: string) {
  await hydrate();
  const party = [...saved, ...demoParties].find(item => item.id === id);
  if (!party || party.owner !== owner) throw new Error("Only the party owner can delete this party.");
  await persist([{ ...party, deleted: true }, ...saved.filter(item => item.id !== id)]);
  clearPreviewMessages(`party:${id}`);
  if (id === "team-korea") clearPreviewMessages("party");
}
