// The table's own files. A friend downloads all of them over the host's upload
// line, so they are sent small (compressed once, then kept in memory) and only
// once: the browser keeps them, and asks each time whether they have changed.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC = ["web", "game"];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ktx2": "image/ktx2",
  ".hdr": "image/vnd.radiance",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
};
/** The others are compressed already. */
const SHRINKS = /\.(html|js|css|json|svg|glb|hdr|wasm)$/;

const brotli = promisify(brotliCompress);
const PACK = {
  br: (data) =>
    brotli(data, {
      params: {
        // Higher levels take many seconds for a big model and save little.
        [constants.BROTLI_PARAM_QUALITY]: data.length < 2_000_000 ? 9 : 5,
        [constants.BROTLI_PARAM_LGWIN]: 22,
        [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
      },
    }),
  gzip: promisify(gzip),
};

const known = new Map(); // file -> { version, tag, br, gzip } as last read
async function describe(file, { mtimeMs, size }) {
  const version = `${mtimeMs}-${size}`;
  if (known.get(file)?.version !== version) {
    const sum = createHash("sha256").update(await readFile(file));
    // Weak, as the same tag stands for the file in every compression.
    const tag = `W/"${sum.digest("base64url").slice(0, 22)}"`;
    known.set(file, { version, tag });
  }
  return known.get(file);
}
/** The file compressed, or null when that saves next to nothing. */
async function pack(file, about, coding) {
  about[coding] ??= readFile(file).then(async (data) => {
    const small = await PACK[coding](data);
    return small.length < data.length * 0.95 ? small : null;
  });
  return about[coding];
}

export async function serveFile(request, response, pathname) {
  const refuse = () => response.writeHead(404).end("Not found");
  if (!["GET", "HEAD"].includes(request.method))
    return response.writeHead(405).end();
  if (["/", "/web"].includes(pathname))
    return response.writeHead(302, { location: "/web/" }).end();
  let path = normalize(decodeURIComponent(pathname));
  if (path.endsWith(sep)) path += "index.html";
  const parts = path.split(sep).slice(1);
  if (
    path.includes("\0") ||
    !PUBLIC.includes(parts[0]) ||
    parts.some((x) => x.startsWith("."))
  )
    return refuse();
  const file = join(root, path);
  const found = await stat(file).catch(() => null);
  if (!found?.isFile()) return refuse();

  const about = await describe(file, found);
  const headers = {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "cache-control": "no-cache", // keep it, but ask whether it changed
    etag: about.tag,
    vary: "accept-encoding",
  };
  const tags = request.headers["if-none-match"]?.split(/,\s*/) ?? [];
  if (tags.some((x) => x.replace(/^W\//, "") === about.tag.slice(2)))
    return response.writeHead(304, headers).end();

  const accepts = request.headers["accept-encoding"] ?? "";
  const coding = ["br", "gzip"].find((x) =>
    new RegExp(`\\b${x}\\b`).test(accepts),
  );
  const small =
    coding && SHRINKS.test(file) ? await pack(file, about, coding) : null;
  if (small) {
    response.writeHead(200, {
      ...headers,
      "content-encoding": coding,
      "content-length": small.length,
    });
    return response.end(request.method === "HEAD" ? undefined : small);
  }

  // Safari asks for music piece by piece, and plays none without an answer.
  const { size } = found;
  const [, from, to] =
    request.headers.range?.match(/^bytes=(\d+)-(\d*)$/) ?? [];
  const start = Number(from ?? 0);
  const end = Math.min(size - 1, to ? Number(to) : size - 1);
  const part = from !== undefined && start <= end;
  response.writeHead(part ? 206 : 200, {
    ...headers,
    "accept-ranges": "bytes",
    "content-length": part ? end - start + 1 : size,
    ...(part && { "content-range": `bytes ${start}-${end}/${size}` }),
  });
  if (request.method === "HEAD") return response.end();
  // Closes the file too when the visitor leaves halfway.
  pipeline(
    createReadStream(file, part ? { start, end } : {}),
    response,
    () => {},
  );
}
