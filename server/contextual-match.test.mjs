import test from "node:test";
import assert from "node:assert/strict";
import { contextualPlayer, recommendPlayers } from "../src/contextual-match.ts";
const player = (id, game = "lol") => ({ id, name: id, game, style: "Chill", rank: "Casual", online: true });
const context = { game: "lol", positions: ["Support"], style: "Chill" };
test("game selection changes the pool and role choices change the ranking", () => {
  const players = [player("alex"), player("hailey"), player("eric"), player("gloria")];
  const support = recommendPlayers(players, context, [], true);
  assert.ok(!support.some(p => p.id === "gloria"));
  assert.ok(support.find(p => p.id === "alex").match > support.find(p => p.id === "hailey").match);
  assert.match(support.find(p => p.id === "alex").reason, /Roles fit/);
  const bot = recommendPlayers(players, { ...context, positions: ["Bot"] }, [], true);
  assert.ok(bot.find(p => p.id === "hailey").match > bot.find(p => p.id === "alex").match);
  const valorant = recommendPlayers(players, { ...context, game: "valorant", positions: ["Controller"] }, [], true);
  assert.ok(valorant.some(p => p.id === "gloria"));
  assert.ok(!valorant.some(p => p.id === "eric"));
});
test("real players require known game evidence and do not inherit demo roles", () => {
  assert.equal(contextualPlayer(player("alex", "valorant"), context, [], false), null);
  const noRole = contextualPlayer(player("alex"), context, [], false);
  assert.doesNotMatch(noRole.reason, /position|set|role/i);
  const party = { game: "lol", members: [player("alex")], memberDetails: { game: "lol", players: { alex: { position: "Mid", positions: ["Mid"], character: "Ahri" } } } };
  const known = contextualPlayer(player("alex", "valorant"), context, [party], false);
  assert.ok(known.match > noRole.match);
  assert.match(known.reason, /Roles fit/);
  assert.ok(recommendPlayers([player("alex")], { ...context, game: "steam:unknown" }, [], true).length === 0);
});

test("card reasons describe each player's known preferences without setup instructions", () => {
  const a = contextualPlayer({ ...player("alex"), playPreferences: ["For fun", "21:00–24:00", "No mic"] }, { ...context, positions: [] }, [], true);
  const b = contextualPlayer({ ...player("hailey"), playPreferences: ["For fun", "20:00–24:00", "Voice chat"] }, { ...context, positions: [] }, [], true);
  assert.notEqual(a.reason, b.reason);
  assert.match(a.reason, /Evening player · No mic/);
  assert.match(b.reason, /Evening player · Voice chat/);
  assert.ok(a.reason.length <= 32 && b.reason.length <= 32);
  assert.doesNotMatch(a.reason + b.reason, /Set your|compare roles/);
});

test("game-specific sample players do not leak into other game pools", () => {
  const sample = { ...player("nova", "valorant"), demoRoles: ["Duelist"] };
  assert.equal(contextualPlayer(sample, context, [], true), null);
  const val = contextualPlayer(sample, { ...context, game: "valorant", positions: ["Controller"] }, [], true);
  assert.ok(val && val.match > 70);
});


test("complete game-specific demo rosters take priority over cross-game legacy profiles", () => {
  const roster = Array.from({ length: 5 }, (_, i) => ({ ...player(`kart-${i}`, "mario-kart"), demoRoles: [] }));
  const result = recommendPlayers([...roster, player("alex"), player("eric")], { ...context, game: "mario-kart" }, [], true);
  assert.equal(result.length, 5);
  assert.ok(result.every(p => p.id.startsWith("kart-")));
});
