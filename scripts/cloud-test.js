// Checks the always-on version on Cloudflare's local runtime: nothing is shown
// without the password, and two players finish a whole game with a restart in the
// middle and links that carry the password.
//
//   npm run test:cloud
//
// This downloads Cloudflare's tool, or give its path in WRANGLER.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pick } from "../tests/online.js";
import { connectTo } from "../web/net.js";

const PORT = Number(process.env.PORT ?? 4572);
const PASS = "only-for-this-test";
const home = `http://localhost:${PORT}`;
const cookie = `high-heavens-pass=${PASS}`;
const data = mkdtempSync(join(tmpdir(), "high-heavens-cloud-"));
const [program, ...first] = (process.env.WRANGLER ?? "npx --yes wrangler@4").split(" ");
let server = null;

async function start() {
  server = spawn(
    program,
    [...first, "dev", "--port", `${PORT}`, "--persist-to", data, "--inspector-port", "0", "--var", `PASS:${PASS}`],
    { detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" }, stdio: ["ignore", "ignore", "ignore"] },
  );
  for (let i = 0; i < 120; i++) {
    if (await plain(`${home}/web/`).then(() => true, () => false)) return;
    await sleep(500);
  }
  throw new Error("The server did not start.");
}
async function stop() {
  const ended = new Promise((done) => server.once("exit", done));
  process.kill(-server.pid, "SIGTERM");
  await ended;
}

const plain = globalThis.fetch;
/** What a browser does that has the password: it sends the cookie along. */
const known = (url, options = {}) => plain(url, { ...options, headers: { ...options.headers, cookie } });
const memory = () => {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
};
const when = (table, good, what) =>
  new Promise((done, fail) => {
    const slow = setTimeout(() => fail(new Error(`never: ${what}`)), 40_000);
    const end = table.subscribe((state) => {
      if (!good(state)) return;
      clearTimeout(slow);
      queueMicrotask(() => end());
      done(state);
    });
  });

try {
  await start();
  for (const path of ["/", "/web/", "/web/app.js", "/web/figures/thor.glb", "/web/art/thor.webp", "/game/cards.js", "/api/health", "/web/?pass=wrong", "/web/?pass="]) {
    const answer = await plain(home + path, { redirect: "manual" });
    const text = await answer.text();
    assert.ok([401, 403].includes(answer.status), `${path} answers ${answer.status}`);
    assert.ok(text.length < 1500 && !text.includes("High Heavens"), `${path} tells too much`);
  }
  const forged = await plain(`${home}/web/`, { headers: { cookie: "high-heavens-pass=wrong" } });
  assert.equal(forged.status, 401);
  const entered = await plain(`${home}/web/?pass=${PASS}`, { redirect: "manual" });
  assert.equal(entered.status, 302);
  assert.equal(entered.headers.get("location"), "/web/");
  assert.match(entered.headers.get("set-cookie"), new RegExp(`^${cookie};.*HttpOnly; Secure`));
  for (const path of ["/web/", "/web/app.js", "/web/figures/thor.glb", "/game/cards.js"])
    assert.equal((await known(home + path)).status, 200, path);
  for (const path of ["/server/rooms.js", "/cloud/worker.js", "/wrangler.jsonc"])
    assert.equal((await known(home + path)).status, 404, path);
  console.log("the password holds");

  globalThis.fetch = known;
  const [ann, ben] = [memory(), memory()].map((storage) => connectTo({ server: home, storage }));
  const host = await ann.create({ name: "Ann", side: "norse", first: "host", minutes: 30 });
  const { link } = await when(host, (s) => s.link, "a link");
  assert.match(link, new RegExp(`^${home}/web/\\?pass=${PASS}#[0-9a-f]{8}\\.[\\w-]{16}$`));
  const guest = await ben.join(link, { name: "Ben" });
  const sides = [host, guest];
  await Promise.all(sides.map((t) => when(t, (s) => s.players.every((p) => p?.here), "both here")));
  let moves = 0;
  let slowest = 0;
  while (host.state.status !== "over" && guest.state.status !== "over" && moves < 1500) {
    if (moves === 60) {
      await stop();
      await start();
      await Promise.all(sides.map((t) => when(t, (s) => s.line.up && s.players.every((p) => p?.here), "back after a restart")));
      console.log("the game goes on after a restart");
    }
    const table = sides.find((t) => t.state.view.decision && t.state.view.decision.kind !== "wait" && t.state.view.decision.choices?.length);
    if (!table) {
      await sleep(5);
      continue;
    }
    const at = performance.now();
    if (await table.choose(pick(table.state.view.decision))) moves++;
    slowest = Math.max(slowest, performance.now() - at);
  }
  const ends = await Promise.all(sides.map((t) => when(t, (s) => s.status === "over", "the end")));
  assert.deepEqual(ends[0].view.result, ends[1].view.result);
  console.log(`a whole game: ${moves} choices, the slowest took ${Math.round(slowest)} ms`, ends[0].view.result);
  for (const table of sides) table.leave();
} finally {
  await stop().catch(() => {});
  rmSync(data, { recursive: true, force: true });
}
process.exit();
