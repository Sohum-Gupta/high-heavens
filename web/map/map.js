// The strategic view: the whole war on one flat map, in place of the table in
// 3D. It answers to the same calls as the stage does (show, light, choose), so
// the page can turn from one to the other at any moment. It draws nothing while
// nothing happens.
import { BASES, HEXES } from "../../game/board.js";
import { perform } from "./acts.js";
import { PLACES, SHEET, defs, hexPath, home, land, lying, medal, outline, symbol } from "./draw.js";
import { inOrder, news } from "./record.js";

/** How fast the moves are shown. */
const PACE = 1;
const SIGNS = { go: "movement", hit: "melee", take: "armor", use: "ability", own: "melee" };
const SVG = "http://www.w3.org/2000/svg";
const BLANK = { armor: 0, attack: 0, trap: 0, arch: 0 };

/**
 * `ears` are called back: `tap(hex)` and `point(hex)` with null beside the
 * board, `tell(spot, text, kind)`, `home(seat, n)`, `event(line)`, `card(id, seat)`.
 */
export function createMap(parent, { sound = () => {}, ...ears } = {}) {
  const root = document.createElementNS(SVG, "svg");
  root.id = "map";
  root.innerHTML = `<defs>${defs()}</defs><g class="all">
    <g class="land">${land()}<g class="zones"></g><g class="lit"></g><path class="hover"/></g>
    <g class="counts"></g><g class="signs"></g><g class="things"></g><g class="gods"></g><g class="sparks"></g></g>`;
  parent.append(root);
  const part = (name) => root.querySelector(`.${name}`);
  const [all, ground, zones, lit, hover, counts, signs, things, medals, sparks] = ["all", "land", "zones", "lit", "hover", "counts", "signs", "things", "gods", "sparks"].map(part);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- where things are ----------------------------------------------------------
  let turned = 0; // a quarter turn for a window that is taller than wide
  let side = 0; // whose home is below then
  const fit = { scale: 1, x: 0, y: 0 };
  const spot = (hex) => {
    const { x, y } = PLACES[hex];
    return turned ? { x: -turned * y, y: turned * x } : { x, y };
  };
  const css = ({ x, y }) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  const onPage = ({ x, y }) => ({ x: fit.x + x * fit.scale, y: fit.y + y * fit.scale });
  /** Fits the board between what lies over the map: `room` is that place in pixels. */
  function place({ left, right, top, bottom }) {
    const before = turned;
    turned = innerWidth < innerHeight * 0.9 ? (side ? 1 : -1) : 0;
    const [wide, tall] = turned ? [830, 1770] : [1770, 830];
    fit.scale = Math.max(0.1, Math.min((right - left) / wide, (bottom - top) / tall));
    fit.x = (left + right) / 2;
    fit.y = (top + bottom) / 2;
    all.setAttribute("transform", `translate(${fit.x} ${fit.y}) scale(${fit.scale})`);
    ground.setAttribute("transform", `rotate(${turned * 90})`);
    if (before !== turned) redraw();
  }
  function hexAt({ clientX, clientY }) {
    const box = root.getBoundingClientRect();
    const x = (clientX - box.left - fit.x) / fit.scale;
    const y = (clientY - box.top - fit.y) / fit.scale;
    let best = null;
    let near = 98;
    for (const { id } of HEXES) {
      const at = spot(id);
      const d = Math.hypot(at.x - x, at.y - y);
      if (d < near) [best, near] = [id, d];
    }
    return best;
  }

  // --- what is on it -------------------------------------------------------------
  const gods = new Map(); // id -> what is shown of a god, and its node
  const lies = new Map(); // hex -> chips lying there
  let homes = [30, 30];
  let snares = [];
  let chosen = null;
  let ready = new Set();
  const node = (parent, kind = "g") => parent.appendChild(document.createElementNS(SVG, kind));
  const standing = (hex) => [...gods.values()].find((g) => g.hex === hex && !g.fallen) ?? null;

  function paint(god) {
    const html = medal(god, lies.get(god.hex)?.trap);
    if (god.html !== html) god.body.innerHTML = god.html = html;
    god.node.style.transform = css(spot(god.hex));
    god.node.classList.toggle("chosen", god.id === chosen);
    god.node.classList.toggle("ready", ready.has(god.id));
    // The standing lie over the fallen, whoever came first.
    if (god.fallen && god.node !== medals.firstChild) medals.prepend(god.node);
    ears.gods?.();
  }
  function add({ id, seat, hex }) {
    remove(id);
    const outer = node(medals);
    const god = { id, seat, hex, health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false, node: outer, body: node(outer) };
    outer.dataset.god = id;
    gods.set(id, god);
    return god;
  }
  function remove(id) {
    gods.get(id)?.node.remove();
    if (gods.delete(id)) ears.gods?.();
  }
  const chips = new Map(); // hex -> the node of what lies there
  function drawGround(hex) {
    const what = lies.get(hex);
    let one = chips.get(hex);
    if (!what) {
      one?.remove();
      chips.delete(hex);
      return;
    }
    if (!one) chips.set(hex, (one = node(things)));
    const html = lying(what, { snare: snares.includes(hex), god: [...gods.values()].some((g) => g.hex === hex), held: Boolean(standing(hex)) });
    if (one.html !== html) one.innerHTML = one.html = html;
    one.style.transform = css(spot(hex));
  }
  const keeps = BASES.map(() => node(things));
  function drawHome(seat) {
    keeps[seat].innerHTML = home(seat, homes[seat]);
    keeps[seat].style.transform = css(spot(BASES[seat]));
    ears.home?.(seat, homes[seat]);
  }
  function redraw() {
    for (const god of gods.values()) paint(god);
    for (const hex of new Set([...chips.keys(), ...lies.keys()])) drawGround(hex);
    for (const seat of [0, 1]) drawHome(seat);
    light(marks);
  }

  const bare = (hex) => ![...gods.values()].some((g) => g.hex === hex) && !lies.has(hex) && !BASES.includes(hex);

  // --- light on hexes -------------------------------------------------------------
  let marks = new Map();
  let clear = true;
  /** `kinds` maps hexes to go, hit, take, use, own, here or picked. */
  function light(kinds) {
    marks = kinds;
    lit.innerHTML = [...kinds].map(([hex, kind]) => `<path class="${kind}" d="${hexPath(PLACES[hex], 91)}"/>`).join("");
    signs.innerHTML = [...kinds].filter(([hex, kind]) => SIGNS[kind] && bare(hex))
      .map(([hex, kind]) => `<g class="${kind}" transform="translate(${spot(hex).x} ${spot(hex).y})"><circle r="24"/>${symbol(SIGNS[kind], 30)}</g>`).join("");
  }
  /** Areas under the lights: `go`, `hit` and `later` are sets of hexes, `danger` counts enemies. */
  function area({ go, hit, later, danger } = {}) {
    const tint = (kind, hexes) => (hexes?.size ? `<path class="${kind}" d="${[...hexes].map((hex) => hexPath(PLACES[hex], 97)).join("")}"/>` : "");
    const edge = (kind, hexes) => (hexes?.size ? `<path class="${kind} edge" d="${outline(hexes)}"/>` : "");
    const worst = danger ? [...danger].map(([hex, n]) => `<path class="danger" style="opacity:${Math.min(0.62, 0.16 + n * 0.12)}" d="${hexPath(PLACES[hex], 97)}"/>`).join("") : "";
    const html = worst + tint("later", later) + tint("go", go) + tint("hit", hit) + edge("later", new Set([...(later ?? []), ...(hit ?? [])])) + edge("go", go) + edge("hit", hit);
    if (clear && !html) return;
    clear = !html;
    zones.innerHTML = html;
    counts.innerHTML = danger ? [...danger].filter(([hex]) => bare(hex)).map(([hex, n]) => `<text x="${spot(hex).x}" y="${spot(hex).y + 16}">${n}</text>`).join("") : "";
  }

  // --- pointing at it ----------------------------------------------------------------
  const point = (hex) => {
    hover.setAttribute("d", hex ? hexPath(PLACES[hex], 95) : "");
    const lively = hex && (marks.has(hex) || [...gods.values()].some((g) => g.hex === hex));
    root.style.cursor = lively ? "pointer" : "";
    ears.point?.(hex);
  };
  root.addEventListener("click", (event) => {
    // A finger cannot point at something first, so its tap does both.
    if (event.pointerType === "touch") point(hexAt(event));
    ears.tap?.(hexAt(event));
  });
  root.addEventListener("pointermove", (event) => event.pointerType !== "touch" && point(hexAt(event)));
  root.addEventListener("pointerleave", () => point(null));

  // --- motion --------------------------------------------------------------------------
  let speed = 1;
  let rush = 1;
  let wanted = null;
  let shown = null;
  let busy = false;
  const waits = new Set();
  /** Waits, unless the rest is not to be shown any more. */
  const wait = (ms) =>
    speed > 50 ? Promise.resolve() : new Promise((done) => {
      const end = () => {
        clearTimeout(timer);
        waits.delete(end);
        done();
      };
      const timer = setTimeout(end, ms / (PACE * speed * rush));
      waits.add(end);
    });
  /** Lets a node move. What it looks like afterwards has to be set beforehand. */
  function move(what, frames, ms, more = {}) {
    if (speed > 50 || (calm && !more.always) || !what?.animate) return null;
    return what.animate(frames, { duration: ms / (PACE * speed * rush), easing: "ease-out", ...more });
  }
  /** A drawing that is there for a moment only. */
  function flash(html, at, frames, ms, more = {}) {
    if (speed > 50 || calm) return;
    const outer = node(sparks);
    outer.style.transform = css(at);
    const inner = node(outer);
    inner.innerHTML = html;
    const gone = () => outer.remove();
    const run = move(inner, frames, ms, { fill: "both", ...more });
    if (run) run.onfinish = run.oncancel = gone;
    else gone();
  }

  const t = {
    gods, lies, spot, standing, add, remove, paint, drawGround, wait, move, flash, css,
    /** Where a sound comes from: -1 is left, 1 is right. */
    sound: (name, { hex, ...more } = {}) => sound(name, { ...more, side: hex ? Math.max(-0.75, Math.min(0.75, ((onPage(spot(hex)).x / innerWidth) * 2 - 1) * 0.7)) : 0 }),
    tell: (hex, text, kind) => ears.tell?.(onPage({ x: spot(hex).x, y: spot(hex).y - 34 }), text, kind),
    card: (id, seat) => ears.card?.(id, seat),
    event: (line) => ears.event?.(line),
    keep: (seat) => keeps[seat],
    left: (seat) => homes[seat],
    hurt(seat, n) {
      homes[seat] = Math.max(0, homes[seat] - n);
      drawHome(seat);
    },
    change(hex, kind, n) {
      const now = { ...BLANK, ...lies.get(hex) };
      now[kind] = Math.max(0, now[kind] + n);
      if (Object.values(now).some(Boolean)) lies.set(hex, now);
      else lies.delete(hex);
      drawGround(hex);
      const held = kind === "trap" && standing(hex);
      if (held) paint(held);
    },
    freeze: (hex) => (snares = [...snares, hex]),
  };

  /** Puts everything where the view has it, without a word. */
  function settle(view) {
    for (const id of [...gods.keys()]) if (!view.gods[id]) remove(id);
    lies.clear();
    for (const [hex, what] of Object.entries(view.ground)) lies.set(hex, { ...what });
    snares = [...(view.snares ?? [])];
    for (const now of Object.values(view.gods)) {
      const { id, seat, hex, health, poison, armor, attack, disabled, fallen } = now;
      Object.assign(gods.get(id) ?? add(now), { seat, hex, health, poison, armor, attack, disabled, fallen });
    }
    homes = view.seats.map((s) => s.base);
    redraw();
  }
  async function follow() {
    if (busy) return;
    busy = true;
    while (wanted) {
      const view = wanted;
      wanted = null;
      const events = news(shown, view);
      if (events && events.length < 60 && !document.hidden) {
        try {
          await perform(t, inOrder(events), () => {
            rush = wanted ? 1.8 : 1;
          });
        } catch (error) {
          // A move that goes wrong must not stop the game.
          console.error(error);
        }
      }
      shown = view;
      settle(view);
      if (!wanted) ears.event?.(null);
    }
    rush = 1;
    busy = false;
  }

  return {
    root,
    gods,
    homes: () => homes,
    show(view) {
      wanted = view;
      return follow();
    },
    /** Shows a view at once, whatever was still going on. */
    async jump(view) {
      const before = speed;
      speed = 1000;
      for (const end of [...waits]) end();
      while (busy) await new Promise((done) => setTimeout(done));
      shown = null;
      wanted = view;
      await follow();
      speed = before;
    },
    isBusy: () => busy,
    light,
    area,
    choose(id, able) {
      chosen = id;
      ready = able ?? new Set();
      for (const god of gods.values()) paint(god);
    },
    /** Whose home is below on an upright screen. */
    sit: (seat) => (side = seat),
    place,
    /** Where a hex is on the page, a little above its middle. */
    above: (hex) => onPage({ x: spot(hex).x, y: spot(hex).y - (standing(hex) || BASES.includes(hex) ? 78 : 40) }),
    middle: (hex) => onPage(spot(hex)),
    hexAt,
    setSpeed(n) {
      speed = n;
      if (speed > 50) for (const end of [...waits]) end();
    },
    clear() {
      for (const id of [...gods.keys()]) remove(id);
      lies.clear();
      for (const one of chips.values()) one.remove();
      chips.clear();
      shown = wanted = null;
      light(new Map());
      area();
    },
  };
}
