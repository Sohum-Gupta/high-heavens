// The game page: the 3D table, what lies over it (hand, sides, record), and the
// clicks that turn into choices. It only ever knows what `state.view` tells.
import { BASES, CENTRAL } from "../game/board.js";
import { CARDS } from "../game/cards.js";

import { stayAwake } from "./awake.js";
import { brief, cardHtml, crest, face, homeCard, icon, safe, sign } from "./cards.js";
import { offers, ownerOf } from "./choices.js";
import { openDoor } from "./door.js";
import { GUIDE } from "./guide.js";
import { createTeacher } from "./lesson/teacher.js";
import { condition, placeName, prompt, question, why } from "./hints.js";
import { keep, recall, setOpenGame } from "./keep.js";
import { KEYS, onKeys } from "./keys.js";
import { createMap } from "./map/map.js";
import { flatOnly } from "./map/flat-only.js";
import { tally } from "./forecast.js";
import { dangers, reachOf, threats } from "./map/reach.js";
import { audible, closeMixer, toggleMixer } from "./mixer.js";
import { moodOf, musicFor } from "./music.js";
import { timeLeft } from "./net.js";
import { showcase } from "./showcase.js";
import { hearFrom, sound } from "./sound.js";
import { placeOf } from "./table/board.js";
import { loadFigures } from "./table/figures.js";
import { createScene } from "./table/scene.js";
import { createStage } from "./table/stage.js";
import { createTempo } from "./tempo.js";
import "./tips.js";
import { BASE_HEALTH, CHIPS } from "../game/state.js";
import { HOMES, REALMS, SIDES, SUPPLY, about, deeds, ending, lack, label, line, name } from "./words.js";

const $ = (selector) => document.querySelector(selector);
const [world, tags, hud, cast, herald, front, notes] = ["#world", "#tags", "#hud", "#cast", "#herald", "#front", "#notes"].map($);
const canvas = $("canvas");

// --- settings ------------------------------------------------------------------
/** How the table is drawn. "auto" finds out by itself what runs smoothly. */
const GRAPHICS = {
  auto: { name: "automatic", words: "As fine as this computer can draw without stutter" },
  full: { name: "full", words: "Always the finest picture, even if it stutters" },
  simple: { name: "simple", words: "Less sharp and without glow. Cooler, quieter, saves battery" },
};
/** The figures: those whose bodies can move, or those that are one solid piece. */
const BODIES = {
  moving: { name: "moving", words: "Gods swing their arms and their weapons" },
  still: { name: "still", words: "Gods stand like statues on a board" },
};
const settings = { graphics: "auto", bodies: "moving" };
try {
  if (localStorage.getItem("high-heavens-bodies") === "still") settings.bodies = "still";
  const kept = localStorage.getItem("high-heavens-graphics");
  if (GRAPHICS[kept]) settings.graphics = kept;
} catch {
  // The defaults do.
}

/** The table in 3D, or null where the browser cannot draw it: then there is only the map. */
function openScene() {
  try {
    return createScene(canvas, settings);
  } catch (error) {
    console.warn(error);
    return null;
  }
}
const solid = openScene();
const { scene, stage } = solid
  // While the map is open, the table catches up without a sound.
  ? { scene: solid, stage: createStage(solid, { sound: (...what) => ui.flat || heardNow(...what), say: (at, ...what) => ui.flat || float(onPage(at), ...what) }) }
  : flatOnly();
if (settings.bodies === "still") stage.setBodies?.(false);
hearFrom(scene.camera);
/** What is skipped makes no sound. */
const heardNow = (...what) => tempo.skipping || sound(...what);
/** The buttons for the ways to look at the board. */
const LOOKS = [
  ["board", "See the whole board"],
  ["behind", "From behind your own side"],
];
const PEOPLE = ["norse", "greek"];
const LIGHT = { hit: 0xff4b36, own: 0x7d4a4a, go: 0x55b4ff, take: 0xffc04d, use: 0xb98cff, here: 0xe8efff, picked: 0xffe9a8 };

const ui = {
  table: null,
  state: null,
  chosen: null, // the god or card whose choices are lit
  picks: [], // hexes clicked so far for a choice that needs several
  toss: null, // the choice of a card to throw away, until it is confirmed
  menu: null, // the hex whose choices are open in a menu
  other: null, // the god of yours that stands there, offered in that menu
  shown: null, // the card in the corner
  hover: null,
  curtain: false, // hides the hand while a shared device is passed on
  drawer: false,
  read: 0, // how many chat lines have been seen
  still: true, // nothing is moving on the table
  acting: null, // the seat whose moves are being shown
  saying: "", // what happens in them just now
  told: false, // it is the text of a card
  arrived: false, // the friend came while nobody looked
  flat: false, // the strategic map is open instead of the table
  danger: false, // the board shows where the enemy can strike
  risk: null, // then: how many enemies can strike each hex
  weighed: null, // the choice in the menu that the pointer is on
  fore: null, // what the choice under the pointer would do to everybody
  calm: null, // the game as it was when the table last stood still
  mark: null, // the table as it was before the other side's last turn
  again: false, // that turn is being shown once more
  missed: false, // something happened while the page was hidden
  slow: false, // the last choice takes long to reach the server
};
const map = createMap(world, {
  sound: heardNow,
  tell: float,
  tap,
  point,
  home: (seat, n) => ui.flat && showBase(seat, n),
  gods: () => ui.flat && drawArmies(),
  event: (line) => ui.flat && heard(line),
  card: (id, seat) => cardShown(id, seat),
});
tags.before(map.root);
const tempo = createTempo({ stage, scene, map, flat: () => ui.flat });
const teacher = createTeacher({ ui, hud, spotOf: (hex) => spotOf(hex), say, run: { choose: (id) => choose(id), draw: () => draw(), leave: (...to) => leave(...to) } });
globalThis.table = { ui, scene, stage, map, tempo }; // for the browser tests

export function say(text) {
  const note = document.createElement("p");
  note.textContent = text;
  notes.append(note);
  setTimeout(() => note.remove(), 5000);
}
const attempt = async (promise) => {
  try {
    return await promise;
  } catch (error) {
    sound("no");
    say(error.message);
  }
};

// --- what can be done now --------------------------------------------------------
const view = () => ui.state?.view ?? null;
const mine = () => Boolean(view()?.decision.choices.length) && !ui.curtain && !ui.again;
scene.steady = mine; // no hex may slip away from under the pointer
const clear = () => Object.assign(ui, { chosen: null, picks: [], menu: null, other: null, toss: null });

function choicesNow() {
  if (!mine()) return { ready: [], next: new Map() };
  return offers(view(), ui.chosen, ui.picks);
}
/** The lit hexes. While a menu asks about one, the others stay lit, to go there instead. */
function litNow() {
  const { next } = choicesNow();
  if (!ui.menu || !ui.picks.length) return next;
  return new Map([...offers(view(), ui.chosen, ui.picks.slice(0, -1)).next, ...next]);
}

async function choose(id) {
  // A lesson leaves out what is not its subject yet, such as ending the turn.
  if (teacher.on() && !view().decision.choices.some((c) => c.id === id)) return;
  const keep = ui.chosen;
  sound("tap");
  Object.assign(ui, { picks: [], menu: null, toss: null });
  ui.hover = null;
  if (!(await attempt(ui.table.choose(id)))) return draw();
  // A god that still stands stays chosen, for its next action.
  if (keep && !view()?.gods[keep]) ui.chosen = ui.shown = null;
  draw();
}

/** A card is thrown away on the second click, or by the menu that the first one opens. */
function toss(id) {
  if (ui.toss === id) return choose(id);
  if (!mine() || !view().decision.choices.some((c) => c.id === id)) return;
  sound("card");
  ui.toss = id;
  draw();
}

function select(id) {
  sound("card");
  const again = ui.chosen === id && !ui.picks.length;
  clear();
  ui.shown = id;
  const usable = mine() && view().decision.choices.some((c) => ownerOf(c) === id);
  if (!again && usable) ui.chosen = id;
  draw();
}

/** Another god of yours on a hex, that could act instead of the chosen one. */
function otherOn(hex) {
  const v = view();
  if (v.decision.kind !== "act") return null;
  const god = Object.values(v.gods).find((g) => g.hex === hex && !g.fallen && g.id !== ui.chosen);
  return god && v.decision.choices.some((c) => ownerOf(c) === god.id) ? god.id : null;
}

function clickHex(hex) {
  const v = view();
  if (!v) return;
  // Nothing happens before the menu was asked, even where it has a single answer.
  // A second click on the same hex gives that answer.
  const only = ui.menu === hex && !ui.other && choicesNow();
  if (only && only.ready.length === 1 && !only.next.size) return choose(only.ready[0].id);
  if (mine() && litNow().has(hex)) {
    const before = choicesNow().next.has(hex) ? ui.picks : ui.picks.slice(0, -1);
    const picks = [...before, hex];
    const { ready } = offers(v, ui.chosen, picks);
    // On another god of yours it asks, because you may want that god instead.
    const other = before.length ? null : otherOn(hex);
    Object.assign(ui, { picks, menu: ready.length || other ? hex : null, other });
    sound("tap");
    return draw();
  }
  const god = Object.values(v.gods).sort((a, b) => a.fallen - b.fallen).find((g) => g.hex === hex);
  if (ui.picks.length || !god) {
    if (ui.picks.length) Object.assign(ui, { picks: [], menu: null });
    else clear();
    return draw();
  }
  select(god.id);
}

// --- pointing at the table ---------------------------------------------------------
const { THREE, camera } = scene;
const caster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function under(event) {
  const box = canvas.getBoundingClientRect();
  pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
  caster.setFromCamera(pointer, camera);
  const [ground] = caster.intersectObject(stage.board.ground);
  const hex = ground ? stage.board.hexAt(ground.point) : null;
  const lit = ui.state ? litNow() : new Map();
  // Whoever looks for a target gets the one behind a figure that is none.
  const god = (ui.chosen && stage.pick(caster.ray, (one) => lit.has(one.hex))) || stage.pick(caster.ray);
  // A lit hex seen behind a figure wins, unless the figure itself is lit.
  if (god && (lit.has(god.hex) || !lit.has(hex))) return { hex: god.hex, god: god.id };
  return { hex, god: null };
}
/**
 * The second half of a double click would attack once more, let go of the god, or
 * press what has just appeared or been uncovered under the pointer.
 */
const presses = { x: 0, y: 0, at: 0, twice: false };
document.addEventListener("pointerdown", ({ clientX: x, clientY: y, timeStamp: at }) => {
  Object.assign(presses, { x, y, at, twice: at - presses.at < 400 && Math.hypot(x - presses.x, y - presses.y) < 9 });
}, true);
let press = null;
canvas.addEventListener("pointerdown", (event) => (press = { x: event.clientX, y: event.clientY }));
canvas.addEventListener("pointerup", (event) => {
  const moved = press && Math.hypot(event.clientX - press.x, event.clientY - press.y);
  press = null;
  if (event.button || moved === null || moved > 6 || !ui.state) return;
  const { hex } = under(event);
  // A finger cannot point at something first, so its tap does both.
  if (event.pointerType === "touch") point(hex);
  tap(hex);
});
function tap(hex) {
  if (!ui.state || presses.twice) return;
  if (hex) return clickHex(hex);
  clear();
  draw();
}
canvas.addEventListener("pointermove", (event) => {
  if (event.buttons || !ui.state) return;
  const { hex } = under(event);
  if (hex === ui.hover) return;
  stage.board.hover(hex);
  const god = Object.values(view()?.gods ?? {}).find((g) => g.hex === hex);
  canvas.style.cursor = litNow().has(hex) || god ? "pointer" : "";
  point(hex);
});
canvas.addEventListener("pointerleave", () => {
  stage.board.hover(null);
  point(null);
});
function point(hex) {
  if (hex === ui.hover) return;
  ui.hover = hex;
  drawTip();
  drawFore();
  // On the table it waits a moment, or it would flash wherever the pointer passes.
  clearTimeout(area);
  if (ui.flat) drawArea();
  else area = setTimeout(drawArea, 140);
}
let area = 0;
canvas.addEventListener("dblclick", () => !ui.chosen && scene.look());

/** Where a point of the world is on the page. */
const spot = new THREE.Vector3();
function onPage(at) {
  spot.copy(at).project(camera);
  return { x: ((spot.x + 1) / 2) * world.clientWidth, y: ((1 - spot.y) / 2) * world.clientHeight };
}
const above = (hex) => {
  const god = [...stage.gods.values()].find((g) => g.hex === hex && !g.fallen);
  return god ? stage.headOf(god) : placeOf(hex).setY(0.4);
};
/** Where a sign that belongs to a hex goes on the page. */
const spotOf = (hex) => (ui.flat ? map.above(hex) : onPage(above(hex)));

// --- tags over the gods ---------------------------------------------------------------
const plates = new Map();
/** How far down the names of the two sides and the turn reach; no tag hides behind them. */
let roof = 0;
const higher = new THREE.Vector3();
/** Where the tag of a god goes: over the head, or beside the whole figure when seen from straight above. */
function tagSpot(god) {
  const head = stage.headOf(god);
  const steep = THREE.MathUtils.smoothstep(camera.matrixWorld.elements[9], 0.82, 0.97);
  if (steep) head.add(higher.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(0.62 * steep));
  const foot = onPage(god.node.position);
  const at = onPage(head);
  // Close by, the head may be above the edge of the picture while the god is in it.
  const near = spot.z < 1 && at.y < roof + 30 && foot.y > roof + 60;
  return { ...at, near, behind: spot.z > 1 };
}
/** Lifts names that would cover another; the ones nearest to the viewer stay put. */
function spreadTags(spots) {
  const placed = [];
  for (const spot of spots.sort((a, b) => b.y - a.y)) {
    const { plate, x } = spot;
    plate.size ??= [plate.offsetWidth, plate.offsetHeight + 2];
    const [w, h] = plate.size;
    let y = spot.y;
    for (const other of placed)
      if (Math.abs(other.x - x) < (other.w + w) / 2 && y > other.y - other.h && y - h < other.y) y = other.y - other.h;
    if (spot.near) {
      y = Math.max(y, roof + h);
      for (const other of placed)
        if (Math.abs(other.x - x) < (other.w + w) / 2 && y > other.y - other.h && y - h < other.y) y = other.y + h;
    }
    placed.push({ x, y, w, h });
    // Glides there, so nothing jumps while the camera turns.
    const lift = spot.y - y;
    plate.lift = plate.lift === undefined ? lift : plate.lift + (lift - plate.lift) * 0.2;
    plate.style.transform = `translate(${x.toFixed(1)}px, ${(spot.y - plate.lift).toFixed(1)}px) translate(-50%, -100%)`;
    plate.style.zIndex = Math.round(spot.y);
  }
}
addEventListener("resize", () => {
  plates.forEach((plate) => (plate.size = undefined));
  roof = 0;
});
document.fonts.ready.then(() => plates.forEach((plate) => (plate.size = undefined)));

function drawTags() {
  const seen = new Set();
  const spots = [];
  if (ui.state) roof ||= Math.max(...[...hud.querySelectorAll(".supply, .roster")].map((one) => one.getBoundingClientRect().bottom));
  if (ui.state)
    for (const god of stage.gods.values()) {
      if (!god.node.visible) continue;
      seen.add(god.id);
      let plate = plates.get(god.id);
      if (!plate) {
        plate = document.createElement("div");
        tags.append(plate);
        plates.set(god.id, plate);
      }
      const count = (kind) => (god[kind] ? `<span class="${kind}">${icon(kind)}${god[kind]}</span>` : "");
      const trap = view()?.ground[god.hex]?.trap ?? 0;
      const held = god.disabled !== null || trap;
      const fore = ui.fore?.gods.get(god.id);
      const risk = ui.still && !god.fallen && view()?.gods[god.id]?.seat === watchedSeat(view()) && ui.risk?.get(god.hex);
      const signs = `${risk ? `<span class="risk">${sign("danger")}${risk}</span>` : ""}${fore ? `<em class="${fore.n > 0 ? "up" : ""}">${fore.falls ? "falls" : `${fore.n > 0 ? "+" : "\u2212"}${Math.abs(fore.n)}`}</em>` : ""}`;
      const html = god.fallen
        ? `<b>${name(god.id)}</b><span class="down">fallen</span>`
        : `${god.health ? `<span class="health">${icon("health")}<i>${god.health}</i></span>` : ""}<b>${name(god.id)}</b>${count("armor")}${count("attack")}${count("poison")}${held ? `<span class="disabled">${icon("disabled")}${trap || ""}</span>` : ""}${signs}`;
      if (plate.dataset.html !== html) {
        plate.dataset.html = html;
        plate.innerHTML = html;
        plate.size = undefined;
      }
      plate.className = `tag ${CARDS[god.id].pantheon}${god.fallen ? " fallen" : ""}${god.id === ui.chosen ? " chosen" : ""}`;
      const at = tagSpot(god);
      plate.hidden = at.behind;
      if (!at.behind) spots.push({ plate, ...at });
    }
  spreadTags(spots);
  for (const [id, plate] of plates)
    if (!seen.has(id)) {
      plate.remove();
      plates.delete(id);
    }
  if (ui.menu || ui.toss) placeMenu();
  if (ui.state) stage.homes().forEach((n, seat) => showBase(seat, n));
  drawArmies();
}
scene.onTick(drawTags);

/** Numbers that rise from whoever was hit or healed. */
function float({ x, y }, text, kind) {
  if (tempo.skipping) return;
  const node = document.createElement("div");
  node.className = `float ${kind}`;
  node.textContent = text;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  tags.append(node);
  node.addEventListener("animationend", () => node.remove());
}

/** What only follows from a power or an ability. */
const RESULTS = ["damage", "base", "fall", "break", "gain", "poison", "disable", "trap", "build", "perish", "destroy", "mend", "heal", "swap", "consume", "morph"];
/** Says what the other side does while the table shows it. */
function heard(e) {
  if (!e) ui.saying = "";
  else if (e.type === "turn") {
    Object.assign(ui, { acting: e.seat, saying: "", told: false });
    if (hasSide(ui.state) && e.seat === ui.state.me) announce(e.seat, "Your turn");
  }
  else if (e.type === "power" || e.type === "ability") {
    // What the card says stays there while it happens.
    ui.saying = `${line(e).slice(0, -1)}. <small>${CARDS[e.card ?? e.god].text}</small>`;
    ui.told = true;
  } else if (!["draw", "discard"].includes(e.type) && !(ui.told && RESULTS.includes(e.type))) {
    ui.saying = line(e) || ui.saying;
    ui.told = false;
  }
  if (ui.state?.view && at(".ask")) drawAsk();
}
stage.onEventStart((e) => ui.flat || heard(e));

/** Whether you play one side, not both at one screen, and do not only watch. */
const hasSide = ({ online, me, players }) => me !== null && (online || players.some((p) => p?.computer));
/** A line across the table for a moment, such as whose turn begins. */
function announce(seat, words) {
  herald.innerHTML = `<div class="${PEOPLE[seat]}">${crest(PEOPLE[seat])}<b>${words}</b></div>`;
  herald.firstChild.addEventListener("animationend", ({ target }) => target.tagName === "DIV" && target.remove());
}
function begin(state) {
  const { seat } = state.view.turn;
  sound("begin");
  announce(seat, !hasSide(state) || state.me !== seat ? `The ${seat ? "Greeks" : "Norse"} begin` : "You begin");
}

function cardShown(id, seat) {
  if (tempo.skipping) return;
  cast.className = seat === 0 ? "west" : "east";
  cast.innerHTML = cardHtml(id, { tag: "div" });
  cast.style.opacity = "";
  cast.firstChild.addEventListener("animationend", () => (cast.innerHTML = ""));
}
stage.onCard((id, seat) => ui.flat || cardShown(id, seat));

// --- the strategic map in place of the table -------------------------------------------
const KEY = "high-heavens-map";
const VIEW = "high-heavens-view";
let lookedAt = "board"; // how the table was seen before the map came
/** Whether the player had the map open the last time. */
const likesMap = () => {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
};
/** The part of the page that is free for the map. */
function placeMap() {
  if (!ui.flat || !at("header")) return;
  const top = at("header").getBoundingClientRect().bottom;
  const hand = at(".hand").getBoundingClientRect();
  const beside = innerWidth > innerHeight * 1.2 ? 74 : 6;
  // The line that says what to do, and the one about the numbers.
  const words = (teacher.on() ? (innerWidth < 641 ? 190 : 150) : innerHeight < 480 ? 46 : 58) + (ui.danger ? at(".numbers")?.offsetHeight ?? 0 : 0);
  map.place({ left: beside, right: innerWidth - beside, top: top + 4, bottom: Math.max(top + 120, (hand.height ? hand.top : innerHeight - 90) - words) });
  placeMenu();
}
addEventListener("resize", placeMap);
let turning = null;
/** Turns from the table to the map or back. Works at any moment, also while something moves. */
function showMap(flat, { at: once = false } = {}) {
  if (ui.flat === flat || (!solid && !flat && ui.state)) return;
  ui.flat = flat;
  clearTimeout(turning);
  document.body.classList.toggle("flat", flat);
  ui.hover = null;
  const v = view();
  if (flat) {
    map.sit(ui.state?.me ?? 0);
    placeMap();
    map.jump(v).then(rested);
    // What the table was still acting out ends unseen.
    stage.effects.setSpeed(1000);
    // The camera rises until it looks straight down; then the map lies there.
    scene.look("above");
    turning = setTimeout(rest, once ? 0 : 700);
  } else {
    if (v) stage.jump(v).then(() => {
      tempo.apply();
      rested();
    });
    if (v) map.jump(v);
    scene.start();
    scene.look(lookedAt, ui.state?.me === 1 ? 1 : -1);
    stage.homes().forEach((n, seat) => showBase(seat, n));
  }
  draw();
}
const rested = () => {
  ui.still = !busy() && !ui.missed;
  if (!ui.still || !ui.state?.view) return;
  ui.calm = view();
  ui.again = false;
  tempo.showAgain(false);
  if (tempo.skipping && !computerPlays()) skipped();
  remember();
  musicFor(moodOf(view()));
  draw();
};
const busy = () => (ui.flat ? map : stage).isBusy();

// --- getting past moves, and seeing them again ---------------------------------------------
/** Whether the computer is about to do something. */
const computerPlays = () => {
  const { players, view: v } = ui.state;
  return !v.result && Boolean(players[v.turn.seat]?.computer);
};
/** Shows what the last choices did. What nobody would see waits until somebody looks. */
function present({ first = false } = {}) {
  const v = view();
  if (first) ui.calm = v;
  ui.still = false;
  ui.missed = document.hidden && !first;
  if (ui.missed) return;
  const board = ui.flat ? map : stage;
  const instant = tempo.instant && !v.lesson; // a lesson is there to be seen
  if (instant && !first && !tempo.skipping) told(v);
  (instant ? board.jump(v) : board.show(v)).then(rested);
}
addEventListener("visibilitychange", () => {
  if (!document.hidden && ui.missed && view()) present();
}, true);
/** When moves are not shown, their most important news still is: whose turn it is. */
let toldTurn = 0;
function told({ turn, result }) {
  if (turn.number === toldTurn) return;
  toldTurn = turn.number;
  if (!result && hasSide(ui.state) && turn.seat === ui.state.me) announce(turn.seat, "Your turn");
}
function skipped() {
  tempo.skipping = false;
  told(view());
}
/** Goes past what is being shown, and past the rest of the computer's turn. */
async function skip() {
  if (!canSkip() || tempo.skipping) return;
  tempo.skipping = true;
  toldTurn = ui.again ? view().turn.number : 0;
  cast.innerHTML = "";
  drawEnd();
  await tempo.finish();
  if (ui.state) rested();
}
function canSkip() {
  const { state } = ui;
  // A lesson has its own way to go on.
  if (!state?.view || state.view.lesson || ui.curtain || mine()) return false;
  return ui.again || computerPlays() || (!ui.still && !ui.missed);
}
/** Whether there is a last turn of the other side to be shown again. */
function canRepeat() {
  const v = view();
  return Boolean(ui.mark && !v.lesson && ui.still && !ui.again && (mine() || v.result)) &&
    v.turn.number - ui.mark.turn.number <= 2 && v.log.length > ui.mark.log.length;
}
async function repeat() {
  if (!canRepeat()) return;
  clear();
  Object.assign(ui, { again: true, still: false, shown: null });
  tempo.showAgain(true);
  if (sheet !== "seen") sheet = null;
  const board = ui.flat ? map : stage;
  await board.jump(ui.mark);
  if (!view()) return;
  board.show(view()).then(rested);
  draw();
}
/** What this player has seen of the game, for when they come back to it later. */
const SEEN = "high-heavens-seen";
const nameOfTable = ({ online, id, players }) => (online ? id : players.some((p) => p?.computer) ? "computer" : "together");
function remember() {
  const { state } = ui;
  if (hasSide(state) && !state.view.lesson) keep(SEEN, { table: nameOfTable(state), me: state.me, view: state.view, mark: ui.mark });
}
/** Coming back to a table: what happened meanwhile is acted out. */
function comeBack(state) {
  const seen = recall(SEEN);
  if (!hasSide(state) || state.view.lesson || seen?.table !== nameOfTable(state) || seen.me !== state.me) return present({ first: true });
  ui.mark = goesOn(seen.mark, state.view) ? seen.mark : null;
  if (!goesOn(seen.view, state.view) || seen.view.log.length === state.view.log.length) return present({ first: true });
  if (!ui.mark && seen.view.turn.seat === state.me) ui.mark = seen.view;
  (ui.flat ? map : stage).jump(seen.view);
  present();
}
/** Whether a view is an earlier moment of the same game. */
const goesOn = (old, now) => Boolean(old) && old.log.length <= now.log.length && JSON.stringify(old.log) === JSON.stringify(now.log.slice(0, old.log.length));

/** Lets the table stand still while the map is open: it is not drawn, and costs nothing. */
async function rest() {
  scene.stop();
  while (ui.flat && stage.isBusy()) {
    scene.step(performance.now());
    await new Promise((done) => setTimeout(done, 5));
  }
}
/** Where the table in 3D crawls, says once that the map does not. */
const pace = { from: 0, pictures: 0, told: false };
scene.onTick(() => {
  if (pace.told || ui.flat || !ui.state || document.hidden) return (pace.pictures = 0);
  const now = performance.now();
  if (!pace.pictures++) pace.from = now;
  if (now - pace.from < 6000) return;
  pace.told = pace.pictures < 72; // fewer than 12 a second
  pace.pictures = 0;
  if (pace.told) say("The table moves slowly here. The strategic map (M) is much lighter.");
});
/** How far the god under the pointer reaches, and where danger waits. */
function drawArea() {
  const v = view();
  if (!v) return;
  const danger = ui.danger && !v.result ? dangers(v, watchedSeat(v)) : null;
  ui.risk = danger;
  const seen = lookedInto();
  const reach = seen && reachOf(v, seen);
  if (ui.flat) return map.area({ ...reach, danger });
  const hints = new Map();
  const bare = (hex) => !BASES.includes(hex) && !Object.values(v.gods).some((g) => g.hex === hex) && !Object.values(v.ground[hex] ?? {}).some(Boolean);
  if (danger) for (const [hex, n] of danger) hints.set(hex, { color: 0xe0200c, power: Math.min(0.62, 0.12 + n * 0.12), n: bare(hex) ? n : 0 });
  if (reach) {
    const add = (hexes, color, power) => [...hexes].forEach((hex) => hints.set(hex, { ...hints.get(hex), color, power }));
    add(reach.later, 0xd8452c, 0.34);
    add(reach.hit, LIGHT.hit, 0.8);
    add(reach.go, LIGHT.go, 0.62);
  }
  stage.board.area(hints);
}
/** The choice that a click would make or that the menu asks about, if there is only one. */
function weighed() {
  if (!mine() || !ui.still || !ui.chosen) return null;
  const { ready } = choicesNow();
  if (ui.menu) return ready.find((c) => c.id === ui.weighed) ?? (ready.length === 1 && !ui.other ? ready[0] : null);
  if (!ui.hover || !choicesNow().next.has(ui.hover)) return null;
  const then = offers(view(), ui.chosen, [...ui.picks, ui.hover]);
  return then.ready.length === 1 && !then.next.size ? then.ready[0] : null;
}
/** Shows what that choice would do before it is made: the way there, and what everybody would lose. */
function drawFore() {
  const v = view();
  const choice = v && weighed();
  ui.fore = choice ? tally(v, choice) : null;
  for (const seat of [0, 1]) {
    const life = hud.querySelector(`.side[data-seat="${seat}"] .life`);
    const n = ui.fore?.homes[seat] ?? 0;
    life?.classList.toggle("fore", n > 0);
    if (n <= 0 || !life) continue;
    const { base } = v.seats[seat];
    life.style.setProperty("--full", `${(base / 30) * 100}%`);
    life.style.setProperty("--rest", `${(Math.max(0, base - n) / 30) * 100}%`);
    set(life.querySelector("em"), `\u2212${Math.min(n, base)}`);
  }
  if (ui.flat) return;
  const god = v?.gods[ui.chosen];
  if (!choice || !god) return stage.aim.clear();
  if (choice.type === "move")
    return stage.aim.walk(god, choice.hex, { gods: new Map(Object.entries(v.gods)), ground: new Map(Object.entries(v.ground)), crushed: choice.smite.map((id) => v.gods[id].hex), tone: 0x9fd6ff });
  const targets = choice.hits?.map((hit) => hit.target.hex) ?? (choice.type === "ability" ? [...ui.picks, ...(ui.menu ? [] : [ui.hover])] : []);
  const others = [...new Set(targets)].filter((hex) => hex !== god.hex);
  if (!others.length) return stage.aim.clear();
  stage.aim.strike(god.hex, others, { far: choice.type !== "melee", tone: choice.hits ? 0xff7a52 : 0xcfa6ff });
}
/** The god whose reach is shown, unless one is about to act. */
function lookedInto() {
  const { gods } = view();
  if (ui.chosen || ui.menu || (!ui.flat && !ui.still)) return null;
  return Object.values(gods).find((g) => g.hex === ui.hover && !g.fallen)?.id ?? (gods[ui.shown]?.fallen === false ? ui.shown : null);
}

// --- the page over the table -------------------------------------------------------------
function build() {
  for (const side of PEOPLE) new Image().src = `art/home-${side}.webp`; // there when somebody opens its card
  hud.innerHTML = `
    <header>
      ${[0, 1].map((seat) => `${seat ? '<div class="middle"><div class="turn"><p></p><div class="points"></div></div><button class="supply" data-do="supply" data-tip="Chips left for both players. Click to see what each is for."></button></div>' : ""}<section class="side ${PEOPLE[seat]}" data-seat="${seat}">
        <button class="home" data-do="home" data-seat="${seat}" tabindex="-1" aria-hidden="true">${crest(PEOPLE[seat])}</button><h2><button class="home" data-do="home" data-seat="${seat}" data-tip="Look at ${HOMES[seat]}">${HOMES[seat]}</button></h2><p class="who"></p><p class="time"></p>
        <div class="life"><i></i><s></s><b></b><em></em></div><div class="roster"></div><p class="piles"></p></section>`).join("")}
    </header>
    <div class="inspect"></div>
    <aside><button class="tab" data-do="drawer" aria-expanded="false" data-tip="Everything that happened so far">${sign("story")}Story<i hidden></i></button>
      <div class="drawer"><ol class="log" aria-label="What happened"></ol>
      <form class="chat" hidden><ol></ol><input maxlength="300" placeholder="Say something" aria-label="Chat"></form></div></aside>
    <nav><button data-do="menu" data-tip="Menu, and how to play" aria-label="Menu">${sign("menu")}</button>
      <button data-do="map"></button><button data-do="danger" data-tip="Where the enemy can strike next (D)" aria-label="Where the enemy can strike next">${sign("danger")}</button>
      ${(solid ? LOOKS : []).map(([name, words]) => `<button data-do="look" data-view="${name}" data-tip="${words}" aria-label="${words}">${sign(name)}</button>`).join("")}
      <button data-do="sound" data-tip="Music and effects (S for silence)" aria-label="Music and effects"></button><button data-do="repeat" data-tip="Watch the last turn again (R)" aria-label="Watch the last turn again" hidden>${sign("again")}</button></nav>
    <footer><div class="ask" role="status"></div><div class="hand"></div>
      <div class="tools"><button data-do="undo" data-tip="Take back your last step. Not after a card was drawn or chance decided something.">${sign("undo")}<span>Undo</span></button><button data-do="redo" data-tip="Do the step again after all">${sign("redo")}<span>Redo</span></button><button class="end" data-id="end"></button><button class="end more" hidden></button></div></footer>
    <div class="menu" role="menu" hidden></div><div class="tip" hidden></div>`;
  hud.querySelector(".chat").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = event.target.querySelector("input");
    if (input.value.trim()) attempt(ui.table.say(input.value.trim()));
    input.value = "";
  });
  drawSound();
  drawMapButton();
}
function drawMapButton() {
  const button = at('[data-do="map"]');
  if (!button) return;
  const words = ui.flat ? "Back to the table (M)" : "Strategic map (M)";
  button.hidden = !solid;
  button.dataset.tip = words;
  button.setAttribute("aria-label", words);
  set(button, sign(ui.flat ? "table" : "map"));
  at('[data-do="danger"]').setAttribute("aria-pressed", ui.danger);
}
const at = (selector) => hud.querySelector(selector);
function set(node, html) {
  if (node.dataset.html === html) return;
  node.dataset.html = html;
  node.innerHTML = html;
}
/** The cards that stay keep their place and move over; only new ones are dealt. */
function drawHand(cards) {
  const box = at(".hand");
  if ("html" in box.dataset) {
    delete box.dataset.html; // the backs of the cards lay here
    box.replaceChildren();
  }
  const left = [...box.children];
  const nodes = cards.map(({ id, note, extra }) => {
    const i = left.findIndex(({ dataset }) => dataset.card === id && dataset.note === note);
    if (i >= 0) return left.splice(i, 1)[0];
    const holder = document.createElement("template");
    holder.innerHTML = cardHtml(id, { note, extra }).trim();
    holder.content.firstChild.dataset.note = note;
    return holder.content.firstChild;
  });
  for (const node of left) node.remove();
  let fresh = 0;
  nodes.forEach((node, i) => {
    const { extra, middle } = cards[i];
    for (const name of ["usable", "idle", "chosen"]) node.classList.toggle(name, extra.split(" ").includes(name));
    node.style.setProperty("--i", middle);
    node.style.setProperty("--n", Math.abs(middle));
    if (box.children[i] === node) return;
    node.style.setProperty("--late", `${fresh++ * 0.06}s`);
    box.insertBefore(node, box.children[i] ?? null);
  });
}
function drawSound() {
  const button = at('[data-do="sound"]');
  if (button) set(button, sign(audible() ? "loud" : "mute"));
}
addEventListener("mixer", drawSound);
function showBase(seat, n) {
  const life = hud.querySelector(`.side[data-seat="${seat}"] .life`);
  if (!life || life.dataset.n === String(n)) return;
  life.dataset.n = n;
  life.querySelector("i").style.width = `${(n / 30) * 100}%`;
  life.querySelector("b").textContent = n;
  life.classList.toggle("low", n < 10);
}

/** The gods of both sides as the table shows them, so a blow counts up here only when it lands. */
function drawArmies() {
  const v = view();
  if (!v) return;
  const known = (id) => v.gods[id] || ui.calm?.gods[id];
  const army = [...(ui.flat ? map : stage).gods.values()].filter(({ id, node }) => known(id) && node.visible !== false);
  for (const seat of [0, 1])
    set(hud.querySelector(`.side[data-seat="${seat}"] .roster`), army.filter(({ id }) => known(id).seat === seat).map(({ id, health, fallen }) =>
      `<button data-do="god" data-god="${id}" class="${fallen ? "fallen" : ""}${id === ui.chosen ? " chosen" : ""}" data-tip="${name(id)}: ${fallen ? "fallen" : `${health} of ${CARDS[id].health} health`}">${face(id)}${fallen || health ? `<b>${fallen ? "✕" : health}</b>` : ""}</button>`).join(""));
}

function draw() {
  const { state } = ui;
  if (!state?.view) return;
  const v = state.view;
  const { decision, turn, result } = v;
  if (decision.kind === "step") ui.chosen = decision.card;
  const now = choicesNow();
  document.body.classList.toggle("yours", mine());
  // Nothing lies over the table while the last blow falls.
  document.body.classList.toggle("finale", Boolean(result) && !ui.still);

  // The two sides.
  for (const seat of [0, 1]) {
    const box = hud.querySelector(`.side[data-seat="${seat}"]`);
    const player = state.players[seat];
    box.classList.toggle("now", turn.seat === seat && !result);
    const away = state.online && player && !player.here;
    set(box.querySelector(".who"), `${safe(player?.name ?? SIDES[seat])}${state.me === seat && hasSide(state) ? " (you)" : ""}${away ? ' <em>away</em>' : ""}`);
    const p = v.seats[seat];
    set(box.querySelector(".piles"), `<span data-tip="Cards in hand. Only their owner sees them."><i class="cover"></i><b>${p.handCount}</b> in hand</span><span data-tip="Cards left to draw. The pile is never filled again."><i class="cover heap"></i><b>${p.drawCount}</b> to draw</span><button data-do="discard" data-seat="${seat}" data-tip="Look through the cards that are out of the game"><b>${p.discard.length}</b> discarded</button>`);
  }
  const points = decision.kind === "discard" ? 0 : turn.points;
  const total = turn.number === 1 ? 2 : 3;
  set(at(".turn p"), result && ui.still ? "The war is over" : hasSide(state) && turn.seat === state.me ? "Your turn" : `${SIDES[turn.seat]} turn`);
  set(at(".points"), Array.from({ length: Math.max(total, points) }, (_, i) => `<img src="art/ui/bolt${i < points ? "" : "-spent"}.webp" alt="" class="${i < points ? "on" : ""}">`).join(""));
  at(".turn").className = `turn ${result && ui.still ? "" : PEOPLE[turn.seat]}`;
  at(".points").dataset.tip = `${points} action${points === 1 ? "" : "s"} left. Moving, attacking, bringing in a god and playing a power cost one each.`;

  drawArmies();

  // The chips that are left for everybody. While a move is being shown, that is how it was before.
  const { chips } = ui.still ? v : (ui.calm ?? v);
  set(at(".supply"), Object.entries(SUPPLY).map(([kind, { icon: sign, name: what, low }]) => {
    const left = chips[kind];
    return `<span class="${left ? (left <= low ? "low" : "") : "none"}" data-tip="${left} of ${CHIPS[kind]} ${what} chips left for both players">${icon(sign)}<b>${left}</b></span>`;
  }).join(""));

  // The hand.
  const usable = new Set(mine() ? decision.choices.map(ownerOf) : []);
  const hand = state.me === null || ui.curtain ? [] : (v.seats[state.me].hand ?? []);
  loadFigures(hand.filter((id) => CARDS[id].kind === "god"), { soon: true });
  const cards = decision.kind === "step" && decision.task?.cards ? null : hand;
  const covered = ui.curtain ? Array.from({ length: v.seats[state.me].handCount }, (_, i) => `<div class="cover ${PEOPLE[state.me]}" style="--i:${i - (v.seats[state.me].handCount - 1) / 2}"></div>`).join("") : "";
  if (covered) set(at(".hand"), covered);
  else
    drawHand((cards ?? []).map((id, i) => {
      const middle = i - (hand.length - 1) / 2;
      return { id, middle, note: v.short[id] && !v.short[id].some ? lack(v.short[id]) : "", extra: `${usable.has(id) ? "usable" : "idle"}${ui.chosen === id || ui.toss === `discard:${id}` ? " chosen" : ""}` };
    }));

  // What to do.
  drawAsk();
  drawEnd();
  at('[data-do="undo"]').disabled = !state.canUndo || state.busy || ui.again;
  at('[data-do="redo"]').disabled = !state.canRedo || state.busy || ui.again;
  at('[data-do="repeat"]').hidden = !canRepeat();

  // The board.
  const marks = new Map(litNow());
  for (const hex of ui.picks) marks.set(hex, "picked");
  const chosen = v.gods[ui.chosen];
  if (chosen && !marks.has(chosen.hex)) marks.set(chosen.hex, "here");
  stage.board.light(new Map([...marks].map(([hex, kind]) => [hex, LIGHT[kind]])));
  stage.choose(ui.chosen);
  if (ui.flat) {
    map.light(marks);
    map.choose(ui.chosen, usable);
    drawMapButton();
  }
  drawArea();
  drawFore();

  drawInspect();
  drawMenu(now);
  drawTip();
  drawStory();
  drawFront();
  drawTitle();
  teacher.draw();
}

/** The big button: ends the turn, passes it on, gets past moves, or leads back to the result. */
let endTurned = { how: "", at: 0 };
function drawEnd() {
  const v = view();
  const { decision, turn, result } = v;
  const [end, more] = [at(".end"), at(".more")];
    if (decision.kind === "discard") {
    end.dataset.id = "draw";
    const { drawCount, handCount } = v.seats[turn.seat];
    const n = Math.min(5 - handCount, drawCount);
    set(end, `<b>Pass the turn</b><small>${n > 0 ? `draw ${n} card${n > 1 ? "s" : ""}` : "nothing to draw"}</small>`);
  } else {
    end.dataset.id = "end";
    set(end, `<b>End turn</b><small>${turn.points ? `${turn.points} action${turn.points > 1 ? "s" : ""} left` : "no actions left"}</small>`);
  }
  end.hidden = !mine() || !decision.choices.some((c) => c.id === end.dataset.id);
  end.classList.toggle("main", mine() && !(decision.kind === "act" && turn.points));
  const back = result && ui.still && sheet === "seen";
  more.hidden = !back && !canSkip();
  more.disabled = !back && tempo.skipping;
  more.dataset.do = back ? "close" : "skip";
  set(more, back ? "<b>The result</b><small>play again or leave</small>" : `<b>Skip</b><small>${ui.again ? "back to the game" : computerPlays() ? "to your turn" : "this move"}</small>`);
  const how = `${end.hidden} ${end.dataset.id} ${more.hidden}`;
  if (how !== endTurned.how) endTurned = { how, at: performance.now() };
}
/** Whether the big button has only just come to mean something else: then a click was meant for the old one. */
const tooSoon = (event) => event.isTrusted && performance.now() - endTurned.at < 350;

/** The tab (and the Mac app's icon) tells when the table needs somebody who is looking elsewhere. */
const looking = () => !document.hidden && document.hasFocus();
function drawTitle() {
  if (looking()) ui.arrived = false;
  const { state } = ui;
  const news = !state?.online || looking() || state.view?.result ? "" : mine() ? "Your turn" : ui.arrived ? "Your friend is here" : "";
  // Nobody hears a game in the background, but this.
  if (news && !document.title.startsWith(news)) sound("call", { away: true });
  document.title = news ? `${news} - High Heavens` : "High Heavens";
}
for (const type of ["focus", "blur", "visibilitychange"]) addEventListener(type, drawTitle, true);

function drawAsk() {
  const numbers = ui.danger && !view().result && !ui.curtain;
  set(at(".ask"), teacher.words() + (teacher.quiet() ? "" : ask(choicesNow())) + (numbers ? '<p class="numbers"><b>Numbers:</b> how many enemy gods can strike there, if each walks once first</p>' : ""));
}
function ask(now) {
  const { state, chosen } = ui;
  const { decision, result, turn } = state.view;
  if (!state.line.up) return `<p>${lost(state)}</p>`;
  if (result || ui.curtain) return "";
  if (ui.again && !(ui.saying && ui.acting !== state.me)) return "<p>What happened in the last turn</p>";
  if (!ui.still && ui.saying && ui.acting !== state.me) return `<p>${ui.saying}</p>`;
  if (!mine()) {
    if (state.me === null) return `<p>You are watching. ${SIDES[turn.seat]} turn.</p>`;
    const other = state.players[turn.seat];
    if (state.online && other && !other.here)
      return `<p>${safe(other.name)} is away. The game waits, and goes on when they open the link again.</p><button data-do="link">Copy the link</button>`;
    return `<p>${other?.computer ? "The computer" : safe(other?.name ?? SIDES[turn.seat])} is thinking.</p>`;
  }
  if (ui.slow) return "<p>Sending your move. The connection is slow.</p>";
  if (ui.toss && decision.kind === "discard") return `<p>${TAP} the card again to throw it away, or choose another.</p>`;
  if (decision.kind === "discard") return "<p>Click any cards you do not want, to throw them away. Then pass the turn: you draw back up to 5.</p>";
  const done = decision.choices.some((c) => c.type === "done") ? '<button data-id="done">Done</button>' : "";
  if (decision.task?.cards)
    return `<p>${ui.toss ? `${TAP} it again to throw it away, or choose the other.` : "Throw one of these away. The other goes back."}</p><div class="seen">${decision.choices.map((c) => cardHtml(c.key, { attributes: `data-id="${c.id}"`, extra: ui.toss === c.id ? "chosen" : "" })).join("")}</div>`;
  if (!chosen && turn.points && !Object.values(state.view.gods).some((g) => g.seat === state.me && !g.fallen) && decision.choices.some((c) => c.type === "invoke"))
    return "<p>Bring in a god: choose its card, then a hex behind your home.</p>";
  const reason = !chosen && ui.shown && why(state.view, ui.shown, turn.seat);
  if (reason) return `<p>${reason}</p>`;
  if (!chosen) return `<p>${turn.points ? "Choose one of your gods or a card." : "No actions left. End your turn, or use a free ability."}</p>`;
  const plain = ui.menu ? [] : now.ready;
  const buttons = plain.map((c) => {
    const [what, more] = label(c, state.view);
    return `<button data-id="${safe(c.id)}">${what}${more ? ` <small>${more}</small>` : ""}</button>`;
  });
  const row = buttons.length > 2 ? `<div class="many">${buttons.join("")}</div>` : buttons.join("");
  const words = ui.menu ? (now.ready.length === 1 && !now.next.size && !ui.other ? `${TAP} again to confirm${litNow().size > 1 ? ", or choose another lit hex" : ""}.` : question(state.view, chosen, now.next.size > 0, litNow().size > 1))
    : now.next.size ? prompt(state.view, chosen, ui.picks) + (state.view.gods[chosen] && !ui.picks.length ? legend(now.next) : "")
    : plain.length ? "" : why(state.view, chosen, turn.seat);
  return `${words ? `<p>${words}</p>` : ""}${row}${done}`;
}

/** Why nothing happens while the server does not answer. */
function lost({ line, players, me }) {
  if (Date.now() - line.since < 15_000) return "Lost the connection. Trying again.";
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return "The game on this computer has stopped. Open High Heavens again. Your game is saved.";
  const host = players.find((p, seat) => p?.host && seat !== me)?.name;
  return `Still trying. ${host ? `If ${safe(host)} closed the game, they have to open it again and send you the new link.` : "Check your internet connection."} Nothing is lost.`;
}

/** What the colours of the lit hexes mean. */
const MEANS = { go: "move", hit: "attack", take: "pick up", own: "hits your own side" };
function legend(next) {
  const kinds = [...Object.keys(MEANS), "use"].filter((kind) => [...next.values()].includes(kind));
  return `<span class="legend">${kinds.map((kind) => `<i style="--c:#${LIGHT[kind].toString(16)}"></i>${MEANS[kind] ?? CARDS[ui.chosen].power}`).join(" ")}</span>`;
}

function drawInspect() {
  const id = ui.chosen ?? ui.shown;
  const lacks = view().short[id];
  const note = lacks ? lack(lacks) : "";
  const { counts, notes } = condition(view(), id, ui.state.me ?? view().turn.seat);
  const now = counts.length + notes.length ? `<div class="state"><p>${counts.map(([kind, n, tip]) => `<span data-tip="${tip}">${icon(kind)}${n}</span>`).join("")}</p>${notes.map(([kind, words]) => `<p>${icon(kind)}<em>${words}</em></p>`).join("")}</div>` : "";
  const box = at(".inspect");
  const html = id && CARDS[id] ? now + cardHtml(id, { tag: "div", note }) + brief(id, note, now) : "";
  if (box.dataset.html === html) return;
  // It slides in once, not again whenever a number beside it changes.
  box.classList.toggle("still", box.dataset.shows === String(id));
  box.dataset.shows = id;
  set(box, html);
}

function drawMenu({ ready }) {
  const menu = at(".menu");
  const thrown = mine() && ui.toss && view().decision.choices.find((c) => c.id === ui.toss);
  if (thrown) {
    menu.hidden = false;
    set(menu, `<button role="menuitem" data-id="${safe(thrown.id)}" class="toss">${sign("close")}<b>Throw away</b><small>${name(thrown.type === "discard" ? ownerOf(thrown) : thrown.key)}</small></button>`);
    setTimeout(placeMenu, 230); // once the card has risen
    return placeMenu();
  }
  menu.hidden = !ui.menu || !(ready.length || ui.other);
  if (menu.hidden) return;
  set(menu, ready.map((c) => {
    const [what, more] = label(c, view());
    return `<button role="menuitem" data-id="${safe(c.id)}" class="${c.type}">${icon(MARKS[c.type] ?? "ability")}<b>${what}</b>${more ? `<small>${more}</small>` : ""}</button>`;
  }).join("") + (ui.other ? `<button role="menuitem" data-do="turnTo" data-god="${ui.other}">${face(ui.other)}<b>Choose ${name(ui.other)}</b></button>` : ""));
  placeMenu();
}
/** Where the menu lies: which of its places, and what that was found for. */
const lies = { place: 0, found: "" };
/** Above, below or beside its hex, wherever it leaves the most lit hexes free to click. */
function placeMenu() {
  const menu = at(".menu");
  if (!menu || menu.hidden) return;
  const [w, h] = [menu.offsetWidth, menu.offsetHeight];
  if (ui.toss) {
    const card = at(`.ask .seen [data-id="${CSS.escape(ui.toss)}"], .hand [data-card="${CSS.escape(ui.toss.split(":")[1])}"]`);
    if (!card) return;
    const box = card.getBoundingClientRect();
    const left = Math.max(8, Math.min(box.x + box.width / 2 - w / 2, innerWidth - w - 8));
    menu.style.transform = `translate(${left}px, ${Math.max(70, Math.min(box.y, at(".ask p")?.getBoundingClientRect().y ?? box.y) - h - 10)}px)`;
    lies.found = "";
    return;
  }
  if (!ui.menu) return;
  // The table asks in every picture. While nobody turns it, the menu stays where it is.
  const found = [ui.menu, ui.flat, w, h, innerWidth, innerHeight, menu.dataset.html, ui.flat ? map.middle(ui.menu).x : camera.matrixWorld.elements.map((n) => n.toFixed(3))].join();
  if (found === lies.found) return;
  if (!lies.found.startsWith(ui.menu)) lies.place = 0;
  lies.found = found;
  const { x, y } = middleOf(ui.menu);
  const far = Math.abs(y - spotOf(ui.menu).y) + (ui.flat ? 14 : 30);
  const lit = [...choicesNow().next.keys()].map(partsOf);
  // Hexes to go to instead: better free, but not at the price of a menu far away.
  const others = [...litNow().keys()].filter((hex) => hex !== ui.menu && !choicesNow().next.has(hex)).map((hex) => middleOf(hex));
  const own = partsOf(ui.menu);
  const floor = Math.min(innerHeight, at("footer").getBoundingClientRect().top) - h - 4;
  const places = [
    [x - w / 2, y - h - far], [x - w / 2, y + Math.min(far, 60)],
    ...[1, 1.6, 2.6].flatMap((n) => [[x + 56 * n, y - h / 2], [x - w - 56 * n, y - h / 2], [x + 56 * n, y - h - 20], [x - w - 56 * n, y - h - 20], [x + 56 * n, y + 20], [x - w - 56 * n, y + 20]]),
    // Beside the board, when it is lit from end to end.
    [innerWidth, y - h / 2], [0, y - h / 2], [x - w / 2, 0], [x - w / 2, innerHeight],
  ].map(([left, top]) => {
    const at = { left: Math.max(8, Math.min(left, innerWidth - w - 8)), top: Math.max(70, Math.min(top, floor)) };
    const over = (p) => p.x > at.left - 6 && p.x < at.left + w + 6 && p.y > at.top - 6 && p.y < at.top + h + 6;
    // A hex that is wholly covered is far worse than some that still show a part.
    const cost = [...lit, own].reduce((sum, parts) => {
      const hidden = parts.filter(over).length;
      return sum + hidden + (hidden === parts.length ? 100 : hidden && over(parts[0]) ? 4 : 0);
    }, 0);
    const away = Math.hypot(at.left + w / 2 - x, at.top + h / 2 - y) / 50;
    return { ...at, cost: cost + (others.length ? others.filter(over).length + away : 0) };
  });
  const best = places.reduce((least, p, i) => (p.cost < places[least].cost ? i : least), 0);
  // It does not hop about for little while the table turns.
  if (places[lies.place].cost > places[best].cost + 6) lies.place = best;
  const { left, top } = places[lies.place];
  menu.style.transform = `translate(${left}px, ${top}px)`;
}
/** The middle of a hex on the page, and that with four parts around it where one could click. */
const middleOf = (hex) => (ui.flat ? map.middle(hex) : onPage(placeOf(hex)));
function partsOf(hex) {
  const at = middleOf(hex);
  if (!ui.flat) return [at, ...[[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([x, z]) => onPage(placeOf(hex).add({ x, y: 0, z })))];
  const far = Math.abs(at.y - map.above(hex).y) * 0.6;
  return [at, ...[[far, 0], [-far, 0], [0, far], [0, -far]].map(([x, y]) => ({ x: at.x + x, y: at.y + y }))];
}

const TAP = matchMedia("(hover: none)").matches ? "Tap" : "Click";
const MARKS = { melee: "melee", range: "range", move: "movement", invoke: "health", acquire: "armor" };

/** What a click on the hex under the pointer would do, and what the numbers there mean. */
function drawTip() {
  const tip = at(".tip");
  if (!tip) return;
  const v = view();
  const html = v && ui.hover && !ui.menu && !ui.curtain ? doing() + meaning(v) : "";
  tip.hidden = !html;
  if (!html) return;
  tip.innerHTML = html;
  showTip();
}
function doing() {
  const seen = lookedInto();
  if (seen && ui.hover === view().gods[seen].hex) {
    const { go, hit } = reachOf(view(), seen);
    return `<p class="key">${go.size + hit.size ? '<i class="go"></i>walks<i class="hit"></i>strikes now<i class="later"></i>strikes after a walk' : "Cannot act now"}</p>`;
  }
  if (!mine() || !choicesNow().next.has(ui.hover)) return "";
  const { ready, next } = offers(view(), ui.chosen, [...ui.picks, ui.hover]);
  if (ready.length !== 1 || next.size) return "";
  const [what, more] = label(ready[0], view());
  if (what === "Move" && !more) return "";
  return `<p>${icon(MARKS[ready[0].type] ?? "ability")}<b>${what}</b>${more ? ` ${more}` : ""}</p>`;
}
function meaning(v) {
  const foe = Object.values(v.gods).some((g) => g.hex === ui.hover && !g.fallen && g.seat !== watchedSeat(v));
  const danger = ui.danger && !foe ? (threats(v, watchedSeat(v)).get(ui.hover) ?? []) : null;
  if (ui.chosen) return danger?.length ? about({ ...v, gods: {}, ground: {} }, ui.hover, danger) : "";
  // Over the table every god has a plate that says it already.
  const words = about(ui.flat ? v : { ...v, gods: {} }, ui.hover, danger);
  const bare = !Object.values(v.gods).some((g) => g.hex === ui.hover);
  const all = words || (bare && placeName(ui.hover, CENTRAL));
  return all ? `<div class="about">${all}</div>` : "";
}
/** Whose danger the map shows. */
const watchedSeat = (v) => ui.state.me ?? v.turn.seat;
function showTip() {
  const tip = at(".tip");
  tip.hidden = false;
  const { x, y } = spotOf(ui.hover);
  const half = tip.offsetWidth / 2 + 6;
  tip.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, x))}px, ${y - 28}px) translate(-50%, -100%)`;
}

function drawStory() {
  const { state } = ui;
  const drawer = at(".drawer");
  drawer.classList.toggle("open", ui.drawer);
  at(".tab").setAttribute("aria-expanded", ui.drawer);
  const lines = [];
  for (const e of state.view.log.slice(-160)) {
    const text = line(e);
    const who = CARDS[e.by ?? e.god]?.kind === "god" ? face(e.by ?? e.god) : "";
    if (text) lines.push(`<li class="${e.type}${e.type === "turn" ? ` seat${e.seat}` : ""}">${who}<span>${text}</span></li>`);
  }
  const log = at(".log");
  const before = log.dataset.html;
  set(log, lines.join(""));
  if (log.dataset.html !== before) log.scrollTop = log.scrollHeight;
  const chat = at(".chat");
  chat.hidden = !state.online;
  const list = chat.querySelector("ol");
  const old = list.dataset.html;
  set(list, state.chat.map((m) => `<li${m.name ? "" : ' class="news"'}>${m.name ? `<b>${safe(m.name)}</b> ` : ""}${safe(m.text)}</li>`).join(""));
  if (list.dataset.html !== old) list.scrollTop = list.scrollHeight;
  if (old !== undefined && list.dataset.html !== old && state.chat.at(-1)?.name && state.chat.at(-1).name !== state.players[state.me]?.name) sound("word");
  if (ui.drawer) ui.read = state.chat.length;
  const unread = Math.max(0, state.chat.length - ui.read);
  const dot = at(".tab i");
  dot.hidden = !unread;
  dot.textContent = unread;
}

setInterval(() => {
  const clocks = ui.state?.clock && timeLeft(ui.state);
  if (ui.state?.view && !ui.state.line.up) drawAsk();
  for (const seat of [0, 1]) {
    const node = hud.querySelector(`.side[data-seat="${seat}"] .time`);
    if (!node) continue;
    const s = clocks && Math.ceil(clocks[seat] / 1000);
    node.textContent = clocks ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "";
    node.classList.toggle("low", Boolean(clocks) && s < 60);
  }
}, 250);

// --- over everything: passing the device, the end, somebody at the door ----------------------
let sheet = null; // "menu", "discard:0" or "home:1"
function drawFront() {
  const { state } = ui;
  const v = state.view;
  const [asking] = state.asks ?? [];
  const player = (seat) => safe(state.players[seat]?.name ?? SIDES[seat]);
  let html = "";
  if (state.status === "gone") html = panel(/another browser/.test(state.problem) ? "Your seat is elsewhere" : "This table is closed", safe(state.problem), '<button class="main" data-do="leave">Back to the start</button>');
  else if (asking)
    html = panel("Somebody is at the door", `They say they are ${player(asking.seat)} and lost their place. Let them in only if you know it is them.`, `<button class="main" data-do="admit" data-ask="${safe(asking.id)}">Let them in</button><button data-do="refuse" data-ask="${safe(asking.id)}">No</button>`);
  else if (sheet?.startsWith("discard")) {
    const seat = Number(sheet.slice(-1));
    html = `<div class="sheet wide ${PEOPLE[seat]}"><h1>${SIDES[seat]} discard pile</h1><div class="pile">${v.seats[seat].discard.map((id) => cardHtml(id, { tag: "div" })).join("") || "<p>It is empty.</p>"}</div><button class="main" data-do="close">Close</button></div>`;
  } else if (sheet?.startsWith("home")) {
    const seat = Number(sheet.slice(-1));
    html = `<div class="realm ${PEOPLE[seat]}">${homeCard(PEOPLE[seat], { name: HOMES[seat], ...REALMS[seat] }, v.seats[seat].base, BASE_HEALTH)}<div class="buttons"><button class="main" data-do="close">Back to the game</button></div></div>`;
  } else if (sheet === "guide") html = `<div class="sheet wide"><h1>How to play</h1>${GUIDE}<button class="main" data-do="close">${beneath ? "Back" : "Back to the game"}</button></div>`;
  else if (sheet === "supply")
    html = `<div class="sheet"><h1>Chips left</h1><p>Both players take from the same supply. Whoever needs more than are left has to wait until some come back.</p>
      <ul class="stock">${Object.entries(SUPPLY).map(([kind, { icon: sign, name: what, use, low }]) => {
        const left = v.chips[kind];
        return `<li class="${left ? (left <= low ? "low" : "") : "none"}">${icon(sign)}<b>${what}</b><i style="--part:${left / CHIPS[kind]}"></i><em>${left} <small>of ${CHIPS[kind]}</small></em><p>${use}</p></li>`;
      }).join("")}</ul><button class="main" data-do="close">Back to the game</button></div>`;
  else if (sheet === "menu")
    html = panel("High Heavens", "", `<button class="main" data-do="close">Back to the game</button>
      <button data-do="guide">How to play</button>
      ${state.link ? '<button data-do="link">Copy the link to this table</button>' : ""}
      ${matchMedia("(any-pointer: fine)").matches ? '<button data-do="keys">Keys</button>' : ""}
      <button data-do="speed">Speed of moves: ${tempo.words}</button>
      ${isShared(state) ? `<button data-do="cover">Hide hands between turns: ${covers() ? "yes" : "no"}</button>` : ""}
      <button data-do="sound">Music and effects</button>
      ${solid ? `<button data-do="graphics">Graphics: ${GRAPHICS[settings.graphics].name}<small>${GRAPHICS[settings.graphics].words}</small></button>
      <button data-do="bodies">Figures: ${BODIES[settings.bodies].name}<small>${BODIES[settings.bodies].words}</small></button>` : ""}
      ${v.result || v.lesson || state.me === null ? "" : '<button class="grave" data-do="giveUp">Give up this game</button>'}
      <button data-do="leave">Leave the table</button>`, "", "choices");
  else if (sheet === "keys")
    html = `<div class="sheet"><h1>Keys</h1><ul class="keys">${KEYS.filter(([, , only]) => !only || only(state)).map(([key, words]) => `<li><kbd>${key}</kbd>${words}</li>`).join("")}</ul><button class="main" data-do="close">${beneath ? "Back" : "Back to the game"}</button></div>`;
  else if (sheet === "resign" && !v.result)
    html = panel("Give up this game?", `${SIDES[1 - state.me]} victory. This cannot be undone.`, '<button class="main" data-do="close">Keep playing</button><button class="grave" data-do="resign">Give up</button>');
  else if (v.lesson && v.result) html = ui.still && sheet !== "seen" ? teacher.farewell() : "";
  else if (v.result && ui.still && sheet !== "seen") {
    const [won, why] = ending(v.result);
    const head = hasSide(state) && v.result.winner === state.me ? "Victory is yours" : won;
    const offer = state.rematch;
    const asked = offer && offer.by === state.players[state.me]?.name;
    const again = state.me === null ? ""
      : offer && !asked ? `<p>${safe(offer.by)} wants to play again${offer.swap ? " with the sides swapped" : ""}.</p><button class="main" data-do="rematch" data-swap="${offer.swap ? 1 : ""}">Accept</button>`
      : asked ? `<p>${state.players[1 - state.me]?.here ? `Waiting for ${player(1 - state.me)} to accept.` : `${player(1 - state.me)} has left the table. They see your offer when they open the link again.`}</p>`
      : '<button class="main" data-do="rematch">Play again</button><button data-do="rematch" data-swap="1">Swap sides</button>';
    const { turns, best } = deeds(v.log);
    const told = best.length ? `<ul class="deeds">${best.map(({ id, damage }) => `<li class="${CARDS[id].pantheon}">${face(id)}<b>${name(id)}</b><small>${damage} damage</small></li>`).join("")}</ul>` : "";
    html = panel(head, `${why} The war took ${turns} turn${turns === 1 ? "" : "s"}.`, `${again}<button data-do="seen">Look at the board</button><button data-do="leave">Leave</button>`, v.result.winner === null ? "" : PEOPLE[v.result.winner], "end", told);
  } else if (ui.curtain) html = panel(`${player(state.me)}, your turn`, `Pass the screen over. Only the ${SIDES[state.me]} player should look now.`, '<button class="main" data-do="ready">I am ready</button>', PEOPLE[state.me]);
  if (front.dataset.html === html) return;
  // It opens once, not again whenever a word on it changes.
  const title = /<h([13])>.*?<\/h\1>/.exec(html)?.[0];
  front.classList.toggle("still", Boolean(title) && front.dataset.html?.includes(title));
  const held = front.contains(document.activeElement) && document.activeElement.dataset.do;
  set(front, html);
  if (held) front.querySelector(`[data-do="${held}"]`)?.focus({ preventScroll: true });
}
const panel = (head, text, buttons, side = "", kind = "", more = "") =>
  `<div class="sheet ${side} ${kind}">${side ? crest(side) : ""}<h1>${head}</h1>${text ? `<p>${text}</p>` : ""}${more}<div class="buttons">${buttons}</div></div>`;

const commands = {
  lesson: (data) => teacher.press(data),
  turnTo: ({ god }) => select(god),
  god: ({ god }) => select(god),
  drawer() {
    ui.drawer = !ui.drawer;
    draw();
  },
  look({ view: name }) {
    const seat = ui.state?.me ?? 0;
    lookedAt = name;
    keep(VIEW, name);
    if (ui.flat) return commands.map();
    scene.look(name, seat === 0 ? -1 : 1);
  },
  map() {
    sound("unroll");
    showMap(!ui.flat);
    try {
      localStorage.setItem(KEY, ui.flat ? "on" : "off");
    } catch {
      // Then the next game begins at the table.
    }
    drawMapButton();
  },
  danger() {
    ui.danger = !ui.danger;
    draw();
    placeMap();
    drawMapButton();
  },
  skip,
  repeat,
  keys: () => open("keys"),
  speed() {
    tempo.next();
    draw();
  },
  cover() {
    keep(COVER, !covers());
    draw();
  },
  sound: () => toggleMixer((sheet === "menu" ? front : hud).querySelector('[data-do="sound"]')),
  undo() {
    clear();
    attempt(ui.table.undo()).then(draw);
  },
  redo() {
    clear();
    attempt(ui.table.redo()).then(draw);
  },
  menu: () => open("menu"),
  home: ({ seat }) => open(`home:${seat}`),
  guide: () => open("guide"),
  supply: () => open("supply"),
  discard: ({ seat }) => open(`discard:${seat}`),
  close: () => open(beneath),
  seen() {
    scene.lean(null);
    open("seen");
  },
  ready() {
    ui.curtain = false;
    draw();
  },
  async link() {
    try {
      await navigator.clipboard.writeText(ui.state.link);
      say("Copied. Send it to your friend.");
    } catch {
      say(ui.state.link ?? "The link is not ready yet. Try again in a moment.");
    }
  },
  graphics() {
    const ways = Object.keys(GRAPHICS);
    settings.graphics = ways[(ways.indexOf(settings.graphics) + 1) % ways.length];
    solid.setGraphics(settings.graphics);
    try {
      localStorage.setItem("high-heavens-graphics", settings.graphics);
    } catch {
      // Then it holds until the page is closed.
    }
    draw();
  },
  bodies() {
    settings.bodies = settings.bodies === "moving" ? "still" : "moving";
    stage.setBodies(settings.bodies === "moving");
    try {
      localStorage.setItem("high-heavens-bodies", settings.bodies);
    } catch {
      // Then it holds until the page is closed.
    }
    draw();
  },
  giveUp: () => open("resign"),
  resign() {
    open(null);
    attempt(ui.table.resign());
  },
  rematch: ({ swap }) => attempt(ui.table.rematch({ swap: Boolean(swap) })),
  admit: ({ ask: id }) => attempt(ui.table.admit(id, true)),
  refuse: ({ ask: id }) => attempt(ui.table.admit(id, false)),
  leave,
};
let beneath = null; // the menu, while something that it opened lies over it
function open(what) {
  beneath = sheet === "menu" && what !== "menu" ? what && "menu" : null;
  sheet = what;
  draw();
}

/** Two people at one device, and no computer between them. */
const isShared = ({ online, players }) => !online && !players.some((p) => p?.computer);
const COVER = "high-heavens-cover";
/** Whether a cover hides the hand while a shared device is passed on. */
const covers = () => recall(COVER, true) !== false;

document.addEventListener("click", (event) => {
  // A button that was clicked must not be pressed again by the next space or enter.
  if (event.detail) document.activeElement?.closest?.("#hud button, #front button")?.blur();
  if (event.target.closest(".tools .end") && tooSoon(event)) return;
  const twice = event.isTrusted && presses.twice;
  // The card of a home closes with a click anywhere.
  if (sheet?.startsWith("home") && !twice && event.target.closest("#front")) return open(null);
  if (twice && event.target.closest("#hud .menu")) return;
  const button = event.target.closest("[data-do]");
  if (button && !button.closest("#door")) {
    sound("tap");
    return commands[button.dataset.do]?.(button.dataset);
  }
  const choice = event.target.closest("#hud [data-id]");
  if (choice?.closest(".ask .seen")) return twice || toss(choice.dataset.id);
  if (choice) return choose(choice.dataset.id);
  const card = event.target.closest(".hand [data-card]");
  if (!card) return;
  const { card: id } = card.dataset;
  if (twice) return;
  if (view().decision.kind === "discard" && mine()) return toss(`discard:${id}`);
  select(id);
});
/** The answer in a menu that somebody points at shows what it would do. */
hud.addEventListener("pointerover", (event) => {
  const id = event.target.closest(".menu [data-id]")?.dataset.id ?? null;
  if (id === ui.weighed) return;
  ui.weighed = id;
  if (ui.menu) drawFore();
});
onKeys({
  /** Whether the game is there, and nothing lies over it. */
  free: () => Boolean(view()) && !front.innerHTML,
  escape() {
    if (!view()) return;
    if (sheet && sheet !== "seen") return open(beneath);
    if (!ui.chosen && !ui.shown && !ui.toss && !ui.picks.length && !(view().result && front.innerHTML)) return open("menu");
    clear();
    ui.shown = null;
    draw();
  },
  enter() {
    if (front.innerHTML) return front.querySelector('button.main:is([data-do="ready"], [data-do="close"])')?.click();
    const answers = hud.querySelectorAll(".menu:not([hidden]) button");
    if (answers.length === 1) answers[0].click();
  },
  keys: {
    " ": skip,
    e: (event) => at(".end:not(.more):not([hidden])") && !tooSoon(event) && at(".end").click(),
    u: () => at('[data-do="undo"]:enabled')?.click(),
    y: () => at('[data-do="redo"]:enabled')?.click(),
    r: repeat,
    g: nextGod,
    c: () => (ui.flat ? null : scene.look()),
    v: () => solid && commands.look({ view: ui.flat ? lookedAt : lookedAt === "board" ? "behind" : "board" }),
    t: () => ui.state.online && talk(),
    m: () => solid && commands.map(),
    d: () => commands.danger(),
    "?": () => open("keys"),
  },
  card: (n) => at(`.hand [data-card]:nth-child(${n})`)?.click(),
});
/** Chooses the next god of yours that can do something. */
function nextGod() {
  if (!mine() || view().decision.kind !== "act") return;
  const able = new Set(view().decision.choices.map(ownerOf));
  const list = Object.values(view().gods).filter((g) => able.has(g.id)).map((g) => g.id);
  const next = list[(list.indexOf(ui.chosen) + 1) % list.length];
  if (next && next !== ui.chosen) select(next);
}
function talk() {
  if (!ui.drawer) commands.drawer();
  at(".chat input").focus();
}

// --- one table after another -----------------------------------------------------------------
let quit = () => {};
function sit(table) {
  Object.assign(ui, { table, state: null, shown: null, read: table.state.chat.length, curtain: false, still: true, mark: null, again: false, missed: false, slow: false });
  Object.assign(tempo, { skipping: false });
  setOpenGame(table.state.online || table.state.view?.lesson ? null : nameOfTable(table.state));
  clear();
  sheet = null;
  build();
  document.body.classList.add("playing");
  ui.arrived = table.state.online && !looking();
  stage.depart();
  map.clear();
  lookedAt = hasSide(table.state) && recall(VIEW) === "behind" ? "behind" : "board";
  scene.look(lookedAt, table.state.me === 1 ? 1 : -1);
  const shared = isShared(table.state);
  let slow = null;
  let first = true;
  quit = table.subscribe((state) => {
    const before = ui.state;
    const over = before?.view?.result;
    ui.state = state;
    if (Boolean(before?.busy) !== state.busy) {
      clearTimeout(slow);
      ui.slow = false;
      if (state.busy) slow = setTimeout(() => {
        ui.slow = true;
        draw();
      }, 900);
    }
    if (state.status === "lobby") return;
    if (over && !state.view?.result) {
      stage.clear();
      map.clear();
      sheet = null;
      ui.mark = null;
      clear();
    }
    // The other player wants another game while you still look at the board.
    if (state.rematch && !before?.rematch && sheet === "seen") sheet = null;
    if (before) hearChat(before, state);
    if (shared && covers() && !state.view.result && (first || before?.me !== state.me)) {
      ui.curtain = true;
      clear();
      ui.shown = null;
    }
    if (before?.view && state.view && before.view.turn.number !== state.view.turn.number) {
      clear();
      ui.shown = null;
      if (hasSide(state) && before.view.turn.seat === before.me) ui.mark = before.view;
    }
    const moved = before?.view?.log.length !== state.view?.log.length || first;
    // A phone held upright fits the board only when it is seen lengthwise.
    if (first && innerWidth < innerHeight * 0.9) scene.look((lookedAt = "behind"), state.me === 1 ? 1 : -1);
    if (ui.flat) map.sit(state.me ?? 0);
    if (first && state.view && (!solid || likesMap())) showMap(true, { at: true });
    if ((first || over) && state.view?.turn.number === 1 && !ui.curtain) begin(state);
    if (first || over !== state.view.result) stayAwake(state.online && !state.view.result);
    if (first) comeBack(state);
    else if (moved && state.view) present();
    first = false;
    draw();
    placeMap();
  });
}
/** Shows what the friend says to somebody who has the chat closed. */
function hearChat(before, state) {
  const last = before.chat.at(-1)?.id ?? 0;
  if (ui.drawer) return;
  for (const { id, name, text } of state.chat) if (id > last && name && name !== state.players[state.me]?.name) say(`${name}: ${text}`);
}
/** Back to the start page, or to one of its ways. */
function leave(to, ...more) {
  // A friend's invitation is still open after a lesson.
  const invited = teacher.on() && !ui.state.online;
  setOpenGame(null);
  stayAwake(false);
  tempo.skipping = false;
  quit();
  closeMixer();
  musicFor("calm");
  ui.table?.leave();
  Object.assign(ui, { table: null, state: null });
  showMap(false, { at: true });
  stage.clear();
  map.clear();
  stage.board.light(new Map());
  document.body.classList.remove("playing", "yours");
  hud.innerHTML = herald.innerHTML = "";
  set(front, "");
  if (!invited) history.replaceState(null, "", location.pathname);
  drawTitle();
  door(typeof to === "string" ? [to, ...more] : []);
}
/** Until the last move has been shown, or for ten seconds: a page nobody looks at stands still. */
async function settled() {
  for (let i = 0; i < 100 && busy() && !document.hidden; i++) await new Promise((done) => setTimeout(done, 100));
}
function door(at = []) {
  const tall = innerWidth < innerHeight * 0.9;
  const armies = showcase(tall);
  stage.show(armies);
  scene.look("door");
  openDoor({ root: front, say, sit, settled, beat: tempo.beat, learn: teacher.table, at });
  return Promise.all(Object.keys(armies.gods).map((id) => stage.gods.get(id)?.figure?.userData.ready));
}

// The picture comes up when both armies stand. On a slow line it does not wait
// long: then the gods appear one by one.
const patience = (ms) => new Promise((done) => setTimeout(done, ms));
const armies = door();
/** Shows two cards on the start page, all but unseen: the first real one then comes without a hitch. */
async function rehearse() {
  const both = cardHtml("berserk", { tag: "div" }) + cardHtml("gifts", { tag: "div" });
  Object.assign(cast, { className: "west", innerHTML: both });
  cast.style.opacity = 0.004;
  await patience(1700);
  if (cast.childElementCount === 2) cast.innerHTML = "";
  cast.style.opacity = "";
}
Promise.race([scene.start().then(() => Promise.race([armies, patience(1500)])), patience(9000)]).finally(() => {
  document.body.classList.add("seen");
  rehearse();
});
Promise.race([armies, patience(9000)]).finally(() => loadFigures(Object.values(CARDS).filter((c) => c.kind === "god").map((c) => c.id)));
