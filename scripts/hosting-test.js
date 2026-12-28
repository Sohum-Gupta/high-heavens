// Stands in for Cloudflare's own service, to try scripts/cloud.js without an account:
//
//   npm run test:hosting
//   node scripts/hosting-test.js serve <port>   only stands in, for mac/try.sh
//
// It downloads the real tool and lets it send the whole game, here only. It answers
// for one new account, as Cloudflare's documentation describes it.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const seen = { files: 0, unknown: [] };
const cloud = { subdomain: null, script: null, enabled: false };
const server = createServer(async (request, response) => {
  const parts = [];
  for await (const part of request) parts.push(part);
  const body = Buffer.concat(parts);
  const path = new URL(request.url, "http://x").pathname.replace("/client/v4", "");
  const say = (result, status = 200, errors = []) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify({ success: status < 400, errors, messages: [], result, result_info: { page: 1, per_page: 50, count: 1, total_count: 1, total_pages: 1 } }));
  };
  const key = request.headers.authorization;
  if (key !== "Bearer test-key" && key !== "Bearer upload-key") return say(null, 401, [{ code: 10000, message: "Authentication error" }]);
  const on = `${request.method} ${path}`;
  const script = "/accounts/acc/workers/scripts/high-heavens";
  if (on === "GET /accounts") return say([{ id: "acc", name: "Test" }]);
  if (on === "GET /memberships") return say([{ id: "m", account: { id: "acc", name: "Test" } }]);
  if (on === "GET /user") return say({ id: "u", email: "nobody@example.com" });
  if (on === "GET /accounts/acc/workers/subdomain")
    return cloud.subdomain ? say({ subdomain: cloud.subdomain }) : say(null, 404, [{ code: 10007, message: "none yet" }]);
  if (on === "PUT /accounts/acc/workers/subdomain") return say({ subdomain: (cloud.subdomain = JSON.parse(body).subdomain) });
  if (on === `POST ${script}/assets-upload-session`) {
    const { manifest } = JSON.parse(body);
    seen.files = Object.keys(manifest).length;
    return say({ jwt: "upload-key", buckets: [[...new Set(Object.values(manifest).map((x) => x.hash))].slice(0, 5)] });
  }
  if (path === "/accounts/acc/workers/assets/upload") return say({ jwt: "upload-key" }, 201);
  if (on === `PUT ${script}`) {
    cloud.script = body.toString("latin1");
    return say({ id: "high-heavens", startup_time_ms: 1, deployment_id: "d", etag: "e", pipeline_hash: "p" });
  }
  if (path === `${script}/subdomain`) {
    if (request.method === "POST") cloud.enabled = JSON.parse(body).enabled;
    return say({ enabled: cloud.enabled, previews_enabled: false });
  }
  if (on === `DELETE ${script}`) return (cloud.script = null), (cloud.enabled = false), say(null);
  seen.unknown.push(on);
  say(null, 404, [{ code: 10007, message: "This Worker does not exist on your account." }]);
});
const only = process.argv[2] === "serve";
await new Promise((done) => server.listen(only ? Number(process.argv[3]) : 0, "127.0.0.1", done));
if (only) {
  let before = "";
  setInterval(() => {
    const now = cloud.enabled ? "up" : cloud.script ? "down" : "nothing";
    if (now !== before) console.log((before = now));
  }, 200);
  await new Promise(() => {});
}

const repo = fileURLToPath(new URL("..", import.meta.url));
const data = mkdtempSync(join(tmpdir(), "high-heavens-hosting-"));
// The address the game gets does not exist, so the answer from there is made up.
const patch = `data:text/javascript,const real=fetch;globalThis.fetch=(u,o)=>String(u).includes(".workers.dev/")?Promise.resolve(new Response("{}",{status:o.headers.cookie?200:401})):real(u,o)`;
async function run(what, key = "test-key") {
  const child = spawn(process.execPath, ["--import", patch, "scripts/cloud.js", what], {
    cwd: repo,
    env: { ...process.env, DATA_DIR: data, CLOUDFLARE_API_TOKEN: key, CLOUDFLARE_API_BASE_URL: `http://127.0.0.1:${server.address().port}/client/v4` },
  });
  let text = "";
  for (const from of [child.stdout, child.stderr]) from.on("data", (part) => (text += part));
  const status = await new Promise((done) => child.on("close", done));
  return { status, text };
}
const state = () => JSON.parse(readFileSync(join(data, "cloudflare/state.json"), "utf8"));
try {
  const first = await run("up");
  assert.equal(first.status, 0, first.text + seen.unknown);
  const { address, pass, up } = state();
  assert.ok(up && cloud.enabled && pass.length >= 16);
  assert.match(address, /^https:\/\/high-heavens\.gods-[0-9a-f]{8}\.workers\.dev$/);
  assert.ok(first.text.includes(`${address}/web/?pass=${pass}`));
  assert.ok(seen.files > 300, "all files are sent");
  assert.ok(cloud.script.includes(pass) && cloud.script.includes('"secret_text"'), "with its password, as a secret");
  assert.ok(!existsSync(join(data, "cloudflare/secrets.json")));
  if (process.platform !== "win32") assert.equal(statSync(join(data, "cloudflare/state.json")).mode & 0o77, 0);
  console.log(`up: ${seen.files} files`);

  assert.equal((await run("down")).status, 0);
  assert.ok(!cloud.enabled && cloud.script && !state().up);
  const again = await run("up");
  assert.equal(again.status, 0, again.text);
  assert.ok(cloud.enabled && state().pass === pass && state().address === address, "the same link works again");
  console.log("down, and up again with the same link");

  const refused = await run("up", "wrong-key");
  assert.equal(refused.status, 1);
  assert.match(refused.text, /Cloudflare/);
  console.log(`a refusal is told: ${refused.text.trim().split("\n").at(-1)}`);

  assert.equal((await run("delete")).status, 0);
  assert.ok(!cloud.script && !existsSync(join(data, "cloudflare/state.json")));
  console.log("deleted");
  if (seen.unknown.length) console.log("asked for more:", [...new Set(seen.unknown)].join(", "));
} finally {
  server.close();
  rmSync(data, { recursive: true, force: true });
}
