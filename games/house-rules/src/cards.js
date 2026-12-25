// Everything written on a card: house rules, secret goals, dirty tricks, lucky breaks, daily news, and the district games.
// House rules the family votes in. soc = people enforce it themselves with the Busted button.
export const RULES = {
  rich: { n: 'Rich People Problems', d: 'The richest player pays double rent.' },
  poor: { n: 'Underdog Special', d: 'The poorest player pays no rent.' },
  robin: { n: 'Pass the Hat', d: 'Every morning the richest player gives the poorest $300.' },
  happy: { n: 'Happy Hour', d: 'Upgrades are half price.' },
  payday: { n: 'Fat Paychecks', d: 'The Welcome Sign pays double.' },
  loud: { n: 'Tourist Season', d: 'All rent goes up by half.' },
  tiny: { n: 'Small Fry', d: 'Size 1 casinos collect no rent.' },
  share: { n: 'Carpool', d: 'Share a space with someone and you each get $200.' },
  dbl: { n: 'Matching Dice', d: 'Keep two of the same number and get $400.' },
  two: { n: 'Budget Cuts', d: 'Everybody rolls two dice. No choosing.' },
  four: { n: 'Extra Dice', d: 'Everybody rolls four dice and keeps two.' },
  high: { n: 'High Stakes', d: 'Win a rent bet and the owner pays you. Lose and pay triple.' },
  snitch: { n: 'Hall Monitor', d: 'Catch a visitor and the city pays you $200 extra.' },
  slip: { n: 'Finders Keepers', d: 'Get away without paying and pocket $250.' },
  shy: { n: 'Mind Your Manners', d: 'Accuse the wrong person and pay them $300, not $100.' },
  gavel: { n: 'Estate Sale', d: 'New casinos always go to auction.' },
  pot: { n: 'Swear Jar', d: 'The Jackpot grows by $500 every morning.' },
  back: { n: 'Wrong Way', d: 'Everybody moves backward. Paydays still count.' },
  dirt: { n: 'Dirty Laundry', d: 'Everybody gets a dirty trick every other morning.' },
  noloan: { n: 'No Handouts', d: 'The bank stops lending.' },
  party: { n: 'Block Party', d: 'When anyone builds, everyone else gets $100.' },
  names: { n: 'No Names', d: 'Nobody may say another player’s name out loud.', soc: 1 },
  nums: { n: 'No Numbers', d: 'Nobody may say a number out loud.', soc: 1 },
  accent: { n: 'Accents Only', d: 'Everybody talks in an accent. Any accent.', soc: 1 },
  please: { n: 'Say Please', d: 'Ask for anything without saying please and you broke the rule.', soc: 1 },
  third: { n: 'Third Person', d: 'Nobody may say “I” or “me.”', soc: 1 },
  yes: { n: 'No Means Nothing', d: 'Nobody may say the word “no.”', soc: 1 },
  point: { n: 'Hands Down', d: 'No pointing. At the TV, at people, at anything.', soc: 1 },
  whisper: { n: 'Library Voices', d: 'Whispers only.', soc: 1 },
};
export const CLASH = [['rich', 'poor'], ['two', 'four'], ['tiny', 'loud']];
// Secret goals. pay = bonus at the end. need() gets (game helpers, player, length factor).
export const GOALS = {
  block: { n: 'Block Captain', d: 'Own all three casinos in any district.', pay: 3000 }, pairs: { n: 'Double Vision', d: 'Own two casinos in two different districts.', pay: 2500 }, ends: { n: 'Rich and Poor', d: 'Own a place on Motel Row and one in Diamond Heights.', pay: 2500 },
  four: { n: 'Well Traveled', d: 'Own a casino in {n} different districts.', pay: 2500, c: 4 }, mega: { n: 'Think Big', d: 'Own a size 4 mega resort.', pay: 3000 }, many: { n: 'Collector', d: 'Own more casinos than anyone.', pay: 2500 },
  cash: { n: 'Mattress Money', d: 'Finish with the most cash.', pay: 2500 }, clean: { n: 'Good Credit', d: 'Finish with {n} casinos, no debts and nothing pawned.', pay: 2500, c: 4 },
  catch: { n: 'Eagle Eye', d: 'Catch {n} visitors.', pay: 2500, c: 4, st: 'caught' }, slip: { n: 'Houdini', d: 'Get away without paying {n} times.', pay: 2500, c: 2, st: 'slipped' }, gavel: { n: 'Gavel Fever', d: 'Win {n} auctions.', pay: 2500, c: 3, st: 'auctions' },
  luck: { n: 'Hot Hand', d: 'Win {n} rent bets.', pay: 2500, c: 2, st: 'wins' }, deals: { n: 'Smooth Talker', d: 'Close {n} deals.', pay: 2500, c: 2, st: 'deals' }, tricks: { n: 'Bad Neighbor', d: 'Play {n} dirty tricks.', pay: 2500, c: 3, st: 'tricks' },
  rival: { n: 'It’s Personal', d: 'Finish ahead of {who}.', pay: 2500 }, broke: { n: 'Shark Bait', d: 'Be the reason someone goes broke.', pay: 3500, c: 1, st: 'broke', fix: 1 }, votes: { n: 'Swing Voter', d: 'Vote for the winning rule {n} times.', pay: 2000, c: 3, st: 'votes' },
  build: { n: 'Hard Hat', d: 'Build {n} upgrades.', pay: 2500, c: 7, st: 'built' },
};
// Dirty tricks. who: 'p' pick a player, 'c' pick someone's casino, 'd' pick a district, 'me' for yourself, 'sw' swap casinos, 'auto' works by itself. w = how often it shows up.
export const TRICKS = {
  audit: { n: 'Tax Audit', d: 'Somebody loses 15% of their cash to the Jackpot.', who: 'p', w: 3 },
  sue: { n: 'Lawsuit', d: 'Coin flip. Win $600 from them, or pay your lawyer $300.', who: 'p', w: 3 },
  inlaws: { n: 'The In-Laws', d: 'They park their RV at a casino. No rent there for 2 days.', who: 'c', w: 3 },
  health: { n: 'Health Inspector', d: 'A casino closes until its owner pays $400.', who: 'c', w: 3 },
  dark: { n: 'Power Cut', d: 'A whole district goes dark. No rent there tomorrow.', who: 'd', w: 2 },
  valet: { n: 'Valet Mix-Up', d: 'Trade places on the board with someone.', who: 'p', w: 2 },
  vip: { n: 'Fake Concierge', d: 'The next rent they collect goes to you.', who: 'p', w: 2 },
  shrimp: { n: 'Bad Shrimp', d: 'They only get two dice tomorrow.', who: 'p', w: 3 },
  pick: { n: 'Pickpocket', d: 'Take $300 from someone.', who: 'p', w: 3 },
  snoop: { n: 'Room Service', d: 'See someone’s cash and secret goal.', who: 'p', w: 2 },
  swap: { n: 'Crooked Deed', d: 'Trade one of your casinos for one of theirs that cost the same or less.', who: 'sw', w: 1 },
  load: { n: 'Loaded Die', d: 'Tomorrow you set one of your dice yourself.', who: 'me', w: 2 },
  coupon: { n: 'Coupon Book', d: 'Your next upgrade is half price.', who: 'me', w: 2 },
  lawyer: { n: 'Good Lawyer', d: 'Hold on to it. It blocks the next dirty trick against you.', who: 'auto', w: 3 },
};
// Lucky Break cards. do: small instruction the engine carries out.
export const LUCKY = [
  { t: 'You find $400 in a slot machine tray.', do: { cash: 400 } }, { t: 'You win a hot dog contest you didn’t enter.', do: { cash: 500 } }, { t: 'Your cousin finally pays you back. Some of it.', do: { cash: 300 } },
  { t: 'You get married by accident. Everybody gives you $100.', do: { each: 100 } }, { t: 'It’s your birthday somewhere. Everybody gives you $150.', do: { each: 150 } }, { t: 'You tip everybody $100. You felt rich for a second.', do: { each: -100 } },
  { t: 'You lose your hotel key. Again. Pay $200.', do: { pot: 200 } }, { t: 'Minibar. You opened one peanut. Pay $300.', do: { pot: 300 } }, { t: 'The magician “borrows” your watch. Pay $250.', do: { pot: 250 } },
  { t: 'A stranger hands you a dirty trick and walks away.', do: { trick: 1 } }, { t: 'You overhear something useful. Take a dirty trick.', do: { trick: 1 } }, { t: 'A high roller mistakes you for his nephew. Fly anywhere next turn.', do: { fly: 1 } },
  { t: 'A contractor owes you a favor. Your next upgrade is half price.', do: { coupon: 1 } }, { t: 'You’re in a photo with the mayor. Collect $150 for every casino you own.', do: { per: 150 } }, { t: 'Plumbing. Pay $100 for every casino you own.', do: { per: -100 } },
  { t: 'You guess the number of jellybeans. Win half the Jackpot.', do: { half: 1 } }, { t: 'A pigeon steals your lunch. You sue the pigeon and win $350.', do: { cash: 350 } }, { t: 'You are employee of the month. You don’t work here. Take $450.', do: { cash: 450 } },
];
// One headline each morning. d: true picks a district.
export const NEWS = {
  conv: { t: 'Dentist convention! Rent is doubled in {d} today.', d: 1 }, sale: { t: 'Lumber sale! Upgrades in {d} are half price today.', d: 1 }, bonus: { t: 'The city is feeling generous. Payday pays $500 extra today.' }, calm: { t: 'Quiet day on the Strip. Nothing in the news.' },
  heat: { t: 'It’s 114 degrees. {d} has a broken AC and collects half rent today.', d: 1 }, jack: { t: 'Somebody dropped $700 into the Jackpot.' }, fair: { t: 'Street fair! Everybody gets $100.' }, tour: { t: 'Tour buses! Size 3 and 4 casinos collect half again as much today.' },
};
// What you play for in each district.
export const GAMES = [
  { id: 'coin', n: 'Coin Flip', a: ['Heads', 'Tails'] }, { id: 'reels', n: 'Penny Slots', a: ['Cherries', 'Bells'] }, { id: 'race', n: 'Critter Race', a: ['Turtle', 'Chicken'] },
  { id: 'wheel', n: 'Big Wheel', a: ['Red', 'Blue'] }, { id: 'card', n: 'High Card', a: ['Higher', 'Lower'] }, { id: 'dice', n: 'Over or Under 7', a: ['Over', 'Under'] },
];
export const BOTS = [
  { n: 'Auntie Ante', eye: .95, risk: .15, greed: 1.0, mean: .3, deal: 1.0 }, { n: 'Dicey Dan', eye: .6, risk: .9, greed: 1.15, mean: .5, deal: .9 }, { n: 'Buffet Betty', eye: .7, risk: .35, greed: 1.3, mean: .2, deal: 1.1 }, { n: 'Nickel Nick', eye: .85, risk: .2, greed: .8, mean: .4, deal: .75 },
  { n: 'Miss Fortune', eye: .75, risk: .5, greed: 1.0, mean: .95, deal: .95 }, { n: 'Big Lou', eye: .5, risk: .65, greed: 1.2, mean: .6, deal: 1.0 }, { n: 'Sir Foldsalot', eye: .8, risk: .05, greed: .9, mean: .1, deal: 1.05 }, { n: 'Cousin Chip', eye: .65, risk: .55, greed: 1.1, mean: .45, deal: 1.05 },
];
