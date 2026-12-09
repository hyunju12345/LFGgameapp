import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeMemberDetails, memberDetailLabels } from "../src/party-member-details.ts";
test("member details are game scoped, trimmed, and limited to joined members", () => {
  const details = { game: "lol", players: { me: { position: " Support ", character: " Lux " } } };
  assert.deepEqual(normalizeMemberDetails(details, "lol", ["me"]).players.me, { position: "Support", positions: ["Support"], character: "Lux" });
  assert.deepEqual(normalizeMemberDetails(details, "valorant", ["me"]), { game: "valorant", players: {} });
  assert.throws(() => normalizeMemberDetails(details, "lol", ["other"]));
  assert.throws(() => normalizeMemberDetails({ game: "lol", players: { me: { position: "x".repeat(41), character: "Lux" } } }, "lol", ["me"]));
  assert.equal(memberDetailLabels("lol").character, "Champion");
  assert.equal(memberDetailLabels("valorant").character, "Agent");
});

test("multiple positions retain order, remove duplicates and support deselection", () => {
  const make = positions => ({ game: "lol", players: { me: { position: "Support", positions, character: "Lux" } } });
  assert.deepEqual(normalizeMemberDetails(make(["Support", " Mid ", "Support"]), "lol", ["me"]).players.me.positions, ["Support", "Mid"]);
  assert.deepEqual(normalizeMemberDetails(make([]), "lol", ["me"]).players.me.positions, []);
  assert.throws(() => normalizeMemberDetails(make("Support"), "lol", ["me"]));
  assert.throws(() => normalizeMemberDetails(make([42]), "lol", ["me"]));
});
