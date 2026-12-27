import { schedule, shuffle, writing, valid, points } from './shows.js'
import { party, rid } from '/kit.js'

export function studio(send, render) {
  const s = JSON.parse(sessionStorage.getItem('surf-live') || 'null') || {
    players: [],
    rounds: [],
    index: 0,
    phase: 'lobby',
    token: rid(8),
  }
  const active = (p) => Date.now() - p.seen < 12000
  const current = () => s.rounds[s.index] || {}
  function change(phase, seconds = 0) {
    Object.assign(s, {
      phase,
      token: rid(8),
      duration: seconds,
      end: seconds ? Date.now() + 1000 * seconds : 0,
    })
  }
  function cue() {
    s.entries = []
    for (const p of s.players) Object.assign(p, { done: false, answer: null, vote: null, delta: 0 })
    change('intro', current().id === 2 ? 12 : 7)
  }
  function advance() {
    const { id, data } = current()
    if (s.phase === 'intro') return change('play', [45, 30, 30, 45, 45, 18][id])
    if (s.phase === 'play' && writing(id)) {
      const entries = s.players.filter((p) => p.answer).map((p) => [p.id, p.answer])
      if (entries.length) {
        entries.push(['house', data[1]])
        s.entries = shuffle(entries)
        s.players.forEach((p) => (p.done = false))
        return change('vote', Math.max(18, s.entries.length * 3))
      }
    }
    if (s.phase === 'play' && id === 5) return change('spin', 4)
    if (['play', 'spin', 'vote'].includes(s.phase)) {
      for (const p of s.players) {
        p.delta = points(current(), p, s.players)
        p.score += p.delta
      }
      return change('result', writing(id) ? 12 : 8)
    }
    if (s.phase === 'result') {
      if (s.index + 1 < s.rounds.length) {
        s.index++
        return cue()
      }
      change('final')
      const high = Math.max(...s.players.map((p) => p.score))
      for (const p of s.players) if (p.score === high && high > 0) party.won(p.id)
    }
  }
  s.seq ||= 0
  function publish() {
    const { phase, index, token, end, duration, entries } = s
    const { id, data } = current(),
      result = phase === 'result'
    const players = s.players.map(({ id, name, score, delta, done, answer }) => ({
      id,
      name,
      score,
      delta,
      done,
      progress: typeof answer === 'string' && !writing(current().id) ? answer : '',
      reveal: result ? answer : null,
    }))
    const live = s.players.filter(active)
    const lead = live.find((p) => p.id === window.hubLead) || live[0]
    const state = {
      phase,
      index,
      token,
      duration,
      entries,
      players,
      id,
      total: s.rounds.length,
      seq: ++s.seq,
      left: end - Date.now(),
      lead: lead?.id,
      live: live.map((p) => p.id),
    }
    if (result && writing(id))
      state.tally = entries
        .map(([key, text]) => ({
          text,
          author: players.find((p) => p.id === key)?.name || 'Studio',
          votes: s.players.filter((p) => p.vote === key).length,
        }))
        .sort((a, b) => b.votes - a.votes)
    if (id === 2)
      state.data = data.map(([item, cost]) => [item, result || phase === 'intro' ? cost : null])
    else if (writing(id)) state.data = data[0]
    else if (id !== 5 || result || phase === 'spin') state.data = data
    sessionStorage.setItem('surf-live', JSON.stringify(s))
    render(state)
    if (id === 1 && !result) delete state.data
    send(state)
  }
  function receive(from, m) {
    if (!m || !from || from === 'house' || typeof from !== 'string') return
    let p = s.players.find((q) => q.id === from)
    if (m.join) {
      if (!p) {
        if (s.players.length >= 12 || s.phase === 'final') return
        p = { id: from, name: String(m.join).slice(0, 20), score: 0, delta: 0 }
        s.players.push(p)
      }
      const wake = !active(p)
      p.seen = Date.now()
      if (wake) publish()
      return
    }
    if (!p || m.token !== s.token || (s.end && Date.now() >= s.end)) return
    const live = s.players.filter(active)
    const lead = live.find((q) => q.id === window.hubLead) || live[0]
    const { id } = current()
    if (p === lead && ['lobby', 'final'].includes(s.phase)) {
      if (m.action === 'leave') return party.leave()
      if (![6, 12, 18].includes(m.action) || live.length < 2) return
      s.players = live
      live.forEach((q) => (q.score = 0))
      s.rounds = schedule(m.action)
      s.index = 0
      cue()
    } else if (!p.done && s.phase === 'play' && valid(id, m.a, p)) {
      if (id < 2) {
        if (!m.a.startsWith(p.answer || '') || (id === 0 && m.a.length % 6)) return
        p.done = m.a.length === (id === 0 ? 36 : 12)
      } else p.done = true
      p.answer = m.a
    } else if (!p.done && s.phase === 'vote' && m.a !== from && s.entries.some(([key]) => key === m.a)) {
      p.vote = m.a
      p.done = true
    } else return
    if (['play', 'vote'].includes(s.phase) && s.players.every((q) => q.done)) advance()
    publish()
  }
  setInterval(() => {
    if (s.end && Date.now() >= s.end) {
      advance()
      publish()
    }
  }, 150)
  setInterval(publish, 1500)
  publish()
  return receive
}
