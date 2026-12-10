import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const temp = mkdtempSync(path.join(tmpdir(), "partyup-test-"));
process.env.NODE_ENV = "test";
process.env.DATA_DIR = temp;
const { server } = await import("./server.mjs");
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
async function req(route, token = "", method = "GET", body) {
  const r = await fetch(base + route, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, data: await r.json() };
}
after(() => {
  server.close();
  rmSync(temp, { recursive: true, force: true });
});
test("two real accounts: friendship, private data, party capacity, chat, persistence, logout", async () => {
  const password = "test-password-921";
  const a = await req("/auth/register", "", "POST", {
    name: "Raina",
    email: "raina@example.test",
    password,
  });
  assert.equal(a.status, 200);
  const b = await req("/auth/register", "", "POST", {
    name: "May",
    email: "may@example.test",
    password,
  });
  assert.equal(b.status, 200);
  const c = await req("/auth/register", "", "POST", {
    name: "Alex",
    email: "alex@example.test",
    password,
  });
  assert.equal(c.status, 200);
  const at = a.data.token,
    bt = b.data.token,
    ct = c.data.token;
  assert.equal((await req("/bootstrap")).status, 401);
  assert.equal(
    (
      await req("/auth/login", "", "POST", {
        email: "raina@example.test",
        password: "incorrect-password",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await req("/auth/register", "", "POST", {
        name: "Raina",
        email: "raina@example.test",
        password,
      })
    ).status,
    409,
  );
  const login = await req("/auth/login", "", "POST", {
    email: "raina@example.test",
    password,
  });
  assert.equal(login.data.user.id, a.data.user.id);
  const discordProfile = { name: "Raina", game: "lol", style: "Chill", rank: "Casual", discord_url: "https://discord.gg/raina-test" };
  assert.equal((await req("/profile", at, "PATCH", discordProfile)).data.discord_url, discordProfile.discord_url);
  assert.equal((await req("/bootstrap", bt)).data.users.find(user => user.id === a.data.user.id).discord_url, discordProfile.discord_url);
  assert.equal((await req("/profile", at, "PATCH", { ...discordProfile, discord_url: "https://example.com" })).status, 400);
  assert.equal((await req("/profile", at, "PATCH", { ...discordProfile, discord_url: "" })).data.discord_url, "");

  assert.match(a.data.user.friendCode, /^[A-F0-9]{8}$/);
  assert.notEqual(a.data.user.friendCode, b.data.user.friendCode);
  assert.equal(login.data.user.friendCode, a.data.user.friendCode);
  assert.equal((await req(`/friends/lookup?code=${b.data.user.friendCode}`)).status, 401);
  const formattedCode = b.data.user.friendCode.slice(0,4) + "-" + b.data.user.friendCode.slice(4);
  const found = await req(`/friends/lookup?code=${formattedCode.toLowerCase()}`, at);
  assert.equal(found.status, 200);
  assert.equal(found.data.id, b.data.user.id);
  assert.equal(found.data.friendStatus, null);
  assert.equal((await req(`/friends/lookup?code=${a.data.user.friendCode}`, at)).status, 400);
  assert.equal((await req("/friends/lookup?code=bad", at)).status, 400);
  await req("/friends", at, "POST", { userId: found.data.id });
  assert.equal((await req(`/friends/lookup?code=${b.data.user.friendCode}`, at)).data.friendStatus, "pending");
  assert.equal((await req(`/friends/lookup?code=${a.data.user.friendCode}`, bt)).data.incoming, true);

  let state = (await req("/bootstrap", bt)).data;
  assert.equal(state.users.find((u) => u.id === a.data.user.id).incoming, true);
  await req("/friends", bt, "POST", { userId: a.data.user.id });
  state = (await req("/bootstrap", at)).data;
  assert.equal(state.users[0].compatibility.length, 5);
  assert.ok(state.users[0].compatibility.every(item => ["match", "partial", "different"].includes(item.status)));
  assert.ok(state.users[0].compatibility.some(item => item.label === "Voice chat preference not shared yet" && item.status === "partial"));
  assert.equal(
    state.users.find((u) => u.id === b.data.user.id).friendStatus,
    "accepted",
  );
  assert.equal((await req(`/friends/lookup?code=${b.data.user.friendCode}`, at)).data.friendStatus, "accepted");
  assert.ok(!JSON.stringify(state).includes(password));
  assert.ok(!JSON.stringify(state).includes("salt"));
  const party = await req("/parties", at, "POST", {
    name: "Team Korea",
    game: "lol",
    mode: "ARAM",
    tags: ["Chill"],
    capacity: 2,
    is_open: true,
  });
  assert.equal(party.status, 200);
  const id = party.data.id;
  assert.equal((await req("/bootstrap", at)).data.currentPartyId, id);
  assert.equal((await req(`/parties/${id}/messages`, bt)).status, 403);
  assert.equal((await req(`/parties/${id}/join`, bt, "POST")).status, 200);
  assert.equal((await req("/bootstrap", bt)).data.currentPartyId, id);
  assert.equal((await req(`/parties/${id}/join`, bt, "POST")).status, 200);
  assert.equal((await req(`/parties/${id}/join`, ct, "POST")).status, 409);
  assert.equal(
    (await req(`/parties/${id}/messages`, at, "POST", { body: "   " })).status,
    400,
  );
  const sent = await req(`/parties/${id}/messages`, at, "POST", {
    body: "같이 게임할까요?",
  });
  assert.equal(sent.data[0].body, "같이 게임할까요?");
  const received = await req(`/parties/${id}/messages`, bt);
  assert.equal(received.data[0].name, "Raina");
  assert.equal(received.data[0].body, sent.data[0].body);
  await req("/profile", bt, "PATCH", {
    name: "May",
    game: "valorant",
    style: "Competitive",
    rank: "Gold",
  });
  assert.equal((await req("/bootstrap", bt)).data.user.game, "valorant");
  await req(`/parties/${id}/leave`, at, "POST");
  state = (await req("/bootstrap", bt)).data;
  assert.equal(state.parties[0].owner, b.data.user.id);
  assert.equal((await req(`/parties/${id}/messages`, at)).status, 403);
  await req(`/parties/${id}/leave`, bt, "POST");
  assert.equal((await req("/bootstrap", bt)).data.parties.length, 0);
  assert.equal((await req("/bootstrap", bt)).data.currentPartyId, null);
  const privateParty = await req("/parties", at, "POST", {
    name: "Private team",
    game: "lol",
    mode: "ARAM",
    tags: [],
    capacity: 5,
    is_open: false,
  });
  assert.equal((await req("/bootstrap", bt)).data.parties.length, 0);
  assert.equal(
    (await req(`/parties/${privateParty.data.id}/join`, bt, "POST")).status,
    403,
  );
  const invitation = await req("/parties", at, "POST", {
    discord_url: "https://discord.gg/tomoru-test", name: "Invited squad", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: false,
    invitees: [b.data.user.id],
  });
  assert.equal(invitation.status, 200);
  assert.equal(invitation.data.discord_url, "https://discord.gg/tomoru-test");
  assert.equal(invitation.data.pendingInvites, 1);
  assert.equal((await req("/bootstrap", bt)).data.parties.find(p => p.id === invitation.data.id).invited, true);
  assert.equal((await req("/bootstrap", at)).data.parties.find(p => p.id === invitation.data.id).invited, false);
  assert.ok(!(await req("/bootstrap", ct)).data.parties.some(p => p.id === invitation.data.id));
  assert.equal((await req(`/parties/${invitation.data.id}/join`, ct, "POST")).status, 403);
  assert.equal((await req(`/parties/${invitation.data.id}/join`, bt, "POST")).status, 200);
  assert.equal((await req("/bootstrap", bt)).data.parties.find(p => p.id === invitation.data.id).invited, false);
  assert.equal((await req("/bootstrap", at)).data.parties.find(p => p.id === invitation.data.id).pendingInvites, 0);
  assert.equal((await req("/parties", at, "POST", { name: "Too many", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: false, invitees: [b.data.user.id, c.data.user.id] })).status, 400);
  assert.equal((await req("/parties", at, "POST", { name: "Invalid player", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: false, invitees: ["missing-player"] })).status, 400);
  const reservedPartyBody = { name: "Reserved spots", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: true, invitees: [b.data.user.id] };
  const reservedParty = await req("/parties", at, "POST", reservedPartyBody);
  const reservedId = reservedParty.data.id;
  assert.equal(reservedParty.data.pendingPlayers[0].id, b.data.user.id);
  assert.equal((await req(`/parties/${reservedId}/join`, ct, "POST")).status, 409);
  assert.equal((await req(`/parties/${reservedId}`, bt, "PATCH", { ...reservedPartyBody, invitees: [], cancel_invitees: [b.data.user.id] })).status, 403);
  const cancelled = await req(`/parties/${reservedId}`, at, "PATCH", { ...reservedPartyBody, invitees: [], cancel_invitees: [b.data.user.id] });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.pendingInvites, 0);
  assert.equal(cancelled.data.pendingPlayers.length, 0);
  assert.equal((await req("/bootstrap", bt)).data.parties.find(p => p.id === reservedId).invited, false);
  assert.equal((await req(`/parties/${reservedId}/join`, ct, "POST")).status, 200);
  assert.equal((await req(`/parties/${reservedId}/join`, bt, "POST")).status, 409);
  assert.equal((await req(`/parties/${reservedId}/leave`, ct, "POST")).status, 200);
  assert.equal((await req(`/parties/${reservedId}/join`, bt, "POST")).status, 200);
  const solo = await req("/parties", at, "POST", { name: "Solo draft", game: "lol", mode: "ARAM", tags: [], capacity: 1, is_open: false });
  assert.equal(solo.status, 200);
  assert.equal(solo.data.capacity, 1);
  assert.equal(solo.data.members.length, 1);
  const editable = await req("/parties", at, "POST", { name: "Editable party", game: "lol", mode: "ARAM", tags: ["Chill"], capacity: 3, is_open: false, invitees: [b.data.user.id, c.data.user.id] });
  const editableId = editable.data.id;
  await req(`/parties/${editableId}/join`, bt, "POST");
  const update = { memberDetails: { game: "valorant", players: { [a.data.user.id]: { position: "Controller", positions: ["Controller", "Initiator"], character: "Omen" }, [b.data.user.id]: { position: "Sentinel", positions: ["Sentinel"], character: "Sage" } } }, preferences: { goal: "competitive", microphone: "required", rounds: 3 }, discord_url: "https://discord.com/channels/123/456", name: "Updated squad", game: "valorant", mode: "Unrated", tags: ["For fun"], capacity: 3, is_open: false };
  assert.equal((await req(`/parties/${editableId}`, bt, "PATCH", update)).status, 403);
  assert.equal((await req(`/parties/${editableId}`, at, "PATCH", { ...update, capacity: 1 })).status, 400);
  assert.equal((await req(`/parties/${editableId}`, at, "PATCH", { ...update, capacity: 2 })).status, 400);
  const edited = await req(`/parties/${editableId}`, at, "PATCH", update);
  assert.equal(edited.status, 200);
  assert.equal(edited.data.name, "Updated squad");
  assert.deepEqual(edited.data.memberDetails, update.memberDetails);
  assert.deepEqual((await req("/bootstrap", bt)).data.parties.find(p => p.id === editableId).memberDetails, update.memberDetails);
  assert.equal((await req(`/parties/${editableId}`, at, "PATCH", { ...update, memberDetails: { game: "valorant", players: { outsider: { position: "Duelist", character: "Jett" } } } })).status, 400);
  assert.deepEqual(edited.data.preferences, update.preferences);
  assert.deepEqual((await req("/bootstrap", bt)).data.parties.find(p => p.id === editableId).preferences, update.preferences);
  assert.equal((await req(`/parties/${editableId}`, at, "PATCH", { ...update, preferences: { ...update.preferences, rounds: 0 } })).status, 400);
  assert.equal(edited.data.discord_url, update.discord_url);
  assert.equal((await req("/bootstrap", bt)).data.parties.find(p => p.id === editableId).discord_url, update.discord_url);
  assert.equal((await req(`/parties/${editableId}`, at, "PATCH", { ...update, discord_url: "https://example.com/invite" })).status, 400);
  assert.equal(edited.data.members.length, 2);
  const memberPick = { position: "Duelist", positions: ["Duelist", "Initiator"], character: "Jett" };
  assert.equal((await req(`/parties/${editableId}/member-details`, bt, "PATCH", { userId: a.data.user.id, detail: memberPick })).status, 403);
  assert.equal((await req(`/parties/${editableId}/member-details`, ct, "PATCH", { detail: memberPick })).status, 403);
  const ownPick = await req(`/parties/${editableId}/member-details`, bt, "PATCH", { detail: memberPick });
  assert.equal(ownPick.status, 200);
  assert.deepEqual(ownPick.data.memberDetails.players[b.data.user.id], memberPick);
  assert.deepEqual(ownPick.data.memberDetails.players[a.data.user.id], update.memberDetails.players[a.data.user.id]);
  assert.equal((await req(`/parties/${editableId}/member-details`, at, "PATCH", { userId: b.data.user.id, detail: { ...memberPick, character: "Yoru" } })).status, 200);

  assert.equal(edited.data.game, "valorant");
  assert.equal((await req("/bootstrap", ct)).data.parties.find(party => party.id === editableId).invited, true);
  await req(`/parties/${editableId}/messages`, at, "POST", { body: "Keep until deleted" });
  assert.equal((await req(`/parties/${editableId}`, bt, "DELETE")).status, 403);
  assert.equal((await req(`/parties/${editableId}`, at, "DELETE")).status, 200);
  for (const token of [at, bt, ct]) assert.ok(!(await req("/bootstrap", token)).data.parties.some(party => party.id === editableId));
  assert.equal((await req(`/parties/${editableId}/messages`, bt)).status, 404);
  assert.notEqual((await req("/bootstrap", bt)).data.currentPartyId, editableId);
  assert.equal((await req(`/parties/${editableId}`, at, "DELETE")).status, 404);
  await req("/auth/logout", at, "POST");
  assert.equal((await req("/bootstrap", at)).status, 401);
});

test("Steam catalogue discovery, pagination, saved library isolation, and creating a Steam party", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input));
    if (url.hostname !== "store.steampowered.com") return originalFetch(input, options);
    if (url.pathname === "/search/results/") {
      if (url.searchParams.get("term") === "unavailable") return new Response("", { status: 503 });
      const start = Number(url.searchParams.get("start"));
      const id = start ? 9990002 : 9990001;
      return Response.json({ success: 1, total_count: 2, results_html: `<a href="https://store.steampowered.com/app/${id}" data-ds-appid="${id}"><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg"><span class="title">Test &amp; Game ${id}</span></a>` });
    }
    const id = url.searchParams.get("appids");
    return Response.json({ [id]: id === "9990001" ? { success: true, data: { name: "Test & Game", type: "game", header_image: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg` } } : { success: false } });
  };
  try {
    const first = await req("/games/search?q=");
    assert.equal(first.status, 200);
    assert.equal(first.data.items[0].id, "steam:9990001");
    assert.equal(first.data.items[0].name, "Test & Game 9990001");
    assert.equal(first.data.hasMore, true);
    const next = await req(`/games/search?q=&start=${first.data.nextStart}`);
    assert.equal(next.data.items[0].id, "steam:9990002");
    assert.equal(next.data.hasMore, false);
    assert.equal((await req("/games/search?q=x&start=-1")).status, 400);
    assert.equal((await req("/games/search?q=unavailable")).status, 502);
    assert.equal((await req("/games/library")).status, 401);
    const a = (await req("/auth/register", "", "POST", { name: "Steam test", email: "steam@example.test", password: "catalogue-test-password" })).data.token;
    const b = (await req("/auth/register", "", "POST", { name: "Other test", email: "steam2@example.test", password: "catalogue-test-password" })).data.token;
    const before = (await req("/games/library", a)).data;
    assert.equal(before.length, 6);
    const invalid = await req("/games/library", a, "POST", { ids: ["steam:9990001", "steam:9990002"] });
    assert.equal(invalid.status, 404);
    assert.equal((await req("/games/library", a)).data.length, 6);
    const added = await req("/games/library", a, "POST", { ids: ["steam:9990001", "steam:9990001"] });
    assert.equal(added.status, 200);
    assert.equal(added.data.length, 7);
    assert.equal((await req("/games/library", a, "POST", { ids: ["steam:9990001"] })).data.length, 7);
    assert.equal((await req("/games/library", b)).data.length, 6);
    const removed = await req("/games/library", a, "POST", { ids: [], removeIds: ["steam:9990001", "lol"] });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.length, 5);
    assert.ok(!removed.data.some(game => game.id === "lol" || game.id === "steam:9990001"));
    assert.equal((await req("/games/library", b)).data.length, 6);
    assert.equal((await req("/games/library", a)).data.length, 5);
    assert.equal((await req("/games/steam:9990001")).data.name, "Test & Game");
    const party = await req("/parties", a, "POST", { name: "Steam squad", game: "steam:9990001", mode: "Default", tags: [], capacity: 5, is_open: true });
    assert.equal(party.status, 200);
    assert.equal(party.data.game, "steam:9990001");
    const state = (await req("/bootstrap", b)).data;
    assert.equal(state.parties.find(item => item.id === party.data.id).game, "steam:9990001");
    assert.ok(state.gameCatalog.some(game => game.id === "steam:9990001" && game.name === "Test & Game"));
  } finally { globalThis.fetch = originalFetch; }
});

test("private party requests, owner review, capacity and acceptance notifications", async () => {
  const register = async name => (await req("/auth/register", "", "POST", { name, email: `${name}@requests.test`, password: "requests-password-123" })).data;
  const owner = await register("Owner"); const guest = await register("Guest"); const other = await register("Other");
  const ot = owner.token, gt = guest.token, xt = other.token;
  const gu = (await req("/bootstrap", gt)).data.user;
  const ou = (await req("/bootstrap", ot)).data.user;
  const p = (await req("/parties", ot, "POST", { name: "Private request team", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: false })).data;
  assert.equal((await req(`/parties/${p.id}/requests`, gt, "POST")).status, 200);
  await req(`/parties/${p.id}/requests`, gt, "POST");
  assert.equal((await req("/bootstrap", ot)).data.parties.find(v => v.id === p.id).joinRequests.length, 1);
  assert.equal((await req("/bootstrap", gt)).data.parties.find(v => v.id === p.id).requested, true);
  assert.equal((await req(`/parties/${p.id}/requests`, xt, "PATCH", { userId: gu.id, action: "accept" })).status, 403);
  assert.equal((await req(`/parties/${p.id}/requests`, ot, "PATCH", { userId: gu.id, action: "reject" })).status, 200);
  await req(`/parties/${p.id}/requests`, gt, "POST");
  assert.equal((await req(`/parties/${p.id}/requests`, ot, "PATCH", { userId: gu.id, action: "accept" })).status, 200);
  assert.ok((await req("/bootstrap", gt)).data.notifications.some(n => n.kind === "request-accepted" && n.targetId === p.id));
  assert.equal((await req(`/parties/${p.id}/requests`, xt, "POST")).status, 409);
  await req("/friends", ot, "POST", { userId: gu.id }); await req("/friends", gt, "POST", { userId: ou.id });
  const accepted = (await req("/bootstrap", ot)).data.notifications.filter(n => n.kind === "friend-accepted");
  assert.equal(accepted.length, 1);
  await req("/friends", gt, "POST", { userId: ou.id });
  assert.equal((await req("/bootstrap", ot)).data.notifications.filter(n => n.kind === "friend-accepted").length, 1);
  await req(`/notifications/${accepted[0].id}`, xt, "DELETE");
  assert.ok((await req("/bootstrap", ot)).data.notifications.some(n => n.id === accepted[0].id));
  await req(`/notifications/${accepted[0].id}`, ot, "DELETE");
  assert.ok(!(await req("/bootstrap", ot)).data.notifications.some(n => n.id === accepted[0].id));
  const invitation = (await req("/parties", ot, "POST", { name: "Invited party", game: "lol", mode: "ARAM", tags: [], capacity: 2, is_open: false, invitees: [gu.id] })).data;
  await req(`/parties/${invitation.id}/join`, gt, "POST");
  assert.ok((await req("/bootstrap", ot)).data.notifications.some(n => n.kind === "invite-accepted" && n.targetId === invitation.id));
});

test("only an owner can remove a member; capacity remains available", async () => {
  const a = (await req("/auth/register", "", "POST", { name: "Removal owner", email: "remove-owner@test.com", password: "password-test-123" })).data;
  const b = (await req("/auth/register", "", "POST", { name: "Removal member", email: "remove-member@test.com", password: "password-test-123" })).data;
  const au = (await req("/bootstrap", a.token)).data.user; const bu = (await req("/bootstrap", b.token)).data.user;
  const p = (await req("/parties", a.token, "POST", { name: "Removal test", game: "lol", mode: "ARAM", capacity: 2, tags: [], is_open: true })).data;
  await req(`/parties/${p.id}/join`, b.token, "POST");
  assert.equal((await req(`/parties/${p.id}/members/${au.id}`, b.token, "DELETE")).status, 403);
  assert.equal((await req(`/parties/${p.id}/members/${au.id}`, a.token, "DELETE")).status, 400);
  const removed = await req(`/parties/${p.id}/members/${bu.id}`, a.token, "DELETE");
  assert.equal(removed.status, 200); assert.equal(removed.data.capacity, 2); assert.equal(removed.data.members.length, 1);
  assert.equal((await req("/bootstrap", b.token)).data.currentPartyId, null);
});

test("friend request rejection is recipient-only and preserves accepted friendships", async () => {
  const account = async name => (await req("/auth/login", "", "POST", { email: `${name}@requests.test`, password: "requests-password-123" })).data.token;
  const at = await account("Owner"), bt = await account("Other"), ct = await account("Guest");
  const a = (await req("/bootstrap", at)).data.user, b = (await req("/bootstrap", bt)).data.user;
  await req("/friends", at, "POST", { userId: b.id });
  assert.equal((await req("/friends/reject", ct, "POST", { userId: a.id })).status, 404);
  assert.equal((await req("/friends/reject", at, "POST", { userId: b.id })).status, 404);
  assert.equal((await req("/friends/reject", bt, "POST", { userId: a.id })).status, 200);
  assert.equal((await req("/bootstrap", bt)).data.users.find(user => user.id === a.id).friendStatus, null);
  await req("/friends", at, "POST", { userId: b.id }); await req("/friends", bt, "POST", { userId: a.id });
  assert.equal((await req("/friends/reject", bt, "POST", { userId: a.id })).status, 404);
  assert.equal((await req("/bootstrap", bt)).data.users.find(user => user.id === a.id).friendStatus, "accepted");
});

test("LoL, Mario Kart and Smash: create, invite, accept, join, picks and private approval", async () => {
  const login = async name => (await req("/auth/login", "", "POST", { email: `${name}@requests.test`, password: "requests-password-123" })).data.token;
  const owner = await login("Owner"), guest = await login("Guest"), other = await login("Other");
  const gu = (await req("/bootstrap", guest)).data.user;
  const library = (await req("/games/library", owner)).data;
  for (const [game, mode, capacity, character, positions] of [
    ["lol", "Normal Draft", 5, "Lux", ["Support", "Mid"]],
    ["mario-kart", "VS Race", 4, "Yoshi", []],
    ["super-smash-bros", "Team Battle", 4, "Kirby", []],
  ]) {
    assert.ok(library.some(item => item.id === game), `${game} is a default`);
    const created = await req("/parties", owner, "POST", { name: `${game} journey`, game, mode, capacity, tags: ["For fun"], is_open: true, invitees: [gu.id], preferences: { goal: "casual", microphone: "optional", rounds: 3 } });
    assert.equal(created.status, 200, JSON.stringify(created.data));
    const id = created.data.id;
    assert.equal(created.data.pendingInvites, 1);
    assert.equal((await req("/bootstrap", guest)).data.parties.find(p => p.id === id).invited, true);
    assert.equal((await req(`/parties/${id}/join`, guest, "POST")).status, 200);
    assert.equal((await req(`/parties/${id}/join`, other, "POST")).status, 200);
    const detail = await req(`/parties/${id}/member-details`, guest, "PATCH", { detail: { position: positions[0] || "", positions, character } });
    assert.equal(detail.status, 200); assert.equal(detail.data.memberDetails.game, game);
    assert.equal(detail.data.memberDetails.players[gu.id].character, character);
    assert.equal(detail.data.mode, mode); assert.equal(detail.data.game, game);
    assert.equal(detail.data.pendingInvites, 0); assert.equal(detail.data.members.length, 3);
    const privateParty = (await req("/parties", owner, "POST", { name: `${game} private`, game, mode, capacity: 2, tags: [], is_open: false })).data;
    assert.equal((await req(`/parties/${privateParty.id}/requests`, guest, "POST")).status, 200);
    assert.equal((await req(`/parties/${privateParty.id}/requests`, owner, "PATCH", { userId: gu.id, action: "accept" })).status, 200);
    assert.ok((await req("/bootstrap", guest)).data.notifications.some(n => n.kind === "request-accepted" && n.targetId === privateParty.id));
  }
});

test("outgoing pending requests can be cancelled only by their sender", async () => {
  const login = async email => (await req("/auth/login", "", "POST", { email, password: "password-test-123" })).data.token;
  const at = await login("remove-owner@test.com"), bt = await login("remove-member@test.com");
  const a = (await req("/bootstrap", at)).data.user, b = (await req("/bootstrap", bt)).data.user;
  await req("/friends", at, "POST", { userId: b.id });
  assert.equal((await req("/friends/cancel", bt, "POST", { userId: a.id })).status, 404);
  assert.equal((await req("/friends/cancel", at, "POST", { userId: b.id })).status, 200);
  assert.equal((await req("/bootstrap", at)).data.users.find(u => u.id === b.id).friendStatus, null);
  await req("/friends", at, "POST", { userId: b.id }); await req("/friends", bt, "POST", { userId: a.id });
  assert.equal((await req("/friends/cancel", at, "POST", { userId: b.id })).status, 404);
  const p = (await req("/parties", at, "POST", { name: "Cancel pending test", game: "lol", mode: "ARAM", capacity: 3, tags: [], is_open: false })).data;
  await req(`/parties/${p.id}/requests`, bt, "POST");
  await req(`/parties/${p.id}/requests`, at, "DELETE");
  assert.equal((await req("/bootstrap", at)).data.parties.find(room => room.id === p.id).joinRequests.length, 1);
  assert.equal((await req(`/parties/${p.id}/requests`, bt, "DELETE")).status, 200);
  assert.equal((await req("/bootstrap", at)).data.parties.find(room => room.id === p.id).joinRequests.length, 0);
});

test("friend removal clears both lists, preserves party membership, and rejects pending relationships", async () => {
  const login = async email => (await req("/auth/login", "", "POST", { email, password: "password-test-123" })).data.token;
  const at = await login("remove-owner@test.com"), bt = await login("remove-member@test.com");
  const a = (await req("/bootstrap", at)).data.user, b = (await req("/bootstrap", bt)).data.user;
  assert.equal((await req("/friends/remove", at, "POST", { userId: a.id })).status, 400);
  const p = (await req("/parties", at, "POST", { name: "Friend removal preserves party", game: "lol", mode: "ARAM", capacity: 2, tags: [], is_open: true })).data;
  await req(`/parties/${p.id}/join`, bt, "POST");
  assert.equal((await req("/friends/remove", at, "POST", { userId: b.id })).status, 200);
  assert.equal((await req("/bootstrap", at)).data.users.find(u => u.id === b.id).friendStatus, null);
  assert.equal((await req("/bootstrap", bt)).data.users.find(u => u.id === a.id).friendStatus, null);
  assert.equal((await req("/bootstrap", at)).data.parties.find(room => room.id === p.id).members.length, 2);
  assert.equal((await req("/friends/remove", bt, "POST", { userId: a.id })).status, 404);
  await req("/friends", at, "POST", { userId: b.id });
  assert.equal((await req("/friends/remove", at, "POST", { userId: b.id })).status, 404);
});
