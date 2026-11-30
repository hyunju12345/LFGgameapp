import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDiscordLink } from "../src/discord-link.ts";
test("Discord links accept invites and channels, reject unrelated destinations", () => {
  for (const url of ["https://discord.gg/abc-123", "https://discord.com/invite/abc", "https://discord.com/channels/123/456"]) assert.equal(normalizeDiscordLink(url), url);
  for (const url of ["javascript:alert(1)", "http://discord.gg/abc", "https://discord.com.evil.test/invite/abc", "https://example.com", "https://discord.com/channels/@me/123", "https://discord.gg", "https://user@discord.gg/abc"]) assert.throws(() => normalizeDiscordLink(url));
  assert.equal(normalizeDiscordLink(""), "");
});
