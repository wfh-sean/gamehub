import test from 'node:test'
import assert from 'node:assert/strict'
import { schedule, points, valid, stakes } from './src/shows.js'

test('every block includes all six shows, with fresh prompts and no adjacent repeats', () => {
  const rounds = schedule(18)
  for (let i = 0; i < 18; i += 6) {
    assert.equal(new Set(rounds.slice(i, i + 6).map((r) => r.id)).size, 6)
    if (i) assert.notEqual(rounds[i].id, rounds[i - 1].id)
  }
  for (const id of [3, 4])
    assert.equal(new Set(rounds.filter((r) => r.id === id).map((r) => r.data[0])).size, 3)
})

test('partial orders and forecasts only score completed matches', () => {
  const player = { answer: '012300' }
  assert.equal(
    points(
      {
        id: 0,
        data: [
          [0, 1, 2, 3],
          [1, 1, 1, 1],
        ],
      },
      player,
    ),
    50,
  )
  assert.equal(points({ id: 1, data: [0, 1, 3, 3, 0, 1, 0] }, player), 100)
})

test('price guesses must fit the catalog and score by distance', () => {
  const r = {
    id: 2,
    data: [
      ['A', 40],
      ['B', 80],
      ['C', 22],
    ],
  }
  assert.equal(points(r, { answer: [40, 81, 50] }), 195)
  for (const a of [
    [10, 10],
    [11, 12, 100],
    [11, 12, NaN],
  ])
    assert.equal(valid(2, a, {}), false)
})

test('votes for the studio count toward the vote share', () => {
  const p = { id: 'a', answer: 'A headline' }
  assert.equal(points({ id: 3 }, p, [p, { vote: 'a' }, { vote: 'house' }]), 175)
  assert.equal(points({ id: 4 }, p, [p, { vote: 'a' }]), 300)
  assert.equal(valid(3, '   ', p), false)
})

test('wheel caps losses and rejects unsupported bets', () => {
  const p = { score: 30, answer: 100 }
  assert.equal(points({ id: 5, data: 1 }, p), -30)
  assert.equal(points({ id: 5, data: 4 }, p), 300)
  assert.equal(valid(5, 300, p), false)
  assert.ok(stakes({ score: 1000 }).includes(300))
})
