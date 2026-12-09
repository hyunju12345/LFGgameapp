import type { Party } from "./data";
// Prefer a friend's own party. Never navigate to an ID absent from the live list.
export function friendPartyFor(parties: Party[], friendId: string): Party | undefined {
  return parties.filter(party => party.members.some(member => member.id === friendId))
    .sort((a, b) => Number(b.owner === friendId) - Number(a.owner === friendId) || Number(!!b.active) - Number(!!a.active))[0];
}
