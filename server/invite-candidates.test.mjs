import test from "node:test";
import assert from "node:assert/strict";
import { eligibleInvitePlayers, parseExcludedPlayers } from "../src/invite-candidates.ts";
test("invite lists exclude self, existing members and duplicate players", () => {
  const players = ["me", "ian", "may", "may", "alex"].map(id => ({ id }));
  assert.deepEqual(eligibleInvitePlayers(players, "me", ["ian"]).map(p => p.id), ["may", "alex"]);
});
test("excluded player parameters tolerate invalid input", () => {
  assert.deepEqual(parseExcludedPlayers('bad'), []);
  assert.deepEqual(parseExcludedPlayers('{"id":"ian"}'), []);
  assert.deepEqual(parseExcludedPlayers('["ian",1,null,"may"]'), ["ian", "may"]);
});
