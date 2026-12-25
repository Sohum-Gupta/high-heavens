// Every sound is made here, from noise and simple tones, so there is nothing to
// download.
const KEY = "high-heavens-sound";
let on = true;
try {
  on = localStorage.getItem(KEY) !== "off";
} catch {
  // Then it is on.
}
let context = null;
let out = null;
let hall = null;
let hiss = null;

function wake() {
  if (!context) {
    context = new AudioContext();
    out = context.createDynamicsCompressor();
    const loud = context.createGain();
    loud.gain.value = 0.55;
    out.connect(loud).connect(context.destination);
    const rate = context.sampleRate;
    hiss = context.createBuffer(1, rate * 2, rate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // A big open space, for things to ring in.
    const echo = context.createBuffer(2, rate * 2.6, rate);
    for (const channel of [0, 1]) {
      const wet = echo.getChannelData(channel);
      for (let i = 0; i < wet.length; i++)
        wet[i] = (Math.random() * 2 - 1) * (1 - i / wet.length) ** 3.2;
    }
    hall = context.createConvolver();
    hall.buffer = echo;
    const wetness = context.createGain();
    wetness.gain.value = 0.34;
    hall.connect(wetness).connect(out);
  }
  if (context.state === "suspended") context.resume();
}
addEventListener("pointerdown", () => on && wake(), { capture: true });

/** A volume that rises at once and dies away. */
function fade(at, seconds, loud, attack = 0.004) {
  const gain = context.createGain();
  const t = context.currentTime + at;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(loud, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + seconds);
  gain.connect(out);
  gain.connect(hall);
  return gain;
}
function noise(seconds, loud, { at = 0, from = 2000, to = from, type = "bandpass", q = 0.8, attack } = {}) {
  const source = context.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = context.createBiquadFilter();
  const t = context.currentTime + at;
  Object.assign(filter, { type });
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + seconds);
  source.connect(filter).connect(fade(at, seconds, loud, attack));
  source.start(t, Math.random());
  source.stop(t + seconds + 0.1);
}
function tone(hertz, seconds, loud, { at = 0, to = hertz, type = "sine", attack } = {}) {
  const source = context.createOscillator();
  const t = context.currentTime + at;
  source.type = type;
  source.frequency.setValueAtTime(hertz, t);
  source.frequency.exponentialRampToValueAtTime(to, t + seconds);
  source.connect(fade(at, seconds, loud, attack));
  source.start(t);
  source.stop(t + seconds + 0.1);
}
/** Struck bronze: a few tones that do not quite fit. */
const bell = (hertz, seconds, loud, at = 0) =>
  [1, 2.01, 2.76, 5.4].forEach((n, i) => tone(hertz * n, seconds / (1 + i * 0.7), loud / (1 + i * 1.6), { at }));
const horn = (hertz, seconds, loud, at = 0) => {
  for (const n of [1, 1.004, 2, 3]) tone(hertz * n, seconds, loud / (n + 0.4), { at, type: n < 2 ? "sawtooth" : "sine", attack: 0.12 });
};

const SOUNDS = {
  tap: () => noise(0.05, 0.25, { from: 3200 }),
  card: () => noise(0.13, 0.22, { from: 1400, to: 4200 }),
  step: () => noise(0.32, 0.2, { from: 500, to: 1500, attack: 0.06 }),
  land: () => (tone(120, 0.18, 0.5, { to: 55 }), noise(0.09, 0.3, { from: 900 })),
  swing: () => noise(0.22, 0.32, { from: 700, to: 3400, attack: 0.08 }),
  hit: () => (tone(170, 0.2, 0.7, { to: 45 }), noise(0.13, 0.6, { from: 2600, to: 500 }), bell(520, 0.35, 0.09)),
  shoot: () => noise(0.4, 0.35, { from: 3600, to: 700, attack: 0.02 }),
  bolt: () => (noise(0.12, 0.9, { from: 5200, to: 1800, q: 0.3 }), noise(1.7, 0.75, { from: 380, to: 60, type: "lowpass", at: 0.04 })),
  block: () => bell(880, 0.6, 0.25),
  invoke: () => (horn(110, 1.1, 0.22), horn(165, 1, 0.14, 0.08), noise(1, 0.13, { from: 700, to: 5200, attack: 0.4 })),
  fall: () => (tone(95, 0.5, 0.8, { to: 32, at: 0.28 }), noise(0.35, 0.5, { from: 700, to: 140, at: 0.28 }), horn(82, 0.9, 0.1)),
  perish: () => [880, 1174, 1568].forEach((f, i) => tone(f, 0.9, 0.09, { at: i * 0.07, to: f * 1.4 })),
  crash: () => (noise(0.7, 0.75, { from: 1500, to: 120, type: "lowpass" }), tone(80, 0.5, 0.7, { to: 30 })),
  quake: () => (noise(1.8, 1, { from: 160, to: 45, type: "lowpass", attack: 0.2 }), tone(42, 1.6, 0.8, { to: 26, attack: 0.2 })),
  heal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.8, 0.12, { at: i * 0.075 })),
  magic: () => [392, 587, 880].forEach((f, i) => tone(f, 0.9, 0.1, { at: i * 0.05, to: f * 1.02, type: "triangle", attack: 0.05 })),
  power: () => (horn(98, 1.3, 0.24), horn(147, 1.2, 0.16, 0.12), horn(196, 1.1, 0.1, 0.24)),
  poison: () => [0, 0.09, 0.2].forEach((at, i) => tone(230 + i * 70, 0.16, 0.22, { at, to: 480 + i * 90 })),
  trap: () => (bell(300, 0.5, 0.3), noise(0.07, 0.5, { from: 3800 }), noise(0.07, 0.4, { from: 2500, at: 0.07 })),
  take: () => (bell(1180, 0.5, 0.16), bell(1570, 0.5, 0.12, 0.08)),
  turn: () => (bell(196, 1.8, 0.3), bell(294, 1.6, 0.12, 0.05)),
  down: () => SOUNDS.crash(),
  base: () => SOUNDS.crash(),
  strike: () => SOUNDS.hit(),
  move: () => SOUNDS.step(),
  stomp: () => (tone(82, 0.3, 0.8, { to: 34 }), noise(0.2, 0.4, { from: 600, to: 140 })),
  dash: () => noise(0.32, 0.4, { from: 900, to: 5200, attack: 0.05, q: 1.6 }),
  shimmer: () => [1318, 1760, 2093, 2637].forEach((f, i) => tone(f, 0.7, 0.05, { at: i * 0.05 })),
  zap: () => (noise(0.16, 0.7, { from: 6200, to: 1500, q: 0.4 }), tone(1700, 0.14, 0.12, { to: 120, type: "sawtooth" })),
  shadow: () => (tone(120, 0.7, 0.3, { to: 46, type: "triangle", attack: 0.12 }), noise(0.7, 0.3, { from: 260, to: 700, type: "lowpass", attack: 0.25 })),
  ghost: () => [0, 0.06].forEach((at, i) => tone(420 + i * 13, 0.95, 0.1, { at, to: 640 + i * 30, type: "triangle", attack: 0.3 })),
  wave: () => (noise(0.9, 0.55, { from: 320, to: 1300, type: "lowpass", attack: 0.35 }), noise(0.6, 0.16, { from: 2400, to: 4800, attack: 0.3, at: 0.15 })),
  splash: () => (noise(0.75, 0.6, { from: 2800, to: 420, attack: 0.01 }), noise(0.4, 0.4, { from: 500, to: 130, type: "lowpass" })),
  flame: () => (noise(0.55, 0.5, { from: 340, to: 1100, attack: 0.06 }), noise(0.35, 0.2, { from: 3000, to: 1200, at: 0.05 })),
  fire: () => (noise(1.3, 0.55, { from: 260, to: 900, type: "lowpass", attack: 0.2 }), noise(1, 0.16, { from: 2200, to: 3600, attack: 0.25 })),
  wind: () => noise(1, 0.4, { from: 420, to: 1500, attack: 0.35, q: 2.4 }),
  slash: () => (noise(0.15, 0.45, { from: 2200, to: 6400, attack: 0.03, q: 1.4 }), bell(2100, 0.3, 0.05, 0.03)),
  thrust: () => noise(0.13, 0.5, { from: 1500, to: 5200, attack: 0.02, q: 1.8 }),
  smash: () => (tone(110, 0.38, 1, { to: 30 }), noise(0.28, 0.7, { from: 1500, to: 150 }), bell(260, 0.6, 0.16)),
  punch: () => (tone(150, 0.12, 0.7, { to: 60 }), noise(0.06, 0.5, { from: 1200 })),
  reap: () => (noise(0.42, 0.55, { from: 500, to: 4200, attack: 0.16, q: 1.4 }), bell(700, 0.9, 0.12, 0.16)),
  claw: () => [0, 0.035, 0.07].forEach((at) => noise(0.16, 0.3, { from: 3800, to: 1100, at, q: 2.2 })),
  arrow: () => (tone(210, 0.12, 0.3, { to: 120, type: "triangle" }), noise(0.35, 0.32, { from: 5200, to: 1800, attack: 0.01, q: 2 })),
  spear: () => noise(0.42, 0.42, { from: 1400, to: 3400, attack: 0.07, q: 1.5 }),
  throw: () => [0, 0.09, 0.18, 0.27].forEach((at) => noise(0.08, 0.36, { from: 700, to: 1600, at, attack: 0.03 })),
  charge: () => (tone(160, 0.42, 0.2, { to: 900, type: "sawtooth", attack: 0.3 }), noise(0.42, 0.25, { from: 900, to: 5600, attack: 0.36 })),
  boom: () => (tone(70, 0.7, 0.9, { to: 26 }), noise(0.8, 0.7, { from: 900, to: 90, type: "lowpass" })),
  crush: () => (noise(0.32, 0.75, { from: 1900, to: 260, q: 0.5 }), [0, 0.05, 0.11, 0.16].forEach((at) => noise(0.05, 0.4, { from: 1400 + at * 9000, at }))),
  ring: () => bell(1240 + Math.random() * 160, 0.22, 0.07),
  clang: () => (bell(640, 0.9, 0.3), noise(0.05, 0.4, { from: 4200 })),
  forge: () => (bell(980, 0.7, 0.32), noise(0.06, 0.55, { from: 5000 }), tone(150, 0.12, 0.4, { to: 70 })),
  snap: () => (noise(0.05, 0.8, { from: 3400, q: 0.6 }), bell(420, 0.35, 0.22)),
  chain: () => [0, 0.05, 0.1, 0.16, 0.21, 0.27].forEach((at, i) => bell(1500 + ((i * 370) % 900), 0.12, 0.1, at)),
  ice: () => ([0, 0.04, 0.09, 0.15, 0.22].forEach((at, i) => bell(2300 + ((i * 530) % 1700), 0.35, 0.07, at)), noise(0.5, 0.35, { from: 6200, to: 2600, attack: 0.05 })),
  rise: () => [262, 330, 392, 523].forEach((f, i) => tone(f, 1, 0.11, { at: i * 0.09, type: "triangle", attack: 0.06 })),
  laugh: () => [0, 0.11, 0.2, 0.28].forEach((at, i) => tone(520 - i * 45, 0.1, 0.13, { at, to: 400 - i * 40, type: "square" })),
  growl: () => (tone(74, 0.7, 0.4, { to: 52, type: "sawtooth", attack: 0.15 }), noise(0.6, 0.35, { from: 200, to: 420, type: "lowpass", attack: 0.2 })),
  gulp: () => (tone(210, 0.16, 0.6, { to: 62 }), tone(90, 0.3, 0.6, { at: 0.12, to: 40 })),
  valkyrie: () => (horn(147, 0.5, 0.2), horn(196, 0.35, 0.2, 0.32), horn(247, 1.2, 0.2, 0.5), horn(294, 1.1, 0.14, 0.52), noise(1.5, 0.22, { from: 500, to: 2400, attack: 0.5 })),
  berserk: () => (tone(98, 1, 0.4, { to: 70, type: "sawtooth", attack: 0.08 }), [0, 0.22, 0.44].forEach((at) => tone(60, 0.18, 0.9, { at, to: 34 })), noise(0.8, 0.4, { from: 350, to: 900, attack: 0.1 })),
  gjallerhorn: () => (horn(110, 1.5, 0.34), horn(165, 1.3, 0.24, 0.18), horn(220, 1.2, 0.16, 0.4)),
  pipes: () => [784, 880, 988, 1175, 988, 880].forEach((f, i) => tone(f, 0.24, 0.13, { at: i * 0.11, to: f * 1.01, type: "triangle", attack: 0.03 })),
  firework: () => (noise(0.5, 0.3, { from: 2600, to: 300 }), tone(130, 0.2, 0.3, { to: 50 })),
  over: () => [98, 123, 147, 196].forEach((f, i) => horn(f, 3, 0.17, i * 0.16)),
};

/** `by` is the god or card whose sound it is, `key` a kind of it, `at` the place, `n` how hard. */
export function sound(name, { key } = {}) {
  if (!on || !context || document.hidden) return;
  (SOUNDS[key] ?? SOUNDS[name])?.();
}
export const soundOn = () => on;
export function setSound(next) {
  on = next;
  if (on) wake();
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // It holds until the page closes.
  }
}
