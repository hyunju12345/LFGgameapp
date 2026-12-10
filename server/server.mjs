import { journeyGames } from "../src/game-definitions.ts";
import { normalizeMemberDetails } from "../src/party-member-details.ts";
import { normalizePartyPreferences } from "../src/party-preferences.ts";
import http from "node:http";
import { normalizeDiscordLink } from "../src/discord-link.ts";
import { searchSteam, steamGame } from "./steam.mjs";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const folder =
  process.env.DATA_DIR ||
  path.join(path.dirname(fileURLToPath(import.meta.url)), "data");
mkdirSync(folder, { recursive: true });
const db = new DatabaseSync(path.join(folder, "partyup.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,salt TEXT NOT NULL,game TEXT NOT NULL DEFAULT 'lol',style TEXT NOT NULL DEFAULT 'Chill',rank TEXT NOT NULL DEFAULT 'Casual',seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS parties(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,game TEXT NOT NULL,mode TEXT NOT NULL,tags TEXT NOT NULL,capacity INTEGER NOT NULL,is_open INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS members(party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id),PRIMARY KEY(party_id,user_id));
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id),body TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friends(sender TEXT REFERENCES users(id),recipient TEXT REFERENCES users(id),status TEXT NOT NULL,PRIMARY KEY(sender,recipient));`);
db.exec(`CREATE TABLE IF NOT EXISTS game_catalog(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS game_library(user_id TEXT REFERENCES users(id),game_id TEXT NOT NULL,added INTEGER NOT NULL,PRIMARY KEY(user_id,game_id));
CREATE TABLE IF NOT EXISTS game_library_initialized(user_id TEXT PRIMARY KEY REFERENCES users(id));`);
db.exec(`CREATE TABLE IF NOT EXISTS party_invites(party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id),PRIMARY KEY(party_id,user_id));`);
db.exec(`CREATE TABLE IF NOT EXISTS join_requests(party_id TEXT REFERENCES parties(id) ON DELETE CASCADE,user_id TEXT REFERENCES users(id),PRIMARY KEY(party_id,user_id));
CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),kind TEXT NOT NULL,target_id TEXT NOT NULL,name TEXT NOT NULL,title TEXT NOT NULL,detail TEXT NOT NULL,created INTEGER NOT NULL);`);
const notify = (user, kind, target, name, title, detail) => run("INSERT INTO notifications VALUES(?,?,?,?,?,?,?,?)", randomUUID(), user, kind, target, name, title, detail, Date.now());
db.exec(`CREATE TABLE IF NOT EXISTS current_parties(user_id TEXT PRIMARY KEY REFERENCES users(id),party_id TEXT REFERENCES parties(id) ON DELETE CASCADE);`);
if (!db.prepare("PRAGMA table_info(parties)").all().some(column => column.name === "discord_url")) db.exec("ALTER TABLE parties ADD COLUMN discord_url TEXT NOT NULL DEFAULT ''");
const libraryDefaults = [...journeyGames.map(game => game.id), "steam:477160", "steam:1262540", "steam:467360"];
const catalogueDefaults = [
 {id:"steam:477160",steamId:477160,name:"Human: Fall Flat",modes:["Default"]},
 {id:"steam:1262540",steamId:1262540,name:"Need for speed",modes:["Default"]},
 {id:"steam:467360",steamId:467360,name:"Off-peak",modes:["Default"]},
];
for (const game of catalogueDefaults) db.prepare("INSERT OR IGNORE INTO game_catalog VALUES(?,?)").run(game.id,JSON.stringify(game));
const games = new Set([
  ...journeyGames.map(game => game.id),
  "lol",
  "valorant",
  "overwatch",
  "minecraft",
  "stardew",
  "roblox",
]);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const text = (value, min, max, label) => {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    fail(400, `${label}: ${min}–${max} characters required.`);
  return value.trim();
};
if (!all("PRAGMA table_info(users)").some(column => column.name === "friend_code")) db.exec("ALTER TABLE users ADD COLUMN friend_code TEXT");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_friend_code ON users(friend_code)");
function newFriendCode() {
  let code;
  do { code = randomBytes(4).toString("hex").toUpperCase(); } while (one("SELECT 1 FROM users WHERE friend_code=?", code));
  return code;
}
for (const user of all("SELECT id FROM users WHERE friend_code IS NULL")) run("UPDATE users SET friend_code=? WHERE id=?", newFriendCode(), user.id);
if (!all("PRAGMA table_info(users)").some(column => column.name === "discord_url")) db.exec("ALTER TABLE users ADD COLUMN discord_url TEXT NOT NULL DEFAULT ''");
const profile = (u) => ({
  id: u.id,
  name: u.name,
  friendCode: u.friend_code,
  discord_url: u.discord_url || "",
  game: u.game,
  style: u.style,
  rank: u.rank,
  online: u.seen > Date.now() - 60000,
});
const member = (party, user) =>
  one("SELECT 1 FROM members WHERE party_id=? AND user_id=?", party, user);
if (!all("PRAGMA table_info(parties)").some(column => column.name === "preferences")) db.exec("ALTER TABLE parties ADD COLUMN preferences TEXT");
if (!all("PRAGMA table_info(parties)").some(column => column.name === "member_details")) db.exec("ALTER TABLE parties ADD COLUMN member_details TEXT");
const partyView = (p) => ({
  ...p,
  memberDetails: p.member_details ? { game: p.game, players: Object.fromEntries(Object.entries(JSON.parse(p.member_details).game === p.game ? JSON.parse(p.member_details).players : {}).filter(([id]) => member(p.id, id))) } : undefined,
  preferences: p.preferences ? JSON.parse(p.preferences) : undefined,
  joinRequests: all("SELECT u.* FROM users u JOIN join_requests r ON r.user_id=u.id WHERE r.party_id=?", p.id).map(profile),
  pendingPlayers: all("SELECT u.* FROM users u JOIN party_invites i ON i.user_id=u.id WHERE i.party_id=?", p.id).map(profile),
  pendingInvites: one("SELECT count(*) AS n FROM party_invites WHERE party_id=?", p.id).n,
  tags: JSON.parse(p.tags),
  is_open: !!p.is_open,
  members: all(
    "SELECT u.* FROM users u JOIN members m ON m.user_id=u.id WHERE m.party_id=?",
    p.id,
  ).map(profile),
});
const limits = new Map();
function throttle(key, max = 30) {
  const now = Date.now();
  const entry = limits.get(key);
  if (!entry || entry.reset < now) {
    limits.set(key, { n: 1, reset: now + 60000 });
    return;
  }
  if (++entry.n > max) fail(429, "Too many requests. Try again in a minute.");
}
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of limits) if (value.reset < now) limits.delete(key);
}, 60000).unref();
async function body(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 16384) fail(413, "Request too large.");
  }
  try {
    return data ? JSON.parse(data) : {};
  } catch {
    fail(400, "Invalid JSON.");
  }
}
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
async function dispatch(req, b, url) {
  const route = url.pathname;
  const method = req.method;
  if (route === "/health") return { ok: true };
  if (route === "/games/search" && method === "GET") {
    throttle(req.socket.remoteAddress + ":steam", 90);
    const query = text(url.searchParams.get("q") || "", 0, 100, "Search");
    const start = Number(url.searchParams.get("start") || 0);
    if (!Number.isInteger(start) || start < 0 || start > 1000000) fail(400, "Invalid search page.");
    return searchSteam(query, start);
  }
  const gameRoute = route.match(/^\/games\/(steam:\d+)$/);
  if (gameRoute && method === "GET") {
    throttle(req.socket.remoteAddress + ":steam", 90);
    const saved = one("SELECT data FROM game_catalog WHERE id=?", gameRoute[1]);
    if (saved) return JSON.parse(saved.data);
    const game = await steamGame(gameRoute[1]);
    run("INSERT OR REPLACE INTO game_catalog VALUES(?,?)", game.id, JSON.stringify(game));
    return game;
  }
  if (route === "/auth/register" || route === "/auth/login") {
    if (method !== "POST") fail(405, "Use POST.");
    throttle(req.socket.remoteAddress + route, 12);
    const email = text(b.email, 3, 254, "Email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail(400, "Enter a valid email.");
    if (
      typeof b.password !== "string" ||
      b.password.length < 8 ||
      b.password.length > 128
    )
      fail(400, "Password must be 8–128 characters.");
    let u = one("SELECT * FROM users WHERE email=?", email);
    if (route === "/auth/register") {
      if (u) fail(409, "An account with this email already exists.");
      const name = text(b.name, 2, 30, "Name");
      const salt = randomBytes(16).toString("hex");
      const id = randomUUID();
      run(
        "INSERT INTO users(id,email,name,password,salt,seen) VALUES(?,?,?,?,?,?)",
        id,
        email,
        name,
        scryptSync(b.password, salt, 64).toString("hex"),
        salt,
        Date.now(),
      );
      run("UPDATE users SET friend_code=? WHERE id=?", newFriendCode(), id);
      u = one("SELECT * FROM users WHERE id=?", id);
    } else {
      const hash = scryptSync(b.password, u?.salt || "dummy-salt", 64);
      if (!u || !timingSafeEqual(hash, Buffer.from(u.password, "hex")))
        fail(401, "Email or password is incorrect.");
    }
    const token = randomBytes(32).toString("hex");
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      token,
      u.id,
      Date.now() + 30 * 86400000,
    );
    return { token, user: profile(u) };
  }
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const u = one(
    "SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>?",
    token,
    Date.now(),
  );
  if (!u) fail(401, "Please sign in again.");
  throttle(u.id, 180);
  run("UPDATE users SET seen=? WHERE id=?", Date.now(), u.id);
  if (route === "/games/library") {
    if (!one("SELECT 1 FROM game_library_initialized WHERE user_id=?", u.id)) transaction(() => {
      libraryDefaults.forEach((id, index) => run("INSERT OR IGNORE INTO game_library VALUES(?,?,?)", u.id, id, index));
      run("INSERT INTO game_library_initialized VALUES(?)", u.id);
    });
    if (method === "POST") {
      const removeIds = b.removeIds ?? [];
      if (!Array.isArray(removeIds) || removeIds.length > 1000 || removeIds.some(id => typeof id !== "string")) fail(400, "Choose valid games to remove.");
      if (!Array.isArray(b.ids) || (!b.ids.length && !removeIds.length) || b.ids.length > 30 || b.ids.some(id => typeof id !== "string")) fail(400, "Choose up to 30 games.");
      const ids = [...new Set(b.ids)];
      const resolved = await Promise.all(ids.filter(id => !games.has(id)).map(async id => {
        const saved = one("SELECT data FROM game_catalog WHERE id=?", id);
        return saved ? JSON.parse(saved.data) : steamGame(id);
      }));
      transaction(() => {
        removeIds.forEach(id => run("DELETE FROM game_library WHERE user_id=? AND game_id=?", u.id, id));
        resolved.forEach(game => run("INSERT OR REPLACE INTO game_catalog VALUES(?,?)", game.id, JSON.stringify(game)));
        ids.forEach((id, index) => run("INSERT OR IGNORE INTO game_library VALUES(?,?,?)", u.id, id, Date.now() + index));
      });
    } else if (method !== "GET") fail(405, "Unsupported method.");
    return all("SELECT l.game_id,c.data FROM game_library l LEFT JOIN game_catalog c ON c.id=l.game_id WHERE l.user_id=? ORDER BY l.added,l.game_id", u.id).map(row => row.data ? JSON.parse(row.data) : {id: row.game_id});
  }
  if (route === "/auth/logout" && method === "POST") {
    run("DELETE FROM sessions WHERE token=?", token);
    return { ok: true };
  }
  if (route === "/profile" && method === "PATCH") {
    const name = text(b.name, 2, 30, "Name");
    if (!games.has(b.game) && !one("SELECT 1 FROM game_catalog WHERE id=?", b.game)) fail(400, "Choose a game from your library.");
    const style = text(b.style, 2, 30, "Playstyle");
    const rank = text(b.rank, 2, 30, "Rank");
    let discordUrl;
    try { discordUrl = normalizeDiscordLink(b.discord_url ?? u.discord_url); } catch (e) { fail(400, e.message); }
    run(
      "UPDATE users SET name=?,game=?,style=?,rank=?,discord_url=? WHERE id=?",
      name,
      b.game,
      style,
      rank,
      discordUrl,
      u.id,
    );
    return profile(one("SELECT * FROM users WHERE id=?", u.id));
  }
  if (route === "/bootstrap" && method === "GET") {
    const relationships = all(
      "SELECT * FROM friends WHERE sender=? OR recipient=?",
      u.id,
      u.id,
    );
    const users = all(
      "SELECT * FROM users WHERE id<>? ORDER BY name LIMIT 200",
      u.id,
    ).map((v) => {
      const rel = relationships.find(
        (r) => r.sender === v.id || r.recipient === v.id,
      );
      return {
        ...profile(v),
        friendStatus: rel?.status || null,
        incoming: rel?.recipient === u.id,
        compatibility: (() => {
          const mine = new Set([u.game, ...all("SELECT game_id FROM game_library WHERE user_id=?", u.id).map(row => row.game_id)]);
          const theirs = new Set([v.game, ...all("SELECT game_id FROM game_library WHERE user_id=?", v.id).map(row => row.game_id)]);
          const common = [...theirs].filter(id => mine.has(id)).length;
          return [
            { label: `${common} ${common === 1 ? "game" : "games"} in common`, status: common ? "match" : "different" },
            { label: v.game === u.game ? v.rank === u.rank ? "Same rank in your current game" : "Different rank in your current game" : "Playing different games", status: v.game === u.game && v.rank === u.rank ? "match" : "different" },
            { label: v.style === u.style ? `Both prefer ${u.style}` : "Different playstyles", status: v.style === u.style ? "match" : "different" },
            { label: "Play schedule not shared yet", status: "partial" },
            { label: "Voice chat preference not shared yet", status: "partial" },
          ];
        })(),
        match: Math.round(
          100 *
            ((v.game === u.game ? 0.5 : 0) +
              (v.style === u.style ? 0.3 : 0) +
              (v.rank === u.rank ? 0.2 : 0)),
        ),
        reason:
          [
            v.game === u.game ? "Same game" : null,
            v.style === u.style ? "Same playstyle" : null,
            v.rank === u.rank ? "Similar rank" : null,
          ]
            .filter(Boolean)
            .join(" • ") || "Discover a new teammate",
      };
    });
    const parties = all(
      "SELECT p.* FROM parties p WHERE p.is_open=1 OR p.owner=? OR EXISTS(SELECT 1 FROM members m WHERE m.party_id=p.id AND m.user_id=?) OR EXISTS(SELECT 1 FROM party_invites i WHERE i.party_id=p.id AND i.user_id=?) OR EXISTS(SELECT 1 FROM join_requests r WHERE r.party_id=p.id AND r.user_id=?)",
      u.id,
      u.id,
      u.id,
      u.id,
    ).map(p => ({ ...partyView(p), invited: !!one("SELECT 1 FROM party_invites WHERE party_id=? AND user_id=?", p.id, u.id), requested: !!one("SELECT 1 FROM join_requests WHERE party_id=? AND user_id=?", p.id, u.id), joinRequests: p.owner === u.id ? partyView(p).joinRequests : [] }));
    const current = one("SELECT c.party_id FROM current_parties c JOIN members m ON m.party_id=c.party_id AND m.user_id=c.user_id WHERE c.user_id=?", u.id)
      || one("SELECT party_id FROM members WHERE user_id=? ORDER BY rowid DESC LIMIT 1", u.id);
    return { notifications: all("SELECT id,kind,target_id AS targetId,name,title,detail FROM notifications WHERE user_id=? ORDER BY created DESC", u.id), user: profile({ ...u, seen: Date.now() }), users, parties, currentPartyId: current?.party_id || null, gameCatalog: all("SELECT data FROM game_catalog").map(row => JSON.parse(row.data)) };
  }
  if (route.startsWith("/notifications/") && method === "DELETE") { run("DELETE FROM notifications WHERE id=? AND user_id=?", route.split("/")[2], u.id); return { ok: true }; }
  if (route === "/friends/lookup" && method === "GET") {
    throttle(u.id + ":friend-code", 30);
    const code = (url.searchParams.get("code") || "").replace(/[\s#-]/g, "").toUpperCase();
    if (!/^[A-F0-9]{8}$/.test(code)) fail(400, "Enter an 8-character friend code.");
    const target = one("SELECT * FROM users WHERE friend_code=?", code);
    if (!target) fail(404, "No player found with this friend code.");
    if (target.id === u.id) fail(400, "That is your own friend code.");
    const relationship = one("SELECT * FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)", u.id, target.id, target.id, u.id);
    return { ...profile(target), friendStatus: relationship?.status || null, incoming: relationship?.recipient === u.id };
  }
  if (route === "/friends/remove" && method === "POST") {
    if (b.userId === u.id) fail(400, "Choose another player.");
    const friendship = one("SELECT * FROM friends WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND status='accepted'", u.id, b.userId, b.userId, u.id);
    if (!friendship) fail(404, "This player is not your friend.");
    run("DELETE FROM friends WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND status='accepted'", u.id, b.userId, b.userId, u.id);
    return { ok: true };
  }
  if (route === "/friends/cancel" && method === "POST") {
    const outgoing = one("SELECT * FROM friends WHERE sender=? AND recipient=? AND status='pending'", u.id, b.userId);
    if (!outgoing) fail(404, "This request is no longer pending.");
    run("DELETE FROM friends WHERE sender=? AND recipient=? AND status='pending'", u.id, b.userId);
    return { ok: true };
  }
  if (route === "/friends/reject" && method === "POST") {
    const incoming = one("SELECT * FROM friends WHERE sender=? AND recipient=? AND status='pending'", b.userId, u.id);
    if (!incoming) fail(404, "This request is no longer pending.");
    run("DELETE FROM friends WHERE sender=? AND recipient=? AND status='pending'", b.userId, u.id);
    return { ok: true };
  }
  if (route === "/friends" && method === "POST") {
    const target = one("SELECT * FROM users WHERE id=?", b.userId);
    if (!target || target.id === u.id) fail(400, "Choose another player.");
    const incoming = one(
      "SELECT * FROM friends WHERE sender=? AND recipient=?",
      target.id,
      u.id,
    );
    if (incoming && incoming.status !== "accepted") notify(target.id, "friend-accepted", u.id, u.name, `${u.name} accepted your friend request`, "You can now invite each other to a party.");
    if (incoming)
      run(
        "UPDATE friends SET status='accepted' WHERE sender=? AND recipient=?",
        target.id,
        u.id,
      );
    else
      run(
        "INSERT OR IGNORE INTO friends VALUES(?,?,'pending')",
        u.id,
        target.id,
      );
    return { ok: true };
  }
  if (route === "/parties" && method === "POST") {
    const name = text(b.name, 2, 50, "Party name");
    if (!games.has(b.game) && !one("SELECT 1 FROM game_catalog WHERE id=?", b.game)) fail(400, "Choose a game from your library.");
    const mode = text(b.mode, 2, 50, "Game mode");
    if (!Number.isInteger(b.capacity) || b.capacity < 1 || b.capacity > 10)
      fail(400, "Party size must be 1–10.");
    if (
      !Array.isArray(b.tags) ||
      b.tags.length > 5 ||
      b.tags.some((t) => typeof t !== "string" || t.length > 30)
    )
      fail(400, "Choose up to 5 playstyles.");
    const invitees = b.invitees ?? [];
    if (!Array.isArray(invitees) || invitees.length > b.capacity - 1 || invitees.some(id => typeof id !== "string" || id === u.id || !one("SELECT 1 FROM users WHERE id=?", id)) || new Set(invitees).size !== invitees.length) fail(400, "Choose valid players within your party size.");
    let discordUrl;
    try { discordUrl = normalizeDiscordLink(b.discord_url); } catch (e) { fail(400, e.message); }
    let preferences;
    try { preferences = normalizePartyPreferences(b.preferences); } catch (e) { fail(400, e.message); }
    let memberDetails;
    try { memberDetails = normalizeMemberDetails(b.memberDetails, b.game, [u.id]); } catch (e) { fail(400, e.message); }
    const id = randomUUID();
    transaction(() => {
      run(
        "INSERT INTO parties(id,owner,name,game,mode,tags,capacity,is_open) VALUES(?,?,?,?,?,?,?,?)",
        id,
        u.id,
        name,
        b.game,
        mode,
        JSON.stringify(b.tags),
        b.capacity,
        b.is_open ? 1 : 0,
      );
      run("UPDATE parties SET discord_url=?,preferences=? WHERE id=?", discordUrl, JSON.stringify(preferences), id);
      run("UPDATE parties SET member_details=? WHERE id=?", JSON.stringify(memberDetails), id);
      run("INSERT INTO members VALUES(?,?)", id, u.id);
      run("INSERT OR REPLACE INTO current_parties VALUES(?,?)", u.id, id);
      invitees.forEach(userId => run("INSERT INTO party_invites VALUES(?,?)", id, userId));
    });
    return partyView(one("SELECT * FROM parties WHERE id=?", id));
  }
  const removal = route.match(/^\/parties\/([^/]+)\/members\/([^/]+)$/);
  if (removal && method === "DELETE") {
    const p = one("SELECT * FROM parties WHERE id=?", removal[1]);
    if (!p) fail(404, "Party no longer exists.");
    if (p.owner !== u.id) fail(403, "Only the owner can remove members.");
    if (removal[2] === p.owner) fail(400, "The owner cannot remove themselves.");
    if (!member(p.id, removal[2])) fail(404, "Player is no longer a member.");
    transaction(() => {
      run("DELETE FROM members WHERE party_id=? AND user_id=?", p.id, removal[2]);
      run("DELETE FROM current_parties WHERE party_id=? AND user_id=?", p.id, removal[2]);
      const details = p.member_details ? JSON.parse(p.member_details) : null;
      if (details?.players) { delete details.players[removal[2]]; run("UPDATE parties SET member_details=? WHERE id=?", JSON.stringify(details), p.id); }
    });
    return partyView(one("SELECT * FROM parties WHERE id=?", p.id));
  }
  const m = route.match(/^\/parties\/([^/]+)(?:\/(join|leave|messages|member-details|requests))?$/);
  if (m) {
    const p = one("SELECT * FROM parties WHERE id=?", m[1]);
    if (!p) fail(404, "Party no longer exists.");
    if (m[2] === "requests" && method === "POST") {
      if (member(p.id, u.id)) fail(409, "You already belong to this party.");
      if (p.is_open) fail(400, "Join this open party directly.");
      if (one("SELECT count(*) AS n FROM members WHERE party_id=?", p.id).n + one("SELECT count(*) AS n FROM party_invites WHERE party_id=?", p.id).n >= p.capacity) fail(409, "This party has no available spots.");
      run("INSERT OR IGNORE INTO join_requests VALUES(?,?)", p.id, u.id);
      return { ok: true };
    }
    if (m[2] === "requests" && method === "DELETE") {
      run("DELETE FROM join_requests WHERE party_id=? AND user_id=?", p.id, u.id);
      return { ok: true };
    }
    if (m[2] === "requests" && method === "PATCH") {
      if (p.owner !== u.id) fail(403, "Only the owner can review requests.");
      if (!["accept", "reject"].includes(b.action)) fail(400, "Choose accept or reject.");
      const applicant = one("SELECT u.* FROM users u JOIN join_requests r ON r.user_id=u.id WHERE r.party_id=? AND r.user_id=?", p.id, b.userId);
      if (!applicant) fail(404, "This request is no longer pending.");
      transaction(() => {
        if (b.action === "accept") {
          if (one("SELECT count(*) AS n FROM members WHERE party_id=?", p.id).n + one("SELECT count(*) AS n FROM party_invites WHERE party_id=?", p.id).n >= p.capacity) fail(409, "This party has no available spots.");
          run("INSERT OR IGNORE INTO members VALUES(?,?)", p.id, applicant.id);
          notify(applicant.id, "request-accepted", p.id, u.name, `${u.name} accepted your join request`, p.name);
        }
        run("DELETE FROM join_requests WHERE party_id=? AND user_id=?", p.id, applicant.id);
      });
      return { ok: true };
    }
    if (m[2] === "member-details" && method === "PATCH") {
      if (!member(p.id, u.id)) fail(403, "Join this party before choosing a position.");
      const target = b.userId ?? u.id;
      if (target !== u.id && p.owner !== u.id) fail(403, "You can only change your own game details.");
      if (!member(p.id, target)) fail(400, "Choose a joined party member.");
      let next;
      try { next = normalizeMemberDetails({ game: p.game, players: { [target]: b.detail } }, p.game, [target]); } catch (e) { fail(400, e.message); }
      const current = partyView(p).memberDetails || { game: p.game, players: {} };
      run("UPDATE parties SET member_details=? WHERE id=?", JSON.stringify({ game: p.game, players: { ...current.players, ...next.players } }), p.id);
      return partyView(one("SELECT * FROM parties WHERE id=?", p.id));
    }
    if (!m[2] && method === "DELETE") {
      if (p.owner !== u.id) fail(403, "Only the party owner can delete this party.");
      run("DELETE FROM parties WHERE id=?", p.id);
      return { ok: true };
    }
    if (!m[2] && method === "PATCH") {
      if (p.owner !== u.id) fail(403, "Only the party owner can edit this party.");
      let discordUrl;
      try { discordUrl = normalizeDiscordLink(b.discord_url ?? p.discord_url); } catch (e) { fail(400, e.message); }
      let preferences;
      try { preferences = normalizePartyPreferences(b.preferences ?? (p.preferences ? JSON.parse(p.preferences) : undefined)); } catch (e) { fail(400, e.message); }
      const name = text(b.name, 2, 50, "Party name");
      if (!games.has(b.game) && !one("SELECT 1 FROM game_catalog WHERE id=?", b.game)) fail(400, "Choose a game from your library.");
      const mode = text(b.mode, 2, 50, "Game mode");
      let memberDetails;
      try { memberDetails = normalizeMemberDetails(b.memberDetails ?? partyView(p).memberDetails, b.game, all("SELECT user_id FROM members WHERE party_id=?", p.id).map(row => row.user_id)); } catch (e) { fail(400, e.message); }
      const size = one("SELECT COUNT(*) AS n FROM members WHERE party_id=?", p.id).n;
      if (!Number.isInteger(b.capacity) || b.capacity < Math.max(1, size) || b.capacity > 10) fail(400, "Keep enough spots for current members (up to 10).");
      if (!Array.isArray(b.tags) || b.tags.length > 5 || b.tags.some(tag => typeof tag !== "string" || tag.length > 30)) fail(400, "Choose up to 5 playstyles.");
      const invitees = b.invitees ?? [];
      if (!Array.isArray(invitees) || new Set(invitees).size !== invitees.length || invitees.some(id => typeof id !== "string" || id === u.id || !one("SELECT 1 FROM users WHERE id=?", id))) fail(400, "Choose valid players.");
      const cancelled = b.cancel_invitees ?? [];
      if (!Array.isArray(cancelled) || cancelled.some(id => typeof id !== "string" || !one("SELECT 1 FROM party_invites WHERE party_id=? AND user_id=?", p.id, id))) fail(400, "Choose a pending invitation to cancel.");
      const pending = new Set([...all("SELECT user_id FROM party_invites WHERE party_id=?", p.id).map(row => row.user_id).filter(id => !cancelled.includes(id)), ...invitees].filter(id => !member(p.id, id)));
      if (pending.size > b.capacity - size) fail(400, "Keep enough spots for invited players.");
      transaction(() => {
        run("UPDATE parties SET member_details=? WHERE id=?", JSON.stringify(memberDetails), p.id);
        cancelled.forEach(id => run("DELETE FROM party_invites WHERE party_id=? AND user_id=?", p.id, id));
        run("UPDATE parties SET discord_url=?,preferences=? WHERE id=?", discordUrl, JSON.stringify(preferences), p.id);
        run("UPDATE parties SET name=?,game=?,mode=?,tags=?,capacity=?,is_open=? WHERE id=?", name, b.game, mode, JSON.stringify(b.tags), b.capacity, b.is_open ? 1 : 0, p.id);
        invitees.filter(id => !member(p.id, id)).forEach(id => run("INSERT OR IGNORE INTO party_invites VALUES(?,?)", p.id, id));
      });
      return partyView(one("SELECT * FROM parties WHERE id=?", p.id));
    }
    if (m[2] === "join" && method === "POST") {
      transaction(() => {
        if (member(p.id, u.id)) { run("INSERT OR REPLACE INTO current_parties VALUES(?,?)", u.id, p.id); return; }
        if (!p.is_open && !one("SELECT 1 FROM party_invites WHERE party_id=? AND user_id=?", p.id, u.id)) fail(403, "This party is private.");
        if (!member(p.id, u.id) && !one("SELECT 1 FROM party_invites WHERE party_id=? AND user_id=?", p.id, u.id) && one("SELECT count(*) AS n FROM members WHERE party_id=?", p.id).n + one("SELECT count(*) AS n FROM party_invites WHERE party_id=?", p.id).n >= p.capacity) fail(409, "Remaining spots are reserved for invited players.");
        if (
          one("SELECT count(*) AS n FROM members WHERE party_id=?", p.id).n >=
          p.capacity
        )
          fail(409, "This party is full.");
        if (one("SELECT 1 FROM party_invites WHERE party_id=? AND user_id=?", p.id, u.id)) notify(p.owner, "invite-accepted", p.id, u.name, `${u.name} accepted your party invitation`, p.name);
        run("DELETE FROM join_requests WHERE party_id=? AND user_id=?", p.id, u.id);
        run("INSERT INTO members VALUES(?,?)", p.id, u.id);
        run("INSERT OR REPLACE INTO current_parties VALUES(?,?)", u.id, p.id);
        run("DELETE FROM party_invites WHERE party_id=? AND user_id=?", p.id, u.id);
      });
      return partyView(p);
    }
    if (!member(p.id, u.id)) fail(403, "Join this party first.");
    if (m[2] === "leave" && method === "POST") {
      transaction(() => {
        run("DELETE FROM members WHERE party_id=? AND user_id=?", p.id, u.id);
        run("DELETE FROM current_parties WHERE user_id=? AND party_id=?", u.id, p.id);
        const next = one("SELECT user_id FROM members WHERE party_id=?", p.id);
        if (!next) run("DELETE FROM parties WHERE id=?", p.id);
        else if (p.owner === u.id)
          run("UPDATE parties SET owner=? WHERE id=?", next.user_id, p.id);
      });
      return { ok: true };
    }
    if (m[2] === "messages") {
      if (method === "POST") {
        throttle(u.id + ":messages", 40);
        const message = text(b.body, 1, 2000, "Message");
        run(
          "INSERT INTO messages VALUES(?,?,?,?,?)",
          randomUUID(),
          p.id,
          u.id,
          message,
          Date.now(),
        );
      } else if (method !== "GET") fail(405, "Unsupported method.");
      return all(
        "SELECT m.*,u.name FROM messages m JOIN users u ON u.id=m.user_id WHERE m.party_id=? ORDER BY m.created DESC LIMIT 200",
        p.id,
      ).reverse();
    }
  }
  fail(404, "Not found.");
}
export const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader(
    "Access-Control-Allow-Origin",
    process.env.WEB_ORIGIN || "http://localhost:8081",
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  try {
    const url = new URL(req.url, "http://localhost");
    const b = await body(req);
    const result = await dispatch(req, b, url);
    res.writeHead(200);
    res.end(JSON.stringify(result));
  } catch (e) {
    res.writeHead(e.status || 500);
    res.end(JSON.stringify({ error: e.status ? e.message : "Server error." }));
    if (!e.status) console.error(e);
  }
});
if (process.env.NODE_ENV !== "test")
  server.listen(Number(process.env.PORT || 8787), "0.0.0.0", () =>
    console.log("PartyUp API listening on :" + (process.env.PORT || 8787)),
  );
