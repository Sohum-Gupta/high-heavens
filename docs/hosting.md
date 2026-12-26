# Playing with a friend

One person hosts on their computer. The other only opens a link in a browser,
from anywhere. It costs nothing and needs no account.

## On a Mac

1. Double-click **Play High Heavens.command**. The first time, it gets the free
   tunnel program from Cloudflare (about 20 MB), and Node.js if you do not have
   it (about 50 MB).
2. The table opens in your browser. Open a table, choose your side, who goes
   first and whether to use a clock.
3. Send your friend the link the table shows. When they open it and take their
   seat, the game starts.

Keep the Terminal window open while you play, and the lid of a laptop too.
Closing the window stops the game.

If macOS refuses to open the file the first time, open System Settings, Privacy
& Security, scroll down and choose **Open Anyway**.

## As a Mac app

```sh
xcode-select --install   # Apple's free command line tools, if you lack them
mac/build.sh             # from the game's folder
```

This puts High Heavens in the `Applications` folder of your home folder, or in
another folder if you name one: `mac/build.sh ~/Desktop`. It is the same game in a
window of its own, without Terminal. It hosts while it is open, so the link you send
works from anywhere, and your friend needs only a browser.

- **Game, Join a Friend with a Link** opens a game that your friend hosts.
- The title bar tells you when friends cannot reach the game.
- The app brings the game up to date at every start. A change to the app itself
  shows the time after.
- It plays from this folder, so leave the folder where it is. If you move it, run
  `mac/build.sh` again. The app and the launcher share the saved online games, but
  only one of them can run at a time.
- The window remembers your seats and unfinished games separately from your browser.

This app belongs to the Mac that made it. For a friend, make the one below.

## An app for a friend's Mac

```sh
mac/build.sh --share ~/Desktop
```

This makes two files, `High Heavens.zip` for Macs with an Apple chip (all since
late 2020) and `High Heavens (Intel).zip`. Each has the whole game in it. Your friend
can host, join your game with your link, or play the computer without internet. They
are also kept in this repository's releases, under **High Heavens for the Mac**; the
**Mac app** action, started by hand, makes them again.

Somebody in the app and somebody in a browser can play each other, whoever hosts.
Whoever joins always gets the host's version of the game, so an older app still fits.

macOS warns about apps from makers who do not pay Apple. The first time only:

1. Open the zip, move High Heavens to Applications and open it. Close the warning.
2. Open System Settings, Privacy & Security, scroll down and choose **Open Anyway**.

The art in it belongs to the publisher, so give it to people you play with, and do not
put it on a public page.

## Always on, on Cloudflare

The game can also live on Cloudflare's free plan, so that a link works while your
computer is off. It needs an account but no card. It is behind a password, which every
invitation carries, so friends only open the link you send.

1. In the Cloudflare dashboard, open Workers & Pages, choose **Create**, then import
   this repository from GitHub. Keep the suggested settings and deploy.
2. Open the new worker's Settings, Variables and Secrets, and add a **Secret** with the
   name `PASS`. Use a long password with letters and digits only. Until then the page
   says that it is not set up.
3. Open `https://<its address>/web/?pass=<the password>` and keep it as a bookmark.

Every push to `main` then publishes itself. Changing the secret locks everybody out
until they get a new link. At a daily limit of the free plan the game pauses until
midnight UTC, and it never costs anything. Tables nobody touched for 90 days go.
`npm run test:cloud` tries all of it on your own computer.

## With a terminal

You need [Node.js](https://nodejs.org/) 22 or newer.

| Command                  | Who can join                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `npm run play`           | A friend anywhere. On Windows and Linux, install `cloudflared` first.                 |
| `npm run play -- --home` | A friend on the same Wi-Fi. Nothing goes over the internet.                           |
| `npm start`              | Nobody else: only browsers on this computer, for one device or for trying things out. |

## Good to know

- **The first load takes some seconds.** Your friend downloads the table from your
  computer, first with light copies of the figures (about 5 MB until both armies
  stand). The full ones follow while you play. After that their browser keeps it
  for as long as the address stays the same.
- **A slow computer gets a plainer picture by itself**, step by step, until it runs
  smoothly. In the menu, Graphics can be set to full or simple instead.
- **The address is new at every start.** Your games are still there. Send the
  table's link again, and your friend chooses their name to get their seat back.
  You then see a question at the table, and say yes.
- **Lost connections mend themselves.** Nothing is lost, and a clock stands still
  while one of you is away. If the tunnel itself gets a new address in the middle
  of a game, send the new link.
- **Anybody with the link can watch**, but sees neither hand. Only the first one
  to sit down plays.
- **The host could cheat.** The games are saved on the host's computer, with both
  hands in them. Your friend has to trust you with that, as at a real table.
- Everything is kept in the `var` folder inside the game's folder: saved games and
  the downloaded programs. Delete it to start from nothing.
