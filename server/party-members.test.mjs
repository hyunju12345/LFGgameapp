import test from "node:test";
import assert from "node:assert/strict";
import { withoutPartyMember } from "../src/party-members.ts";
test("removing a member keeps capacity and clears their picks with owner-only permissions", () => {
  const party = { owner: "a", capacity: 5, members: [{ id: "a" }, { id: "b" }], memberDetails: { game: "lol", players: { b: { positions: ["Support"] } } } };
  assert.throws(() => withoutPartyMember(party, "b", "b"), /owner/);
  assert.throws(() => withoutPartyMember(party, "a", "a"), /themselves/);
  const next = withoutPartyMember(party, "b", "a");
  assert.equal(next.capacity, 5); assert.equal(next.members.length, 1); assert.equal(next.memberDetails.players.b, undefined);
  assert.equal(party.members.length, 2);
});
