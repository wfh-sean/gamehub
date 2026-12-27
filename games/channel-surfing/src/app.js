import { party, Link } from '/kit.js'
import { shows, foods, sky, wheel, stakes, writing } from './shows.js'
import { studio } from './studio.js'

const main = document.querySelector('main'),
  tv = party.tv
document.body.className = tv ? 'tv' : 'phone'
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const join = (array, f) => array.map(f).join('')
const tag = (x) => `<b class="tag">${x}</b>`
const btn = (label, index) => `<button data-key="${index}">${label}</button>`
const signed = (n) => (n > 0 ? '+' + n : n)
let state,
  me,
  end,
  previous = '',
  local = '',
  dish = '',
  pending,
  link,
  receive,
  lastSeq = 0
const send = (m) => link.send(m)
const hello = () => send({ join: party.name || 'Viewer' })
if (!party.code || (!tv && !party.id)) {
  main.innerHTML = '<a href="/">Open The Game Shelf to start a party</a>'
} else {
  link = new Link(
    'channel-surfing-v1',
    party.code,
    tv ? 'TV' : party.id,
    tv,
    (from, msg) => {
      if (tv) receive(from, msg)
      else if (from === 'TV' && msg.seq > lastSeq) {
        lastSeq = msg.seq
        render(msg)
      }
    },
    (up) => {
      if (up && !tv) hello()
    },
  )
  if (tv) receive = studio(send, render)
  else {
    setInterval(hello, 3000)
    setInterval(() => {
      if (pending) send(pending)
    }, 900)
    document.addEventListener('visibilitychange', hello)
  }
}
function controls() {
  if (tv) return '<p>Choose a length on the host’s phone</p>'
  if (state.lead !== party.id) return '<p>Waiting for the host…</p>'
  return (
    (state.live.length >= 2
      ? '<p>Choose your broadcast length</p>' +
        [6, 12, 18].map((n) => btn(n + ' shows · ' + n / 6 + '× each', n)).join('')
      : '<p>Waiting for a second viewer…</p>') + btn('Back to shelf', 'leave')
  )
}
function lobby() {
  return `<div class="lobby"><object data="cover.svg" type="image/svg+xml" aria-label="Channel Surfing"></object>
  <section>${tag('● ON AIR &nbsp; / &nbsp; ' + esc(party.code))}<h1>Tonight’s lineup</h1>
  <div class="guide">${join(shows, ([name, color], i) => `<div><em style="color:${color}">0${i + 1}</em> ${name}</div>`)}</div>
  <p>${state.live.length}/12 tuned in</p><div class="names">${join(
    state.players.filter((p) => state.live.includes(p.id)),
    (p) => `<span>${esc(p.name)}</span>`,
  )}</div>
  ${controls()}</section></div>`
}
function ranks() {
  const sorted = state.players.slice().sort((a, b) => b.score - a.score)
  return `<div class="ranks">${join(sorted, (p, i) => `<div class="${p === me || p.score === sorted[0].score ? 'mine' : ''}"><em>${sorted.findIndex(q => q.score === p.score) + 1}</em><span>${esc(p.name)}</span><small>${state.phase === 'result' ? signed(p.delta) : ''}</small>${p.score}</div>`)}</div>`
}
function results() {
  const { players, id, data, entries } = state
  if (state.phase === 'final') {
    const high = Math.max(...players.map((p) => p.score))
    const winners = players.filter(p => p.score === high)
    const title = winners.length > 1 ? winners.length + ' tied for first' : esc(winners[0].name)
    return `${tag('★ END OF BROADCAST ★')}<h1>${high ? title+' · '+high+' pts' : 'No ratings tonight!'}</h1>${ranks()}${controls()}`
  }
  let recap = ['50 pts per perfect dish', '25 pts per correct forecast', null, '', ''][id]
  if (id === 2) recap = data.map(([name, n]) => name + ' $' + n).join(' • ')
  if (id === 5) recap = 'Stake × ' + signed(wheel[data]) + ' · Scores stop at zero'
  if (writing(id)) {
    const top = state.tally[0]
    recap = top?.votes
      ? `“${esc(top.text)}” — ${esc(top.author)} · ${top.votes} vote${top.votes === 1 ? '' : 's'}`
      : 'No votes this round'
  }
  return `<h2>${recap}</h2>${ranks()}`
}
function spinner() {
  return `<div class="wheel ${state.phase === 'spin' ? 'spinning' : ''}" style="--stop:${1440 - (state.data || 0) * 60}deg">${join(wheel, (x, i) => `<b style="transform:rotate(${i * 60}deg) translateY(-17vmin)">${signed(x)}×</b>`)}</div>`
}
function broadcast() {
  const { id, phase, data, entries } = state
  if (phase === 'vote')
    return `<h2>${data}</h2><div class="entries">${join(entries, ([, text], i) => `<div><em>${i + 1}</em>${esc(text)}</div>`)}</div>`
  if (id === 0)
    return (
      '<h2>★ &nbsp; Dinner rush &nbsp; ★</h2><div class="orders">' +
      join(data, (row, i) => `<div><em>#0${i + 1}</em>${row.map((n) => foods[n]).join('')}</div>`) +
      '</div>'
    )
  if (id === 1)
    return (
      '<h2>12-hour outlook · Read across</h2><div class="forecast">' +
      join(
        data,
        (n, i) => `<div><em>${i === 11 ? 12 : i + 1} ${i === 11 ? 'AM' : 'PM'}</em>${sky[n]}</div>`,
      ) +
      '</div>'
    )
  if (id === 2) return '<h2>✦ &nbsp; Midnight shopping club &nbsp; ✦</h2>' + catalog()
  if (writing(id))
    return `<div class="poster"><b>${id === 3 ? '●  LIVE &nbsp; / &nbsp; NEWS 04' : '★  AS SEEN ON TV  ★'}</b><h1>${data}</h1></div><p>50 pts for an entry + up to 250 by vote</p>`
  return spinner() + '<p>Bet up to 100 on credit · Scores stop at zero</p>'
}
function catalog() {
  return (
    '<div class="catalog">' +
    join(state.data, ([name, cost]) => `<div>${name}<h1>$${cost ?? '??'}</h1></div>`) +
    '</div>'
  )
}
function remote() {
  const { id, data, phase, entries } = state
  if (!me) return 'Joining…'
  if (me.done) return `<h1>Locked in!</h1><p>Watch the TV</p>`
  if (phase === 'vote')
    return (
      '<p>Pick your favorite. One is from the studio!</p>' +
      join(entries, ([key, text], i) => (key === me.id ? '' : btn(i + 1 + ' · ' + esc(text), i)))
    )
  if (id === 0) {
    const row = data[local.length / 6]
    if (!row) return 'Serving…'
    return `<p>Order ${local.length / 6 + 1} / 6</p><div class="tray">${row.map((n) => foods[n]).join('')}</div>
    <div class="tray">${row.map((_, i) => foods[dish[i]] || '·').join(' ')}</div>
    <div class="keys">${join(foods, btn)}</div>${btn('Undo', 'undo')}${dish.length === row.length ? btn('Serve', 'serve') : ''}`
  }
  if (id === 1)
    return `<p>Copy the TV forecast in order</p><h1>${local.length} / 12</h1><p>${local
      .split('')
      .map((n) => sky[n])
      .join('')}</p><div class="keys">${join(sky, btn)}</div>`
  if (id === 2)
    return (
      '<form>' +
      join(
        data,
        ([name]) =>
          `<label>${name} · $10–99<input type="number" min="10" max="99" inputmode="numeric" required></label>`,
      ) +
      '<button>Lock prices</button></form>'
    )
  if (writing(id))
    return `<h2>${data}</h2><form><textarea required maxlength="60" placeholder="${id === 3 ? 'Headline' : 'Slogan'}…"></textarea><button>Send to studio</button></form>`
  return `<p>${me.score} points · Bet up to 100 on credit. No negative scores.</p>${stakes(me)
    .map((n) => btn(n ? 'Bet ' + n : 'Sit out', n))
    .join('')}`
}
function render(s) {
  if (s !== state) end = Date.now() + s.left
  const fresh = s.token !== state?.token
  state = s
  me = s.players.find((p) => p.id === party.id)
  if (fresh) {
    local = ''
    dish = ''
    pending = null
    previous = ''
  }
  if (me?.progress && me.progress.length > local.length) local = me.progress
  if (me?.done || (pending && me?.progress === pending.a)) pending = null
  const { phase, id, index, total, players, live, lead } = s
  const key = JSON.stringify(
    phase === 'lobby' || phase === 'final'
      ? [live, lead]
      : tv
        ? players.map((p) => p.done)
        : [me?.id, me?.done, local, dish],
  )
  if (previous === key) return
  previous = key
  document.body.dataset.show = phase === 'play' ? id : ''
  const [name, color, host, rule, icon] = shows[id] || []
  document.body.style.setProperty('--accent', color || '#ffe349')
  if (!tv && !me) {
    main.textContent = 'Waiting for a spot…'
    return
  }
  if (phase === 'lobby') {
    main.innerHTML = lobby()
    return
  }
  if (phase === 'final') {
    main.innerHTML = results()
    return
  }
  let body
  if (phase === 'intro') {
    body = `<section class="intro">${tag('WITH ' + host.toUpperCase())}<h1>${icon} ${name}</h1><p>${rule}</p>${id === 2 ? catalog() : ''}</section>`
    if (fresh && tv) announce(host, rule)
  } else if (phase === 'result') body = results()
  else if (phase === 'spin') body = spinner()
  else body = tv ? broadcast() : remote()
  main.innerHTML = `<header><b>CH 0${id + 1}</b><span>${name}</span><strong></strong></header>
    <article>${body}</article><footer>SHOW ${index + 1}/${total} &nbsp; ◆ &nbsp; ${phase === 'vote' ? 'VOTE' : phase === 'play' ? 'LIVE' : phase.toUpperCase()} &nbsp; ◆ &nbsp; ${players.filter((p) => p.done).length}/${players.length} LOCKED</footer>`
  tick()
}
function tick() {
  const clock = main.querySelector('strong')
  if (clock) clock.textContent = Math.max(0, Math.ceil((end - Date.now()) / 1000)) + 's'
}
setInterval(tick, 200)
function announce(host, rule) {
  try {
    const ctx = new AudioContext()
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.28), ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() - 0.5) * 0.24 * (1 - i / samples.length)
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.connect(ctx.destination)
    noise.onended = () => ctx.close()
    if (ctx.state === 'running') noise.start()
    else ctx.close()
  } catch {}
  if (!window.speechSynthesis) return
  const line = new SpeechSynthesisUtterance(host + ' here! ' + rule)
  line.lang = 'en-US'
  line.rate = 1.25
  line.pitch = 0.75 + state.id * 0.1
  speechSynthesis.cancel()
  speechSynthesis.speak(line)
}
function submit(a) {
  pending = { token: state.token, a }
  send(pending)
}
main.onclick = (e) => {
  const k = e.target.dataset.key
  if (tv || k == null) return
  const { phase, id, token } = state
  if (['lobby', 'final'].includes(phase)) return send({ token, action: k === 'leave' ? k : +k })
  if (phase === 'vote') return submit(state.entries[k][0])
  if (id === 5) return submit(+k)
  if (id === 0) {
    if (k === 'undo') dish = dish.slice(0, -1)
    else if (k === 'serve') {
      local += dish.padEnd(6, '0')
      dish = ''
      submit(local)
    } else if (dish.length < state.data[local.length / 6].length) dish += k
  }
  if (id === 1 && local.length < 12) submit((local += k))
  render(state)
}
main.onsubmit = (e) => {
  e.preventDefault()
  const text = main.querySelector('textarea')
  const answer = text ? text.value.trim() : Array.from(main.querySelectorAll('input'), (n) => +n.value)
  if (answer) submit(answer)
}
