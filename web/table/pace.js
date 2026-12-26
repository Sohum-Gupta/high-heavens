// How finely the table is drawn. A strong computer gets everything; one that
// cannot keep up gets a little less at a time, until the picture runs smoothly.

/**
 * From the finest down. `dots` is how many dots of the picture there are at most
 * for each dot of the page, `samples` smooths the edges, `shadow` is how wide the
 * picture of the shadows is. The first steps can hardly be seen.
 */
export const LEVELS = [
  { dots: 2, samples: 4, shadow: 4096, glow: true },
  { dots: 1.5, samples: 4, shadow: 2048, glow: true },
  { dots: 1.25, samples: 2, shadow: 2048, glow: true },
  { dots: 1, samples: 2, shadow: 1024, glow: true },
  { dots: 0.8, samples: 0, shadow: 1024, glow: false },
  { dots: 0.6, samples: 0, shadow: 1024, glow: false },
];

/** What "simple" in the menu stands for, however fast the computer is. */
export const SIMPLE = { dots: 1, samples: 2, shadow: 1024, glow: false };

/** Graphics built into a small processor, phones, and computers without any. */
const WEAK = /intel|\buhd\b|iris|mali|adreno|powervr|videocore|swiftshader|llvmpipe|softpipe|basic render|radeon(\(tm\))? (vega \d+ )?graphics/i;
export const isWeak = (graphics) => WEAK.test(graphics) && !/\barc\b/i.test(graphics);

const PICTURES = 40; // looked at together,
const ENOUGH = [6, 2500]; // or fewer, when these many took this many milliseconds
const SETTLE = 15; // not counted after a change
const SLOW = 21; // milliseconds for one picture; 60 a second are 16.7
const CRAWL = 45;
const SMOOTH = 12; // this many good looks in a row, and a finer picture gets one try
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

/**
 * Watches how fast pictures come and calls `change(level)` when they are slow
 * twice in a row, or crawl. Later it tries the next finer picture once, as it may
 * have been slow for another reason. `best` is the finest it may try.
 *
 * Some browsers only show 30 a second, to save power. There a plainer picture
 * does not help, so the fine one comes back and stays.
 */
export function createPace({ level = 0, best = level, last = LEVELS.length - 1, change }) {
  const first = level;
  let before = 0; // how slow it was at first
  let given = false;
  let tried = false;
  let trying = false;
  let [slow, good] = [0, 0];
  let skip = SETTLE;
  let times = [];
  let then = null;
  const to = (next) => {
    level = next;
    skip = SETTLE;
    slow = good = 0;
    change(level);
  };
  return {
    get level() {
      return level;
    },
    /**
     * To be called for every picture the browser offers. While something else keeps
     * the computer busy, such as loading, only crawling counts.
     */
    picture(now, busy = false) {
      const each = now - (then ?? now);
      then = now;
      if (given || !each) return;
      // After a pause, such as a hidden page, the count starts again.
      if (each > 2000) {
        times = [];
        skip = SETTLE;
        return;
      }
      // A very slow computer cannot wait for that many.
      if (skip > 0) return void (skip -= each > 100 ? 5 : 1);
      times.push(each);
      const long = times.length >= ENOUGH[0] && times.reduce((a, b) => a + b) > ENOUGH[1];
      if (times.length < PICTURES && !long) return;
      // The middle one, as a single long wait says nothing about the graphics.
      const usual = middle(times);
      times = [];
      if (usual <= SLOW) {
        slow = 0;
        if (busy || level <= best || tried || ++good < SMOOTH) return;
        tried = trying = true;
        return to(level - 1);
      }
      good = 0;
      if (usual <= CRAWL && (busy || ++slow < 2)) return;
      if (trying) {
        trying = false;
        return to(level + 1);
      }
      before ||= usual;
      if (level - first >= 2 && before < 36 && usual > before * 0.92) {
        given = true;
        return to(first);
      }
      if (level < last) to(Math.min(last, level + (usual > CRAWL ? 2 : 1)));
    },
  };
}

const KEY = "high-heavens-pace";
const LONG = 14 * 24 * 3600 * 1000;
/** The level that ran smoothly here the last time, for the same graphics and about the same window. */
export function remembered(graphics, dots) {
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    const same = old.graphics === graphics && dots > old.dots * 0.7 && Date.now() - old.at < LONG;
    return same && LEVELS[old.level] ? old.level : null;
  } catch {
    return null;
  }
}
export function remember(graphics, dots, level) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ graphics, dots, level, at: Date.now() }));
  } catch {
    // Then it is found out again.
  }
}
