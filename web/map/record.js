// The game's record, as the strategic map acts it out.

/** New lines since the view shown last, or null when the game is new or was taken back. */
export function news(shown, view) {
  if (!shown?.turn || view.log.length < shown.log.length) return null;
  const same = shown.log.every((e, i) => JSON.stringify(e) === JSON.stringify(view.log[i]));
  return same ? view.log.slice(shown.log.length) : null;
}

/**
 * The lines in the order in which they are seen: a wound before the fall that
 * it brings, a step before whom it crushes, and each end of a god only once.
 */
export function inOrder(events) {
  const list = [];
  let crushed = [];
  const gone = new Set();
  for (const e of events) {
    if (e.type === "smite") {
      crushed.push(e);
      gone.add(e.god);
    } else if (e.type === "consume") {
      gone.add(e.god);
      list.push(e);
    } else if (e.type === "perish" && gone.delete(e.god)) continue;
    else {
      const last = list.at(-1);
      if (last?.type === "fall" && ["damage", "poisoned"].includes(e.type) && last.god === e.god) list.splice(-1, 0, e);
      else list.push(e);
      if (e.type === "step" && crushed.length) {
        list.push(...crushed);
        crushed = [];
      }
    }
  }
  return [...list, ...crushed];
}
