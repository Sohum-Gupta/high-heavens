// The way in: a new game on this device or online, a game that was left, or a
// friend's invitation.
import { safe } from "./cards.js";
import { GUIDE } from "./guide.js";
import { connectTo, createLocal, hasLocal, invitationIn } from "./net.js";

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

const choice = (field, options, picked) =>
  `<fieldset><legend>${field.words}</legend><div class="pick">${options
    .map(([value, words]) => `<label><input type="radio" name="${field.name}" value="${value}"${value === picked ? " checked" : ""}><span>${words}</span></label>`)
    .join("")}</div></fieldset>`;
const nameField = (words = "Your name") =>
  `<label class="name">${words}<input name="name" maxlength="24" required autocomplete="off" value="${safe(remembered())}"></label>`;
const SIDE = choice({ name: "side", words: "You lead" }, [["norse", "The Norse"], ["greek", "The Greeks"], ["random", "Either"]], "random");
const FIRST = (me, other) => choice({ name: "first", words: "First turn" }, [["random", "Random"], [me, "Me"], [other, "Them"]], "random");

export function openDoor({ root, say, sit }) {
  const client = connectTo();
  let hosted = false;
  let gone = false;
  let asking = null; // stops a "That is me" that is still waiting

  function page(html, submit) {
    root.dataset.html = "";
    root.innerHTML = `<form id="door" class="sheet door"><div class="title"><span>High</span><span>Heavens</span></div>${html}</form>`;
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
  const back = '<button type="button" data-go="start">Back</button>';

  const ways = {
    start() {
      const mine = hosted ? client.myTables() : [];
      page(`<p>The gods of the North and the gods of Olympus go to war. A game for two.</p>
        <div class="buttons">
        ${hasLocal() ? '<button type="button" class="main" data-go="resume">Go on with your game</button>' : ""}
        ${mine.slice(0, 2).map((t) => `<button type="button" class="main" data-go="open" data-id="${t.id}">Back to your online table</button>`).join("")}
        ${hosted ? '<button type="button" data-go="online">Play a friend online</button>' : ""}
        <button type="button" data-go="computer">Play the computer</button>
        <button type="button" data-go="together">Two players, one screen</button>
        <button type="button" data-go="guide">How to play</button></div>`);
    },
    guide() {
      page(`${GUIDE}<div class="buttons">${back}</div>`);
      root.firstChild.classList.add("wide");
    },
    resume: () => enter(createLocal({ resume: true })),
    open: ({ id }) => wait(client.open(id)),
    computer() {
      page(`${nameField()}${SIDE}${choice({ name: "level", words: "The computer plays" }, [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]], "medium")}
        <div class="buttons"><button class="main">Start</button>${back}</div>`, ({ name, side, level }) => {
        const me = side === "norse" ? 0 : side === "greek" ? 1 : Math.round(Math.random());
        const names = me ? ["Computer", name] : [name, "Computer"];
        enter(createLocal({ names, computer: { seat: 1 - me, level } }));
      });
    },
    together() {
      page(`${nameField("Who leads the Norse?")}<label class="name">Who leads the Greeks?<input name="other" maxlength="24" required autocomplete="off"></label>
        ${choice({ name: "first", words: "First turn" }, [["random", "Random"], ["norse", "Norse"], ["greek", "Greek"]], "random")}
        <div class="buttons"><button class="main">Start</button>${back}</div>`, ({ name, other, first }) =>
        enter(createLocal({ names: [name, other.trim()], first })));
    },
    online() {
      page(`${nameField()}${SIDE}${FIRST("host", "guest")}
        ${choice({ name: "minutes", words: "Clock for each player" }, [["0", "None"], ["30", "30 min"], ["60", "60 min"]], "0")}
        <div class="buttons"><button class="main">Open a table</button>${back}</div>`, async ({ name, side, first, minutes }) =>
        wait(await client.create({ name, side, first, minutes: Number(minutes) })));
    },
    async invited() {
      const link = location.hash;
      const { id } = invitationIn(link);
      if (client.myTables().some((t) => t.id === id)) return wait(client.open(id));
      page("<p>Looking for the table.</p>");
      let found;
      try {
        found = await client.door(link);
      } catch (error) {
        history.replaceState(null, "", location.pathname);
        ways.start();
        throw error;
      }
      const { open, players } = found;
      const host = players.find((p) => p?.host);
      if (open)
        return page(`<p>${safe(host?.name ?? "A friend")} invites you to a game.</p>${nameField()}<div class="buttons"><button class="main">Sit down</button></div><p>New to it? Once you sit, the menu on the left explains how to play.</p>`,
          async ({ name }) => wait(await client.join(link, { name })));
      page(`<p>Both seats at this table are taken. Did you lose yours?</p><div class="buttons">
        ${players.map((p, seat) => p ? `<button type="button" data-go="claim" data-seat="${seat}">I am ${safe(p.name)}</button>` : "").join("")}
        <button type="button" data-go="watch">Only watch</button></div>`);
      ways.players = players;
    },
    watch: () => wait(client.watch(location.hash)),
    async claim({ seat }) {
      const { name } = ways.players[seat];
      const link = location.hash;
      asking = new AbortController();
      const { signal } = asking;
      page(`<p>Asking the other player to let you in.</p><div class="buttons"><button type="button" data-go="invited">Stop</button></div>`);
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
        ? `<p>Send this link to your friend. The game starts when they sit down.</p>
           ${state.link ? `<input class="link" readonly value="${safe(state.link)}" aria-label="The link">` : "<p><b>Getting an address for the link.</b></p>"}
           ${{ here: "<p class='warn'>This link only works on this computer.</p>", nearby: "<p class='warn'>This link only works in your home network.</p>" }[state.link && state.reach] ?? ""}
           <div class="buttons">${state.link ? '<button type="button" class="main" data-go="copy">Copy the link</button>' : ""}<button type="button" data-go="leave">Back</button></div>`
        : "<p>Opening the table.</p>";
      if (html === shown) return;
      shown = html;
      page(html);
    });
  }

  ways.start();
  client.hosted().then((yes) => {
    hosted = yes;
    if (gone) return;
    if (yes && invitationIn(location.hash)) return ways.invited().catch((error) => say(error.message));
    if (yes && root.querySelector('[data-go="computer"]')) ways.start();
  });
}
