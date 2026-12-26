// Saved tables in the Durable Object's database, with the interface of
// server/store.js. Tables that nobody touched for 90 days are thrown away.
const LONG = 90 * 24 * 60 * 60 * 1000;
const MOST_OPEN = 20; // kept in memory

export function openStore({ sql }) {
  sql.exec("CREATE TABLE IF NOT EXISTS tables (id TEXT PRIMARY KEY, room TEXT NOT NULL, at INTEGER NOT NULL)");
  const open = new Map();
  function keep(room) {
    open.delete(room.id);
    open.set(room.id, room);
    if (open.size > MOST_OPEN) open.delete(open.keys().next().value);
  }
  return {
    load(id) {
      if (open.has(id)) return open.get(id);
      const [found] = sql.exec("SELECT room FROM tables WHERE id = ?", String(id)).toArray();
      if (!found) return null;
      const room = JSON.parse(found.room);
      keep(room);
      return room;
    },
    save(room) {
      const now = Date.now();
      if (room.status === "lobby") sql.exec("DELETE FROM tables WHERE at < ?", now - LONG);
      sql.exec("INSERT OR REPLACE INTO tables VALUES (?, ?, ?)", room.id, JSON.stringify(room), now);
      keep(room);
    },
  };
}
