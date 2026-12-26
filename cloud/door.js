// The password in front of everything. It answers whoever does not have it, and
// says nothing (null) for those who may go in.
const COOKIE = "high-heavens-pass";
const A_YEAR = 60 * 60 * 24 * 365;

async function same(a, b) {
  const [x, y] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))),
  );
  const [p, q] = [new Uint8Array(x), new Uint8Array(y)];
  return p.reduce((sum, byte, i) => sum | (byte ^ q[i]), 0) === 0;
}

export async function door(request, pass) {
  // Without a password set it stays shut, rather than open to everybody.
  if (!pass) return page("This table is not set up yet.", 503);
  const url = new URL(request.url);
  const given = url.searchParams.get("pass");
  if (given !== null) {
    if (!(await same(given.trim(), pass))) return page("That is not the password.", 403);
    // On to the same address without it. The browser keeps what follows the #.
    url.searchParams.delete("pass");
    return new Response(null, {
      status: 302,
      headers: {
        location: `${url.pathname}${url.search}`,
        "cache-control": "no-store",
        "set-cookie": `${COOKIE}=${encodeURIComponent(pass)}; Path=/; Max-Age=${A_YEAR}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }
  const kept = request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`))?.[1];
  if (kept && (await same(kept, encodeURIComponent(pass)))) return null;
  if (url.pathname.startsWith("/api/"))
    return Response.json({ error: "Open the link you were sent once more." }, { status: 401 });
  return page("This is a private table. Open the link you were sent, or enter the password.", 401);
}

const page = (words, status) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Private table</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at 30% 40%,#17325c,#0b0e1e 70%);color:#e9e4d6;font:18px/1.5 system-ui,sans-serif}form{max-width:22rem;padding:2rem;text-align:center}input,button{box-sizing:border-box;width:100%;margin-top:.8rem;padding:.7rem 1rem;border-radius:8px;border:1px solid #c89b4a;font:inherit}input{background:#070a16;color:inherit}button{background:#c89b4a;color:#1a1206;font-weight:600;cursor:pointer}</style>
<form action="/web/"><p>${words}</p>${status === 503 ? "" : '<input name="pass" type="password" aria-label="Password" autocomplete="current-password" required><button>Go in</button>'}</form>
<script>document.forms[0].action += location.hash</script></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
