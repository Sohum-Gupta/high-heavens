// Temporary: measures the table on a real Mac graphics chip, old against new.
import { spawn } from "node:child_process"; import fs from "node:fs"; import { createRequire } from "node:module";
const { chromium, webkit } = createRequire(process.cwd() + "/")("playwright");
const scenes = fs.readFileSync(new URL("scenes.js", import.meta.url), "utf8");
const names = (process.env.NAMES ?? "p-gifts,i-hermes,p-valkyrie,m-magni,a-hades,i-kronos").split(",");
const run = async ({ scenes, names }) => {
  const { stage, scene } = table;
  const E = await import("/game/engine.js"), S = await import("/game/state.js"), { CARDS } = await import("/game/cards.js"), { viewFor } = await import("/game/view.js");
  const SEAT = { norse: 0, greek: 1 };
  const make = (gods, { seat = 0, hand = [], points = 3 } = {}) => {
    const s = E.createGame({ seed: 5, first: seat }); s.turn.points = points;
    for (const p of s.seats) { p.draw.push(...p.hand.splice(0)); p.entered = 2; }
    const fetch = (id) => { const { draw } = s.seats[SEAT[CARDS[id].pantheon]]; draw.splice(draw.indexOf(id), 1); };
    for (const id of hand) { fetch(id); s.seats[SEAT[CARDS[id].pantheon]].hand.push(id); }
    for (const [id, hex, extra = {}] of gods) { fetch(id); const god = { id, seat: SEAT[CARDS[id].pantheon], hex, health: CARDS[id].health, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false, ...extra }; for (const kind of ["health", "poison", "armor", "attack"]) if (god[kind]) S.takeChips(s, kind, god[kind]); s.gods[id] = god; }
    return s;
  };
  const all = new Function("table", "lay", "S", `return ${scenes}`)(make, () => {}, S);
  const watch = () => { const list = []; let on = true, then = null; const f = (t) => { if (then !== null) list.push(t - then); then = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); return () => ((on = false), list); };
  const sum = (l) => { const s = [...l].sort((a, b) => a - b); return { n: l.length, median: +s[l.length >> 1]?.toFixed(1), p95: +s[Math.floor(l.length * 0.95)]?.toFixed(1), max: Math.round(s.at(-1)), over34: l.filter((x) => x > 34).length }; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  let end = watch(); await wait(3000); out.door = sum(end());
  scene.look("board", -1);
  for (const name of names) {
    let { s, go } = all[name]; if (typeof s === "function") s = s();
    stage.clear(); await stage.show(viewFor(s, 0)); await wait(500);
    s = E.play(s, E.actorOf(s), go); end = watch();
    await Promise.race([stage.show(viewFor(s, 0)), wait(9000)]); out[name] = sum(end());
  }
  const gl = scene.renderer.getContext(); const more = gl.getExtension("WEBGL_debug_renderer_info");
  out.gpu = gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER); out.dots = scene.renderer.getPixelRatio(); out.programs = scene.renderer.info.programs.length; out.tris = scene.renderer.info.render.triangles; out.pace = localStorage["high-heavens-pace"];
  // how long the graphics chip needs for one picture
  scene.stop(); const px = new Uint8Array(4); const cost = []; scene.moving = () => true; for (let i = 0; i < 25; i++) { const t = performance.now(); scene.draw(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); cost.push(performance.now() - t); await wait(1); } out.onePicture = sum(cost.slice(5));
  return out;
};
let port = 4801;
for (const [kind, launch] of Object.entries({ webkit: () => webkit.launch({ headless: false }), chrome: () => chromium.launch({ channel: "chrome", headless: false, args: ["--use-angle=metal", "--ignore-gpu-blocklist"] }) }))
  for (const dir of (process.env.DIRS ?? ".").split(",")) {
    port += 1; const server = spawn(process.execPath, ["server/index.js"], { cwd: dir, env: { ...process.env, PORT: port }, stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 800));
    let browser;
    try {
      browser = await (process.env.LOCAL ? chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }) : launch());
      const page = await browser.newPage({ viewport: process.env.LOCAL ? { width: 200, height: 120 } : { width: 1440, height: 820 }, deviceScaleFactor: process.env.LOCAL ? 1 : 2 });
      page.on("pageerror", (e) => console.log("ERR", e.message));
      await page.addInitScript(() => { globalThis.gaps = []; let then = performance.now(); setInterval(() => { const now = performance.now(); if (now - then > 60) gaps.push([Math.round(then), Math.round(now - then)]); then = now; }, 5); });
      const t = Date.now(); await page.goto(`http://localhost:${port}/web/`, { waitUntil: "commit" }); await page.waitForSelector("body.seen", { timeout: 60000 }); const seen = Date.now() - t;
      const at = await page.evaluate(() => performance.now()); await page.waitForTimeout(9000);
      const stuck = await page.evaluate(() => gaps);
      const r = await Promise.race([page.evaluate(run, { scenes, names }), new Promise((_, no) => setTimeout(no, 75000, new Error("too slow")))]);
      console.log(`== ${kind} ${dir === "." ? "NEW" : "OLD"} seen after ${seen} ms; page stuck before that ${stuck.filter(([x]) => x < at).map((x) => x[1])}; after ${stuck.filter(([x]) => x >= at).map((x) => x[1])}`);
      for (const [k, v] of Object.entries(r)) console.log("  ", k, typeof v === "object" ? JSON.stringify(v) : v);
    } catch (e) { console.log("==", kind, dir, "FAILED", e.message.slice(0, 400)); }
    await browser?.close().catch(() => {}); server.kill();
  }
