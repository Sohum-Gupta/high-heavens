# High Heavens

A digital table for *High Heavens* by Ryan Lesser (Wild Power Games): Norse gods against Greek
gods, for two players. Private and for our own play. The rules, names, art and figures belong to the
publisher, all rights reserved.

## Playing

On a Mac, double-click **Play High Heavens.command**. It starts the game and makes a free Cloudflare
link for your friend; see [docs/hosting.md](docs/hosting.md). `mac/build.sh` makes a Mac app that
does the same in a window of its own, and `mac/build.sh --share <folder>` one to give to a friend. Anywhere else, with Node 22 or newer:

```sh
npm start          # then open the address it prints
```

New to it? **Learn to play** on the start page is a guided first game of a few minutes. Two friends can
also take it together: choose "A lesson for you both" when you open an online table.

You can play a friend online, play the computer (easy, medium, hard), or share one screen.
Drag to turn the table, scroll to come closer. The buttons on the left show the whole board or look
from behind your own side. M opens the strategic map: the whole war flat and at a glance. Point at a
god there to see how far it walks and strikes; D shows where the enemy can strike next. The game can
be played on either, and changed over at any moment. Browsers without 3D get the map alone.

## What is where

| Folder | What it holds |
| --- | --- |
| `game/` | The rules, without any screen: board, gods, powers, what each player may see, the computer player |
| `game/pantheons/` | One file per pantheon with its cards. An expansion starts here |
| `game/lesson.js` | The guided first game: its words, its positions, and what each step allows |
| `server/` | Tables, seats, clocks and saving for online play ([docs/net-api.md](docs/net-api.md)) |
| `web/` | The page: 3D table (`web/table/`), strategic map (`web/map/`), teacher (`web/lesson/`), figures (`web/figures/`), art, sounds, music |
| `cloud/` | The always-on version on Cloudflare, behind a password |
| `mac/` | The Mac app: a window around the page, which runs the launcher |
| `tools/figures/` | How the painted figures are made |
| `tools/sounds/` | How the sounds and the music are made; where they come from: `web/sounds/CREDITS.md`, `web/music/CREDITS.md` |
| `docs/rulings.md` | How open rules questions were settled |
| `docs/computer.md` | How the computer player thinks, and how the hard one learned |

## Checking

```sh
npm test                               # rules, cards, server
npm run simulate                       # many random games
npm run compare                        # the engine beside a second version of the rules (tests/reference.js)
node scripts/clicks.js 1 1 together    # whole games in a browser by mouse clicks (needs Playwright);
                                       # also "computer" and "online"
mac/build.sh --check                   # on a Mac: makes the app, opens an online game in it
```

`/web/figures.html?thor,athena&turn=0,1.57,3.14` shows single figures.
