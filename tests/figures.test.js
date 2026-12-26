// Every figure has its light copy, for slow lines and weak computers.
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";
import { BUILDINGS, FIGURES } from "../web/figures/list.js";

test("every figure has a lighter copy (tools/figures/small.py makes them)", () => {
  const size = (file) => statSync(new URL(`../web/figures/${file}`, import.meta.url)).size;
  for (const id of [...FIGURES, ...BUILDINGS])
    for (const kind of ["glb", "webp"]) assert.ok(size(`small/${id}.${kind}`) < size(`${id}.${kind}`) * 0.7, `${id}.${kind}`);
});
