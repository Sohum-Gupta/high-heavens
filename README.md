# High Heavens

A free, fan-made digital table for *High Heavens*, the board game by Ryan Lesser
([Wild Power Games](https://www.wildpowergames.com/)): Norse gods against Greek gods, for two
players. The game, its art and its figures belong to the publisher, all rights reserved. This
version is not made or approved by them ([credits](docs/credits.md)).

![Opening a table for a friend: the game can run on this Mac or on Cloudflare](docs/images/hosting.webp)

## Get the Mac app

- **[Download for Macs with an Apple chip](https://github.com/Sohum-Gupta/high-heavens/releases/download/mac-app/High-Heavens.zip)** (all since late 2020)
- [Download for Macs with an Intel chip](https://github.com/Sohum-Gupta/high-heavens/releases/download/mac-app/High-Heavens-Intel.zip)

About 125 MB, for macOS 13.5 or newer, with nothing else to install. Apple does not know this app,
so the first time macOS refuses to open it: close that message, open System Settings, Privacy &
Security, scroll down and choose **Open Anyway**.

## Play a friend

One of you hosts and sends a link. The other opens it in the app (Game, Join a Friend with a Link)
or in any browser. App and browser can play each other, whoever hosts.

- **On your Mac:** choose Play a friend online and open a table. It works while your app is open.
- **On Cloudflare:** choose Cloudflare there. The game runs in your own free account, so your Mac can
  be off. Take it down from the Game menu when you are done.

Without the app, get this repository and use [Node.js](https://nodejs.org/) 22 or newer:

```sh
npm start             # then open the address it prints: the computer, or one shared screen
npm run play          # with a link for a friend anywhere
npm run cloud up      # on Cloudflare, and `npm run cloud down` to take it down
```

On a Mac, a double-click on **Play High Heavens.command** does the same as `npm run play`.
All the ways and what to do when something goes wrong: [docs/hosting.md](docs/hosting.md).

## Playing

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
| `cloud/` | The game on Cloudflare, behind a password. `scripts/cloud.js` puts it up and takes it down |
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
npm run test:cloud                     # the Cloudflare version, on this computer
npm run test:hosting                   # putting it up and down, with a stand-in for Cloudflare
mac/build.sh --check                   # on a Mac: makes the app, opens an online game in it
```

`/web/figures.html?thor,athena&turn=0,1.57,3.14` shows single figures.
