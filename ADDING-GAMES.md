# Adding a game to The Game Shelf

Site: https://tvgames.vercel.app (Vercel project `hoosier-hustle`, build `node build.mjs`, output `public`). Publishing is in [README.md](README.md).

Make a folder `games/<id>/` (small letters, numbers, dashes). Nothing else changes. It needs:

- `game.json`: `name`, `tag`, `how`, `min`, `max`, `time` ("10 to 18 min"), `color`, `order`. Optional `build` (a command run in that folder) and `font` (name + file under node_modules/@fontsource) for the cover.
- In `game.json`, also list what the TV page stores, if anything: `live` (sessionStorage keys that only exist to survive a TV refresh; the hub clears them whenever the game starts or ends) and `save` (localStorage keys that hold a game to finish another day).
- `cover.svg`: 300 x 390 box front. Prefix every id inside it with the game's id.
- `public/index.html`: the finished game, or let `build` make it. It is served at `/<id>/`.

The hub opens the game in a frame:

- TV: `/<id>/?tv&hub&code=ABCD`
- Phone: `/<id>/?hub&r=ABCD&id=<player id>&n=<name>` (skip the name screen when `hub` is there)

Rules for a game: the TV page runs the whole game (no server). Phones only send button presses. Show the join link as `/?r=CODE` so late players land in the hub.

`import { Link, party, rid } from '/kit.js'` gives:

- `new Link('<id>-v1', party.code, myId, isTV, (from, msg) => {}, up => {})` and `.send(msg)`. TV messages reach all phones; phone messages reach the TV.
- `party.id`, `party.name`, `party.tv`, `party.hub`
- The party's host always joins first, so "the first player" is a good host. `window.hubLead` on the TV is that person's id, if the game wants to follow a change.
- `party.won(playerId)` on the TV adds a win to the party scoreboard. `party.leave()` on the TV goes back to the shelf.
- `saves(true)` / `saves(false)` on the TV, for a game that can be finished another day: says whether there is a game worth saving right now. While it is on, ending the game asks "Save and end" or "End without saving", and the second one clears the `save` keys.
