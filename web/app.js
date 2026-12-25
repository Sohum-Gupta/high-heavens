// The table for two people on one device. It shows only what `viewFor` lets a
// seat see, and sends back only the ids of choices it was offered.
import { CARDS, isGod } from "../game/cards.js";
import { actorOf, createGame } from "../game/engine.js";
import { play, redo, startSession, undo } from "../game/history.js";
import { viewFor } from "../game/view.js";
import { drawBoard } from "./board.js";
import { sigil } from "./sigils.js";
import { HOMES, SIDES, label, line } from "./words.js";

const app = document.querySelector("#app");
const SAVE = "high-heavens";

const ui = {
  session: null,
  chosen: null, // the god or card whose choices are shown
  picks: [], // hexes already picked for a choice that needs more than one
  menu: null, // { hex, choices } when one hex offers several things
  shown: null, // the card in the side panel
  curtain: false, // hides the hand while the device is passed
};

const save = () =>
  localStorage.setItem(SAVE, JSON.stringify({ session: ui.session }));

function load() {
  try {
    const { session } = JSON.parse(localStorage.getItem(SAVE));
    if (session.game.version === 1) return session;
  } catch {
    // Nothing saved, or saved by another version.
  }
  return null;
}

// --- choices, by what the player has to click ------------------------------

const ownerOf = (choice) => choice.god ?? choice.card;

/** The hexes to click, in order, for one choice. */
function pathOf(choice) {
  if (choice.hex) return [choice.hex];
  return choice.key?.match(/\d,\d/g) ?? [];
}

const KIND = {
  melee: "hit",
  range: "hit",
  move: "go",
  invoke: "go",
  acquire: "take",
  ability: "use",
  power: "use",
};

function offered(view) {
  const all = view.decision.choices.filter((c) => ownerOf(c) === ui.chosen);
  return all.filter((c) =>
    ui.picks.every((hex, i) => pathOf(c)[i] === hex),
  );
}

function litHexes(view) {
  const lit = new Map();
  if (view.decision.kind !== "act") return lit;
  for (const c of offered(view)) {
    const hex = pathOf(c)[ui.picks.length];
    if (hex && lit.get(hex) !== "hit") lit.set(hex, KIND[c.type]);
  }
  return lit;
}

// --- drawing ---------------------------------------------------------------

const stat = (n, word) => `<li><b>${n}</b><span>${word}</span></li>`;

function cardHtml(id, { big = false, usable = true, tag = "button" } = {}) {
  const c = CARDS[id];
  const face = isGod(id)
    ? `<ul class="stats">${stat(c.health, "Health")}${stat(c.movement, "Move")}${stat(c.melee, "Melee")}${stat(c.range || "–", "Range")}${stat(c.rangePower || "–", "Ranged")}</ul><p><b>${c.power}</b> ${c.text}</p>`
    : `<p>${c.text}</p>`;
  return `<${tag} class="card side${c.seat} ${c.kind}${big ? " big" : ""}${ui.chosen === id ? " chosen" : ""}${usable ? "" : " idle"}" data-card="${id}">
    <span class="art"><svg viewBox="0 0 48 48">${isGod(id) ? sigil(id, c.name) : '<path d="M27 3 9 27h12l-3 18 20-26H25z"/>'}</svg></span>
    <h3>${c.name}</h3><h4>${isGod(id) ? c.title : "Divine Power"}</h4>${face}</${tag}>`;
}

function sidePanel(view) {
  const lines = [];
  for (const e of view.log.slice(-60)) {
    const text = line(e);
    if (text)
      lines.push(`<li class="${e.type}${e.type === "turn" ? ` side${e.seat}` : ""}">${text}</li>`);
  }
  return `<aside>${ui.shown ? cardHtml(ui.shown, { big: true, tag: "div" }) : '<div class="hint"><p>Click a god or a card to read it and see what it can do.</p></div>'}
    <ol class="log" aria-label="What happened">${lines.join("")}</ol></aside>`;
}

function prompt(view) {
  const { kind, choices } = view.decision;
  const { points } = view.turn;
  if (view.result) return "";
  if (kind === "discard")
    return `<p>Discard any cards you do not want, then draw up to five.</p><button class="main" data-id="draw">Draw</button>`;
  const mine = offered(view);
  const now = mine.filter((c) => pathOf(c).length === 0);
  const text = !ui.chosen
    ? points
      ? "Choose a god or a card."
      : "You have no actions left."
    : mine.length
      ? now.length
        ? `${CARDS[ui.chosen].name} is ready.`
        : ui.picks.length
          ? "Now choose where."
          : `Choose a lit hex for ${CARDS[ui.chosen].name}.`
      : `${CARDS[ui.chosen].name} has nothing to do now.`;
  return `<p>${text}</p>${now.map((c) => `<button class="main" data-id="${c.id}">${label(c)}</button>`).join("")}
    ${choices.some((c) => c.id === "end") ? `<button data-id="end"${points ? "" : ' class="main"'}>End turn</button>` : ""}`;
}

function sideBar(view, seat) {
  const p = view.seats[seat];
  return `<div class="player side${seat}${view.turn.seat === seat ? " now" : ""}">
    <h2>${SIDES[seat]}</h2>
    <div class="life" role="img" aria-label="${HOMES[seat]} has ${p.base} of 30 health"><i style="width:${(p.base / 30) * 100}%"></i><b>${HOMES[seat]} ${p.base}</b></div>
    <span>${p.handCount} in hand, ${p.drawCount} to draw, ${p.discard.length} discarded</span></div>`;
}

function menuHtml() {
  if (!ui.menu) return "";
  return `<div class="menu" role="menu">${ui.menu.choices.map((c) => `<button role="menuitem" data-id="${c.id}">${label(c)}</button>`).join("")}</div>`;
}

function render() {
  if (!ui.session) {
    app.innerHTML = `<main class="door"><h1>High Heavens</h1><p>The Norse gods and the Greek gods go to war. Two players, one screen.</p><button class="main" data-do="new">Start a game</button></main>`;
    return;
  }
  const { game } = ui.session;
  const seat = actorOf(game);
  const view = viewFor(game, seat);
  const usable = new Set(view.decision.choices.map(ownerOf));
  const hand = seat === null ? [] : view.seats[seat].hand;
  const acts = [0, 1, 2]
    .map((i) => `<i class="${i < view.turn.points ? "on" : ""}"></i>`)
    .join("");
  app.innerHTML = `<header>${sideBar(view, 0)}
      <div class="turn"><span class="points" role="img" aria-label="${view.turn.points} actions left">${acts}</span><span>Turn ${view.turn.number}</span></div>
      ${sideBar(view, 1)}</header>
    <div class="table"><div class="sky">${drawBoard(view, { lit: litHexes(view), chosen: ui.chosen })}${menuHtml()}</div>${sidePanel(view)}</div>
    <footer><div class="ask"><div>${prompt(view)}</div>
        <div class="tools"><button data-do="undo"${ui.session.undo.length ? "" : " disabled"}>Undo</button><button data-do="redo"${ui.session.redo.length ? "" : " disabled"}>Redo</button><button data-do="quit">New game</button></div></div>
      <div class="hand">${ui.curtain ? "" : hand.map((id) => cardHtml(id, { usable: usable.has(id) })).join("")}</div></footer>
    ${view.result ? `<div class="over"><div><h1>${view.result.winner === null ? "Both sides fall" : `The ${SIDES[view.result.winner]} gods win`}</h1><p>${view.result.by === "base" ? `${HOMES[1 - (view.result.winner ?? 0)]} is destroyed.` : "The other pantheon is gone."}</p><button class="main" data-do="new">Play again</button></div></div>` : ""}
    ${ui.curtain && !view.result ? `<div class="over"><div><h1>${SIDES[seat]} turn</h1><p>Pass the screen over. Only the ${SIDES[seat]} player should look.</p><button class="main" data-do="ready">I am ready</button></div></div>` : ""}`;
  placeMenu();
  const log = app.querySelector(".log");
  log.scrollTop = log.scrollHeight;
}

function placeMenu() {
  const menu = app.querySelector(".menu");
  if (!menu) return;
  const sky = app.querySelector(".sky").getBoundingClientRect();
  const hex = app
    .querySelector(`[data-hex="${ui.menu.hex}"]`)
    .getBoundingClientRect();
  const x = hex.left + hex.width / 2 - sky.left - menu.offsetWidth / 2;
  const above = hex.top - sky.top - menu.offsetHeight - 6;
  menu.style.left = `${Math.max(6, Math.min(x, sky.width - menu.offsetWidth - 6))}px`;
  menu.style.top = `${above > 4 ? above : hex.bottom - sky.top + 6}px`;
  menu.querySelector("button").focus({ preventScroll: true });
}

// --- playing ---------------------------------------------------------------

const clear = () => Object.assign(ui, { chosen: null, picks: [], menu: null });

function choose(id) {
  const seat = actorOf(ui.session.game);
  const chosen = ui.chosen;
  ui.session = play(ui.session, seat, id);
  clear();
  const { game } = ui.session;
  if (actorOf(game) !== null && actorOf(game) !== seat) {
    ui.curtain = true;
    ui.shown = null;
  } else if (game.gods[chosen] && !game.gods[chosen].fallen) ui.chosen = chosen;
  save();
  render();
}

function pick(what) {
  const same = ui.chosen === what && !ui.picks.length;
  clear();
  ui.shown = what;
  if (!same) ui.chosen = what;
  render();
}

function clickHex(hex) {
  const view = viewFor(ui.session.game, actorOf(ui.session.game));
  const step = ui.picks.length;
  const hits = view.decision.kind === "act"
    ? offered(view).filter((c) => pathOf(c)[step] === hex)
    : [];
  const god = Object.values(view.gods)
    .sort((a, b) => a.fallen - b.fallen)
    .find((g) => g.hex === hex);
  if (!hits.length) {
    if (god) return pick(god.id);
    clear();
    return render();
  }
  if (hits.some((c) => pathOf(c).length > step + 1)) {
    ui.picks.push(hex);
    ui.menu = null;
    return render();
  }
  if (hits.length === 1) return choose(hits[0].id);
  ui.menu = { hex, choices: hits };
  render();
}

const commands = {
  new() {
    ui.session = startSession(
      createGame({ seed: crypto.getRandomValues(new Int32Array(1))[0] }),
    );
    clear();
    ui.shown = null;
    ui.curtain = true;
    save();
    render();
  },
  ready() {
    ui.curtain = false;
    render();
  },
  quit() {
    localStorage.removeItem(SAVE);
    ui.session = null;
    clear();
    render();
  },
  undo: () => travel(undo),
  redo: () => travel(redo),
};
function travel(way) {
  ui.session = way(ui.session, actorOf(ui.session.game));
  clear();
  save();
  render();
}

app.addEventListener("click", (event) => {
  const on = (selector) => event.target.closest(selector);
  const button = on("[data-do]");
  if (button) return commands[button.dataset.do]();
  const choice = on("[data-id]");
  if (choice) return choose(choice.dataset.id);
  const card = on(".hand [data-card]");
  if (card) {
    const { card: id } = card.dataset;
    const { phase } = ui.session.game;
    return phase === "discard" ? choose(`discard:${id}`) : pick(id);
  }
  const god = on("[data-god]");
  if (god) return clickHex(ui.session.game.gods[god.dataset.god].hex);
  const hex = on("[data-hex]");
  if (hex) clickHex(hex.dataset.hex);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.session) {
    clear();
    render();
  }
  const hex = event.target.closest?.("[data-hex]");
  if (hex && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    clickHex(hex.dataset.hex);
  }
});

ui.session = load();
ui.curtain = Boolean(ui.session && !ui.session.game.result);
render();
