# The computer player

`choose(view, { level })` in `game/bot.js` answers with the id of one choice. It gets the same view
as a person, so it never knows the other hand or the order of a draw pile. Where it looks ahead, it
deals those cards at random and plays on with the real rules.

| Level | What it does |
| --- | --- |
| easy | Looks at one action at a time and misjudges a little. For a first game |
| medium | Plans its whole turn, misjudges a little less |
| hard | Plans its whole turn more widely, then plays the other player's best answers to its 12 best plans and takes the plan that holds up best. It thinks at the start of its turn, for 2 seconds at most, and then does what it planned |

## Judging a position

Easy and medium use rules of thumb: `game/judgement.js`. Hard uses what it learned:

- `game/features.js` turns a position into 479 numbers: every god with its health, tokens and
  distance to the enemy home, the cards in hand and still to come, the damage each side could do,
  and the rules of thumb as a hint.
- `game/network.js` is a small neural network that makes one number of them: how likely a win is.
- `game/weights.js` holds what it learned. A program wrote it, so do not edit it by hand.

## How it learned

It played thousands of games against older versions of itself. A program then fitted the network to
who won from each position. Playing only against itself did not work: each version beat the last one
and still lost to the old hard computer. The version in use learned from about 7,000 games between
many different players.

New cards or a change in `features.js` need new training. Until then, the weights fit only the 48
cards of the base game.

## Checking a change

```sh
node scripts/duel.js hard medium 40       # 40 games, with who won and how long it thought
```

Results swing a lot: with 120 games, the share of wins is only sure to about 9 points either way.
