import { blocked, type SecurityDeal } from './security.ts'
import countries from './countries.json'
import { destinations, keyOf, marketWeight, marketsFor, trustBetween } from './relations.ts'
import type { State, Deal } from './game.ts'
const actors = countries.filter((c) => c.playable)
const byId = Object.fromEntries(actors.map((c) => [c.id, c]))
import agendas from '../data/priorities.json'
const priorities: Record<string, string> = agendas
const fuels = new Set(
  'ARE SAU QAT OMN KWT IRQ BRA CAN NOR NGA RUS KAZ IRN MEX AGO AZE VEN GBR DZA LBY GUY COL MYS ECU'.split(
    ' ',
  ),
)
export function interests(id: string) {
  const c = byId[id],
    perCapita = c.gdp / Math.max(1, c.pop)
  const focus = priorities[id]
  const buyers = marketsFor(id)
  return {
    focus,
    buyers,
    security:
      /regional security|border security|national security|territorial security|maritime security|Baltic security|sovereignty|ceasefire|peace talks|regime security|peninsula security/.test(
        focus,
      ) || ['RUS', 'CHN', 'ISR', 'PSX'].includes(id),
    energy: fuels.has(id),
    income: perCapita,
  }
}
export type Dossier = {
  withdrawals: number
  refusals: number
  events: string[]
  notes: string[]
  last?: Deal
}
export type Initiative = {
  id: string
  kind: SecurityDeal | 'Trade' | 'Non-aggression'
  day: number
  text: string
}
export function remember(s: State, id: string, description: string, note?: string) {
  const d = (s.memory[id] ??= { withdrawals: 0, refusals: 0, events: [], notes: [] })
  d.events = [...d.events, 'Day ' + s.day + ' · ' + description].slice(-12)
  if (note) d.notes = [...new Set([...d.notes, note.slice(0, 180)])].slice(-12)
  return d
}
export function policy(s: State, id: string) {
  const p = interests(id),
    trust = trustBetween(s, s.player, id)
  const resistance = Math.min(10, (s.memory[id]?.withdrawals || 0) * 2)
  const leverage = marketWeight(id, s.player)
  const threshold = 43 - leverage * 2 + resistance + (p.security ? 4 : 0)
  return {
    trade: threshold,
    peace: threshold + 10 + (p.security ? 4 : 0),
    discount:
      trust >= 65 ? Math.max(0, 2 + Number(leverage >= 3 && !p.energy) - Math.floor(resistance / 3)) : 0,
    duration: trust >= 65 ? 730 : trust >= 50 ? 365 : 90,
  }
}
export const clip = (x: number) => Math.max(0, Math.min(100, x))
// Nearest partners by great-circle distance, including across the date line.
const rad = Math.PI / 180
const portfolios = Object.fromEntries(
  actors.map((a) => {
    const proximity = (b: typeof a) =>
      Math.sin(a.y * rad) * Math.sin(b.y * rad) +
      Math.cos(a.y * rad) * Math.cos(b.y * rad) * Math.cos((a.x - b.x) * rad)
    const nearest = actors
      .filter((b) => a !== b)
      .sort((b, c) => proximity(c) - proximity(b))
      .slice(0, 7)
      .map((b) => b.id)
    return [a.id, [...new Set([...(destinations[a.id] || []).slice(0, 7), ...nearest])]]
  }),
)
// Each delegation evaluates its own partners once per month. An approach only succeeds
// when the counterpart also sees value. The player never signs automatically.
export function foreignTurn(s: State) {
  const cycle = Math.floor((s.day - 1) / 30)
  let featured = ''
  for (let i = (s.day - 1) % 30; i < actors.length; i += 30) {
    const a = actors[i].id
    if (a === s.player) continue
    const opts = portfolios[a],
      agenda = interests(a)
    let best = -Infinity,
      b = ''
    for (const k of opts) {
      if (blocked(s, a, k)) continue
      const prior = s.world[keyOf(a, k)]
      const trust = trustBetween(s, a, k)
      const energyMatch = agenda.energy !== fuels.has(k)
      const value =
        trust +
        marketWeight(a, k) * (agenda.security ? 5 : 7) +
        (energyMatch ? 3 : 0) +
        (byId[k].region === byId[a].region ? 5 : 0) -
        (prior && s.day - prior.day < 90 ? 44 : 0) -
        (k === s.player ? (s.memory[a]?.withdrawals || 0) * 8 + (s.chats[a]?.length ? 25 : 0) : 0)
      if (value > best) {
        best = value
        b = k
      }
    }
    if (!b || best < 45) continue
    if (b === s.player) {
      const limits = policy(s, a),
        trust = trustBetween(s, a, b)
      const kind = trust >= limits.peace && interests(a).security ? 'Non-aggression' : 'Trade'
      if (
        trust < (kind === 'Trade' ? limits.trade : limits.peace) ||
        s.drafts[a] ||
        s.contracts.some((c) => c.id === a && c.kind === kind && c.status === 'Active') ||
        s.inbox.some((m) => m.id === a)
      )
        continue
      const text =
        'We propose a ' +
        kind.toLowerCase() +
        ' pact. Our priorities include ' +
        interests(a).focus +
        '. Would you like to discuss terms?'
      s.inbox.unshift({ id: a, kind, text, day: s.day })
      s.inbox.length = Math.min(s.inbox.length, 16)
      ;(s.chats[a] ??= []).push({ text, you: false })
      remember(s, a, 'Proposed a ' + kind.toLowerCase() + ' pact.')
      continue
    }
    const key = keyOf(a, b),
      last = s.world[key]
    if (last && s.day - last.day < 30) continue
    const before = trustBetween(s, a, b)
    const security = interests(a).security && before >= 65
    const recipient = interests(b)
    const threshold = security
      ? 72
      : recipient.security
        ? 62
        : recipient.income > 30000
          ? 59
          : recipient.energy
            ? 55
            : 52
    const accept = before + marketWeight(b, a) * 4 >= threshold
    const subject = security
      ? 'security dialogue'
      : agenda.energy && !recipient.energy
        ? 'energy exports'
        : /climate|disaster|cyclone/.test(agenda.focus)
          ? 'climate resilience'
          : 'market access'
    s.world[key] = { trust: clip(before + (accept ? 1 : -1)), day: s.day, actor: a, subject, accept }
    if (!featured)
      featured =
        byId[b].name +
        (accept ? ' agrees to talks with ' : ' declines talks with ') +
        byId[a].name +
        ' on ' +
        subject +
        '.'
  }
  s.inbox = s.inbox.filter((i) => s.day - i.day < 30)
  if (featured && s.day % 4 === 0) s.news.unshift({ day: s.day, text: featured })
  if (s.day % 8 === 0) {
    const buyers = actors.filter((x) => x.id !== s.player && !fuels.has(x.id))
    const a = buyers[(Math.floor(s.day / 8) + cycle) % buyers.length].id
    const supplier = [...fuels]
      .filter((b) => b !== s.player && !blocked(s, a, b) && trustBetween(s, a, b) >= 40)
      .sort(
        (x, y) =>
          marketWeight(y, a) - marketWeight(x, a) || trustBetween(s, a, y) - trustBetween(s, a, x),
      )[0]
    if (supplier) {
      s.used[supplier] = (s.used[supplier] || 0) + Math.ceil(s.need * 0.15)
      s.market = Math.min(105, s.market + 2)
      s.news.unshift({
        day: s.day,
        text:
          byId[a].name +
          ' contracts crude from ' +
          byId[supplier].name +
          '. Benchmark oil reaches $' +
          s.market +
          '/bbl.',
      })
    }
  }
  s.news.length = Math.min(s.news.length, 80)
}
export const pairContext = (s: State, id: string) =>
  Object.entries(s.world)
    .filter(([key]) => key.startsWith(id) || key.endsWith(id))
    .sort((a, b) => b[1].day - a[1].day)
    .slice(0, 3)
    .map(([key, m]) => ({
      partner: byId[key.replace(id, '')].name,
      subject: m.subject,
      day: m.day,
      accepted: m.accept,
    }))
