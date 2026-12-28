// The game on Cloudflare, put there by scripts/cloud.js. Files come from its network, and one
// Durable Object, a small server with its own database, holds every table. It is
// stopped when nobody needs it, so a table is saved with every change.
//
// It runs in somebody's own free account, so it is not for everybody. Everything is
// behind one password, the secret PASS. It is part of every link the game makes
// (/web/?pass=...#table), and a browser that had it once keeps it in a cookie.
import { DurableObject } from "cloudflare:workers";
import { openApi } from "../server/api.js";
import { door } from "./door.js";
import { openStore } from "./store.js";

export class Tables extends DurableObject {
  #api;

  constructor(ctx, env) {
    super(ctx, env);
    this.#api = openApi(openStore(ctx.storage), { pass: env.PASS });
  }

  async fetch(request) {
    const { body } = request;
    const { status, value } = await this.#api.answer({
      request: {
        method: request.method,
        headers: Object.fromEntries(request.headers),
        async *[Symbol.asyncIterator]() {
          if (body) yield* body;
        },
      },
      url: new URL(request.url),
      visitor: request.headers.get("cf-connecting-ip"),
      home: false, // no player's own computer
      signal: request.signal,
    });
    return Response.json(value, { status, headers: { "cache-control": "no-store" } });
  }
}

const SAFE = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "SAMEORIGIN",
  "x-robots-tag": "noindex, nofollow",
};
/** Pictures, figures and sounds change rarely. Code is checked every time. */
const KEEPS = /\.(webp|png|jpg|svg|glb|mp3|woff2)$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const answer = (await door(request, env.PASS)) ?? (await inside(request, url, env));
    const headers = new Headers(answer.headers);
    for (const [name, value] of Object.entries(SAFE)) headers.set(name, value);
    if (answer.ok && KEEPS.test(url.pathname))
      headers.set("cache-control", "private, max-age=3600, stale-while-revalidate=604800");
    return new Response(answer.body, { status: answer.status, headers });
  },
};

function inside(request, url, env) {
  if (url.pathname.startsWith("/api/"))
    return env.TABLES.getByName("all").fetch(request);
  if (url.pathname === "/")
    return new Response(null, { status: 302, headers: { location: "/web/" } });
  return env.ASSETS.fetch(request);
}
