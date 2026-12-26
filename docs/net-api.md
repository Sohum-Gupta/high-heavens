# What the table uses to play: `web/net.js`

Everything the table shows comes from one object, a **table**. Online tables and
games on one device have the same interface. The full list of fields is at the
top of [`web/net.js`](../web/net.js).

```js
import { connectTo, createLocal, invitationIn, timeLeft } from "./net.js";

const client = connectTo();
let table;
if (invitationIn(location.hash)) {
  const { open, players } = await client.door(location.hash);
  // Show a name field if `open`. Otherwise offer "That is me" and "Watch".
  table = await client.join(location.hash, { name: "Ben" });
} else {
  table = await client.create({
    name: "Ana",
    side: "random", // "norse", "greek"
    first: "random", // "host", "guest"
    minutes: 0, // or 5 to 180 for each player
    lesson: false, // true: the guided first game comes before the real one
  });
}
// On one device: table = createLocal({ names: ["Ana", "Ben"], first: "random" });
// Against the computer, which plays Greek here:
// table = createLocal({ names: ["Ana", "Computer"], computer: { seat: 1, level: "hard" } });

table.subscribe((state) => draw(state));
await table.choose(state.view.decision.choices[0].id);
```

| To                               | Call                                                                    |
| -------------------------------- | ----------------------------------------------------------------------- |
| go back to a table               | `client.myTables()`, then `client.open(id)`                             |
| get a lost seat back             | `client.reclaim(link, { seat, name }, signal)`: a table, or null for no |
| only watch                       | `client.watch(link)`                                                    |
| answer "That is me"              | `table.admit(ask.id, true)` for each of `state.asks`                    |
| play, take back                  | `table.choose(id)`, `table.undo()`, `table.redo()`                      |
| give up, play again              | `table.resign()`, `table.rematch({ swap })`                             |
| chat                             | `table.say(text)`                                                       |
| stop listening                   | `table.leave()`; the seat stays yours                                   |
| go on with a game on this device | `localGames()`, then `createLocal({ resume: kind })`                     |

## What to show when

- `status` is `"connecting"`, then `"lobby"` (show `link`, or "Getting an
  address" while it is null), `"playing"`, `"over"`, or `"gone"` (show `problem`).
- `view` is all that this player may see. `me` is their seat, or null for
  somebody who watches. On one device `me` changes with the turn, which is the
  moment to ask for the device to be passed on.
- `line.up` is false while the server does not answer. It mends itself. Show it,
  and leave the table as it is.
- `busy` is true while a choice is on its way. A second one is ignored, so no
  click counts twice. `choose` answers false when the table had moved on.
- `rematch` tells who offers another game and whether they want to swap sides. The
  other player accepts by calling `rematch` with the same `swap`.
- `timeLeft(state)` gives both clocks now. Ask it a few times a second.
- `view.result.by` can also be `"resign"` or `"time"`, besides what the rules know.
- A move by the other player arrives as a new state. Compare `view.log` with the
  one before to know what happened, and mind that undo makes it shorter.
- Names and chat are what people typed. Show them as text, never as HTML.

Failed calls throw an `Error` with a message for the player.

## Against the computer

`createLocal({ computer: { seat, level, pause } })` lets the computer play one
seat (0 Norse, 1 Greek). `level` is `"easy"`, `"medium"` or `"hard"`.

- `me` stays the seat of the person, and `view` never shows the computer's hand.
- The computer makes one choice at a time, each a new state, with at least
  `pause` milliseconds before each (900 unless given), but hardly any before it
  ends its turn, throws a card away or draws. `beat(ms)` makes these pauses, so that
  a page can cut them short (`web/tempo.js`). While it plays,
  `view.decision.kind` is `"wait"`, and `choose`, `undo` and `redo` answer false.
- `undo` takes back only the person's own choices, until they end their turn.
- `players[seat].computer` is the level, or null for a person.
- One game against the computer and one for two people are kept on a device.
  `createLocal({ resume: "computer" })` goes on with the same opponent. `rematch({ swap:
  true })` gives it the other side.
- Call `table.leave()` when the table closes, or the computer plays on.
- It thinks in a web worker (`game/bot-worker.js`), so animations keep running.

## The guided first game

`game/lesson.js` holds its steps. Its `play` and `viewFor` stand in for those of
`history.js` and `view.js`, and leave every other game as it is. In a lesson
`view.lesson` tells the step, and `view.decision` offers only what the step is
about. `choose` also takes `lesson:next` (read a pause) and `lesson:again` (try a
riddle again). Online, `rematch` skips the lesson at any time once both ask for it.
Alone it runs on `createLesson` in `web/lesson/solo.js`, which is never saved.

## Files

Put models and pictures anywhere under `web/`. The server compresses text, `.glb`,
`.hdr` and `.wasm` by itself, and browsers download a file again only when it has
changed.
