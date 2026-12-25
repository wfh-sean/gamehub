// The board. Names, places and pieces are our own.
export const DISTRICTS = [
  { id: 'A', name: 'Motel Row', color: '#2fa7a0' }, { id: 'B', name: 'Neon Alley', color: '#ee7f2b' }, { id: 'C', name: 'Wild Side', color: '#62b13a' },
  { id: 'D', name: 'Center Strip', color: '#3d82ea' }, { id: 'E', name: 'High Roller Row', color: '#a05ae0' }, { id: 'F', name: 'Diamond Heights', color: '#e9b52a' },
];
// at: space on the board. price: list price. rent: for sizes 1 to 4. up: price of each upgrade.
export const CASINOS = [
  { id: 0, d: 0, at: 1, name: 'The Rusty Cactus', short: 'Rusty Cactus', price: 500, rent: [80, 320, 950, 2100], up: 400, tag: 'Free ice. Mostly.' },
  { id: 1, d: 0, at: 3, name: 'The Lucky Toad', short: 'Lucky Toad', price: 500, rent: [80, 320, 950, 2100], up: 400, tag: 'Kiss him for luck.' },
  { id: 2, d: 0, at: 4, name: 'The Howling Coyote', short: 'Howling Coyote', price: 600, rent: [100, 380, 1100, 2350], up: 400, tag: 'Quiet hours: none.' },
  { id: 3, d: 1, at: 6, name: 'The Penny Palace', short: 'Penny Palace', price: 900, rent: [150, 540, 1500, 3100], up: 600, tag: 'Feed the pig.' },
  { id: 4, d: 1, at: 8, name: 'The Big Banjo', short: 'Big Banjo', price: 900, rent: [150, 540, 1500, 3100], up: 600, tag: 'Pickin’ and losin’.' },
  { id: 5, d: 1, at: 9, name: 'The Tin Rocket', short: 'Tin Rocket', price: 1000, rent: [170, 600, 1650, 3400], up: 600, tag: 'Blast off your paycheck.' },
  { id: 6, d: 2, at: 11, name: 'Gator Gulch', short: 'Gator Gulch', price: 1300, rent: [220, 760, 2100, 4100], up: 800, tag: 'Mind the front door.' },
  { id: 7, d: 2, at: 12, name: 'The Loan Shark', short: 'Loan Shark', price: 1300, rent: [220, 760, 2100, 4100], up: 800, tag: 'Easy terms. Big teeth.' },
  { id: 8, d: 2, at: 15, name: 'Dinomite', short: 'Dinomite', price: 1400, rent: [240, 820, 2250, 4400], up: 800, tag: 'Bets from 65 million BC.' },
  { id: 9, d: 3, at: 17, name: 'Kraken Cove', short: 'Kraken Cove', price: 1700, rent: [290, 980, 2650, 5000], up: 1000, tag: 'All hands on deck chairs.' },
  { id: 10, d: 3, at: 19, name: 'The Frostbite', short: 'Frostbite', price: 1700, rent: [290, 980, 2650, 5000], up: 1000, tag: 'Coldest slots in town.' },
  { id: 11, d: 3, at: 20, name: 'The Mothership', short: 'Mothership', price: 1800, rent: [310, 1050, 2850, 5400], up: 1000, tag: 'They come for the buffet.' },
  { id: 12, d: 4, at: 22, name: 'The Midnight Count', short: 'Midnight Count', price: 2100, rent: [360, 1200, 3250, 6000], up: 1200, tag: 'Dinner after dark.' },
  { id: 13, d: 4, at: 24, name: 'The Gilded Llama', short: 'Gilded Llama', price: 2100, rent: [360, 1200, 3250, 6000], up: 1200, tag: 'It spits gold.' },
  { id: 14, d: 4, at: 25, name: 'The Zeppelin', short: 'Zeppelin', price: 2200, rent: [380, 1280, 3400, 6400], up: 1200, tag: 'Rooms with a view of rooms.' },
  { id: 15, d: 5, at: 27, name: 'The Big Diamond', short: 'Big Diamond', price: 2600, rent: [450, 1500, 3950, 7300], up: 1500, tag: 'It is probably glass.' },
  { id: 16, d: 5, at: 30, name: 'The Colossus', short: 'Colossus', price: 2800, rent: [500, 1650, 4300, 8000], up: 1500, tag: 'Go big. Go home broke.' },
  { id: 17, d: 5, at: 31, name: 'The Royal Flush', short: 'Royal Flush', price: 3200, rent: [600, 2000, 5000, 9200], up: 1500, tag: 'Gold faucets. Gold everything.' },
];
export const N = 32;
export const SPACES = Array.from({ length: N }, () => null);
CASINOS.forEach(c => { SPACES[c.at] = { k: 'casino', c: c.id, name: c.short }; });
const put = (k, name, ...at) => at.forEach((i, n) => { SPACES[i] = { k, name: Array.isArray(name) ? name[n] : name, n }; });
put('start', 'Welcome Sign', 0); put('guard', 'Security', 10); put('jackpot', 'The Jackpot', 16); put('airport', 'Airport', 26);
put('alley', 'Back Alley', 2, 18, 28); put('lucky', 'Lucky Break', 7, 23); put('mono', ['Front Station', 'East Station', 'North Station', 'West Station'], 5, 13, 21, 29); put('tax', 'Tax Man', 14);
if (SPACES.some(s => !s)) throw 'board has a hole';
// Playing pieces.
export const PIECES = [
  { id: 'flamingo', name: 'Flamingo', color: '#ff5fa2', ink: '#b3306c' }, { id: 'slot', name: 'Slot Machine', color: '#ffc02e', ink: '#875c00' }, { id: 'martini', name: 'Cocktail', color: '#35c46a', ink: '#19733b' }, { id: 'disco', name: 'Disco Ball', color: '#2f8df0', ink: '#1a5fae' },
  { id: 'dice', name: 'Lucky Dice', color: '#e8352e', ink: '#a81f1a' }, { id: 'mic', name: 'Microphone', color: '#9b5cf0', ink: '#6a35b8' }, { id: 'tourist', name: 'The Tourist', color: '#ff8a3a', ink: '#a0480a' }, { id: 'cake', name: 'Wedding Cake', color: '#e9eef2', ink: '#566673' },
];
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
