// Takes finished figures into the game: node tools/figures/collect.js FOLDER
// A figure is ID.glb with ID.webp. Writes the list of gods that have one.
import { spawnSync } from "node:child_process";
import { copyFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { CARDS } from "../../game/cards.js";

const BUILDINGS = ["asgard", "olympus"];
const [from] = process.argv.slice(2);
const to = new URL("../../web/figures/", import.meta.url).pathname;
const pairs = (folder) => {
  const files = new Set(readdirSync(folder));
  return [...Object.keys(CARDS), ...BUILDINGS].filter((id) => files.has(`${id}.glb`) && files.has(`${id}.webp`));
};
for (const id of from ? pairs(from) : [])
  for (const kind of ["glb", "webp"]) copyFileSync(`${from}/${id}.${kind}`, `${to}${id}.${kind}`);
// The light copies, for slow lines and weak computers.
const light = spawnSync("python3", [new URL("small.py", import.meta.url).pathname], { stdio: "inherit" });
if (light.status) throw new Error("The light copies were not made.");
const here = pairs(to);
writeFileSync(`${to}list.js`, `// The gods that have a model here. The others are shown by their picture.\n// Written by tools/figures/collect.js.\nexport const FIGURES = ${JSON.stringify(here.filter((id) => CARDS[id]), null, 1)};\nexport const BUILDINGS = ${JSON.stringify(here.filter((id) => !CARDS[id]))};\n`);
for (const id of here) console.log(id, Math.round((statSync(`${to}${id}.glb`).size + statSync(`${to}${id}.webp`).size) / 1024), "KB");
