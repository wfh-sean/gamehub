export const shows = [
  [
    'Kitchen Catastrophe',
    '#ff774e',
    'Chef Pepper',
    'Stack each order left to right. Serve six before closing! 50 points per perfect dish.',
    '🍔',
  ],
  [
    'Weather Panic',
    '#40ebc3',
    'Gale Force',
    'Report the forecast on TV in order. Tap the matching weather symbols. 25 points per hit.',
    '🌪️',
  ],
  [
    'The Price Is Questionable',
    '#ffcc37',
    'Rich Deal',
    'Memorize these catalog prices! Enter all three from memory. Up to 100 points each.',
    '🛒',
  ],
  [
    'Breaking News',
    '#64beff',
    'Paige Turner',
    'Write a headline for the story. Then vote for your favorite rival.',
    '🎙️',
  ],
  [
    'Commercial Break',
    '#ff79be',
    'Sal Pitch',
    'Write a slogan to sell this product. Then vote for the best rival ad.',
    '📺',
  ],
  [
    'Wheel of Misfortune',
    '#c095ff',
    'Chip Chance',
    'Pick a stake. The wheel adds or takes that many points. Three winning slices out of six!',
    '🎰',
  ],
]
export const foods = ['🍞', '🥩', '🧀', '🥬', '🍅', '🥓']
export const sky = ['☀️', '🌧️', '❄️', '⚡', '🌪️', '🌈']
export const wheel = [1, -1, 2, -1, 3, -1]
const stories = [
  ['A raccoon wins the mayoral election', 'City Hall installs smaller doors'],
  ['The moon disappears during a first date', 'Local couple requests a refund'],
  ['A grandma breaks the speed limit on a sofa', 'Police lose suspect in cushions'],
  ['Scientists teach pigeons to text', 'Downtown covered in unread messages'],
  ['A sinkhole swallows a water park', 'New slide has no height limit'],
  ['Aliens return their first human', 'Earth refuses store credit'],
  ['A dentist finds buried treasure', 'Pirate finally flosses'],
  ['A dog inherits a luxury hotel', 'Guests must now fetch their own towels'],
]
const products = [
  ['Waterproof tea bags', 'All the ritual. None of the flavor.'],
  ['A treadmill for fish', 'Go against the current.'],
  ['Pre-chewed bubble gum', 'The first bite is on us.'],
  ['Self-folding pizza', 'A calzone with ambition.'],
  ['An inflatable anchor', 'For boats with commitment issues.'],
  ['A scented doorbell', 'Smell who’s coming!'],
  ['Emergency pocket gravy', 'Never face a dry situation alone.'],
  ['A reversible wedding cake', 'For better or for worse.'],
]
const catalog = [
  'Gold banana',
  'Pet wig',
  'Bathtub canoe',
  'Salad printer',
  'Cheese safe',
  'Tiny piano',
  'Gravy helmet',
  'Sock compass',
  'Glow ham',
  'Luxury gravel',
  'Silent drum',
  'Laser whisk',
]
const pick = (n) => Math.floor(Math.random() * n)
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i))
export function shuffle(a) {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = pick(i + 1)
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
export function schedule(count) {
  const news = shuffle(stories),
    ads = shuffle(products),
    items = shuffle(catalog),
    rounds = []
  while (rounds.length < count) {
    const ids = shuffle(shows.map((_, i) => i))
    if (rounds.length && ids[0] === rounds[rounds.length - 1].id) ids.reverse()
    for (const id of ids) {
      let data
      if (id === 0) data = list(6, (i) => list(4 + Math.floor(i / 2), () => pick(6)))
      if (id === 1) data = list(12, () => pick(6))
      if (id === 2) data = list(3, () => [items.pop(), 10 + pick(90)])
      if (id === 3) data = news.pop()
      if (id === 4) data = ads.pop()
      if (id === 5) data = pick(6)
      rounds.push({ id, data })
    }
  }
  return rounds
}
export const writing = (id) => id === 3 || id === 4
export const stakes = (p) => [0, 50, 100, Math.min(300, p.score)].filter((n, i, a) => a.indexOf(n) === i)
// The network supplies up to 100 points of credit. Losses never go below zero.
export function points({ id, data }, p, players) {
  const a = p.answer
  if (a == null) return 0
  if (id === 0)
    return data.filter((dish, i) => dish.join('') === a.slice(i * 6, i * 6 + dish.length)).length * 50
  if (id === 1) return data.filter((x, i) => String(x) === a[i]).length * 25
  if (id === 2)
    return data.reduce((sum, [, price], i) => sum + Math.max(0, 100 - 5 * Math.abs(price - a[i])), 0)
  if (id === 5) return Math.max(-p.score, a * wheel[data])
  const voters = players.filter((q) => q !== p && q.vote != null)
  return (
    50 + Math.round((250 * voters.filter((q) => q.vote === p.id).length) / Math.max(1, voters.length))
  )
}
export function valid(id, a, p) {
  if (id === 0) return typeof a === 'string' && /^[0-5]{6,36}$/.test(a)
  if (id === 1) return typeof a === 'string' && /^[0-5]{1,12}$/.test(a)
  if (id === 2)
    return (
      Array.isArray(a) && a.length === 3 && a.every((n) => Number.isInteger(n) && n >= 10 && n <= 99)
    )
  if (id === 5) return stakes(p).includes(a)
  return typeof a === 'string' && a.length <= 60 && a.trim().length > 0
}
