// The page names every script it needs, so that a slow line fetches them at once.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { page, scripts } from "../tools/preload.js";

test("the page's list of scripts is complete (node tools/preload.js writes it)", () => {
  assert.ok(scripts().length > 40);
  assert.equal(readFileSync(new URL("../web/index.html", import.meta.url), "utf8"), page());
});
