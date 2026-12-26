// Plays whole games in a real browser, only by clicking: node scripts/clicks.js [games] [seed] [how]
// `how` is together (one screen), computer, or online (two browsers); lesson is
// the guided first game for one, and learn the same for two online.
// MAP=on plays on the strategic map, MAP=flip goes back and forth between it and
// the table, also while something still moves.
// AT=<address> plays at a server that runs already, such as the one of `npx wrangler dev`.
// LEVEL=Hard picks how the computer plays; it is Easy otherwise.
// Needs Playwright, which the game itself does not. It checks that every legal
// choice can be reached with the mouse, and that the table ends up showing what
// the rules say.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [games = 1, seed = 1] = process.argv.slice(2, 4).map(Number);
const how = process.argv[4] ?? "together";
const port = 3900 + (process.pid % 90);
const server = process.env.AT ? null : spawn(process.execPath, ["server/index.js"], { env: { ...process.env, PORT: port }, stdio: "ignore" });
await new Promise((done) => setTimeout(done, 800));

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let failed = false;
try {
  for (let game = 0; game < games; game++) {
    const pages = ["online", "learn"].includes(how) ? await online() : [await alone()];
    const reports = await Promise.all(pages.map((page, i) => page.evaluate(play, { seed: seed + game + i * 100, flip: process.env.MAP === "flip" })));
    for (const [i, report] of reports.entries()) {
      if (report.problems.length) failed = true;
      console.log(`game ${seed + game}${pages[1] ? `, player ${i + 1}` : ""}: ${report.clicks} clicks, ${report.turns} turns, ${report.end}`);
      console.log("  used:", JSON.stringify(report.used), "covered:", JSON.stringify(report.hidden));
      for (const problem of report.problems) console.log("  PROBLEM", problem);
      if (process.env.SHOT) {
        await pages[i].evaluate(() => table.scene.draw(performance.now()));
        await pages[i].screenshot({ path: `${process.env.SHOT}-${i}.png` });
      }
      await pages[i].context().close();
    }
  }
} finally {
  await browser.close();
  server?.kill();
}
process.exit(failed ? 1 : 0);

async function open(address = process.env.AT ?? `http://localhost:${port}/web/`) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 820 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    failed = true;
    console.log("page error:", error.stack.slice(0, 300));
  });
  if (process.env.MAP === "on") await page.addInitScript(() => localStorage.setItem("high-heavens-map", "on"));
  await page.goto(address);
  await page.waitForFunction(() => globalThis.table);
  await page.evaluate(() => {
    table.scene.stop();
    table.scene.start = () => {}; // the pictures are not needed, and slow
  });
  return page;
}
function seated(page) {
  return page.waitForFunction(() => table.ui.state?.view);
}
async function alone() {
  const page = await open();
  await page.click(`[data-go=${how}]`);
  if (how === "lesson") {
    await seated(page);
    return page;
  }
  await page.fill("[name=name]", "Ann");
  if (how === "together") await page.fill("[name=other]", "Ben");
  else await page.click(`text=${process.env.LEVEL ?? "Easy"}`);
  await page.click("button.main");
  await page.mouse.move(1, 1); // or it would keep pointing at a card of the hand
  await seated(page);
  return page;
}
async function online() {
  const host = await open();
  await host.click("[data-go=online]");
  await host.fill("[name=name]", "Ann");
  if (how === "learn") await host.click("text=A lesson for you both");
  await host.click("button.main");
  await host.mouse.move(1, 1); // or it would keep pointing at a card of the hand
  await host.waitForSelector(".link");
  const guest = await open(await host.inputValue(".link"));
  await guest.fill("[name=name]", "Ben");
  await guest.click("button.main");
  await guest.mouse.move(1, 1); // or it would keep pointing at a card of the hand
  await Promise.all([host, guest].map(seated));
  return [host, guest];
}

/** Runs in the page. */
async function play({ seed, flip }) {
  const { offers, ownerOf } = await import("/web/choices.js");
  const { stepsFor } = await import("/game/lesson.js");
  const { ui, stage, scene, map } = globalThis.table;
  const board = () => (ui.flat ? map : stage);
  const { placeOf } = await import("/web/table/board.js");
  scene.controls.enabled = false; // it cannot catch a pointer that is not real
  const canvas = document.querySelector("canvas");
  let r = seed * 7919;
  const random = (n) => (r = (r * 48271) % 2147483647) % n;
  let clock = performance.now();
  const wait = async () => {
    map.setSpeed(1000);
    if (ui.flat) {
      while (map.isBusy() || stage.isBusy()) await new Promise((done) => setTimeout(done));
      clock = performance.now();
      return;
    }
    stage.effects.setSpeed(1000);
    for (let i = 0; i < 3000; i++) {
      scene.step((clock += 50));
      await new Promise((done) => setTimeout(done));
      if (!stage.isBusy() && i > 2) return;
    }
    throw new Error("the table never comes to rest");
  };
  const report = { clicks: 0, problems: [], used: {}, hidden: {}, turns: 0, end: "stopped" };
  const press = (node) => {
    report.clicks++;
    node.click();
  };
  /** The map swells a little as it opens. Nobody clicks that fast, so this waits too. */
  const mapOpen = async () => {
    while (ui.flat && getComputedStyle(map.root).transform !== "none") await new Promise((done) => setTimeout(done, 20));
  };
  let pressed = { clientX: 0, clientY: 0, at: 0 };
  /** The same place again too soon would be a double click, which counts once (within 400 ms, see app.js). */
  const pressAt = async (node, where) => {
    const early = pressed.at + 450 - performance.now();
    if (early > 0 && Math.hypot(where.clientX - pressed.clientX, where.clientY - pressed.clientY) < 12) await new Promise((done) => setTimeout(done, early));
    pressed = { ...where, at: performance.now() };
    node.dispatchEvent(new PointerEvent("pointerdown", where));
    node.dispatchEvent(new PointerEvent("pointerup", where));
  };
  const pressOnMap = async (hex) => {
    const { x, y } = map.middle(hex);
    const where = { clientX: x + random(9) - 4, clientY: y + random(9) - 4, button: 0, bubbles: true };
    if (document.elementFromPoint(where.clientX, where.clientY) !== map.root) {
      report.problems.push(`hex ${hex} is covered on the map`);
      return false;
    }
    map.root.dispatchEvent(new PointerEvent("pointermove", where));
    if (ui.hover !== hex) report.problems.push(`the map takes ${hex} for ${ui.hover}`);
    await pressAt(map.root, where);
    map.root.dispatchEvent(new MouseEvent("click", where));
    return true;
  };
  const pressHex = async (hex) => {
    report.clicks++;
    if (ui.flat) return pressOnMap(hex);
    const lit = offers(ui.state.view, ui.chosen, ui.picks).next.has(hex);
    // A person would click the figure's middle or an open part of its hex.
    const god = [...stage.gods.values()].find((g) => g.hex === hex);
    const spots = [god && stage.headOf(god).multiply({ x: 1, y: 0.6, z: 1 }), placeOf(hex), god && stage.headOf(god).add({ x: 0, y: -0.5, z: 0 }), ...[[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([x, z]) => placeOf(hex).add({ x, y: 0, z }))].filter(Boolean);
    const { width, height, left, top } = canvas.getBoundingClientRect();
    for (const [i, at] of spots.entries()) {
      at.project(scene.camera);
      const where = { clientX: left + ((at.x + 1) / 2) * width, clientY: top + ((1 - at.y) / 2) * height, button: 0, bubbles: true };
      if (document.elementFromPoint(where.clientX, where.clientY) !== canvas) continue;
      canvas.dispatchEvent(new PointerEvent("pointermove", where));
      if (ui.hover !== hex) continue;
      if (i > (god ? 1 : 0)) report.hidden[lit ? "hex half covered" : "god half covered"] = (report.hidden[lit ? "hex half covered" : "god half covered"] ?? 0) + 1;
      await pressAt(canvas, where);
      return true;
    }
    report.problems.push(`hex ${hex} cannot be clicked`);
    return false;
  };
  /** A card is only thrown away once the menu over it is clicked too. */
  const toss = async (card, label) => {
    const before = ui.state;
    press(card);
    const button = document.querySelector(".menu:not([hidden]) .toss");
    if (ui.state !== before || !button) return report.problems.push(`${label} was not asked for`);
    const box = button.getBoundingClientRect();
    if (!button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) report.problems.push(`the button for ${label} is covered`);
    press(button);
  };
  /** The hexes to click to get to a choice. */
  const wayTo = (id, picks) => {
    const { ready, next } = offers(ui.state.view, ui.chosen, picks);
    if (ready.some((c) => c.id === id)) return picks;
    for (const hex of next.keys()) {
      if (picks.length > 4) return null;
      const way = wayTo(id, [...picks, hex]);
      if (way) return way;
    }
    return null;
  };
  /** The camera leans back from what it was looking at. */
  const settle = () => {
    for (let i = 0; i < 60; i++) scene.step((clock += 50));
  };
  const check = () => {
    const { view } = ui.state;
    const shown = [...board().gods.values()].map((g) => [g.id, g.hex, g.health, g.armor, g.attack, g.poison, g.fallen].join()).sort();
    const real = Object.values(view.gods).map((g) => [g.id, g.hex, g.health, g.armor, g.attack, g.poison, g.fallen].join()).sort();
    if (shown.join("; ") !== real.join("; ")) report.problems.push(`table shows ${shown.filter((x) => !real.includes(x))} instead of ${real.filter((x) => !shown.includes(x))}`);
    const homes = board().homes().join();
    if (homes !== view.seats.map((s) => s.base).join()) report.problems.push(`homes show ${homes}`);
  };

  const turnOver = async () => {
    press(document.querySelector("[data-do=map]"));
    report.used.flips = (report.used.flips ?? 0) + 1;
    await wait();
    await mapOpen();
    for (let i = 0; i < 40; i++) scene.step((clock += 50)); // the camera glides to its place
    if (ui.still) check(); // else the other side has just moved
  };
  await wait();
  await mapOpen();
  for (let i = 0; i < 60; i++) scene.step((clock += 50)); // the camera glides to the table first
  for (let n = 0; n < 900 && report.problems.length < 5; n++) {
    const ready = document.querySelector("[data-do=ready]");
    if (ready) press(ready);
    const { view } = ui.state;
    if (view.result) {
      report.end = `won by ${view.result.winner}`;
      if (!document.querySelector(view.lesson ? ".sheet.lesson" : "[data-do=rematch]")) report.problems.push("no end screen");
      break;
    }
    if (flip && random(5) === 0) await turnOver();
    const again = document.querySelector("[data-do=repeat]:not([hidden])");
    if (again && random(5) === 0) {
      press(again);
      report.used.repeats = (report.used.repeats ?? 0) + 1;
      // Sometimes it is cut short.
      await new Promise((done) => setTimeout(done, random(60)));
      if (random(2)) document.querySelector(".more[data-do=skip]:not([hidden])")?.click();
      await wait();
      if (ui.again || !ui.still) await new Promise((done) => setTimeout(done, 200));
      if (ui.again || !ui.still) report.problems.push("the last turn is still being shown");
      settle();
      check();
    }
    // A lesson has pauses to read, and riddles that chance would hardly solve.
    const read = document.querySelector(".teacher [data-go=next], .teacher [data-go=again]");
    if (read) {
      press(read);
      await new Promise((done) => setTimeout(done, 60));
      await wait();
      continue;
    }
    const riddle = view.lesson && stepsFor(view.lesson.alone)[view.lesson.at]?.goal ? stepsFor(view.lesson.alone)[view.lesson.at] : null;
    const way = riddle?.way[view.log.filter((e) => ["power", "ability", "attack"].includes(e.type)).length];
    // The first time it goes wrong on purpose, to see that it can be tried again.
    const choices = riddle && view.decision.choices.length ? view.decision.choices.filter((c) => c.id === (view.lesson.tries ? way : "end")) : view.decision.choices;
    if (!choices.length) {
      const skip = document.querySelector(".more[data-do=skip]:enabled:not([hidden])");
      if (skip && random(3) === 0) {
        press(skip);
        report.used.skips = (report.used.skips ?? 0) + 1;
      }
      // The other side is thinking. Two such fast players can also reach the server's
      // limit of requests, and then have to wait for the next minute.
      for (let i = 0; i < 3500 && ui.state.view === view; i++) await new Promise((done) => setTimeout(done, 20));
      if (ui.state.view === view) report.problems.push("the other side does nothing");
      await wait();
      settle();
      check();
      continue;
    }
    const kinds = [...new Set(choices.map((c) => c.type))].filter((kind) => kind !== "end" || random(4) === 0 || choices.length === 1);
    const kind = kinds[random(kinds.length)] ?? "end";
    const options = choices.filter((c) => c.type === kind);
    const choice = options[random(options.length)];
    const label = `${choice.type} ${choice.id}`;
    const before = ui.state;
    const loose = document.querySelector(`#hud [data-id="${CSS.escape(choice.id)}"]:not([hidden])`);
    if (view.decision.kind === "discard" && choice.type === "discard") await toss(document.querySelector(`.hand [data-card="${choice.id.split(":")[1]}"]`), label);
    else if (loose?.closest(".ask .seen")) await toss(loose, label);
    else if (loose && loose.offsetParent) press(loose);
    else {
      const owner = ownerOf(choice);
      if (view.decision.kind !== "step" && ui.chosen !== owner) {
        const card = document.querySelector(`.hand [data-card="${owner}"]`);
        if (card) press(card);
        else if (!(await pressHex(view.gods[owner]?.hex))) continue;
        const instead = document.querySelector(`.menu:not([hidden]) [data-god="${owner}"]`);
        if (instead) press(instead);
        if (ui.chosen !== owner) {
          report.problems.push(`cannot choose ${owner} for ${label}; chose ${ui.chosen}`);
          continue;
        }
      }
      const way = wayTo(choice.id, ui.picks);
      if (!way) {
        report.problems.push(`no way to ${label}`);
        continue;
      }
      for (const hex of way.slice(ui.picks.length)) if (!(await pressHex(hex))) break;
      // Even a single answer is asked for, never carried out by the click on a hex.
      if (way.length && !ui.menu) report.problems.push(`${label} was not asked for`);
      if (ui.state === before && !ui.state.busy) {
        const button = document.querySelector(`#hud [data-id="${CSS.escape(choice.id)}"]`);
        if (!button || !button.offsetParent) await new Promise((done) => setTimeout(done));
        if (ui.state === before) {
          if (!button?.offsetParent) {
            report.problems.push(`no button for ${label}, after ${way}`);
            continue;
          }
          const box = button.getBoundingClientRect();
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          if (!button.contains(top)) report.problems.push(`the button for ${label} is covered by ${top?.className || top?.tagName}`);
          press(button);
        }
      }
    }
    for (let i = 0; i < 250 && (ui.state.view === before.view || ui.state.busy); i++) await new Promise((done) => setTimeout(done, 20));
    // Turned over in the middle of a move.
    if (flip && random(5) === 0) await turnOver();
    await wait();
    if (ui.state === before) report.problems.push(`nothing happened: ${label}`);
    report.used[choice.type] = (report.used[choice.type] ?? 0) + 1;
    report.turns = ui.state.view.turn.number;
    check();
  }
  return report;
}
