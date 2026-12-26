// The other player while the app is checked (mac/check.swift), with the same code
// that a browser runs:
//
//   node mac/friend.js join <link>   sits down at the app's table and plays
//   node mac/friend.js host <port>   hosts a table itself, prints its link and plays
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.js";
import { connectTo } from "../web/net.js";

const [how, what] = process.argv.slice(2);
const kept = new Map();
const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
let table;
if (how === "join") {
  table = await connectTo({ server: new URL(what).origin, storage }).join(what, { name: "Ben" });
  console.log("sitting");
} else {
  const { server } = createApp({ dir: mkdtempSync(join(tmpdir(), "high-heavens-friend-")) });
  await new Promise((done) => server.listen(Number(what), "127.0.0.1", done));
  table = await connectTo({ server: `http://localhost:${what}`, storage }).create({ name: "Ben", minutes: 0 });
  console.log(table.state.link);
}
table.subscribe(({ busy, view }) => {
  const now = view?.decision;
  if (busy || !now?.choices?.length || now.kind === "wait") return;
  const best = now.choices.filter((c) => ["invoke", "acquire"].includes(c.type));
  const from = best.length ? best : now.choices;
  setTimeout(() => table.choose(from[Math.floor(Math.random() * from.length)].id).catch(() => {}), 30);
});
