# House Rules (our own property game, on a model Vegas Strip)

Two games share one miniature town. The host picks in the lobby:

- **Classic** (the default). Plays the way everybody already knows: take turns, two dice, buy or auction, collect rent, trade, build, last one standing.
- **Party rules**. The first version: everybody rolls at once, catch your visitors, rent is a gamble, vote in new rules, dirty tricks, secret goals.

2 to 8 players (1 works with computer players). Both save on the TV, so a game can continue another day.

No real casino names or logos. Nothing copied from any other board game: the places, prices, rents, cards, pieces, art and words are ours.

## Classic

Code: `src/classic/`. The town, seats, saving, sound and phone link are shared with Party rules.

### Rules
- One turn at a time, clockwise. Two dice, thrown from the phone (tap or flick), landing in the lake on the TV. Doubles go again, three in a row go to Security.
- Land on a free place: buy it at list price, or it goes to auction for everybody, any starting bid, including whoever passed. Can't afford it even by selling everything: straight to auction.
- Rent is automatic. All three casinos in a district double the bare rent and allow building.
- Building is stars, one to five, evenly across the district. The bank has 26 stars and 10 five-star signs. Sell back at half price, evenly. The town has 4 building sizes, so 0 to 5 stars use sizes 1, 2, 2, 3, 3, 4 (`sizes.js`), and gold stars standing on the space show the exact number: one to four small ones, or a single big one for five.
- Stations: $30, $60, $120, $240 for one to four owned. Utilities: 5 times the dice for one, 12 times for both.
- Two decks of 16, Back Alley and Lucky Break (`cards.js`). Taxes are $150. Passing the Welcome Sign pays $200.
- Security: just visiting on the corner. Get out by paying $60, with a card, or by rolling doubles. The third miss makes you pay and move. The Metal Detector corner sends you there.
- The Jackpot holds all taxes and fines, and landing on it takes everything. The host can switch it off.
- Mortgage for half the price, no rent meanwhile, pay it off with 10% on top. Not while the district has stars.
- Trade places, cash and get-out cards with anybody at any time. Both sides confirm on their phones. Nothing in a district with stars can be traded.
- Can't pay: sell, mortgage or trade (75 seconds, then the computer sells for you). If nothing covers it, everything goes to whoever is owed, or the bank auctions it.
- Broke means out. People who are out can clap, boo, honk or set off fireworks from their phone, or take over a computer player.
- The end: one left, or time is up and the richest wins (cash, places at list price, mortgaged ones at half, stars at cost). When time runs out, everybody gets one last turn. Default 60 minutes; the host can pick 45, 90 or no limit.
- No limit can't drag on forever: after 90 minutes every rent doubles, then again every 20 minutes, and after 3 hours it's the last round.
- Going first is an edge, so everybody else starts with $20 more for each player ahead of them.
- If the last real person goes broke, the game ends there. Nobody watches computers finish.

### Keeping it brisk
A computer turn takes about 10 seconds. Everybody can trade, build, mortgage and look around while they wait, and the phone suggests moves that would change something. The turn clock is 20 seconds to roll and 25 to buy; after two missed turns it drops to 7. A phone that went to sleep only gets its turns covered: trades wait for its owner, and nobody spends their money on stars until they've been gone 90 seconds.

### Board: 32 spaces, front left, going right along the front
Front (0..10): 0 Welcome Sign | A1 | Back Alley | A2 | A3 | Front Station | B1 | Lucky Break | B2 | B3 | 10 Security
Right (11..15): C1 | C2 | East Station | Buzz Power | C3 | 16 The Jackpot
Back (17..25): D1 | Back Alley | D2 | D3 | North Station | E1 | Polar Air | E2 | E3 | 26 Metal Detector
Left (27..31): F1 | Tax Man | West Station | F2 | F3

| District | Prices | Star | Rent bare | 1 | 2 | 3 | 4 | 5 stars |
|---|---|---|---|---|---|---|---|---|
| Motel Row | 70, 70, 80 | 50 | 5 to 10 | 30 to 40 | 85 to 110 | 220 to 260 | 350 to 400 | 500 to 560 |
| Neon Alley | 110, 110, 130 | 80 | 10 to 15 | 50 to 60 | 140 to 170 | 360 to 420 | 520 to 600 | 700 to 790 |
| Wild Side | 150, 150, 170 | 100 | 15 to 20 | 70 to 85 | 200 to 235 | 500 to 560 | 680 to 760 | 880 to 970 |
| Center Strip | 200, 200, 230 | 130 | 20 to 25 | 95 to 110 | 270 to 310 | 660 to 740 | 860 to 960 | 1,080 to 1,190 |
| High Roller Row | 250, 250, 290 | 160 | 25 to 30 | 120 to 145 | 350 to 410 | 810 to 920 | 1,040 to 1,160 | 1,280 to 1,410 |
| Diamond Heights | 320, 350, 390 | 200 | 30 to 50 | 160 to 225 | 460 to 640 | 1,030 to 1,350 | 1,290 to 1,680 | 1,560 to 2,100 |

Stations cost $180, utilities $140. Everybody starts with $1,500.

### How it's built
- `engine.js` holds the rules. The whole game is plain data in `s`, so it can be saved at any moment. Cash only moves through `hand()`, and `s.mint` counts what the bank has paid out, so all cash plus the Jackpot always equals `s.mint`.
- `bots.js`: computer players value a hand of places by what it could earn from everybody else, and trade when both sides come out ahead.
- `show.js` adds the dice, stars, owner frames and the velvet ropes to the stage. `dice.js` works out a real throw first, then relabels the faces so the numbers the rules rolled end up on top.
- `tv.js`, `phone.js`, `view.js`, `ui.js`, `lines.js`, `style.css`: the TV, the phones, what a phone may know, shared bits, Ray's lines, and styles.
- `town/base.js` builds either board. `art/signs-classic.webp` is the Classic sign sheet, laid out exactly like `signs.webp`. It has the prices painted on, so changing a price means painting it again.

## Party rules
- Everyone rolls at once on their phone: three dice, keep two, so you choose where you land.
- Live auctions: if you don't want a property, everybody bids from their phones.
- Rent isn't automatic: if you don't catch a visitor on your place, they get away with it. Caught visitors pay, or play that casino's game for double or nothing.
- Deals the game enforces: cash, places, free visits, a cut of rent, IOUs.
- Every few rounds the family votes in a new house rule.
- Nobody sits out: go broke and you start over, owing a cut to whoever broke you.
- Secret goals, dirty tricks, a headline every morning.

Board: Front (0..10): 0 Welcome Sign (payday) | A1 | Back Alley | A2 | A3 | Monorail | B1 | Lucky Break | B2 | B3 | 10 Security
Right (11..15): C1 | C2 | Monorail | Tax Man | C3 | 16 The Jackpot
Back (17..25): D1 | Back Alley | D2 | D3 | Monorail | E1 | Lucky Break | E2 | E3 | 26 Airport
Left (27..31): F1 | Back Alley | Monorail | F2 | F3

## The town
Axes: x right, z toward the camera, y up. The loop is 46 x 27.6 (STEP 4.6). Front lots sit inside the loop, all others outside. Everything is lifelike miniature: shallow focus, day and night, a monorail, a fountain lake in the middle.

The two games have slightly different towns. Party rules uses the original one, unchanged. In Classic the prices matter, so nothing may stand in front of a name:
- No palms or lamps in front of the spaces, only low flower tubs in the gaps.
- The monorail track is low, the side stations only have a platform on the park side, and North Station is a hall on its own lot. The big wheel is smaller and further from the back row.
- The resorts on Rusty Cactus and Tin Rocket are a bit smaller and stand further in (`IN` in `show.js`), or their towers would hide the spaces behind them.
- Between turns the camera shows the whole board, with the front row above the player cards and the back row below the boxes at the top (`home` in `classic/tv.js`).

`T.setBoard()` swaps the town and puts everything back.

News on the Classic TV: the last two things that happened sit next to the clock and fade after 12 seconds. Big news (a trade, a full district, the last round, rents going up) gets a banner in the same spot.
