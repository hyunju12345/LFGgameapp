import { useEffect, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
export type RecommendationMemory = { game?: string; positions: Record<string, string[]> };
const empty: RecommendationMemory = { positions: {} };
const memories = new Map<string, RecommendationMemory>();
const pending = new Map<string, Promise<void>>();
const writes = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
const subscribe = (callback: () => void) => { listeners.add(callback); return () => { listeners.delete(callback); }; };
const key = (user: string) => `tomoru.recommendations.${user}`;
async function hydrate(user: string) {
  if (!pending.has(user)) pending.set(user, (async () => {
    try {
      const raw = Platform.OS === "web" ? localStorage.getItem(key(user)) : await SecureStore.getItemAsync(key(user));
      if (raw) { const value = JSON.parse(raw); if (value && typeof value.positions === "object") memories.set(user, value); }
    } catch { /* Fall back to current party until saved preferences are available. */ }
    listeners.forEach(listener => listener());
  })());
  await pending.get(user);
}
export function useRecommendationMemory(user: string) {
  const value = useSyncExternalStore(subscribe, () => memories.get(user) || empty, () => empty);
  useEffect(() => { void hydrate(user); }, [user]);
  return value;
}
export async function rememberGameContext(user: string, game: string, positions?: string[]) {
  if (!game) return;
  const next = (writes.get(user) || Promise.resolve()).catch(() => {}).then(async () => {
    await hydrate(user);
    const current = memories.get(user) || empty;
    const value = { game, positions: { ...current.positions, ...(positions !== undefined ? { [game]: positions } : {}) } };
    const raw = JSON.stringify(value);
    if (Platform.OS === "web") localStorage.setItem(key(user), raw);
    else await SecureStore.setItemAsync(key(user), raw);
    memories.set(user, value);
    listeners.forEach(listener => listener());
  });
  writes.set(user, next);
  await next;
}
