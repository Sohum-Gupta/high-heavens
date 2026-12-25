// The web server: the table's files, and the API for playing online.
import { createServer } from "node:http";
import { isIP } from "node:net";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { openApi } from "./api.js";
import { serveFile } from "./files.js";
import { openStore } from "./store.js";

const zip = promisify(gzip);
const isLoopback = (address = "") => /^(::1$|(::ffff:)?127\.)/.test(address);

/**
 * `dir` is where games are saved, `address` tells where friends reach us, and
 * `hosts` are other names this server goes by.
 */
export function createApp({ dir, address = () => null, hosts = [], ...more }) {
  const api = openApi(openStore(dir), { address, ...more });

  /**
   * Refuses names that are not ours. Otherwise a website could point its own
   * name at this computer, and its pages would count as ours.
   */
  function isOurs(name) {
    const known = ["localhost", ...hosts, URL.parse(address() ?? "")?.hostname];
    return known.includes(name) || isIP(name.replace(/^\[|\]$/g, "")) > 0;
  }

  async function answer(request, response, url) {
    const gone = new AbortController();
    response.on("close", () => gone.abort());
    // The tunnel runs on this computer too, but it names the real visitor. Only
    // the tunnel is believed: somebody else could write any name there.
    const from = request.socket.remoteAddress;
    const tunnel = isLoopback(from) && request.headers["cf-connecting-ip"];
    const { hostname } = new URL(`http://${request.headers.host}`);
    const { status, value } = await api.answer({
      request,
      url,
      visitor: tunnel || from,
      home:
        isLoopback(from) &&
        !tunnel &&
        ["localhost", "127.0.0.1"].includes(hostname),
      signal: gone.signal,
    });
    if (gone.signal.aborted) return;
    let body = JSON.stringify(value);
    const headers = {
      "content-type": "application/json",
      "cache-control": "no-store",
    };
    if (
      body.length > 2000 &&
      /\bgzip\b/.test(request.headers["accept-encoding"] ?? "")
    ) {
      body = await zip(body);
      headers["content-encoding"] = "gzip";
    }
    response.writeHead(status, headers).end(body);
  }

  const server = createServer(async (request, response) => {
    response.setHeader("x-content-type-options", "nosniff");
    response.setHeader("referrer-policy", "no-referrer");
    response.setHeader("x-frame-options", "SAMEORIGIN");
    const url = URL.parse(request.url, "http://x");
    const host = URL.parse(`http://${request.headers.host}`);
    if (!url || !host) return response.writeHead(400).end();
    if (!isOurs(host.hostname))
      return response.writeHead(421).end("This server has another name.");
    try {
      if (url.pathname.startsWith("/api/"))
        await answer(request, response, url);
      else await serveFile(request, response, url.pathname);
    } catch {
      // Such as a name that no file could have. It must not stop the games.
      if (response.headersSent) response.destroy();
      else response.writeHead(404).end("Not found");
    }
  });
  // A tunnel keeps its connections for 90 seconds and must not find one closed.
  server.keepAliveTimeout = 95_000;
  return {
    server,
    refresh: api.refresh,
    close() {
      api.close();
      server.closeAllConnections();
      return new Promise((done) => server.close(done));
    },
  };
}
