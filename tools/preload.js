// Writes the list of scripts into web/index.html, so that the browser fetches all
// of them at once, not one after the other finds it: node tools/preload.js
import { readFileSync, writeFileSync } from "node:fs";
import { posix } from "node:path";

const root = new URL("../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const PAGE = "web/index.html";

/** Every script that the page needs from the start. */
export function scripts() {
  const found = new Set();
  const visit = (file) => {
    if (found.has(file)) return;
    found.add(file);
    for (const [, from] of read(file).matchAll(/(?:^|[;}\s])(?:import|export)\b[^;"'`()]*?["']([^"'\s]+\.js|three)["']/g))
      visit(
        from === "three" ? "web/vendor/three.module.js"
        : from.startsWith("three/addons/") ? from.replace("three/addons/", "web/vendor/addons/")
        : posix.join(posix.dirname(file), from),
      );
  };
  visit("web/app.js");
  return [...found];
}
/** The page with the list in it. */
export function page() {
  const lines = scripts().map((file) => `    <link rel="modulepreload" href="/${file}" />`);
  return read(PAGE).replace(/(<!-- scripts[^>]*-->\n)[\s\S]*?( *<!-- \/scripts -->)/, (_, a, b) => `${a}${lines.join("\n")}\n${b}`);
}

if (process.argv[1] === new URL(import.meta.url).pathname) writeFileSync(new URL(PAGE, root), page());
