// Every figure has its light copy, for slow lines and weak computers.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { RIGS } from "../web/table/rigs.js";
import { BUILDINGS, FIGURES } from "../web/figures/list.js";

test("every figure has a lighter copy (tools/figures/small.py makes them)", () => {
  const size = (file) => statSync(new URL(`../web/figures/${file}`, import.meta.url)).size;
  for (const id of [...FIGURES, ...BUILDINGS])
    for (const kind of ["glb", "webp"]) assert.ok(size(`small/${id}.${kind}`) < size(`${id}.${kind}`) * 0.7, `${id}.${kind}`);
});

test("the bones of the models are those of web/table/rigs.js", () => {
  for (const [id, rig] of Object.entries(RIGS)) {
    const names = rig.bones.map((bone) => bone.name);
    rig.bones.forEach((bone, i) => assert.ok(bone.on === null ? i === 0 : names.slice(0, i).includes(bone.on), `${id} ${bone.name} hangs on an earlier bone`));
    // The tool that gives the model its bones numbers them in this order.
    const tool = readFileSync(new URL(`../tools/figures/rig/${id}.py`, import.meta.url), "utf8");
    const order = tool.match(/\nB = \[([^\]]*)\]/)[1].match(/\w+/g).map((name) => (["hammer", "spear", "sword"].includes(name) ? "weapon" : name));
    assert.deepEqual(names, order, id);
    assert.match(readFileSync(new URL(`../web/table/moves/blows/${id}.js`, import.meta.url), "utf8"), /export default async function/, `${id} has a blow`);
    assert.ok(names.includes(rig.hits ?? "weapon"), `${id} hits with a bone it has`);
    if (rig.sheathed) assert.ok(names.includes(rig.sheathed), `${id} draws a weapon it has`);
    if (rig.throws) assert.ok(names.includes("weapon") && rig.middle, `${id} throws a weapon it has`);
    for (const [stance, turns] of Object.entries({ ...rig, more: null, string: null, ...rig.more }))
      if (turns && typeof turns === "object" && !Array.isArray(turns)) for (const name of Object.keys(turns)) assert.ok(name === "slide" || names.includes(name), `${id} ${stance} ${name}`);
    for (const folder of ["moving/", "moving/small/"]) {
      const model = readFileSync(new URL(`../web/figures/${folder}${id}.glb`, import.meta.url));
      const { meshes } = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)));
      for (const { attributes } of meshes[0].primitives) assert.ok("JOINTS_0" in attributes && "WEIGHTS_0" in attributes, `${folder}${id} has bones`);
    }
  }
});

test("the still figures have no bones", () => {
  for (const id of FIGURES) {
    const model = readFileSync(new URL(`../web/figures/${id}.glb`, import.meta.url));
    const { meshes } = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)));
    for (const { attributes } of meshes[0].primitives) assert.ok(!("JOINTS_0" in attributes), id);
  }
});
