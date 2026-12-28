// Hosts a game from this computer: starts the server, opens a temporary public
// address through a Cloudflare quick tunnel (free, no account), and opens the
// table. Everything stops when this program does.
//
//   node scripts/play.js          your friend can be anywhere
//   node scripts/play.js --home   your friend is on the same Wi-Fi
//   node scripts/play.js --app    run by the Mac app (mac/), see talkToApp
//
// Everything this writes stays in the game's own folder, under var/.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { createApp } from "../server/app.js";
import { cloudLink, cloudState } from "./cloud.js";

const VERSION = "2026.12.2";
const SUMS = {
  arm64: "9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3",
  x64: "f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97",
};
const USUAL_PORT = 4747;
const mac = process.platform === "darwin";
const atHome = process.argv.includes("--home");
const inApp = process.argv.includes("--app");
/** Tells the host how it goes: in Terminal, or in the title bar of the app. */
const tell = (text) => console.log(inApp ? `@note ${text}` : text);
/** The last thing told is over. The app takes it away. */
const over = (text) => (inApp ? tell("") : text && console.log(text));
const dir =
  process.env.DATA_DIR ?? fileURLToPath(new URL("../var", import.meta.url));
mkdirSync(join(dir, "tmp"), { recursive: true });

// The app closes our input when it goes away, however that happens.
if (inApp) process.stdin.on("end", stop).on("error", stop);

let port = null;
let tunnel = null;
let address = null;
let opening = !atHome;
let closing = false;
let cloud = null; // scripts/cloud.js, while it works

// ------------------------------------------------------------------ Tunnel

/** The tunnel program: installed already, kept from last time, or downloaded. */
async function tunnelProgram() {
  if (process.env.CLOUDFLARED) return process.env.CLOUDFLARED;
  if (spawnSync("cloudflared", ["--version"], ownFolder).status === 0)
    return "cloudflared";
  const kept = join(dir, `cloudflared-${VERSION}`);
  if (existsSync(kept)) return kept;
  if (!mac) throw new Error("cloudflared is not installed");
  tell("Getting Cloudflare's tunnel program, once (about 20 MB). On slow internet this takes a minute or two...");
  const chip = process.arch === "arm64" ? "arm64" : "x64";
  const file = `cloudflared-darwin-${chip === "x64" ? "amd64" : chip}.tgz`;
  const response = await fetch(
    `https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/${file}`,
  );
  if (!response.ok) throw new Error("the download failed");
  const data = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== SUMS[chip])
    throw new Error("the download is not the file we expected");
  const packed = join(dir, file);
  writeFileSync(packed, data);
  if (spawnSync("tar", ["-xzf", packed, "-C", dir]).status !== 0)
    throw new Error("the download could not be unpacked");
  renameSync(join(dir, "cloudflared"), kept);
  rmSync(packed);
  return kept;
}
/** Makes the program use our folder as its home, and no settings from yours. */
const ownFolder = {
  env: { ...process.env, HOME: dir, TMPDIR: join(dir, "tmp") },
};

/** Resolves once friends can reach the address, and fails if that never works. */
async function openTunnel() {
  const program = await tunnelProgram();
  if (closing) throw new Error("it is closing");
  const settings = join(dir, "cloudflared.yml");
  writeFileSync(settings, "no-autoupdate: true\n");
  const mine = (tunnel = spawn(
    program,
    [
      "tunnel",
      "--config",
      settings,
      "--no-autoupdate",
      "--url",
      `http://127.0.0.1:${port}`,
    ],
    { stdio: ["ignore", "ignore", "pipe"], ...ownFolder },
  ));
  const gone = new Promise((done) => {
    mine.on("exit", done);
    mine.on("error", done);
  });
  const url = await new Promise((done, fail) => {
    const slow = setTimeout(() => fail(new Error("no answer")), 40_000);
    gone.then(() => {
      clearTimeout(slow);
      fail(new Error("the tunnel program stopped"));
    });
    let text = "";
    let found = null;
    mine.stderr.on("data", (part) => {
      // After a long sleep Cloudflare may have given the address up. The
      // program would go on asking for it forever.
      if (/Unauthorized/.test(part)) mine.kill();
      if (text === null) return;
      text += part;
      found ??= text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
      // The address works once a connection is registered behind it.
      if (!found || !text.includes("Registered tunnel connection")) return;
      text = null;
      clearTimeout(slow);
      done(found);
    });
  });
  if (await listed(url)) over();
  else setTimeout(over, 60_000).unref();
  return { url, gone };
}

/**
 * Waits until the new name can be looked up everywhere. Opening a link before
 * that makes a network remember "not found" for a minute. So this asks a public
 * directory over HTTPS, and never this computer's own.
 */
async function listed(url) {
  const { hostname } = new URL(url);
  for (let i = 0; i < 40 && !closing; i++) {
    const answer = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${hostname}&type=A`,
      {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(3000),
      },
    )
      .then((x) => x.json())
      .catch(() => null);
    if (answer?.Status === 0 && answer.Answer?.length) return true;
    await pause(750);
  }
  tell("The address is slow to appear. Give it a minute first.");
  return false;
}
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Keeps a public address open. Calls `settled` after the first attempt. */
async function keepAddress(settled) {
  let wait = 5000;
  while (!closing) {
    try {
      const { url, gone } = await openTunnel();
      [address, opening, wait] = [url, false, 5000];
      app.refresh();
      settled();
      await gone;
      if (closing) return;
      tell("The public address stopped working. Getting a new one...");
      [address, opening] = [null, true];
      app.refresh();
    } catch (error) {
      tunnel?.kill();
      if (closing) return;
      const why = inApp ? "Is this Mac online?" : `The reason: ${error.message}.`;
      tell(`No link for friends yet. ${why} Trying again in ${wait / 1000} seconds.`);
      settled();
      await pause(wait);
      wait = Math.min(wait * 2, 300_000);
    }
  }
}

// ------------------------------------------------------------------ Server

const app = createApp({
  dir,
  address: () => address,
  opening: () => opening,
});
const local = () => `http://localhost:${port}/web/`;
function show() {
  if (mac && !process.env.NO_BROWSER) spawnSync("open", [local()]);
}
const listen = (wanted) =>
  new Promise((done, fail) => {
    app.server.once("error", fail);
    // Only a game at home needs to be reachable from the network itself.
    app.server.listen(wanted, atHome ? "0.0.0.0" : "127.0.0.1", () => {
      app.server.off("error", fail);
      done(app.server.address().port);
    });
  });

// The port stays the same when it can, as browsers keep seats by address.
const portFile = join(dir, "port");
const lastPort = existsSync(portFile) ? Number(readFileSync(portFile)) : 0;
const wanted = Number(process.env.PORT) || lastPort || USUAL_PORT;
try {
  port = await listen(wanted);
} catch (error) {
  if (error.code !== "EADDRINUSE") throw error;
  const running = await fetch(`http://localhost:${wanted}/api/health`, {
    signal: AbortSignal.timeout(2000),
  })
    .then((x) => x.json())
    .catch(() => null);
  if (running?.game === "high-heavens") {
    // Two servers must not share the saved games.
    if (inApp) {
      console.log("High Heavens is already open in Terminal or a second app. Close it there, and the game opens here.");
      while (!port) {
        await pause(1000);
        port = await listen(wanted).catch(() => null);
      }
    } else {
      console.log("High Heavens is already running in another window.");
      port = wanted;
      show();
      process.exit(0);
    }
  }
  port ??= await listen(0);
}
writeFileSync(portFile, String(port));

async function stop() {
  if (closing) return;
  closing = true;
  tunnel?.kill();
  cloud?.kill();
  await app.close();
  process.exit(0);
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stop);

// A sleeping Mac would drop your friend.
if (mac)
  spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" });
if (inApp) talkToApp();
if (atHome) {
  const { address: here } =
    Object.values(networkInterfaces())
      .flat()
      .find((x) => x.family === "IPv4" && !x.internal) ?? {};
  address = here ? `http://${here}:${port}` : null;
} else {
  if (!inApp) console.log("Opening an address for your friend...");
  await new Promise((settled) => keepAddress(settled));
}
if (!inApp) {
  console.log(`
High Heavens is running.

  You:          ${local()}
  Your friend:  open a table and send them its link.
                ${atHome ? "It works on the same Wi-Fi only." : address ? "The link to send is the one the table shows." : "The link appears at the table as soon as there is an address."}

Keep this window open while you play. Closing it stops the game, and your
tables are still there next time. The address is new each time, so send the
table's link again then.
`);
  show();
}
if (!atHome) watch();

/** Says so in this window when friends cannot reach the game, and when they can again. */
async function watch() {
  let missed = 0;
  while (!closing) {
    await pause(20_000);
    const asked = address;
    if (!asked) continue;
    const fine = await fetch(`${asked}/api/health`, { signal: AbortSignal.timeout(8000) })
      .then((x) => x.ok)
      .catch(() => false);
    if (closing || asked !== address) continue;
    if (fine && missed > 1) over("The connection is back. Go on playing.");
    missed = fine ? 0 : missed + 1;
    if (missed === 2)
      tell("Your friend cannot reach the game right now. Check your internet connection. It goes on by itself when the connection is back.");
  }
}

/**
 * The Mac app runs this program and reads its output. Plain lines are for
 * people, shown when something stops the game. Lines with an @ are news for the
 * app: @ready <address>, @guests yes|no, and @note <text>, for the title bar.
 *
 * About the game on Cloudflare the app hears "@cloud up <link>" or "@cloud down",
 * at the start and after each change, and in between "@cloud say <text>" and
 * "@cloud failed <text>". It asks with lines of its own: "cloud up", "cloud down",
 * "cloud delete" and "cloud stop".
 */
function talkToApp() {
  console.log(`@ready ${local()}`);
  const tellCloud = () => {
    const state = cloudState();
    console.log(state.up ? `@cloud up ${cloudLink(state)}` : "@cloud down");
  };
  tellCloud();
  createInterface({ input: process.stdin }).on("line", (line) => {
    const [about, what] = line.split(" ");
    if (about !== "cloud") return;
    if (what === "stop") return cloud?.kill();
    if (cloud || !["up", "down", "delete"].includes(what)) return;
    const mine = (cloud = spawn(
      process.execPath,
      [fileURLToPath(new URL("cloud.js", import.meta.url)), what],
      { env: { ...process.env, DATA_DIR: dir }, stdio: ["ignore", "pipe", "pipe"] },
    ));
    let problem = "";
    // What it says at its end is for people in Terminal, on several lines.
    createInterface({ input: mine.stdout }).on("line", (text) => {
      if (text.endsWith("...") || text.startsWith("Your browser")) console.log(`@cloud say ${text}`);
    });
    mine.stderr.on("data", (part) => (problem += part));
    mine.on("close", (status, signal) => {
      cloud = null;
      if (closing) return;
      if (status !== 0)
        console.log(`@cloud failed ${signal ? "" : problem.trim().replace(/\s+/g, " ")}`);
      tellCloud();
    });
  });

  let seen = -Infinity;
  let before = "no";
  app.server.on("request", ({ headers, socket, url }) => {
    const here = /^(::1|(::ffff:)?127\.)/.test(socket.remoteAddress ?? "");
    // Our own look at the public address, in `watch`, is not a guest.
    if (url === "/api/health") return;
    if (headers["cf-connecting-ip"] || !here) seen = Date.now();
  });
  // An open table asks for news at least every 10 seconds.
  setInterval(() => {
    const now = Date.now() - seen < 40_000 ? "yes" : "no";
    if (now !== before) console.log(`@guests ${(before = now)}`);
  }, 2000);
}
