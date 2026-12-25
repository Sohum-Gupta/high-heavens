// What the tests of online play share: a server, plain requests, and a player
// who picks at random.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CARDS } from "../game/cards.js";
import { createApp } from "../server/app.js";

const MANY = { create: 1e6, all: 1e6 };

/** A server that can be restarted with the same games. */
export async function openServer(settings = {}) {
  const dir = mkdtempSync(join(tmpdir(), "high-heavens-"));
  let app;
  const server = {
    dir,
    base: null,
    async start(more = {}, port = 0) {
      app = createApp({ dir, limits: MANY, ...settings, ...more });
      await new Promise((done) => app.server.listen(port, "127.0.0.1", done));
      server.base = `http://127.0.0.1:${app.server.address().port}`;
    },
    stop: () => app.close(),
    async restart(more) {
      await app.close();
      await server.start(more);
    },
    /** The table as saved, with everything that nobody may be told. */
    saved: (id) =>
      JSON.parse(readFileSync(join(dir, "games", `${id}.json`), "utf8")),
    async end() {
      await app.close();
      rmSync(dir, { recursive: true });
    },
    async call(path, { key, body, headers } = {}) {
      const response = await fetch(`${server.base}/api/${path}`, {
        method: body ? "POST" : "GET",
        headers: { ...(key && { authorization: `Bearer ${key}` }), ...headers },
        body: body && JSON.stringify(body),
      });
      const answer = await response.json().catch(() => null);
      return { code: response.status, ...answer };
    },
  };
  await server.start();
  return server;
}

/** Any choice, but rather an attack, or a game would hardly end. */
export function pick({ choices }) {
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const at = (kind) =>
    choices.filter((c) => c.hits?.some((h) => h.target.kind === kind));
  const good = [
    at("base"),
    at("god"),
    choices.filter((c) => c.type === "invoke"),
  ];
  const best = good.find((list) => list.length);
  return any(best && Math.random() < 0.7 ? best : choices).id;
}

const FORBIDDEN = [
  "rng",
  "seed",
  "draw",
  "task",
  "session",
  "undo",
  "redo",
  "invite",
  "key",
  "home",
];
/** Fails if anything in an answer has a name that only the server may use. */
export function noSecretNames(value, assert, path = "") {
  if (!value || typeof value !== "object") return;
  for (const [name, x] of Object.entries(value)) {
    // The one who is choosing sees their own half-played card, and every choice
    // has a key.
    if (`${path}.${name}`.startsWith(".view.decision")) continue;
    assert.ok(!FORBIDDEN.includes(name), `${path}.${name}`);
    noSecretNames(x, assert, `${path}.${name}`);
  }
}
/** Whether a text holds the id of any card. */
export const namesCard = (text) =>
  Object.keys(CARDS).some((id) => text.includes(`"${id}"`));
