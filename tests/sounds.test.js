// Every sound the table asks for has its recording, and every recording is used.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { CARDS, isGod } from "../game/cards.js";
import { find } from "../web/sounds/find.js";
import { SOUNDS } from "../web/sounds/list.js";

const at = (path) => new URL(`../web/${path}`, import.meta.url);
const code = [
  "app.js",
  "table/stage.js",
  "map/acts.js",
  ...["table/moves", "table/moves/blows"].flatMap((folder) => readdirSync(at(folder)).filter((file) => file.endsWith(".js")).map((file) => `${folder}/${file}`)),
].map((file) => readFileSync(at(file), "utf8")).join("\n");
/** Moments that make no sound of their own: what follows them does. */
const SILENT = ["ability", "cast", "shoot"]; // a shot always comes with its kind

test("whatever the table asks for can be heard", () => {
  const names = [...code.matchAll(/\bsound\(([^;]*?)\)?;/g)].flatMap((call) => {
    const first = call[1].split(/,\s*\{/)[0]; // a name, or a choice of two
    return [...first.matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
  });
  const keys = [...code.matchAll(/\bsound\("(\w+)", \{ key: "(\w+)"/g)].map((m) => [m[1], m[2]]);
  assert.ok(names.length > 60 && keys.length > 15);
  for (const name of names) if (!SILENT.includes(name)) assert.ok(find(name), `no sound for ${name}`);
  for (const [name, key] of keys) assert.notEqual(find(name, { key }), find(`${name}?`), `no sound for ${name}, ${key}`);
});

test("every god arrives, strikes, shoots, cries out and falls with a sound", () => {
  for (const id of Object.keys(CARDS).filter(isGod)) {
    assert.equal(find("invoke", { by: id }), `invoke-${id}`);
    for (const name of ["hit", "strike", "draw", "hurt", "fall", "block"]) assert.ok(find(name, { by: id }), `${id}: ${name}`);
  }
});

test("the most particular sound wins", () => {
  assert.equal(find("hit", { by: "thor" }), "hit-hammer");
  assert.equal(find("swing", { by: "thor", key: "smash" }), "smash");
  assert.equal(find("bolt", { by: "thunderbolt" }), "thunderbolt");
  assert.equal(find("power", { by: "kopis" }), "power-greek");
  assert.equal(find("turn", { key: "norse" }), "turn-norse");
  assert.equal(find("quake", { key: "columns" }), "quake-columns");
  assert.equal(find("chain", { by: "hades" }), "chain-hades");
  assert.equal(find("nothing"), null);
});

test("the list and the files are the same", () => {
  const files = readdirSync(at("sounds")).filter((file) => file.endsWith(".mp3")).sort();
  const listed = Object.entries(SOUNDS).flatMap(([name, { takes }]) => Array.from({ length: takes }, (_, i) => `${name}.${i + 1}.mp3`)).sort();
  assert.deepEqual(files, listed);
});

test("on the map a step sounds as it does on the table", () => {
  const kinds = { shimmer: ["light", "bridge"], shadow: ["ravens", "night", "shadow"], flame: ["sun", "war", "forge", "flame"], zap: ["bolt"], ghost: ["mist"] };
  const table = readFileSync(at("table/moves/step.js"), "utf8");
  const map = readFileSync(at("map/acts.js"), "utf8");
  for (const [key, steps] of Object.entries(kinds))
    for (const step of steps) assert.ok(step === key || new RegExp(`\\b${step}: "${key}"`).test(map), step);
  // The table's own way for two of them, so that a change there is noticed.
  assert.match(table, /async ravens[\s\S]{0,700}key: "shadow"/);
  assert.match(table, /async sun[\s\S]{0,300}key: "flame"/);
});
