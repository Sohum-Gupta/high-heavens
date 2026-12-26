// How the lines of the record look on the strategic map: short and plain, with
// the sounds of the table. `t` is the map (see map.js).
import { CARDS } from "../../game/cards.js";
import { styleOf } from "../table/moves/gods.js";
import { hexPath, symbol } from "./draw.js";

const color = (n) => `#${n.toString(16).padStart(6, "0")}`;
const SIDE = ["#a9d3fb", "#ffc46b"];
const kindOf = (seat) => (seat === 0 ? "norse" : "greek");
const POP = [{ transform: "scale(0.2)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }];

/** Lines that begin something; the lines after them come of it. */
const STARTS = new Set(["turn", "invoke", "attack", "ability", "power", "over", "draw"]);

/** A ring that runs outwards. */
function wave(t, hex, c, big = 1, ms = 520) {
  t.flash(`<circle r="${120 * big}" fill="none" stroke="${c}" stroke-width="${10 * big}"/><circle r="${84 * big}" fill="none" stroke="${c}" stroke-width="4" opacity=".6"/>`, t.spot(hex), POP, ms);
}
/** Splinters of light. */
function burst(t, hex, c, big = 1, n = 9) {
  const turn = Math.random() * 40;
  t.flash(Array.from({ length: n }, (_, i) => `<path d="M0-${60 * big}L6-${96 * big} 0-${128 * big}-6-${96 * big}Z" fill="${c}" transform="rotate(${turn + (360 / n) * i})"/>`).join(""), t.spot(hex),
    [{ transform: "scale(0.3)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }], 380);
}
/** The hex lights up. */
const glow = (t, hex, c, ms = 500) =>
  t.flash(`<path d="${hexPath({ x: 0, y: 0 }, 94)}" fill="${c}"/>`, t.spot(hex), [{ opacity: 0.8 }, { opacity: 0 }], ms);
/** A sign rises from a hex. */
const rise = (t, hex, kind) =>
  t.flash(`<g class="rising">${symbol(kind, 70)}</g>`, t.spot(hex), [{ transform: "translateY(20px) scale(0.5)", opacity: 0 }, { transform: "translateY(-20px) scale(1)", opacity: 1, offset: 0.4 }, { transform: "translateY(-70px)", opacity: 0 }], 700);
/** Something bright flies from one hex to another. */
async function fly(t, from, to, c, { prop = null, speed = 1 } = {}) {
  const [a, b] = [t.spot(from), t.spot(to)];
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const long = /arrow|spear|gungnir|trident|mistletoe/i.test(prop ?? "");
  const thing = long
    ? `<path d="M-70 0H44" stroke="${c}" stroke-width="7"/><path d="M36-13 72 0 36 13Z" fill="#fff"/><path d="M-160 0H-60" stroke="${c}" stroke-width="12" opacity=".35"/>`
    : `<path d="M-150 0Q-40-24 0-22A22 22 0 0 1 0 22Q-40 24-150 0Z" fill="${c}" opacity=".5"/><circle r="22" fill="${c}"/><circle r="12" fill="#fff"/>`;
  const ms = (140 + far * 0.42) / speed;
  const lift = Math.min(70, far * 0.12);
  const at = (k) => `translate(${((b.x - a.x) * k).toFixed(1)}px, ${((b.y - a.y) * k - Math.sin(k * Math.PI) * lift).toFixed(1)}px) rotate(${turn}deg)`;
  t.flash(thing, a, [0, 0.25, 0.5, 0.75, 1].map((k) => ({ transform: at(k) })), ms, { easing: "linear" });
  await t.wait(ms);
}
/** Lightning between two hexes. */
function lightning(t, from, to) {
  const [a, b] = [t.spot(from), t.spot(to)];
  const [x, y] = [b.x - a.x, b.y - a.y];
  const far = Math.hypot(x, y) || 1;
  const steps = Math.max(4, Math.round(far / 45));
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const off = i % steps ? (Math.random() - 0.5) * 70 : 0;
    return `${(x * i) / steps - (y / far) * off} ${(y * i) / steps + (x / far) * off}`;
  }).join("L");
  t.flash(`<path d="M${path}" fill="none" stroke="#8fd0ff" stroke-width="16" opacity=".5"/><path d="M${path}" fill="none" stroke="#fff" stroke-width="6"/>`, a, [{ opacity: 1 }, { opacity: 0.3, offset: 0.3 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], 420);
}
const shake = (t, node, big = 9) =>
  t.move(node, [0, 1, -1, 0.6, -0.4, 0].map((k) => ({ transform: `translateX(${k * big}px)` })), 300);
/** The way from one hex to another, as a part of it in pixels. */
const towards = (t, from, to, much) => {
  const [a, b] = [t.spot(from), t.spot(to)];
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return `translate(${((b.x - a.x) / far) * much}px, ${((b.y - a.y) / far) * much}px)`;
};

/** What a power sounds like when it takes hold, and its light. */
const POWERS = {
  norseEarthquake: ["quake", 0xd08a4a, 2.6], greekEarthquake: ["quake", 0xd08a4a, 2.6], thunderbolt: ["bolt", 0x9fd4ff, 2.6], ringOfFire: ["fire", 0xff7a2a, 2.6],
  valkyrie: ["valkyrie", 0xa9d3fb, 3], berserk: ["berserk", 0xff4a2a, 2.4], pipes: ["pipes", 0x9fe08a, 2.4], gifts: ["shimmer", 0xffe28a, 1.6],
  blessing: ["shimmer", 0xffe28a, 1.6], apparate: ["shimmer", 0xcfe8ff, 1.6], odinsEye: ["ghost", 0x9fe0ff, 1.8], sickle: ["reap", 0xd98a4a, 1.8],
  ensorcel: ["ghost", 0xb06cff, 1.4], disable: ["chain", 0xa98aff, 1.4], snare: ["wind", 0x9fe2ff, 1.4], morph: ["laugh", 0x6dff8a, 1.4],
};
const SHOTS = { arrow: "arrow", fireArrow: "arrow", mistletoe: "arrow", hammer: "throw", apple: "throw" };

/** What a step sounds like, where its name does not say it; as in table/moves/step.js. */
const STEPS = { light: "shimmer", bridge: "shimmer", bolt: "zap", mist: "ghost", ravens: "shadow", night: "shadow", sun: "flame", war: "flame", forge: "flame" };
const HEAVY = ["heavy", "stride", "run", "bound", "hammer"];

const acts = {
  async turn(t, { seat }) {
    t.sound("turn", { key: kindOf(seat) });
    const hex = seat ? "2,8" : "2,1";
    wave(t, hex, SIDE[seat], 1.8, 800);
    await t.wait(180);
  },

  async invoke(t, { god: id, seat, hex }) {
    t.sound("invoke", { by: id, hex });
    glow(t, hex, SIDE[seat], 900);
    wave(t, hex, SIDE[seat], 1.2, 700);
    await t.wait(260);
    const god = t.add({ id, seat, hex });
    god.health = CARDS[id].health;
    t.paint(god);
    t.drawGround(hex);
    t.move(god.body, [{ transform: "scale(2.1)", opacity: 0 }, { transform: "scale(0.94)", opacity: 1, offset: 0.75 }, { transform: "scale(1)" }], 380, { easing: "ease-in" });
    await t.wait(290);
    t.sound("land", { key: "stomp", by: id, hex });
    burst(t, hex, color(styleOf(id).color), 1.1);
    await t.wait(200);
  },

  async step(t, { god: id, from, to }) {
    const god = t.gods.get(id);
    if (!god) return;
    const [a, b] = [t.spot(from), t.spot(to)];
    god.hex = to;
    t.paint(god);
    god.node.parentNode.append(god.node);
    t.drawGround(from);
    t.sound("step", { key: STEPS[styleOf(id).step] ?? styleOf(id).step, by: id, hex: from });
    const ms = 230 + Math.hypot(b.x - a.x, b.y - a.y) * 0.5;
    t.flash(`<path d="M0 0 ${b.x - a.x} ${b.y - a.y}" stroke="${SIDE[god.seat]}" stroke-width="12" stroke-dasharray="2 26" stroke-linecap="round" fill="none"/>`, a, [{ opacity: 0.9 }, { opacity: 0.9, offset: 0.6 }, { opacity: 0 }], ms + 350);
    t.move(god.node, [{ transform: t.css(a) }, { transform: t.css(b) }], ms, { easing: "ease-in-out", always: true });
    t.move(god.body, [{ transform: "scale(1)" }, { transform: "scale(1.16)" }, { transform: "scale(1)" }], ms);
    await t.wait(ms);
    t.sound("land", { by: id, hex: to, ...(HEAVY.includes(styleOf(id).step) && { key: "stomp" }) });
    t.drawGround(to);
  },

  async swap(t, { god: a, with: b }) {
    const [one, two] = [t.gods.get(a), t.gods.get(b)];
    if (!one || !two) return;
    t.sound("bolt", { by: a, hex: one.hex });
    lightning(t, one.hex, two.hex);
    const places = [one.hex, two.hex];
    [one.hex, two.hex] = [two.hex, one.hex];
    for (const [i, god] of [one, two].entries()) {
      t.paint(god);
      t.move(god.node, [{ transform: t.css(t.spot(places[i])) }, { transform: t.css(t.spot(god.hex)) }], 380, { easing: "ease-in-out", always: true });
    }
    await t.wait(420);
    places.forEach(t.drawGround);
  },

  async attack(t, event, after) {
    const { god: id, hex, how, shot, also } = event;
    const god = t.gods.get(id);
    if (!god) return;
    const style = styleOf(id);
    god.node.parentNode.append(god.node);
    if (how === "melee") {
      t.sound("swing", { key: { thrust: "thrust", bash: "smash", blade: "slash", flurry: "slash" }[style.strike] ?? style.strike, by: id, hex: god.hex });
      t.move(god.body, [{ transform: "none" }, { transform: towards(t, god.hex, hex, -22), offset: 0.3 }, { transform: towards(t, god.hex, hex, 74), offset: 0.6 }, { transform: "none" }], 440);
      await t.wait(250);
      const turn = Math.random() * 60 - 30;
      for (const at of [hex, also].filter(Boolean))
        t.flash(`<path d="M-86 34Q0-74 92-26Q4-34-86 34Z" fill="${color(style.edge)}" transform="rotate(${turn})"/>`, t.spot(at), [{ transform: "scale(0.4)", opacity: 1 }, { transform: "scale(1.15)", opacity: 1, offset: 0.4 }, { transform: "scale(1.2)", opacity: 0 }], 330);
    } else {
      const flight = (shot && style.shot.special) || style.shot;
      const c = color(flight.color ?? style.color);
      t.sound("draw", { by: id, ...(shot && { key: "charge" }), hex: god.hex });
      t.move(god.body, [{ transform: "none" }, { transform: towards(t, god.hex, hex, -20), offset: 0.5 }, { transform: towards(t, god.hex, hex, 14), offset: 0.7 }, { transform: "none" }], 420);
      if (shot) wave(t, god.hex, c, 0.9);
      await t.wait(shot ? 330 : 190);
      if (style.shot === "bolt") {
        t.sound("shoot", { key: "bolt", by: id, hex });
        lightning(t, god.hex, hex);
        await t.wait(90);
      } else {
        t.sound("shoot", { key: flight.souls ? "ghost" : (SHOTS[flight.prop] ?? "spear"), by: id, hex: god.hex });
        await fly(t, god.hex, hex, c, { prop: flight.prop });
        if (flight.blast) t.sound("boom", { hex });
        if (flight.storm) lightning(t, hex, hex);
      }
    }
    const n = Math.max(0, ...after.map((e) => e.n ?? 0));
    const blow = { by: id, hex, n };
    if (how === "melee") t.sound("hit", blow);
    else t.sound("strike", blow);
    burst(t, hex, color(style.edge));
    await chains(t, after);
    await t.wait(150);
  },

  async damage(t, { god: id, n, by }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.tell(god.hex, n ? `−${n}` : "Blocked", n ? "hurt" : "block");
    t.sound(n ? "hurt" : "block", { by: id, n, hex: god.hex });
    if (by === "vidar" && t.gods.get(by)) await fly(t, t.gods.get(by).hex, god.hex, "#ff7a4a", { speed: 1.4 });
    if (n) glow(t, god.hex, "#ff3b2a", 420);
    god.health = Math.max(0, god.health - n);
    t.paint(god);
    shake(t, god.body, n ? 7 + n * 2 : 5);
    await t.wait(260);
  },
  async poisoned(t, { god: id, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("poison", { hex: god.hex });
    t.tell(god.hex, `−${n}`, "poison");
    glow(t, god.hex, "#58e035", 600);
    god.health = Math.max(0, god.health - n);
    t.paint(god);
    shake(t, god.body);
    await t.wait(420);
  },
  async heal(t, { god: id, n }) {
    const god = t.gods.get(id);
    if (!god || !n) return;
    t.sound(god.fallen ? "rise" : "heal", { hex: god.hex });
    t.tell(god.hex, `+${n}`, "heal");
    glow(t, god.hex, "#ffe28a", 700);
    god.fallen = false;
    god.health += n;
    t.paint(god);
    await t.wait(380);
  },

  async fall(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("fall", { by: id, hex: god.hex });
    t.move(god.body, [{ transform: "none" }, { transform: "rotate(-8deg) scale(1.08)", offset: 0.4 }, { transform: "rotate(24deg) scale(0.8)" }], 330, { easing: "ease-in" });
    await t.wait(320);
    const { armor, attack } = god;
    Object.assign(god, { health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: true });
    t.paint(god);
    if (armor) t.change(god.hex, "armor", armor);
    if (attack) t.change(god.hex, "attack", attack);
    t.sound("down", { by: id, hex: god.hex });
    wave(t, god.hex, "#8f95ad", 1);
    await t.wait(260);
  },
  async smite(t, { god: id, hex }) {
    if (!t.gods.has(id)) return;
    t.sound("crush", { hex });
    burst(t, hex, "#c9cede", 1);
    t.remove(id);
    await t.wait(160);
  },
  async perish(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("perish", { hex: god.hex });
    t.move(god.body, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-60px)" }], 380);
    await t.wait(360);
    t.remove(id);
  },
  async consume(t, { god: id, by }) {
    const [meal, eater] = [t.gods.get(id), t.gods.get(by)];
    if (!meal || !eater) return;
    t.sound("growl", { hex: eater.hex });
    t.move(meal.node, [{ transform: t.css(t.spot(meal.hex)) }, { transform: `${t.css(t.spot(eater.hex))} scale(0.2)` }], 380, { easing: "ease-in" });
    await t.wait(370);
    t.remove(id);
    t.sound("gulp", { hex: eater.hex });
    burst(t, eater.hex, "#ffb06a");
    await t.wait(150);
  },

  async base(t, { seat, n }) {
    if (!n) return;
    const hex = seat ? "2,8" : "2,1";
    t.tell(hex, `−${n}`, "hurt");
    t.sound("base", { hex, n });
    burst(t, hex, "#ff9a4a", 1.2, 12);
    glow(t, hex, "#ff3b2a", 500);
    t.hurt(seat, n);
    shake(t, t.keep(seat).firstChild, 12);
    await t.wait(380);
  },
  async mend(t, { seat, n }) {
    const hex = seat ? "2,8" : "2,1";
    t.sound("heal", { hex });
    t.tell(hex, `+${n}`, "heal");
    glow(t, hex, "#ffe28a", 800);
    t.hurt(seat, -n);
    await t.wait(420);
  },

  async break(t, { what, hex, n }) {
    const stone = what === "arch";
    t.sound(stone ? "crash" : "trap", { hex });
    burst(t, hex, stone ? "#efe6d2" : "#a98aff");
    t.change(hex, what, -n);
    await t.wait(220);
  },
  async trap(t, { hex, n }) {
    const cold = t.casting === "snare";
    if (cold) t.freeze(hex);
    t.sound(cold ? "ice" : "trap", { hex });
    glow(t, hex, cold ? "#9fe2ff" : "#a98aff", 700);
    t.change(hex, "trap", n);
    await t.wait(200);
    t.sound("snap", { hex });
    wave(t, hex, cold ? "#bfeaff" : "#b9a8ff", 0.9);
    await t.wait(260);
  },
  async build(t, { hex, n }) {
    t.sound("quake", { key: "columns", hex });
    t.change(hex, "arch", n);
    wave(t, hex, "#ffe9bf", 1, 700);
    await t.wait(420);
  },
  async disable(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("chain", { hex: god.hex });
    glow(t, god.hex, "#9a7bff", 700);
    god.disabled = 0;
    t.paint(god);
    t.tell(god.hex, "Disabled", "block");
    await t.wait(380);
  },
  async free(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("snap", { hex: god.hex });
    god.disabled = null;
    t.paint(god);
    wave(t, god.hex, "#b9a4ff", 0.9);
    await t.wait(180);
  },
  async poison(t, { god: id, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("poison", { hex: god.hex });
    god.poison += n;
    t.paint(god);
    glow(t, god.hex, "#58e035", 500);
    rise(t, god.hex, "poison");
    await t.wait(300);
  },
  async gain(t, { god: id, what, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    god[what] += n;
    t.paint(god);
    t.sound("ring", { hex: god.hex });
    rise(t, god.hex, what);
    await t.wait(300);
  },
  async acquire(t, { god: id, hex, armor, attack }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("take", { hex });
    if (armor) t.change(hex, "armor", -armor);
    if (attack) t.change(hex, "attack", -attack);
    await fly(t, hex, god.hex, "#ffe1a0");
    god.armor += armor;
    god.attack += attack;
    t.paint(god);
    t.sound("ring", { hex: god.hex });
    await t.wait(200);
  },
  async destroy(t, { hex }) {
    const god = t.standing(hex);
    t.sound("crash", { hex });
    burst(t, hex, "#ff9a3a");
    if (god?.attack) {
      god.attack -= 1;
      t.paint(god);
    } else t.change(hex, "attack", -1);
    await t.wait(260);
  },
  steal: (t, { god, by, what }) => hand(t, t.gods.get(god), t.gods.get(by), what),
  give: (t, { god, by, what }) => hand(t, t.gods.get(by), t.gods.get(god), what),

  async morph(t, { for: old, hex, god: id }) {
    const before = t.gods.get(old);
    if (!before) return;
    t.sound("flame", { hex });
    glow(t, hex, "#5dff7c", 900);
    wave(t, hex, "#5dff7c", 1.2, 700);
    await t.wait(330);
    const { seat, armor, attack, disabled } = before;
    t.remove(old);
    const loki = t.add({ id, seat, hex });
    Object.assign(loki, { health: CARDS[id].health, armor, attack, disabled });
    t.paint(loki);
    t.sound("laugh", { hex });
    t.move(loki.body, [{ transform: "rotate(-200deg) scale(0.3)" }, { transform: "none" }], 420);
    await t.wait(420);
  },

  async ability(t, { god: id, on }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.casting = id;
    const c = color(styleOf(id).color);
    t.sound("ability", { key: on, by: id });
    t.sound("magic", { by: id, hex: god.hex });
    wave(t, god.hex, c, 1.1, 600);
    t.move(god.body, [{ transform: "none" }, { transform: "scale(1.14)" }, { transform: "none" }], 380);
    await t.wait(260);
    for (const hex of String(on).match(/\d,\d/g) ?? []) if (hex !== god.hex) glow(t, hex, c, 600);
    await t.wait(120);
  },

  async power(t, { card, seat, on = "" }) {
    t.casting = card;
    t.sound("power", { by: card });
    t.card(card, seat);
    await t.wait(1050);
    t.sound("cast");
    const [name, light, big] = POWERS[card] ?? ["shimmer", seat ? 0xffc46b : 0xa9d3fb, 1.3];
    const [hex = seat ? "2,8" : "2,1"] = on.match(/\d,\d/) ?? [];
    t.sound(name, { by: card, hex });
    if (card === "thunderbolt") lightning(t, seat ? "2,8" : "2,1", hex);
    glow(t, hex, color(light), 700);
    wave(t, hex, color(light), big, 650);
    await t.wait(200);
  },
  async return(t, { seat }) {
    t.sound("perish");
    wave(t, seat ? "2,8" : "2,1", "#ffe9a8", 1.2);
    await t.wait(300);
  },

  async over(t, { winner }) {
    t.sound("over");
    if (winner === null) return t.wait(500);
    const hex = winner ? "2,8" : "2,1";
    for (let i = 0; i < 6; i++) {
      wave(t, hex, SIDE[winner], 1.4 + i * 0.5, 900);
      if (i % 2) t.sound("firework");
      await t.wait(200);
    }
    await t.wait(400);
  },
};

/** A bonus goes from one god to another. */
async function hand(t, from, to, what) {
  if (!from || !to) return;
  t.sound("take", { hex: from.hex });
  from[what] -= 1;
  t.paint(from);
  await fly(t, from.hex, to.hex, what === "armor" ? "#d5e2f5" : "#ffa04a");
  to[what] += 1;
  t.paint(to);
  t.sound("ring", { hex: to.hex });
  await t.wait(180);
}

/** What comes of one deed: all at once, but one thing after another for each of those it befalls. */
async function chains(t, events) {
  const lines = new Map();
  for (const e of events) {
    const key = e.type === "smite" ? e.by : e.type === "base" || e.type === "mend" ? `home ${e.seat}` : (e.god ?? e.hex ?? "rest");
    if (!lines.has(key)) lines.set(key, []);
    lines.get(key).push(e);
  }
  await Promise.all([...lines.values()].map(async (line, i) => {
    await t.wait(i * 45);
    for (const e of line) {
      t.event(e);
      await acts[e.type]?.(t, e, []);
    }
  }));
}

/** Acts out new lines of the record. `before` is called ahead of each deed. */
export async function perform(t, events, before) {
  const list = [...events];
  while (list.length) {
    before();
    const e = list.shift();
    if (!STARTS.has(e.type)) {
      const rest = [e];
      while (list[0] && !STARTS.has(list[0].type)) rest.push(list.shift());
      await chains(t, rest);
      continue;
    }
    t.event(e);
    const after = [];
    while (list[0] && !STARTS.has(list[0].type)) after.push(list.shift());
    if (e.type === "turn") t.casting = null;
    await acts[e.type]?.(t, e, after);
    // A blow brings its own wounds with it.
    if (e.type !== "attack") await chains(t, after);
  }
}
