// Serves the table on this computer only: `npm start`, then open the address
// shown. To play with a friend elsewhere, use `npm run play` instead.
//
//   PORT      where to listen (3000)
//   HOST      which network to listen on (127.0.0.1, this computer only)
//   HOSTS     other names this server is reached by, with commas in between
//   DATA_DIR  where games are saved (var/ in this folder)
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const { PORT = 3000, HOST = "127.0.0.1", HOSTS = "", DATA_DIR } = process.env;
const app = createApp({
  dir: DATA_DIR ?? fileURLToPath(new URL("../var", import.meta.url)),
  hosts: HOSTS.split(",").filter(Boolean),
});
app.server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${PORT} is taken. Try: PORT=${Number(PORT) + 1} npm start`
      : error,
  );
  process.exit(1);
});
app.server.listen(Number(PORT), HOST, () =>
  console.log(`High Heavens is at http://localhost:${PORT}/`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  });
