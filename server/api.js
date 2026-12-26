// The JSON API of the online tables. web/net.js is its only user.
//
//   GET  /api/health                whether this is a High Heavens server
//   POST /api/rooms                 open a table    { name, side, first, minutes, lesson, key }
//   POST /api/rooms/:id/join        take the seat   { name, invite, key }
//   POST /api/rooms/:id/door        who sits there  { invite }
//   POST /api/rooms/:id/ask         ask for a lost seat { invite, seat, name, key }
//   GET  /api/rooms/:id/wait?since= the table, once it differs from that stamp
//   POST /api/rooms/:id/:action     see ACTIONS in rooms.js
//
// The last two need the seat's key: `Authorization: Bearer <key>`. There the
// invitation works as the key of somebody who only watches.
import { Refusal, RuleError, openRooms } from "./rooms.js";

const LIMITS = { create: 20, all: 1200 }; // requests a minute from one address
const LONGEST_BODY = 8000;

export function openApi(store, { limits = LIMITS, ...settings } = {}) {
  const rooms = openRooms(store, settings);
  const seen = new Map();
  let minute = 0;

  function limit(visitor, kind) {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) seen.clear();
    minute = now;
    const key = `${kind}:${visitor}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count > limits[kind])
      throw new Refusal(429, "Too many requests. Wait a minute.");
  }

  async function route({ request, url, visitor, home, signal }) {
    limit(visitor, "all");
    const { method, headers } = request;
    const [, , where, id, action, more] = url.pathname.split("/");
    const key = headers.authorization?.replace(/^Bearer /, "");
    const unknown = new Refusal(404, "Not found.");
    if (more !== undefined) throw unknown;
    if (method === "GET") {
      if (where === "health" && !id) return { ok: true, game: "high-heavens" };
      if (where !== "rooms" || action !== "wait") throw unknown;
      const since = url.searchParams.get("since");
      return (await rooms.wait(id, key, since, signal)) ?? { same: true };
    }
    if (method !== "POST" || where !== "rooms") throw unknown;
    const { origin } = headers;
    if (origin && URL.parse(origin)?.host !== headers.host)
      throw new Refusal(403, "This request came from another site.");
    const input = await readJSON(request);
    if (!id) {
      limit(visitor, "create");
      return rooms.create(input, home);
    }
    if (["join", "door", "ask"].includes(action))
      return rooms[action](id, input, home);
    return rooms.act(id, key, action, input);
  }

  return {
    /** Answers a request with { status, value }. Never throws. */
    async answer(request) {
      try {
        return { status: 200, value: await route(request) };
      } catch (error) {
        const status = error instanceof RuleError ? 400 : (error.status ?? 500);
        if (status !== 500) return { status, value: { error: error.message } };
        console.error(error);
        const text = "Something went wrong here. The game is as it was.";
        return { status, value: { error: text } };
      }
    },
    refresh: rooms.refresh,
    close: rooms.close,
  };
}

async function readJSON(request) {
  const tooLong = new Refusal(413, "That is too long.");
  if (Number(request.headers["content-length"]) > LONGEST_BODY) throw tooLong;
  const parts = [];
  let size = 0;
  for await (const part of request) {
    parts.push(part);
    size += part.length;
    if (size > LONGEST_BODY) throw tooLong;
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString() || "{}");
    if (value && typeof value === "object" && !Array.isArray(value))
      return value;
  } catch {
    // Refused below.
  }
  throw new Refusal(400, "The request could not be read.");
}
