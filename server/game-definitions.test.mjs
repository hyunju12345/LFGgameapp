import test from "node:test";
import assert from "node:assert/strict";
import { journeyGames, migrateJourneyLibrary, modeLabelFor, hasPositions } from "../src/game-definitions.ts";
import { memberGameSummary } from "../src/party-member-details.ts";
test("three game definitions keep modes, capacities and member labels distinct", () => {
  assert.deepEqual(journeyGames.map(game => game.id), ["lol", "mario-kart", "super-smash-bros"]);
  assert.equal(modeLabelFor("mario-kart"), "Race mode");
  assert.equal(modeLabelFor("super-smash-bros"), "Battle mode");
  assert.equal(hasPositions("mario-kart"), false);
  assert.equal(memberGameSummary("lol", { position: "Support", character: "Lux" }), "Support");
  assert.equal(memberGameSummary("mario-kart", { position: "", character: "Yoshi" }), "Yoshi");
  assert.equal(memberGameSummary("super-smash-bros", { position: "", character: "Kirby" }), "Kirby");
});
test("default library migration preserves saved games and never duplicates Nintendo entries", () => {
  const defaults = journeyGames.map(game => ({ id: game.id }));
  const existing = [{ id: "lol" }, { id: "steam:123" }];
  const migrated = migrateJourneyLibrary(existing, defaults);
  assert.deepEqual(migrated.map(game => game.id), ["lol", "steam:123", "mario-kart", "super-smash-bros"]);
  assert.deepEqual(migrateJourneyLibrary(migrated, defaults), migrated);
});
