// Puts the game on Cloudflare, in the free account of whoever runs this, and takes
// it down again. While it is up, a game goes on with this computer closed.
//
//   node scripts/cloud.js up       puts the newest version up and prints your link
//   node scripts/cloud.js down     takes it down. Saved games stay for the next time
//   node scripts/cloud.js delete   takes it down with its saved games, and signs out
//
// It needs nothing installed: it gets Cloudflare's own tool, wrangler, in the exact
// version that cloud/tool/package-lock.json names, and keeps everything in this
// game's own folder, under var/cloudflare. The Mac app runs it through
// scripts/play.js, and shows what it prints.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const NAME = "high-heavens"; // as in wrangler.jsonc
const API = process.env.CLOUDFLARE_API_BASE_URL ?? "https://api.cloudflare.com/client/v4";
const repo = fileURLToPath(new URL("..", import.meta.url));
const dir = join(process.env.DATA_DIR ?? join(repo, "var"), "cloudflare");
const stateFile = join(dir, "state.json");

/** What is up: { up, address, pass, account }. */
export function cloudState() {
  try {
    return JSON.parse(readFileSync(stateFile, "utf8"));
  } catch {
    return {};
  }
}
/** The link for the host: it opens the start page, past the password. */
export const cloudLink = ({ address, pass }) => `${address}/web/?pass=${pass}`;

function remember(news) {
  writeFileSync(stateFile, JSON.stringify({ ...cloudState(), ...news }), { mode: 0o600 });
}
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const tell = (text) => console.log(text);

// -------------------------------------------------------------- Cloudflare's tool

/** Gets every package the lock file names for this kind of computer, once. */
async function tool() {
  const lock = readFileSync(join(repo, "cloud/tool/package-lock.json"));
  const kept = join(dir, `tool-${createHash("sha256").update(lock).digest("hex").slice(0, 12)}`);
  const program = join(kept, "node_modules/wrangler/bin/wrangler.js");
  if (existsSync(program)) return program;
  tell("Getting Cloudflare's tool, once (about 60 MB)...");
  const half = `${kept}.new`;
  rmSync(half, { recursive: true, force: true });
  const fits = (list, mine) => !list || list.includes(mine);
  const wanted = Object.entries(JSON.parse(lock).packages).filter(
    ([path, { os, cpu }]) =>
      path &&
      fits(os, process.platform) &&
      fits(cpu, process.arch) &&
      !/@img\/|\/@types\/|\/fsevents$/.test(path), // only for work on pictures and code
  );
  // A parent folder has to be there before what lies inside it.
  await Promise.all(
    wanted.map(async ([path, { resolved, integrity }]) => {
      const [kind, sum] = integrity.split("-");
      const data = await download(resolved);
      if (createHash(kind).update(data).digest("base64") !== sum)
        throw new Error("A download was not the file we expected. Try again.");
      const into = join(half, path);
      mkdirSync(into, { recursive: true });
      const { status } = spawnSync("tar", ["-xzf", "-", "-C", into, "--strip-components", "1"], { input: data });
      if (status !== 0) throw new Error("A download could not be unpacked. Try again.");
    }),
  );
  renameSync(half, kept);
  return program;
}
async function download(url) {
  for (let tries = 1; ; tries++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (!response.ok) throw new Error(`${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch {
      if (tries === 3) throw new Error("Cloudflare's tool could not be downloaded. Is this computer online?");
      await pause(1000 * tries);
    }
  }
}

/** Runs the tool. Its sign-in and settings stay in our folder, apart from yours. */
async function wrangler(args, extra = {}) {
  const program = await tool();
  const env = {
    ...process.env,
    XDG_CONFIG_HOME: join(dir, "settings"),
    PATH: `${dirname(process.execPath)}:${process.env.PATH ?? ""}`,
    WRANGLER_SEND_METRICS: "false",
    WRANGLER_LOG_PATH: join(dir, "logs"),
    NO_COLOR: "1",
    ...extra,
  };
  const child = spawn(process.execPath, [program, ...args], {
    cwd: dir,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.add(child);
  let [out, all] = ["", ""];
  child.stdout.on("data", (part) => ((out += part), (all += part)));
  child.stderr.on("data", (part) => (all += part));
  const status = await new Promise((done) => {
    child.on("close", done);
    child.on("error", () => done(1));
  });
  children.delete(child);
  return { good: status === 0, out, all };
}
const children = new Set();
/** The part of the tool's answer that says what went wrong. */
const reason = (all) =>
  (all.split(/\[ERROR\]/)[1] ?? all).split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 4).join(" ") || "no answer";

// ------------------------------------------------------------- Your account

async function token() {
  const { good, out } = await wrangler(["auth", "token", "--json"]);
  try {
    return good ? (JSON.parse(out.slice(out.indexOf("{"))).token ?? null) : null;
  } catch {
    return null;
  }
}
async function signIn() {
  const known = await token();
  if (known) return known;
  tell("Your browser opens Cloudflare. Sign in there, or make a free account (no card needed), and allow the access it asks for.");
  const { good, all } = await wrangler([
    "login", "--scopes", "account:read", "user:read", "workers_scripts:write",
  ]);
  const fresh = good && (await token());
  if (!fresh)
    throw new Error(/timed out/i.test(all)
      ? "Nobody signed in to Cloudflare in time. If you just made an account, try again now."
      : `The sign-in to Cloudflare did not work: ${reason(all)}`);
  return fresh;
}

/** Asks Cloudflare itself. Answers with the result, or null when there is none. */
async function ask(key, method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {
    throw new Error("Cloudflare could not be reached. Is this computer online?");
  });
  const answer = await response.json().catch(() => ({}));
  if (response.status === 404) return null;
  if (!response.ok || answer.success === false)
    throw new Error(`Cloudflare said no: ${answer.errors?.[0]?.message ?? response.status}`);
  return answer.result;
}
async function account(key) {
  const mine = process.env.CLOUDFLARE_ACCOUNT_ID ?? cloudState().account;
  if (mine) return mine;
  const [first] = (await ask(key, "GET", "/accounts")) ?? [];
  if (!first) throw new Error("This sign-in has no Cloudflare account it may use.");
  return first.id;
}
/** Every account has one name for all its addresses. A new account has to pick it. */
async function addressOf(key, id) {
  const path = `/accounts/${id}/workers/subdomain`;
  let found = await ask(key, "GET", path).catch((error) => {
    if (/could not be reached/.test(error.message)) throw error;
    return null;
  });
  found = found?.subdomain
    ? found
    : await ask(key, "PUT", path, { subdomain: `gods-${randomBytes(4).toString("hex")}` });
  return `https://${NAME}.${found.subdomain}.workers.dev`;
}

// ------------------------------------------------------------- Up and down

async function up() {
  const key = await signIn();
  const id = await account(key);
  const address = await addressOf(key, id);
  const pass = cloudState().pass ?? randomBytes(12).toString("base64url");
  remember({ account: id, address, pass });

  tell("Sending the game to Cloudflare. The first time this can take a few minutes...");
  // From a copy, because the Mac app may not change anything inside itself.
  const copy = join(dir, "game");
  rmSync(copy, { recursive: true, force: true });
  for (const part of ["web", "game", "server", "cloud", "package.json", "wrangler.jsonc"])
    cpSync(join(repo, part), join(copy, part), {
      recursive: true,
      filter: (from) => !from.startsWith(join(repo, "cloud/public")),
    });
  const secrets = join(dir, "secrets.json");
  writeFileSync(secrets, JSON.stringify({ PASS: pass }), { mode: 0o600 });
  const sent = await wrangler(
    ["deploy", "--cwd", copy, "--config", "wrangler.jsonc", "--secrets-file", secrets],
    { CLOUDFLARE_ACCOUNT_ID: id, CI: "true" },
  );
  rmSync(secrets, { force: true });
  rmSync(copy, { recursive: true, force: true });
  if (!sent.good) throw new Error(`Cloudflare did not take the game: ${reason(sent.all)}`);
  remember({ up: true });

  tell("Waiting until it answers...");
  for (let i = 0; i < 90; i++) {
    const fine = await fetch(`${address}/api/health`, {
      headers: { cookie: `high-heavens-pass=${pass}` },
      signal: AbortSignal.timeout(5000),
    }).then((x) => x.ok).catch(() => false);
    if (fine) return;
    await pause(2000);
  }
  throw new Error("The game is on Cloudflare, but its address does not answer yet. A new address can take some minutes. Try again soon.");
}

async function down(everything) {
  const state = cloudState();
  if (!state.account) return;
  const key = await signIn();
  const script = `/accounts/${state.account}/workers/scripts/${NAME}`;
  tell("Taking it down...");
  if (everything) {
    await ask(key, "DELETE", `${script}?force=true`);
    await wrangler(["logout"]);
    rmSync(join(dir, "settings"), { recursive: true, force: true });
    rmSync(stateFile, { force: true });
  } else {
    // Without an address nobody can reach it, and it uses nothing.
    await ask(key, "POST", `${script}/subdomain`, { enabled: false, previews_enabled: false });
    remember({ up: false });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what] = process.argv.slice(2);
  mkdirSync(dir, { recursive: true });
  chmodSync(dir, 0o700);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => {
      for (const child of children) child.kill();
      process.exit(1); // without a word: whoever stopped it knows
    });
  try {
    if (what === "up") {
      await up();
      tell(`High Heavens is up on Cloudflare. Open this link, and keep it to yourself:

  ${cloudLink(cloudState())}

Open a table there and send your friend the link it shows. This computer can be off.
To take it down: npm run cloud down`);
    } else if (what === "down" || what === "delete") {
      await down(what === "delete");
      tell("High Heavens is not on Cloudflare any more.");
    } else {
      tell("Say what to do: npm run cloud up, npm run cloud down, or npm run cloud delete");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
