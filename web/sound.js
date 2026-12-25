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
  move: () => noise(0.32, 0.2, { from: 500, to: 1500, attack: 0.06 }),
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
  over: () => [98, 123, 147, 196].forEach((f, i) => horn(f, 3, 0.17, i * 0.16)),
};

export function sound(name) {
  if (!on || !context || document.hidden) return;
  SOUNDS[name]?.();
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
