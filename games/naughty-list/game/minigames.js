'use strict';
// The 20 North Pole Party minigames. Everyone plays at once on their phone.
// Most are scored on the phone itself (the server just collects the scores);
// Tug-of-War and Hot Cocoa are run by the server because players affect each other.

const MINIGAMES = {
  dash: {
    title: 'Sleigh Dash',
    icon: '🛷',
    kind: 'ffa',
    how: 'Tap your phone as fast as you can to pull your sleigh to the finish.',
    phone: 'Tap the big button as fast as you can!',
    seconds: 10,
    better: 'high',
    unit: 'taps',
  },
  tug: {
    title: 'Candy Cane Tug-of-War',
    icon: '🍬',
    kind: 'team',
    how: 'Two teams. Tap as fast as you can to pull the rope to your side. Bigger teams don’t win automatically: it counts the average.',
    phone: 'Tap as fast as you can to pull for your team!',
    seconds: 12,
    better: 'high',
    unit: 'taps',
  },
  reflex: {
    title: "Rudolph's Reflexes",
    icon: '🔴',
    kind: 'ffa',
    how: "Watch Rudolph's nose on your phone. The second it lights up red, tap! Tap too early and you get a penalty. Three tries.",
    phone: 'Tap the moment the nose turns red. Not before!',
    seconds: 22,
    better: 'low',
    unit: 'ms',
  },
  stack: {
    title: 'Present Stack',
    icon: '🎁',
    kind: 'ffa',
    how: 'A present slides back and forth. Tap to drop it on the pile. Whatever hangs over the edge gets chopped off. Stack as high as you can.',
    phone: 'Tap to drop each present right on top of the last one.',
    seconds: 30,
    better: 'high',
    unit: 'presents',
  },
  memory: {
    title: 'Jingle Bell Memory',
    icon: '🔔',
    kind: 'ffa',
    how: 'Watch the bells light up on your phone, then tap them back in the same order. Every round adds one more bell.',
    phone: 'Watch the bells, then repeat the pattern.',
    seconds: 45,
    better: 'high',
    unit: 'bells',
  },
  cocoa: {
    title: 'Hot Cocoa Hot Potato',
    icon: '☕',
    kind: 'cocoa',
    how: 'Someone is holding a scalding cup of cocoa. Tap the marshmallows on your phone, then pass it to anyone you like. Whoever is holding it when it spills loses.',
    phone: 'If you get the cocoa, tap the marshmallows and pass it on. Fast!',
    seconds: 32, // the real spill time is random and secret
    better: 'high',
    unit: '',
  },
  flakes: {
    title: 'Snowflake Catch', icon: '❄️', kind: 'ffa', seconds: 20, better: 'high', unit: 'flakes',
    how: 'Snowflakes fall down your phone. Tap them to catch them. Don’t tap the coal: it costs you two.',
    phone: 'Tap the snowflakes, not the coal!',
  },
  swipe: {
    title: 'Wrap It Up', icon: '🎀', kind: 'ffa', seconds: 20, better: 'high', unit: 'swipes',
    how: 'Swipe in the direction of the arrow as fast as you can. Careful: a red arrow means swipe the OPPOSITE way.',
    phone: 'Swipe the way the arrow points. Red arrow? Swipe the other way!',
  },
  count: {
    title: 'Reindeer Roll Call', icon: '🦌', kind: 'count', seconds: 22, better: 'low', unit: 'off',
    how: 'A stampede runs across the TV. Count only the reindeer, not the other animals. Closest guess wins.',
    phone: 'Watch the TV and count the reindeer!',
  },
  snowball: {
    title: 'Snowball Fight', icon: '⛄', kind: 'ffa', seconds: 25, better: 'high', unit: 'hits',
    how: 'A snowman slides back and forth at the top of your phone. Flick your finger up to throw snowballs at him. Most hits wins.',
    phone: 'Flick up to throw snowballs at the snowman!',
  },
  elfsays: {
    title: 'Elf Says', icon: '🧝', kind: 'ffa', seconds: 22, better: 'high', unit: 'points',
    how: 'Tap the color only when it says “Elf says”. If the elf didn’t say it, don’t touch anything!',
    phone: 'Only tap when it says “Elf says”!',
  },
  whack: {
    title: 'Light Up the Tree', icon: '🎄', kind: 'ffa', seconds: 20, better: 'high', unit: 'ornaments',
    how: 'Ornaments light up on your phone. Tap them before they go dark. If Krampus pops up, don’t touch him.',
    phone: 'Tap the glowing ornaments. Not Krampus!',
  },
  dodge: {
    title: 'Sleigh Ride', icon: '🌲', kind: 'ffa', seconds: 25, better: 'high', unit: 'points',
    how: 'Drag your sleigh left and right to dodge the trees and grab the presents. Hit a tree and your ride is over.',
    phone: 'Drag to steer. Dodge trees, grab presents!',
  },
  trace: {
    title: 'Cookie Cutter', icon: '🍪', kind: 'ffa', seconds: 18, better: 'high', unit: '%',
    how: 'Trace the cookie shape on your phone with your finger, as neatly as you can. Then tap Done.',
    phone: 'Trace the shape with one finger, then tap Done.',
  },
  shell: {
    title: 'Present Shuffle', icon: '🎁', kind: 'shell', seconds: 40, better: 'high', unit: 'found',
    how: 'Watch the TV. The star goes under one present, then the presents get shuffled. Pick where the star ended up on your phone. Three rounds, each one faster.',
    phone: 'Watch the presents on the TV, then pick where the star is.',
  },
  math: {
    title: 'Elf School', icon: '🧮', kind: 'ffa', seconds: 20, better: 'high', unit: 'correct',
    how: 'Quick math! Answer as many sums as you can. Wrong answers cost you a point.',
    phone: 'Tap the right answer. Fast!',
  },
  unique: {
    title: 'Lonely Snowflake', icon: '🔢', kind: 'unique', seconds: 15, better: 'low', unit: '',
    how: 'Pick a number from 1 to 10. The lowest number that nobody else picked wins. Think about what everyone else will do.',
    phone: 'Pick the lowest number nobody else will pick.',
  },
  melt: {
    title: 'Snowman Meltdown', icon: '🫠', kind: 'melt', seconds: 16, better: 'high', unit: 's',
    how: 'Press and hold the button. The snowman melts at a secret moment. Whoever lets go last before he melts wins. Still holding when he melts? You get nothing.',
    phone: 'Hold the button. Let go before the snowman melts!',
  },
  pairs: {
    title: 'Stocking Match', icon: '🧦', kind: 'ffa', seconds: 35, better: 'high', unit: 'points',
    how: 'Flip the stockings two at a time to find matching pairs. Find them all fast for bonus points.',
    phone: 'Flip two at a time. Find the pairs!',
  },
  odd: {
    title: 'Odd Elf Out', icon: '🔍', kind: 'ffa', seconds: 25, better: 'high', unit: 'found',
    how: 'Every picture is the same except one. Tap the odd one out. The grid gets bigger every round.',
    phone: 'Find the one that’s different!',
  },
};

// The kind of skill each game tests. The game never plays two of the same style in a row.
const STYLE = {
  dash: 'mash', tug: 'mash',
  reflex: 'reflex', flakes: 'reflex', swipe: 'reflex', elfsays: 'reflex', whack: 'reflex',
  stack: 'skill', snowball: 'skill', dodge: 'skill', trace: 'skill',
  memory: 'memory', shell: 'memory', pairs: 'memory',
  count: 'brain', math: 'brain', odd: 'brain',
  cocoa: 'nerve', melt: 'nerve', unique: 'nerve',
};
for (const [k, g] of Object.entries(MINIGAMES)) g.style = STYLE[k] || 'other';

module.exports = { MINIGAMES, ORDER: Object.keys(MINIGAMES) };
