import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
test("named player avatars never share the same image", () => {
  const source = readFileSync(new URL("../src/data.ts", import.meta.url), "utf8").split("export const avatars = {")[1].split("};")[0];
  const seen = new Map();
  for (const [, name, path] of source.matchAll(/(\w+): require\("\.\.\/([^"\n]+)"\)/g)) {
    if (name.startsWith("party")) continue; // Alternate crops of the same person's avatar.
    const hash = createHash("sha256").update(readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");
    assert.ok(!seen.has(hash), `${name} duplicates ${seen.get(hash)}`);
    seen.set(hash, name);
  }
  assert.ok(seen.size >= 35);
});
