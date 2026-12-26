// Gathers the files a browser may load into cloud/public, for wrangler.
import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
rmSync(at("public"), { recursive: true, force: true });
for (const folder of ["web", "game"])
  cpSync(at(`../${folder}`), at(`public/${folder}`), { recursive: true });
