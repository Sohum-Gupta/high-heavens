// Leads through the guided first game (game/lesson.js): the words over the hand,
// the arrow at what to click next, and the farewell at the end. The table itself
// works as always, with only the choices lit that the lesson is about.
import { AGAIN, NEXT, stepsFor } from "../../game/lesson.js";
import { crest, icon, safe } from "../cards.js";
import { ownerOf, pathOf } from "../choices.js";
import { SIDES, label } from "../words.js";
import { createLesson } from "./solo.js";

const PEOPLE = ["norse", "greek"];
const SPEAKERS = ["odin", "athena"]; // whose picture stands beside the words
const touch = matchMedia("(pointer: coarse)").matches;

/**
 * `ui` is what the page knows, `hud` the page over the table, `spotOf(hex)` where
 * a hex is on the page. `run` holds what the farewell can lead to.
 */
export function createTeacher({ ui, hud, spotOf, say, run }) {
  const arrow = document.createElement("div");
  arrow.id = "arrow";
  arrow.hidden = true;
  arrow.innerHTML = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M13 2h14v24h11L20 50 2 26h11z"/></svg>';
  document.body.append(arrow);

  let told = null; // the lesson as it stood when the table last came to rest
  let hints = 0;
  let of = null; // the table all this belongs to

  const lessonOf = () => ui.state?.view?.lesson ?? null;
  const name = (seat) => safe(ui.state.players[seat]?.name ?? SIDES[seat]);
  // New words must not be hidden at once by a card that happens to lie under the
  // resting mouse: until it moves, the hand does not rise to it.
  const rest = () => matchMedia("(hover: hover)").matches && document.body.classList.add("resting");
  let last = null;
  document.addEventListener("pointermove", ({ clientX: x, clientY: y }) => {
    if (last && Math.hypot(x - last.x, y - last.y) > 3) document.body.classList.remove("resting");
    last = { x, y };
  });
  /** The words follow the table: they change once the last move has been shown. */
  function now() {
    const lesson = lessonOf();
    if (!lesson) return null;
    if (of !== ui.table) [of, told, hints] = [ui.table, null, 0];
    if (told?.at !== lesson.at) {
      if (told && !ui.still) return { lesson: told, step: stepsFor(told.alone)[told.at], past: true };
      hints = 0;
      rest();
    }
    told = lesson;
    return { lesson, step: stepsFor(lesson.alone)[lesson.at] ?? null, past: false };
  }
  const isMine = ({ step }) => step?.seat === ui.state.me;
  /** Whether the table's usual words have to wait while the lesson speaks. */
  function quiet() {
    const here = now();
    if (!here || !ui.state.line.up) return false;
    const { step, past, lesson } = here;
    return past || !isMine(here) || lesson.missed || !(step.goal || step.free);
  }

  const button = (go, words, look = "") => `<button data-do="lesson" data-go="${go}" class="${look}">${words}</button>`;
  /** The box over the hand, or nothing outside of a lesson. */
  function words() {
    const here = now();
    if (!here?.step || !ui.state.line.up || ui.state.view.result) return "";
    const { step, lesson, past } = here;
    const { me, players, online } = ui.state;
    const seat = me ?? 0;
    const mine = isMine(here);
    const text = step.pause ? step.say[seat] : mine ? step.say : step.watch;
    let head = step.pause || mine ? step.title : online ? `${name(step.seat)} is playing` : `The ${step.seat ? "Greeks" : "Norse"}`;
    let more = "";
    let buttons = "";
    if (past) buttons = "";
    else if (step.pause)
      buttons = me === null ? "" : lesson.ready.includes(me) ? `<span>Waiting for ${name(1 - me)}</span>` : button("next", step.button, "main");
    else if (!mine) buttons = online ? "" : button("hurry", "Go on", "plain");
    else if (step.goal) {
      if (lesson.missed) {
        const { base } = ui.state.view.seats[1 - me];
        return box({ step, lesson, head: "Not quite", text: step.failed.replace("#", base), buttons: button("again", "Try again", "main") });
      }
      if (hints) more = `<div class="hint">${step.hints[hints - 1]}</div>`;
      if (hints < step.hints.length) buttons = button("hint", hints ? "Show me how" : "Give me a hint", "plain");
    } else {
      if (step.hint) more = `<div class="hint">${step.hint}</div>`;
      buttons = button("do", "Do it for me", "plain");
    }
    const list = mine && step.todo ? todo(step, past) : "";
    const offer = online && ui.state.rematch;
    if (offer && me !== null && offer.by !== players[me]?.name)
      more += `<div class="hint">${safe(offer.by)} wants to skip the lesson. ${button("skip", "Start the real game", "plain")}</div>`;
    return box({ step, lesson, head, text, list, more, buttons });
  }
  function box({ step, lesson, head, text, list = "", more = "", buttons }) {
    const seat = step.pause ? (ui.state.me ?? 0) : step.seat;
    const part = Math.round((lesson.at / stepsFor(lesson.alone).length) * 100);
    const skip = ui.state.me === null ? "" : `<button data-do="lesson" data-go="skip" class="skip" data-tip="${ui.state.online ? "Skip the lesson and start the real game, if the other player agrees" : "Leave the lesson"}" aria-label="Skip the lesson">${ui.state.online ? "Skip" : "✕"}</button>`;
    return `<div class="teacher ${PEOPLE[seat]}"><img src="art/${SPEAKERS[seat]}.webp" alt="" draggable="false"><div class="speech"><h2>${head}</h2><div class="say">${text}</div>${more}${list}</div>${buttons ? `<div class="go">${buttons}</div>` : ""}${skip}<i class="way" style="--part:${part}%"></i></div>`;
  }
  let answer = {}; // the last click of a step: what the menu calls its choice
  /** The clicks of a step, the done ones ticked off. */
  function todo(step, past) {
    const choice = ui.state.view.decision.choices.find((c) => c.id === step.id);
    // The menu at the hex asks once more, which is a click too.
    if (choice && choice.type !== "discard" && pathOf(choice, ui.state.view).hexes.length) answer = { id: step.id, words: `Click ${label(choice, ui.state.view)[0]}.` };
    if (choice?.type === "discard") answer = { id: step.id, words: "Click Throw away." };
    const list = answer.id === step.id ? [...step.todo, answer.words] : step.todo;
    const chosen = choice && ui.chosen === ownerOf(choice);
    const done = past ? list.length : (chosen && ui.menu) || (choice && ui.toss === choice.id) ? list.length - 1 : chosen && step.todo.length > 1 ? 1 : 0;
    const words = touch ? (text) => text.replace(/^Click/, "Tap") : (text) => text;
    return `<ol>${list.map((text, i) => `<li class="${i < done ? "done" : i === done ? "next" : ""}">${words(text)}</li>`).join("")}</ol>`;
  }

  // --- the arrow ---------------------------------------------------------------
  /** Over something on the page, or `inside` pixels below its upper edge. */
  const topOf = (node, inside = 0) => {
    if (!node?.offsetParent) return null;
    const box = node.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: Math.max(60, box.top) + inside };
  };
  /** Where the next click goes, on the page. */
  function target() {
    const here = now();
    const { view, me } = ui.state;
    if (!here?.step || here.past || !ui.still || view.result) return null;
    const { step } = here;
    if (step.pause) return step.point && me !== null ? spotOf(step.point[me]) : null;
    if (!isMine(here) || step.goal || step.free) return null;
    const [choice] = view.decision.choices;
    if (!choice) return null;
    if (choice.type === "end" || choice.type === "draw") return topOf(hud.querySelector(".end"));
    const owner = ownerOf(choice);
    if (ui.toss === choice.id) return topOf(hud.querySelector(".menu button"));
    if (ui.chosen === owner && choice.type !== "discard") {
      const hex = pathOf(choice, view).hexes[ui.picks.length];
      return hex ? spotOf(hex) : topOf(hud.querySelector(`.menu [data-id="${CSS.escape(choice.id)}"]`));
    }
    return view.gods[owner] ? spotOf(view.gods[owner].hex) : topOf(hud.querySelector(`.hand [data-card="${owner}"]`), 62);
  }
  let following = false;
  function follow() {
    following = Boolean(lessonOf());
    const at = following && !document.querySelector("#front > *") ? target() : null;
    arrow.hidden = !at;
    if (at) arrow.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    if (following) requestAnimationFrame(follow);
  }

  // --- the end -------------------------------------------------------------------
  const KEEP = [
    ["ability", touch ? "Tap any number or sign to read what it means, and hold a button to read about it." : "Point at any number, sign or god to read what it means."],
    ["movement", touch ? "Drag to turn the table, pinch to come closer." : "Drag to turn the table, scroll to come closer. M opens a flat map of the whole war."],
    ["armor", "Undo takes back your last step, as long as no card was drawn."],
    ["health", "All other rules fit on one page: open the menu, then How to play."],
  ];
  /** The last panel of a lesson. */
  function farewell() {
    const { me, online, rematch, players, view } = ui.state;
    const alone = view.lesson.alone;
    const invited = !online && location.hash.length > 1;
    const asked = rematch && rematch.by === players[me]?.name;
    const buttons = me === null ? '<button data-do="leave">Leave</button>'
      : online ? `${asked ? "<p>Waiting for the other player.</p>" : `${rematch ? `<p>${safe(rematch.by)} is ready for the real game${rematch.swap ? ", with the sides swapped" : ""}.</p>` : ""}<button class="main" data-do="rematch" data-swap="${rematch?.swap ? 1 : ""}">Play the real game</button>${rematch ? "" : '<button data-do="rematch" data-swap="1">Swap sides and play</button>'}`}<button data-do="leave">Leave</button>`
      : invited ? '<button class="main" data-do="leave">On to your friend\'s table</button>'
      : `<button class="main" data-do="lesson" data-go="computer">Play the computer</button><button data-do="lesson" data-go="other">Learn as the ${alone ? "Norse" : "Greeks"}</button><button data-do="leave">Back to the start</button>`;
    const side = PEOPLE[alone ?? me ?? 0];
    return `<div class="sheet end lesson ${side}">${crest(side)}<h1>You are ready</h1><p>${online ? "Now you both know how a war is fought and won." : "You know how a war is fought and won."} Four things to remember:</p>
      <ul class="keep">${KEEP.map(([sign, text]) => `<li>${icon(sign)}<span>${text}</span></li>`).join("")}</ul><div class="buttons">${buttons}</div></div>`;
  }

  // --- what its buttons do ----------------------------------------------------------
  const tell = (id) => ui.table.choose(id).catch((error) => say(error.message));
  const presses = {
    next: () => tell(NEXT),
    again: () => tell(AGAIN),
    hurry: () => ui.table.hurry?.(),
    do() {
      const { view, me } = ui.state;
      const { choices } = view.decision;
      const step = now()?.step;
      const choice = choices.find((c) => c.id === step?.id) ?? choices.find((c) => c.type === "end");
      if (choice) run.choose(choice.id);
    },
    hint() {
      hints += 1;
      run.draw();
    },
    skip() {
      if (!ui.state.online) return run.leave();
      const { rematch, players, me } = ui.state;
      ui.table.rematch({ swap: Boolean(rematch?.swap) }).catch((error) => say(error.message));
      if (rematch?.by !== players[1 - me]?.name) say(`Asked ${ui.state.players[1 - me].name} to skip the lesson too.`);
    },
    computer: () => run.leave("computer"),
    other() {
      const me = 1 - ui.state.me;
      run.leave("lesson", me);
    },
  };

  return {
    on: () => Boolean(lessonOf()),
    words,
    quiet,
    farewell,
    press: ({ go }) => presses[go]?.(),
    /** Begins the arrow's way; called whenever the page is drawn. */
    draw: () => following || follow(),
    /** A lesson for one person, ready to sit down at. */
    table: (me = 0, name = "") =>
      createLesson({
        me,
        name,
        // For ten seconds at most: a page nobody looks at stands still.
        async settled() {
          for (let i = 0; i < 100 && !ui.still; i++) await new Promise((done) => setTimeout(done, 100));
        },
      }),
  };
}
