import { createRequire } from "node:module"; import { spawn } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const port = 5200 + process.pid % 500;
const srv = spawn(process.execPath, ["server/index.js"], { cwd: "/home/user/high-heavens", env: { ...process.env, PORT: port }, stdio: "ignore" });
await new Promise(r => setTimeout(r, 700));
const b = await chromium.launch({ args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const W = +(process.env.W ?? 1600), H = +(process.env.H ?? 640);
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on("pageerror", e => console.log("ERR", e.message));
for (const q of process.argv.slice(2)) { const [out, s] = q.split("::"); await p.goto(`http://localhost:${port}/web/figures.html?${s}`); await p.waitForFunction(() => document.title === "ready", null, { timeout: 60000 }); await p.screenshot({ path: `/tmp/w/${out}.jpg`, type: "jpeg", quality: 88 }); }
await b.close(); srv.kill();
