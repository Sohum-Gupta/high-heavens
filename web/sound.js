// The game's sounds: recordings in web/sounds/, made by tools/sounds/. One call
// for everything: sound(name, { by, key, at, n }).
//
//   by    the god or card whose moment it is
//   key   a kind of it, such as "slash" for a swing
//   at    where it is on the table, for left and right
//   side  the same for a flat map, from -1 to 1
//   n     how much damage, for how hard
//   away  it is heard also while the page is out of sight
//
// sounds/find.js says which recording that is. The music (music.js) goes through
// the same speakers, and makes way for what is loud.
import { find } from "./sounds/find.js";
import { SOUNDS } from "./sounds/list.js";

const KEY = "high-heavens-sound";
const LEVEL = "high-heavens-sound-level";
/** How loud the effects are to begin with, from 0 to 1. */
export const USUAL = 0.7;
/** How deep a god's voice is. */
const VOICE = {
  kronos: 0.8, heracles: 0.86, vidar: 0.84, magni: 0.9, thor: 0.92, hades: 0.88, hephaestus: 0.9, odin: 0.92, zeus: 0.9, poseidon: 0.94, heimdallr: 0.95,
  loki: 1.1, hermes: 1.12, apollo: 1.06, baldr: 1.05, freyr: 1.03, hodr: 1.04, hel: 0.92, idunn: 1.07, artemis: 1.04,
};
/** At most this many at once; the oldest makes room. */
const MOST = 22;
/** The same sound again this soon is one sound, in seconds. */
const APART = 0.03;

/** What was kept from another day, or null. */
export function kept(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function keep(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It holds until the page closes.
  }
}
/** A kept level from 0 to 1. */
export function keptLevel(key, usual) {
  const n = kept(key) === null ? NaN : Number(kept(key));
  return n >= 0 && n <= 1 ? n : usual;
}

let on = kept(KEY) !== "off"; // music and effects together
let level = keptLevel(LEVEL, USUAL);
let context = null;
let out = null;
let volume = null; // of the effects
let room = null; // where the music comes in; it turns down for a moment when something is loud
let loaded = null;
const wakers = new Set();
let hall = null;
let camera = null;
const buffers = new Map(); // file -> what it sounds like, once it is here
const last = new Map(); // sound -> when it was played, and which take of it
let playing = [];

function wake() {
  if (!context) {
    // Sounds of a game may mix with the music somebody already listens to.
    if (navigator.audioSession) navigator.audioSession.type = "ambient";
    context = new (window.AudioContext ?? window.webkitAudioContext)();
    // Nothing gets past this one, however much happens at once.
    const guard = context.createDynamicsCompressor();
    guard.threshold.value = -4;
    guard.knee.value = 3;
    guard.ratio.value = 20;
    guard.attack.value = 0.002;
    guard.release.value = 0.15;
    // A compressor also makes everything louder; this takes that back.
    const trim = context.createGain();
    trim.gain.value = 0.78;
    guard.connect(trim).connect(context.destination);
    volume = context.createGain();
    volume.gain.value = loudOf(level);
    volume.connect(guard);
    room = context.createGain();
    room.connect(guard);
    out = context.createDynamicsCompressor();
    out.threshold.value = -16;
    out.ratio.value = 5;
    out.attack.value = 0.004;
    out.release.value = 0.22;
    out.connect(volume);
    hall = context.createConvolver();
    hall.buffer = temple();
    hall.connect(out);
    loaded = load();
  }
  // Safari says "interrupted" after a phone call or another app.
  if (context.state !== "running") context.resume().catch(() => {});
  for (const call of wakers) call({ context, room, loaded });
}
/** What a level means: twice as far feels twice as loud. */
const loudOf = (n) => 0.9 * (n / USUAL) ** 1.7;
/** Calls back whenever somebody touches the page, once sound is allowed. */
export const onWake = (call) => wakers.add(call);
for (const type of ["pointerdown", "pointerup", "keydown"])
  addEventListener(type, () => on && wake(), { capture: true, passive: true });

/** The echo of a big stone hall. */
function temple() {
  const rate = context.sampleRate;
  const long = Math.floor(rate * 2);
  const echo = context.createBuffer(2, long, rate);
  for (const channel of [0, 1]) {
    const data = echo.getChannelData(channel);
    let soft = 0;
    for (let i = 0; i < long; i++) {
      const t = i / long;
      // The longer it echoes, the duller it gets.
      soft += (Math.random() * 2 - 1 - soft) * (0.55 - 0.45 * t);
      data[i] = i < rate * 0.012 ? 0 : soft * Math.exp(-6.5 * t);
    }
  }
  return echo;
}

/** Fetches every recording, a few at a time, the everyday ones first. Resolves when all are here. */
function load() {
  const files = Object.entries(SOUNDS).flatMap(([name, { takes = 1 }]) =>
    Array.from({ length: takes }, (_, i) => `${name}.${i + 1}`),
  );
  const next = async () => {
    for (let file = files.shift(); file; file = files.shift()) {
      try {
        const answer = await fetch(new URL(`./sounds/${file}.mp3`, import.meta.url));
        if (!answer.ok) continue;
        // Safari of old knows only the callbacks.
        const bytes = await answer.arrayBuffer();
        const buffer = await new Promise((yes, no) => context.decodeAudioData(bytes, yes, no)?.catch?.(no));
        buffers.set(file, { buffer, start: startOf(buffer) });
      } catch {
        // The game goes on without this one.
      }
    }
  };
  return Promise.all(Array.from({ length: 5 }, next));
}
/** Where the sound begins: MP3 puts a little silence in front. */
function startOf(buffer) {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, buffer.sampleRate * 0.1);
  for (let i = 0; i < end; i++) if (Math.abs(data[i]) > 0.006) return Math.max(0, i / buffer.sampleRate - 0.001);
  return 0;
}

export function sound(name, more = {}) {
  if (!on || !level || !context || context.state !== "running" || (document.hidden && !more.away)) return;
  const found = find(name, more);
  if (!found) return;
  const now = context.currentTime;
  const before = last.get(found);
  if (before && now - before.at < APART) return;
  const { takes = 1, loud = 1, room: echo = 0.2, bend = 0.035 } = SOUNDS[found];
  // Never the same take twice in a row.
  let take = Math.floor(Math.random() * takes);
  if (takes > 1 && take === before?.take) take = (take + 1) % takes;
  last.set(found, { at: now, take });
  const recording = buffers.get(`${found}.${take + 1}`);
  if (!recording) return;

  const source = context.createBufferSource();
  source.buffer = recording.buffer;
  const voice = /^(hurt|fall)/.test(found) ? (VOICE[more.by] ?? 1) : 1;
  const hard = more.n ? Math.min(1.3, 0.72 + more.n * 0.09) : 1;
  source.playbackRate.value = voice * (1 + (Math.random() * 2 - 1) * bend) * (more.n > 5 ? 0.94 : 1);
  const gain = context.createGain();
  gain.gain.value = loud * hard;
  source.connect(gain);
  let end = gain;
  if (context.createStereoPanner) {
    end = context.createStereoPanner();
    end.pan.value = more.side ?? sideOf(more.at);
    gain.connect(end);
  }
  end.connect(out);
  const wet = context.createGain();
  wet.gain.value = echo;
  end.connect(wet).connect(hall);
  source.start(now, recording.start);
  if (loud * hard > 0.72) hush(now, recording.buffer.duration, found === "over" ? 0.12 : 0.5);

  const one = { source, gain };
  playing.push(one);
  source.onended = () => {
    playing = playing.filter((p) => p !== one);
    end.disconnect();
    wet.disconnect();
  };
  if (playing.length > MOST) {
    const old = playing.shift();
    old.gain.gain.setTargetAtTime(0, now, 0.03);
    old.source.stop(now + 0.15);
  }
}
let hushed = 0;
/** The music steps back while something loud happens. */
function hush(now, seconds, to) {
  const until = now + Math.min(4.5, seconds * 0.6);
  if (until < hushed) return;
  hushed = until;
  room.gain.cancelScheduledValues(now);
  room.gain.setTargetAtTime(to, now, 0.06);
  room.gain.setTargetAtTime(1, until, 0.7);
}
/** Left or right, as the player sees the table now. */
function sideOf(at) {
  if (!at || !camera) return 0;
  const x = at.clone().project(camera).x;
  return Number.isFinite(x) ? Math.max(-0.75, Math.min(0.75, x * 0.7)) : 0;
}

/** Whose eyes tell left from right. */
export const hearFrom = (eyes) => (camera = eyes);
/** Whether anything may be heard at all. */
export const soundOn = () => on;
export function setSound(next) {
  on = next;
  keep(KEY, on ? "on" : "off");
  if (!on) for (const { gain } of playing) gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
  else wake();
}
/** How loud the effects are, from 0 to 1. */
export const soundLevel = () => level;
export function setSoundLevel(next) {
  level = next;
  keep(LEVEL, String(next));
  volume?.gain.setTargetAtTime(loudOf(next), context.currentTime, 0.03);
}
