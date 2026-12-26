// The music: every tune is there, small enough for a slow line, and its mood fits the game.
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { test } from "node:test";

const folder = new URL("../web/music/", import.meta.url);
// The player listens to the page; here is just enough of one.
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {} };
const { DARK, ROUND, moodOf } = await import("../web/music.js");

test("every tune has its file, and every file its tune", () => {
  const files = readdirSync(folder).filter((file) => file.endsWith(".mp3")).sort();
  assert.deepEqual(files, [...ROUND, DARK].map((name) => `${name}.mp3`).sort());
  for (const file of files) assert.ok(statSync(new URL(file, folder)).size < 2_000_000, file);
});

test("the mood follows the homes", () => {
  const view = (a, b, result = null) => ({ seats: [{ base: a }, { base: b }], result });
  assert.equal(moodOf(null), "calm");
  assert.equal(moodOf(view(30, 30)), "calm");
  assert.equal(moodOf(view(30, 9)), "dark");
  assert.equal(moodOf(view(0, 9, { winner: 1 })), "over");
});
