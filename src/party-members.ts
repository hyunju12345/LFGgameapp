import type { Party } from "./data";
export function withoutPartyMember(party: Party, target: string, actor: string): Party {
  if (party.owner !== actor) throw new Error("Only the party owner can remove members.");
  if (target === party.owner) throw new Error("The owner cannot remove themselves.");
  if (!party.members.some(member => member.id === target)) throw new Error("This player is no longer a member.");
  const players = { ...(party.memberDetails?.players || {}) }; delete players[target];
  return { ...party, members: party.members.filter(member => member.id !== target), memberDetails: party.memberDetails ? { ...party.memberDetails, players } : undefined };
}
