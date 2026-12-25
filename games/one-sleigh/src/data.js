export const $ = s => document.querySelector(s), { min, max, sin, cos, abs, hypot, PI, random: rnd } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), pick = a => a[rnd() * a.length | 0], mix = a => a.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const COL = ['#e8443a', '#f4b23c', '#3fb58a', '#4a9fe0', '#e87fb0', '#a583e0', '#f07f35', '#b8d14a'], SX = 560, GY = 960;
export const GIFTS = { socks: ['Socks', '#3fa7a0'], candle: ['Candle', '#e58fb0'], fryer: ['Air fryer', '#5b6b8c'], wine: ['Wine', '#a8324a'], puzzle: ['Puzzle', '#f0a93c'], coal: ['Coal', '#3a3540'] };
export const WHY = {
  socks: ['Cold feet since October', 'Every pair has a hole', 'Steps in dog water daily', 'Wears sandals in the snow'],
  candle: ['The house smells like fish', 'Owns eleven. Wants twelve', 'Power bill is overdue', 'Thinks vanilla is a personality'],
  fryer: ['Lives on frozen nuggets', 'Oven is full of pans', 'Wants fries at midnight', 'Burned the ham again'],
  wine: ['In-laws are staying a week', 'Hosting. Already crying', 'Has three toddlers', 'It has been a year'],
  puzzle: ['Retired. Bored stiff', 'Has a big empty table', 'Loves a missing piece', '1,000 pieces, zero friends'],
  coal: ['Reheats fish at work', 'Never uses a turn signal', 'Replies all', 'Regifted last year\u2019s gift', 'Takes calls on speaker'],
};
export const JOBS = {
  reins: ['Reins', 'Drag up and down to fly. Dodge what you can.'], gifts: ['Gifts', 'Tap a gift to drop it. Line the target up with the chimney.'],
  list: ['The List', 'Only you know who gets what. Read it out loud.'], cannon: ['Snow Cannon', 'Tap where you want to shoot. Look at the TV.'],
  deer: ['Reindeer', 'Look at the TV for what they want. Then feed them.'], fix: ['Repairs', 'When something breaks, fix it fast.'],
  lamp: ['Spotlight', 'Light up a house before the drop for double points.'], stove: ['Stove', 'Keep it warm. Too cold and every phone ices over.'],
};
export const DEER = ['Kevin', 'Denise', 'Gary', 'Linda'], TREAT = { carrot: 'Carrot', cookie: 'Cookie', pep: 'Pep talk' };
export const REG = {
  burbs: ['The Suburbs', 'Forty houses, one shared opinion about lawns.', 'steeple'], city: ['Downtown', 'Tall buildings. Taller rent.', 'tower'], farm: ['Farm Country', 'It\u2019s flat. Watch for the silos anyway.', 'silo'],
  beach: ['The Beach', 'Eighty degrees. The coats stay on.', 'palm'], ski: ['Ski Country', 'Everyone here owns a second fleece.', 'pine'], home: ['The Last Street', 'A storm, no sleep, and one street to go.', 'tower'],
};
export const TW = {
  none: ['Clear skies', 'Nothing weird. Enjoy it.'], flip: ['Backwards reins', 'Up is down. Down is up.'], nog: ['Spiked eggnog', 'Somebody got into it. The sleigh won\u2019t fly straight.'], clue: ['Smudged list', 'The gifts washed off. Only the reasons are left.'],
  quick: ['Musical chairs', 'Jobs swap again and again.'], wind: ['Crosswind', 'Gusts push the gifts around. Trust the target.'], mute: ['Silent Night', 'No talking. Point, mime, panic.'],
};
export const BRK = { runner: ['Runner\u2019s loose', 'Steering is mush'], sack: ['Sack\u2019s stuck', 'No gifts can drop'], cannon: ['Cannon\u2019s frozen', 'No snowballs'] };
