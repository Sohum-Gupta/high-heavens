// Saved tables: one JSON file each, replaced whole, so that a crash leaves
// either the old table or the new one. Seat keys are only kept as hashes, but
// the files do hold both hands.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function openStore(dir) {
  const folder = join(dir, "games");
  mkdirSync(folder, { recursive: true });
  const open = new Map(); // every table used since the server started
  const fileOf = (id) => join(folder, `${id}.json`);

  return {
    /** A table, or null. The id comes from a stranger and becomes a file name. */
    load(id) {
      if (open.has(id)) return open.get(id);
      if (!/^[0-9a-f]{8}$/.test(id)) return null;
      try {
        open.set(id, JSON.parse(readFileSync(fileOf(id), "utf8")));
        return open.get(id);
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },
    save(room) {
      const file = fileOf(room.id);
      writeFileSync(`${file}.new`, JSON.stringify(room), { mode: 0o600 });
      renameSync(`${file}.new`, file);
      open.set(room.id, room);
    },
  };
}
