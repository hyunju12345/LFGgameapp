import test from "node:test";
import assert from "node:assert/strict";
import { friendPartyFor } from "../src/friend-party.ts";
test("friend cards use existing parties, prefer friend-owned parties, and fall back to profile", () => {
  const shared = { id: "shared", owner: "me", active: true, members: [{id:"may"}] };
  const owned = { id: "mays-party", owner: "may", members: [{id:"may"}] };
  assert.equal(friendPartyFor([shared, owned], "may").id, "mays-party");
  assert.equal(friendPartyFor([shared], "may").id, "shared");
  assert.equal(friendPartyFor([shared, owned], "jessica"), undefined);
  assert.equal(friendPartyFor([], "may"), undefined);
});
