// The table is drawn plainer on a slow computer, and only there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, createPace, isWeak } from "../web/table/pace.js";

/** Shows pictures for some seconds; `cost(level)` says how long one takes. */
function run(cost, { seconds = 30, ...more } = {}) {
  const changes = [];
  const pace = createPace({ ...more, change: (level) => changes.push(level) });
  for (let now = 0, i = 0; now < seconds * 1000; i++) pace.picture((now += cost(pace.level, i)));
  return { level: pace.level, changes };
}

test("a fast computer keeps the finest picture, also when some pictures hang", () => {
  assert.deepEqual(run(() => 8.3), { level: 0, changes: [] });
  assert.deepEqual(run((_, i) => (i % 12 ? 16.7 : 180)), { level: 0, changes: [] });
});
test("a slow one gets a plainer picture, until it is smooth", () => {
  assert.equal(run((level) => [50, 40, 28, 16.7][level] ?? 16.7).level, 3);
  assert.equal(run(() => 120).level, LEVELS.length - 1);
  assert.equal(run(() => 700).level, LEVELS.length - 1);
});
test("where a plainer picture does not help, the fine one comes back for good", () => {
  const { level, changes } = run(() => 33.3);
  assert.equal(level, 0);
  assert.deepEqual(changes, [1, 2, 0]);
});
test("a hidden page is not a slow one", () => {
  assert.deepEqual(run((_, i) => (i % 25 ? 16.7 : 9000)).changes, []);
});
test("weak graphics are known by name", () => {
  for (const name of ["ANGLE (Intel, Intel(R) UHD Graphics 620)", "Mali-G78", "Adreno (TM) 650", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))", "AMD Radeon(TM) Graphics"]) assert.ok(isWeak(name), name);
  for (const name of ["ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max)", "Apple GPU", "NVIDIA GeForce RTX 3060", "AMD Radeon RX 6600", "Intel(R) Arc(TM) A750", ""]) assert.ok(!isWeak(name), name);
});
