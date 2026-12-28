// The way in: a new game on this device or online, a game that was left, or a
// friend's invitation.
import { crest, safe, sign } from "./cards.js";
import { GUIDE } from "./guide.js";
import { keep, openGame, recall } from "./keep.js";
import { connectTo, createLocal, invitationIn, localGames, savedGames } from "./net.js";

const NAME = "high-heavens-name";
const remembered = () => {
  try {
    return localStorage.getItem(NAME) ?? "";
  } catch {
    return "";
  }
};
function remember(name) {
  try {
    localStorage.setItem(NAME, name);
  } catch {
    // Then it has to be typed again.
  }
}

/** What was chosen on each page the last time. */
const PICKED = "high-heavens-picked";
const picked = (page) => recall(PICKED, {})[page] ?? {};
const keepPicked = (page, choices) => keep(PICKED, { ...recall(PICKED, {}), [page]: choices });

const choice = (field, options, picked) =>
  `<fieldset><legend>${field.words}</legend><div class="pick ${field.look ?? ""}">${options
    .map(([value, words]) => `<label><input type="radio" name="${field.name}" value="${value}"${value === picked ? " checked" : ""}><span>${words}</span></label>`)
    .join("")}</div></fieldset>`;
const nameField = (words = "Your name") =>
  `<label class="name">${words}<input name="name" maxlength="20" required autocomplete="off" value="${safe(remembered())}"></label>`;
const SIDE = ({ side = "random" }) => choice(
  { name: "side", words: "You lead", look: "banners" },
  [["norse", `${crest("norse")}<b>The Norse</b>`], ["random", "<i>?</i><b>Either</b>"], ["greek", `${crest("greek")}<b>The Greeks</b>`]],
  side,
);
const FIRST = (me, other, { first = "random" }) => choice({ name: "first", words: "First turn" }, [["random", "Random"], [me, "Me"], [other, "Them"]], first);
/** Says that a new game takes the place of one that is not over. */
const replaces = (kind) => {
  const old = localGames().find((game) => game.kind === kind);
  return old ? `<p class="hint">You have an unfinished game here, in turn ${old.turn}. A new one takes its place.</p>` : "";
};

export function openDoor({ root, say, sit, settled, beat, learn, at = [] }) {
  const client = connectTo();
  let hosted = false;
  let gone = false;
  let asking = null; // stops a "That is me" that is still waiting

  const TITLE = `<h1 class="title" aria-label="High Heavens"><img src="art/ui/high.webp" alt=""><img src="art/ui/heavens.webp" alt=""></h1>`;
  /** A page of the way in. Without a heading it is the start, with the big title. */
  function page(html, submit, head) {
    root.dataset.html = "";
    root.innerHTML = head
      ? `<form id="door" class="sheet setup"><h1>${head}</h1>${html}</form>`
      : `<form id="door" class="door">${TITLE}${html}</form>`;
    const form = root.firstChild;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = event.submitter;
      if (button) button.disabled = true;
      const { name, ...rest } = Object.fromEntries(new FormData(form));
      if (name) remember(name.trim());
      try {
        await submit?.({ name: name?.trim(), ...rest });
      } catch (error) {
        say(error.message);
      }
      if (button) button.disabled = false;
    });
    form.addEventListener("click", (event) => {
      const go = event.target.closest("[data-go]");
      if (!go) return;
      asking?.abort();
      Promise.resolve(ways[go.dataset.go](go.dataset)).catch((error) => say(error.message));
    });
  }
  function enter(table) {
    gone = true;
    root.innerHTML = "";
    sit(table);
  }
  const back = `<button type="button" data-go="start">Back</button>`;

  const ways = {
    start() {
      const mine = hosted ? client.myTables().filter((t) => !t.over) : [];
      const way = (go, picture, words, more, extra = "") =>
        `<button type="button" data-go="${go}" ${extra}>${sign(picture)}<span><b>${words}</b>${more ? `<small>${more}</small>` : ""}</span></button>`;
      const going = [
        ...localGames().map(({ kind, names, turn }) =>
          way("resume", "resume", kind === "computer" ? `Go on against the computer, turn ${turn}` : `Go on: ${names.map(safe).join(" and ")}, turn ${turn}`, "", `class="main" data-kind="${kind}"`)),
        ...mine.slice(0, 2).map((t) => way("open", "resume", t.friend ? `Back to your game with ${safe(t.friend)}` : "Back to your online table", "", `class="main" data-id="${t.id}"`)),
      ].join("");
      page(`<p class="call">Asgard and Olympus go to war</p>
        ${going ? `<div class="buttons">${going}</div>` : ""}
        <div class="ways">
        ${hosted ? way("online", "friend", "Play a friend online", "Send them a link") : ""}
        ${way("computer", "computer", "Play the computer", "Easy, medium or hard")}
        ${way("together", "together", "Two players", "On this screen")}
        ${way("lesson", "guide", "Learn to play", "A short guided game", remembered() || going ? "" : 'class="main"')}
        <button type="button" class="rules" data-go="guide">The rules on one page</button></div>`);
    },
    /** The guided first game, on a seat. */
    lesson: (me) => enter(learn(typeof me === "number" ? me : 0, remembered())),
    guide() {
      page(`${GUIDE}<div class="buttons"><button type="button" class="main" data-go="${invitationIn(location.hash) ? "invited" : "start"}">Back</button></div>`, null, "How to play");
      root.firstChild.classList.add("wide");
    },
    resume: ({ kind }) => enter(createLocal({ resume: kind, settled, beat })),
    open: ({ id }) => wait(client.open(id)),
    computer() {
      const last = picked("computer");
      page(`${nameField()}${SIDE(last)}${choice({ name: "level", words: "The computer plays" }, [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]], last.level ?? "medium")}${replaces("computer")}
        <div class="buttons"><button class="main">Start</button>${back}</div>`, ({ name, side, level }) => {
        keepPicked("computer", { side, level });
        const me = side === "norse" ? 0 : side === "greek" ? 1 : Math.round(Math.random());
        const names = me ? ["Computer", name] : [name, "Computer"];
        enter(createLocal({ names, computer: { seat: 1 - me, level }, settled, beat }));
      }, "Play the computer");
    },
    together() {
      const last = picked("together");
      page(`${nameField("Who leads the Norse?")}<label class="name">Who leads the Greeks?<input name="other" maxlength="20" required autocomplete="off" value="${safe(last.other ?? "")}"></label>
        ${choice({ name: "first", words: "First turn" }, [["random", "Random"], ["norse", "Norse"], ["greek", "Greek"]], last.first ?? "random")}${replaces("together")}
        <div class="buttons"><button class="main">Start</button>${back}</div>`, ({ name, other, first }) => {
        keepPicked("together", { other: other.trim(), first });
        enter(createLocal({ names: [name, other.trim()], first }));
      }, "Two players, one screen");
    },
    online() {
      const last = picked("online");
      // The Mac app can also host on Cloudflare: it listens for that, on its own pages only.
      const cloud = ["localhost", "127.0.0.1"].includes(location.hostname) && globalThis.webkit?.messageHandlers?.cloudflare;
      const place = cloud
        ? `${choice({ name: "place", words: "The game runs on" }, [["mac", "This Mac"], ["cloud", "Cloudflare"]], "mac")}<p class="hint">On this Mac, the app has to stay open while you play. On Cloudflare, in your own free account, this Mac can be off.</p>`
        : "";
      page(`${place}${nameField()}${SIDE(last)}${FIRST("host", "guest", last)}
        ${choice({ name: "lesson", words: "Begin with" }, [["", "The game"], ["yes", "A lesson for you both"]], "")}
        ${choice({ name: "minutes", words: "Clock for each player" }, [["0", "None"], ["30", "30 min"], ["60", "60 min"]], last.minutes ?? "0")}
        <div class="buttons"><button class="main">Open a table</button>${back}</div>`, async ({ name, side, first, minutes, lesson }) => {
        keepPicked("online", { side, first, minutes });
        wait(await client.create({ name, side, first, minutes: Number(minutes), lesson: lesson === "yes" }));
      }, "Play a friend online");
      root.querySelector("[value=cloud]")?.addEventListener("change", () => {
        root.querySelector("[value=mac]").checked = true;
        cloud.postMessage("up");
      });
    },
    async invited() {
      const link = location.hash;
      const { id } = invitationIn(link);
      if (client.myTables().some((t) => t.id === id)) return wait(client.open(id));
      page("<p>Looking for the table.</p>", null, "One moment");
      let found;
      try {
        found = await client.door(link);
      } catch (error) {
        history.replaceState(null, "", location.pathname);
        ways.start();
        throw error;
      }
      const { open, players, lesson } = found;
      const seat = players.findIndex(Boolean); // whoever opened the table
      if (open)
        return page(`${crest(seat ? "norse" : "greek")}<p>${seat ? "You lead the Norse for Asgard." : "You lead the Greeks for Olympus."}</p><p class="hint">High Heavens is a battle of gods for two. ${lesson ? "It begins with a short lesson for you both, so nobody has to know the rules." : "New to it? Play the short lesson first. Your friend's table waits."}</p>${nameField()}<div class="buttons"><button class="main">Sit down</button>${lesson ? "" : '<button type="button" data-go="lesson">Learn to play first</button>'}<button type="button" data-go="guide">The rules on one page</button></div>`,
          async ({ name }) => wait(await client.join(link, { name })), `${safe(players[seat]?.name ?? "A friend")} invites you`);
      page(`<p>Both seats at this table are taken. Did you lose yours?</p><div class="buttons">
        ${players.map((p, seat) => p ? `<button type="button" data-go="claim" data-seat="${seat}">I am ${safe(p.name)}</button>` : "").join("")}
        <button type="button" data-go="watch">Only watch</button></div>`, null, "The table is full");
      ways.players = players;
    },
    watch: () => wait(client.watch(location.hash)),
    async claim({ seat }) {
      const { name } = ways.players[seat];
      const link = location.hash;
      asking = new AbortController();
      const { signal } = asking;
      page(`<p>Asking the other player to let you in.</p><div class="buttons"><button type="button" data-go="invited">Stop</button></div>`, null, "Knocking");
      const table = await client.reclaim(link, { seat: Number(seat), name }, signal);
      if (signal.aborted) return table?.leave();
      if (table) return wait(table);
      say("They said no.");
      ways.invited();
    },
    leave() {
      waiting?.leave();
      waiting = null;
      history.replaceState(null, "", location.pathname);
      ways.start();
    },
    async copy() {
      const { link } = waiting.state;
      try {
        await navigator.clipboard.writeText(link);
        say("Copied. Send it to your friend.");
      } catch {
        root.querySelector(".link")?.select();
      }
    },
  };

  let waiting = null;
  /** The lobby, until the friend has sat down. */
  function wait(table) {
    waiting = table;
    let shown = "";
    const stop = table.subscribe((state) => {
      if (waiting !== table || gone) return;
      if (state.status === "gone") {
        say(state.problem);
        return ways.leave();
      }
      if (state.view) {
        waiting = null;
        history.replaceState(null, "", state.link ? new URL(state.link).hash : location.pathname);
        queueMicrotask(() => {
          stop();
          enter(table);
        });
        return;
      }
      const html = state.status === "lobby"
        ? `<div class="versus">${crest("norse")}<span class="waiting" aria-hidden="true"></span>${crest("greek")}</div><p>Send this link to your friend. The game starts when they sit down.</p>
           ${state.link ? `<input class="link" readonly value="${safe(state.link)}" aria-label="The link">` : "<p><b>Getting an address for the link.</b></p>"}
           ${{ here: "<p class='warn'>This link only works on this computer.</p>", nearby: "<p class='warn'>This link only works in your home network.</p>" }[state.link && state.reach] ?? ""}
           <div class="buttons">${state.link ? '<button type="button" class="main" data-go="copy">Copy the link</button>' : ""}<button type="button" data-go="leave">Back</button></div>`
        : "<p>Opening the table.</p>";
      if (html === shown) return;
      shown = html;
      page(html, null, state.status === "lobby" ? "Invite your friend" : "One moment");
    });
  }

  // A page that was loaded again goes straight back to its game.
  const kind = openGame();
  if (!at.length && !invitationIn(location.hash) && savedGames().some((game) => game.kind === kind)) ways.resume({ kind });
  else ways[at[0] ?? "start"](...at.slice(1));
  client.hosted().then((yes) => {
    hosted = yes;
    if (gone) return;
    if (yes && invitationIn(location.hash)) return ways.invited().catch((error) => say(error.message));
    // The Mac app comes here from its own page, to open a table on Cloudflare.
    if (yes && location.hash === "#online") {
      history.replaceState(null, "", location.pathname);
      return ways.online();
    }
    if (yes && root.querySelector('[data-go="computer"]')) ways.start();
  });
}
