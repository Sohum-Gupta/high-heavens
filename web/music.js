// The music: seven tunes in web/music/, written for this game by
// tools/sounds/music.py. One after the other, with silence in between, for as long
// as somebody plays. Each is fetched only when its turn comes, after everything
// that the game needs more.
import { keep, keptLevel, onWake, soundOn } from "./sound.js";

const KEY = "high-heavens-music-level";
/** How loud the music is to begin with, from 0 to 1. */
export const MUSIC = 0.5;
/** The heavens, the north and the south take turns. */
export const ROUND = ["threshold", "embers", "olives", "aurora", "longships", "epitaph"];
/** When a home is close to its end. */
export const DARK = "twilight";
/** Seconds of quiet between two tunes. */
const REST = [9, 20];

let level = keptLevel(KEY, MUSIC);
let audio = null; // what sound.js plays through
let volume = null;
let now = null; // the tune that plays: { name, buffer, source, gain, from, begun }
let timer = null;
let at = 0; // how far in the round
let since = 2; // how many tunes ago it was the dark one
let mood = "calm"; // or "dark", when a home is about to fall
let wanted = 0; // counts what was asked for, so that a late answer is not taken
const files = new Map(); // tune -> its bytes, once they are here

const plays = () => Boolean(audio) && soundOn() && level > 0 && !document.hidden;
const loudOf = (n) => 1.9 * n ** 1.7;

onWake((speakers) => {
  if (!audio) {
    audio = speakers;
    volume = audio.context.createGain();
    volume.gain.value = loudOf(level);
    volume.connect(audio.room);
  }
  go();
});
document.addEventListener("visibilitychange", () => (document.hidden ? pause() : go()));

/** The tune that comes next. The dark one comes at once, and then every third time. */
function choose() {
  if (mood === "dark" && since >= 2) {
    since = 0;
    return DARK;
  }
  since += 1;
  return ROUND[at++ % ROUND.length];
}
async function bytesOf(name) {
  if (!files.has(name)) {
    const answer = await fetch(new URL(`./music/${name}.mp3`, import.meta.url), { priority: "low" });
    if (!answer.ok) throw new Error(`No tune ${name}`);
    files.set(name, await answer.arrayBuffer());
  }
  return files.get(name).slice(0); // decoding uses it up
}
/** At 32 kHz, as they were made: a tune takes less room in memory so. */
function decode(bytes) {
  const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
  return new Promise((yes, no) => new Offline(2, 1, 32000).decodeAudioData(bytes, yes, no)?.catch?.(no));
}

/** Goes on where it stopped, or begins the next tune. */
function go() {
  if (!plays() || timer || now?.source) return;
  if (now) return play();
  next();
}
async function next() {
  const mine = ++wanted;
  const name = choose();
  timer = "loading";
  let buffer = null;
  try {
    await audio.loaded;
    buffer = await decode(await bytesOf(name));
  } catch {
    // No tune this time: another try later.
  }
  if (mine !== wanted) return;
  timer = null;
  if (!buffer) return rest(60);
  now = { name, buffer, source: null, gain: null, from: 0, begun: 0 };
  if (plays()) play();
}
function play() {
  const { context } = audio;
  const tune = now;
  const t = context.currentTime;
  tune.source = context.createBufferSource();
  tune.source.buffer = tune.buffer;
  tune.gain = context.createGain();
  tune.gain.gain.setValueAtTime(tune.from ? 0 : 1, t);
  tune.gain.gain.linearRampToValueAtTime(1, t + 1.5);
  tune.source.connect(tune.gain).connect(volume);
  tune.begun = t;
  tune.source.start(t, tune.from);
  const { source } = tune;
  source.onended = () => {
    if (now !== tune || tune.source !== source) return;
    now = null;
    rest();
  };
}
/** Silence, and then the next one. */
function rest(seconds = REST[0] + Math.random() * (REST[1] - REST[0])) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    go();
  }, seconds * 1000);
}
/** Fades within `seconds`. The tune remembers where it was. */
function pause(seconds = 0.5) {
  if (!now?.source) return;
  const { source, gain } = now;
  const t = audio.context.currentTime;
  now.from = Math.min(now.buffer.duration - 0.1, now.from + t - now.begun);
  now.source = null;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setTargetAtTime(0, t, seconds / 4);
  source.stop(t + seconds);
}
/** Ends this tune and rests for so long. */
function change(fade, seconds) {
  wanted += 1;
  pause(fade);
  now = null;
  rest(seconds);
}

/** What happens at the table: "calm", "dark" when a home is about to fall, or "over". */
export function musicFor(next) {
  if (next === mood) return;
  const before = mood;
  mood = next;
  if (next === "dark") since = 2;
  if (next === "calm" && before === "over") since = 2;
  // Before anybody touched the page there is nothing to change.
  if (!audio) return;
  if (next === "dark") change(5, 5.5);
  // The last fanfare, and after a while the first tune again.
  if (next === "over") {
    at = 0;
    change(2.5, 10);
  }
  if (next === "calm" && before === "dark" && now?.name === DARK) change(4, 6);
}
/** The mood of a view of the game (see app.js), or of the start page. */
export const moodOf = (view) =>
  !view ? "calm" : view.result ? "over" : view.seats.some((s) => s.base < 10) ? "dark" : "calm";

/** What is on now, for the tests. */
export const playing = () => (now?.source ? now.name : null);
export const musicLevel = () => level;
export function setMusicLevel(n) {
  level = n;
  keep(KEY, String(n));
  volume?.gain.setTargetAtTime(loudOf(n), audio.context.currentTime, 0.05);
  refresh();
}
/** After the sound was turned on or off. */
export const refresh = () => (plays() ? go() : pause(0.3));
