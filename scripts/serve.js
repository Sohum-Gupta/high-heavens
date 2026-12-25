// Serves the table on this computer: `npm start`, then open the address shown.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = Number(process.env.PORT ?? 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

createServer((request, response) => {
  try {
    const { pathname } = new URL(request.url, "http://x");
    const path = normalize(
      pathname === "/" ? "web/index.html" : decodeURIComponent(pathname.slice(1)),
    );
    const open = ["web", "game"].some((dir) => path.startsWith(dir + sep));
    const file = join(root, path);
    if (!open || !statSync(file).isFile()) throw new Error("Not found");
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "cache-control": "no-cache",
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`High Heavens is at http://localhost:${port}/`),
);
