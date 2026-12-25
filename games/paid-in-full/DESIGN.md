# Paid in Full

A hundred people who owe money play six kids' games. Everybody who loses adds $10,000 to the pot. Go home debt-free and you win.

Everything here is ours: the crossing guards with mirror faces, the blue sweats, the sets, the Principal, the tunes. Two pieces of music are long out of copyright (the Dies irae chant and Strauss's Blue Danube). Nothing is taken from any TV show, and it should stay that way: no names, masks, outfits, sets, songs or lines from one.

## How a game runs

`lobby → letter → meet → [walk → play → tally → vote → verdict] x 6 → end`

- **letter**: pick one of three debts. A bigger debt buys help: one free mistake, or a small edge in every game.
- **vote**: after each of the first four games. More than half have to want out. The other survivors always split evenly, so the players decide. A tie means they play.
- Out in games 1 to 4, you wake up as somebody else in the crowd and take on their debt too. In the last two games, out is out.
- Home by vote: the pot is split evenly, and anybody whose share covers their debt counts as a winner on the shelf. Last one standing: the whole million, and anybody out who backed them goes home debt-free.

| | Game | On the phone | Planned losses among strangers |
|---|---|---|---|
| 1 | Red Light, Green Light | Hold RUN, let go before STOP, hold still (motion sensor) | down to about 58 |
| 2 | Lunchbox | Pick a lid blind, then trace that shape in candy twice, slowly | about 42 |
| 3 | Tug of War | Tap on the beat; one STEP IN per team, all together | one team, and half the other groups |
| 4 | Marbles | Hide 1 to 5, guess odd or even, lie about it; streetlights end it | half |
| 5 | Hopscotch | 14 pairs of glass; everybody knows a few answers | whoever is in front |
| 6 | Home Base | Move, shove, brace; with two left, hold HOME for four seconds | all but one |

## Files

- `src/engine.js` the rules, no screens. `src/view.js` what each phone may know. `src/room.js` seats and the refresh save.
- `src/tv.js` the TV page: phases, captions, overlays, quality levels. `src/show/*.js` one file per set: cameras, poses, what happens when.
- `src/stage/` the renderer. `src/stage/sets/*.js` the sets. `sculpt/` carves the people and props and traces the light. `score/` writes the music and the guard's chant.
- `src/lines.js` everything the Principal says.

## Changing things

- **A set, a prop or a person changed shape**: trace that set's light again, or it will look wrong (the console says "Light for X is out of date"):
  `gcc -O3 -march=native -ffast-math -fopenmp sculpt/bake.c -o /tmp/bake -lm && BAKE=/tmp/bake node sculpt/bake.mjs <set> 5 100 5`
- **Lines changed**: run `node build.mjs voice`. New recordings land in the repo's `clips/`; commit them.
- **Music**: `SF2=/path/FluidR3_GM.sf2 python3 score/score.py [piece ...]` (needs numpy, tinysoundfont, ffmpeg). The sound set is FluidR3 GM, MIT license.
- **Chant**: `python3 score/chant.py <folder with the five spoken words>` (needs pyworld).

## Slow screens

The TV page watches its own frame rate and steps down through six levels: lower resolution first, then no antialiasing, then no floor mirror, lens blur or fine texture. It remembers the level that worked.
