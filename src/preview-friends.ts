import { useEffect, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { Player } from "./data";
type Decisions = Record<string, "accepted" | "rejected" | "pending">;
let decisions: Decisions = {}; let hydrated = false;
const listeners = new Set<() => void>();
const key = "tomoru.preview.friends.v1";
const emit = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
async function hydrate() {
  if (hydrated) return; hydrated = true;
  try { const raw = Platform.OS === "web" ? localStorage.getItem(key) : await SecureStore.getItemAsync(key); if (raw) decisions = { ...JSON.parse(raw), ...decisions }; emit(); } catch {}
}
export function usePreviewFriendDecisions() { const state = useSyncExternalStore(subscribe, () => decisions, () => decisions); useEffect(() => { void hydrate(); }, []); return state; }
export function applyPreviewFriendDecision(player: Player, state: Decisions): Player {
  if (state[player.id]) return { ...player, friendStatus: state[player.id] === "accepted" ? "accepted" : state[player.id] === "pending" ? "pending" : null, incoming: false };
  if (player.id === "nova") return { ...player, friendStatus: "pending", incoming: false };
  return ["mario", "jinwoo"].includes(player.id) ? { ...player, friendStatus: "pending", incoming: true } : player;
}
export async function resolvePreviewFriend(id: string, accept: boolean) {
  await hydrate(); const next: Decisions = { ...decisions, [id]: accept ? "accepted" : "rejected" };
  if (Platform.OS === "web") localStorage.setItem(key, JSON.stringify(next)); else await SecureStore.setItemAsync(key, JSON.stringify(next));
  decisions = next; emit();
}

export async function sendPreviewFriend(id: string) {
  await hydrate(); const next: Decisions = { ...decisions, [id]: "pending" };
  if (Platform.OS === "web") localStorage.setItem(key, JSON.stringify(next)); else await SecureStore.setItemAsync(key, JSON.stringify(next));
  decisions = next; emit();
}
