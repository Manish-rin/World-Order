import {
  securityStart,
  securityTurn,
  securityEffects,
  blocked,
  bind,
  isSecurity,
  treatyProblem,
  type SecurityDeal,
} from './security.ts'
import { profiles } from './worldStart'
import { policy, remember, foreignTurn, type Dossier, type Initiative } from './agents.ts'
import { trustBetween, baseline } from './relations.ts'
import countries from './countries.json' with { type: 'json' }

export type Nation = (typeof countries)[number]
export const all = countries.filter((c) => c.playable)
export const nations: Record<string, Nation> = Object.fromEntries(countries.map((c) => [c.id, c]))
export function compact(n: number, digits = 2) {
  const [unit, scale] = (Object.entries({ T: 1e12, B: 1e9, M: 1e6, K: 1e3, '': 1 }).find(
    ([, s]) => Math.abs(n) >= s,
  ) || ['', 1]) as [string, number]
  return +(n / scale).toFixed(digits) + unit
}
export const money = (v: number) => (v < 0 ? '−$' : '$') + compact(Math.abs(v))
export const pretty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const date = (day: number) =>
  new Date(Date.UTC(2026, 11, 21 + day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const clamp = (x: number, min = 0, max = 100) => Math.max(min, Math.min(max, x))
export type Deal = {
  id: string
  kind: SecurityDeal | 'Oil' | 'Trade' | 'Non-aggression' | 'Aid'
  qty: number
  price: number
  days: number
}
export type Treaty = Deal & {
  start: number
  end: number
  status: 'Cancelled' | 'Active' | 'Delivered' | 'Expired'
}
export type Msg = { you: boolean; text: string }
export type State = {
  version: 2
  security: ReturnType<typeof securityStart>
  memory: Record<string, Dossier>
  inbox: Initiative[]
  world: Record<string, { trust: number; day: number; actor: string; subject: string; accept: boolean }>
  player: string
  day: number
  cash: number
  gdp: number
  stability: number
  defense: number
  stock: number
  need: number
  released: boolean
  relief: boolean
  oilScenario?: boolean
  shortage: number
  news: { day: number; text: string }[]
  decisionCycle?: number
  report?: string
  policy: number[]
  relations: Record<string, number>
  contracts: Treaty[]
  chats: Record<string, Msg[]>
  drafts: Record<string, Deal>
  market: number
  used: Record<string, number>
  reviewed: boolean
}
export const departments = ['Public services', 'Industry & infrastructure', 'Defense', 'Foreign affairs']
// The budget sliders represent shares of a simulated 24%-of-GDP civilian and defense budget.
export function openingBudget(id: string, snapshot: boolean) {
  const f = profiles[id]
  const defense = !snapshot
    ? 22
    : !f.active
      ? 0
      : (f.spendingYear ?? 0) >= 2023
        ? Math.round(f.spending! / 0.24)
        : 10
  const services = Math.round(((90 - defense) * 36) / 68)
  return [services, 90 - defense - services, defense, 10]
}
export function newGame(player = 'IND', snapshot = true, oilScenario = !snapshot): State {
  const c = nations[player],
    gdp = c.gdp || 100e6
  return {
    player,
    version: 2,
    security: securityStart(snapshot),
    memory: {},
    inbox: [],
    world: {},
    day: 1,
    gdp,
    cash: gdp * 0.085,
    stability: 78,
    defense: 67,
    stock: 0,
    need: Math.round(clamp(gdp / 3908963, 50, 3000000)),
    released: false,
    relief: false,
    ...(snapshot ? { oilScenario } : {}),
    shortage: 0,
    policy: openingBudget(player, snapshot),
    relations: {},
    contracts: [],
    chats: {},
    drafts: {},
    market: 80,
    used: {},
    reviewed: false,
    news: [
      ...(oilScenario
        ? [
            {
              day: 1,
              text: 'Scenario · Oil prices rise as tanker delays disrupt shipping in the Arabian Sea.',
            },
          ]
        : []),
      {
        day: 1,
        text: snapshot
          ? 'World baseline · December 2026. Open Defense → World for conflicts, treaties and restrictions.'
          : 'Energy exporters invite bids for emergency crude supplies.',
      },
      { day: 1, text: c.name + ' opens a national review of public spending.' },
    ],
  }
}
export const producers = [
  'ARE',
  'SAU',
  'QAT',
  'OMN',
  'KWT',
  'IRQ',
  'USA',
  'BRA',
  'CAN',
  'NOR',
  'NGA',
  'RUS',
  'KAZ',
  'IRN',
  'MEX',
  'AGO',
  'AZE',
  'VEN',
  'GBR',
  'DZA',
  'LBY',
  'GUY',
  'COL',
  'IDN',
  'IND',
  'CHN',
  'MYS',
  'EGY',
  'ECU',
]
export const partner = (s: State) => (s.player === 'ARE' ? 'SAU' : 'ARE')
const hash = (id: string) => [...id].reduce((a, x) => (a * 31 + x.charCodeAt(0)) % 7919, 11)
export const relationship = (s: State, id: string) => trustBetween(s, s.player, id)
// Old ratings were hash-based. Rebase them without erasing changes earned during play.
export function migrate(input: State): State {
  if (input.version === 2) return input.security ? input : { ...input, security: securityStart() }
  const s = {
    ...input,
    version: 2 as const,
    security: securityStart(),
    memory: {} as State['memory'],
    world: {},
    inbox: [],
    relations: { ...input.relations },
  }
  for (const [id, score] of Object.entries(s.relations)) {
    const old =
      id === partner(s)
        ? 74
        : clamp(
            25 +
              (hash([id, s.player].sort().join('')) % 48) +
              (nations[id]?.region === nations[s.player].region ? 10 : 0),
          )
    s.relations[id] = clamp(baseline(id, s.player).score + score - old)
  }
  for (const d of s.contracts.slice().reverse())
    remember(s, d.id, 'Existing ' + d.status.toLowerCase() + ' agreement · ' + summary(d))
  return s
}
// Past world entries are immutable. Only the index changes as new events are inserted.
export function copyState(state: State): State {
  const { world, ...local } = state
  return { ...structuredClone(local), world: { ...world } }
}
export const attitude = (v: number) => (v >= 65 ? 'Friendly' : v < 40 ? 'Strained' : 'Neutral')
export const relationLabel = (a: string, b: string, trust: number) =>
  trust === 50 && baseline(a, b).score === 50 ? 'Unassessed' : attitude(trust)
export const remaining = (s: State) => Math.max(0, s.need - s.stock)
export const pending = (s: State) =>
  s.contracts.reduce((a, t) => a + (t.kind === 'Oil' && t.status === 'Active' ? t.qty : 0), 0)
export const cost = (t: Deal) => (t.kind === 'Oil' ? t.qty * t.price : t.kind === 'Aid' ? t.qty : 0)
export const reserved = (s: State) =>
  s.contracts.reduce((a, t) => a + (t.kind === 'Oil' && t.status === 'Active' ? cost(t) * 0.8 : 0), 0)
export const available = (s: State) => s.cash - reserved(s)
export const capacity = (s: State, id: string) =>
  blocked(s, s.player, id)
    ? 0
    : Math.max(
        0,
        (id === partner(s)
          ? Math.ceil(s.need * 0.6)
          : producers.includes(id)
            ? Math.ceil(s.need * (0.4 + (hash(id) % 7) / 10))
            : 0) - (s.used[id] || 0),
      )
export const lead = (s: State, id: string) => (id === partner(s) ? 14 : 6 + (hash(id) % 12))
export const price = (s: State, id: string) =>
  Math.round(s.market * (id === partner(s) ? 1 : 1 + ((hash(id) % 15) - 4) / 100))
export function offer(s: State, id: string, kind: Deal['kind'] = 'Oil'): Deal {
  return {
    id,
    kind,
    qty:
      kind === 'Aid'
        ? Math.ceil(s.gdp * 0.0002)
        : kind === 'Oil'
          ? Math.min(capacity(s, id), Math.max(remaining(s) - pending(s), 1))
          : 0,
    price: price(s, id),
    days: isSecurity(kind)
      ? kind === 'Armistice'
        ? 120
        : 365
      : kind === 'Oil'
        ? lead(s, id)
        : kind === 'Aid'
          ? 0
          : 180,
  }
}
export const effects = (s: State, p = s.policy) => {
  const gap = s.oilScenario !== false && s.day >= 19 && s.day < 31 ? remaining(s) / s.need : 0
  const trade = s.contracts.filter((t) => t.kind === 'Trade' && t.status === 'Active').length
  const pact = s.contracts.filter((t) => t.kind === 'Non-aggression' && t.status === 'Active').length
  const impact = securityEffects(s, s.player)
  const base = openingBudget(s.player, !!s.security.edition)
  const spend = p.reduce((a, b) => a + b, 0)
  return {
    balance: ((0.246 - impact.spending - (0.24 * spend) / 100) * s.gdp) / 365,
    growth:
      2.5 -
      impact.drag +
      (p[1] - base[1]) * 0.16 +
      Math.min(trade, 12) * 0.25 -
      gap * (s.relief ? 4 : 8),
    stability:
      impact.approval +
      (p[0] - base[0] + 1) * 0.013 +
      Math.min(pact, 4) * 0.02 -
      gap * (s.relief ? 0.47 : 1.2),
    defense: impact.readiness + (p[2] - base[2] + 1) * 0.025,
    spend,
  }
}
function post(s: State, text: string) {
  s.news.unshift({ day: s.day, text })
  s.news.length = Math.min(80, s.news.length)
}
function adjust(s: State, id: string, by: number) {
  s.relations[id] = clamp(relationship(s, id) + by)
}
export function advance(state: State): State {
  const s = copyState(state)
  if (s.day % 30 === 0 && decision(s)) {
    s.stability = clamp(s.stability - 2)
    post(s, 'The cabinet failed to reach a decision. Stability falls by two points.')
  }
  s.day++
  for (const t of s.contracts) {
    if (t.status !== 'Active' || t.end > s.day) continue
    if (t.kind === 'Oil') {
      t.status = 'Delivered'
      s.stock += t.qty
      s.cash -= cost(t) * 0.8
      post(
        s,
        nations[t.id].name +
          ' delivered ' +
          pretty(t.qty) +
          ' barrels. Final payment of ' +
          money(cost(t) * 0.8) +
          ' settled.',
      )
      adjust(s, t.id, 4)
      remember(s, t.id, 'Delivered ' + summary(t))
    } else {
      t.status = 'Expired'
      remember(s, t.id, 'Completed ' + summary(t))
      post(s, 'The ' + t.kind.toLowerCase() + ' agreement with ' + nations[t.id].name + ' expired.')
    }
  }
  securityTurn(s)
  foreignTurn(s)
  if (s.day % 30 === 1) {
    s.used = {}
    s.market = clamp(s.market - 5, 60, 105)
  }
  if (s.day % 7 === 0) {
    const id = all.filter((x) => x.id !== s.player)[hash(s.player + s.day) % (all.length - 1)].id
    if (!blocked(s, s.player, id)) adjust(s, id, Math.round((s.policy[3] - 8) / 2))
  }
  const e = effects(s)
  s.cash += e.balance
  s.stability = clamp(s.stability + e.stability - (available(s) < 0 ? 0.3 : 0))
  s.defense = clamp(s.defense + e.defense)
  s.gdp *= 1 + e.growth / 36500
  if (s.oilScenario !== false && s.day === 19)
    post(
      s,
      remaining(s)
        ? 'The fuel shortfall is weighing on output and stability.'
        : 'Emergency supplies avert a national fuel shortage.',
    )
  if (s.oilScenario !== false && s.day >= 19 && s.day <= 30 && remaining(s)) s.shortage++
  if (s.oilScenario !== false && s.day === 31) {
    s.report =
      s.shortage === 0
        ? 'Supply secured. No shortage days recorded.'
        : s.shortage + ' shortage days recorded. Regular shipments have resumed.'
    post(s, s.report)
  }
  if (s.day > 31 && s.day % 30 === 0) {
    s.stock = Math.max(0, s.stock - Math.round(s.need * 0.3))
    post(
      s,
      'Routine energy consumption draws down reserves. Your current stock is ' +
        pretty(s.stock) +
        ' barrels.',
    )
  }
  return s
}
export const summary = (d: Deal) =>
  isSecurity(d.kind)
    ? (d.kind === 'Alliance' ? 'Defense alliance' : d.kind === 'Peace' ? 'Peace treaty' : 'Armistice') +
      ' · ' +
      d.days +
      ' days'
    : d.kind === 'Oil'
      ? pretty(d.qty) + ' barrels at $' + d.price + ' each · ' + d.days + ' days'
      : d.kind === 'Aid'
        ? money(d.qty) + ' in development aid'
        : d.kind + ' pact · ' + d.days + ' days'
export function problem(s: State, d: Deal) {
  if (!nations[d.id]?.playable || d.id === s.player) return 'Select a foreign government.'
  if (
    !Number.isSafeInteger(d.days) ||
    !Number.isSafeInteger(d.qty) ||
    d.qty < 0 ||
    !Number.isFinite(d.price) ||
    d.price < 0 ||
    (!isSecurity(d.kind) && !['Trade', 'Non-aggression', 'Aid', 'Oil'].includes(d.kind))
  )
    return 'Invalid terms.'
  if (isSecurity(d.kind)) {
    if (d.days < 30 || d.days > 730) return 'Choose a guarantee of 30–730 days.'
    return treatyProblem(s, s.player, d.id, d.kind)
  }
  if (blocked(s, s.player, d.id))
    return 'Conflict or sanctions block normal agreements. Seek peace or lift sanctions.'
  if (d.kind === 'Aid' && (!d.qty || d.days !== 0)) return 'Invalid aid amount.'
  const limits = policy(s, d.id)
  if (!Number.isFinite(cost(d)) || cost(d) > available(s)) return 'Insufficient uncommitted funds.'
  if (d.kind === 'Oil') {
    if (!d.qty || d.qty < 0 || d.qty > capacity(s, d.id))
      return 'Insufficient export capacity. Request a fresh offer.'
    if (d.price < price(s, d.id) - limits.discount || d.days > 90 || d.days < lead(s, d.id))
      return 'Terms have changed. Request a fresh offer.'
  }
  if (d.kind === 'Trade' || d.kind === 'Non-aggression') {
    if (d.days < 30 || d.days > limits.duration)
      return 'The delegation requires a term between 30 and ' + limits.duration + ' days.'
    if (relationship(s, d.id) < (d.kind === 'Trade' ? limits.trade : limits.peace))
      return 'The delegation needs stronger ties. Try offering aid first.'
    if (s.contracts.some((t) => t.id === d.id && t.kind === d.kind && t.status === 'Active'))
      return 'This agreement is already active.'
  }
  return ''
}
export function sign(state: State, d: Deal) {
  if (problem(state, d)) return state
  const s = copyState(state)
  const oil = d.kind === 'Oil'
  s.cash -= cost(d) * (oil ? 0.2 : 1)
  if (oil) s.used[d.id] = (s.used[d.id] || 0) + d.qty
  s.contracts.unshift({
    ...d,
    start: s.day,
    end: s.day + d.days,
    status: d.kind === 'Aid' ? 'Delivered' : 'Active',
  })
  if (isSecurity(d.kind)) bind(s, s.player, d.id, d.kind, d.days)
  else
    adjust(s, d.id, d.kind === 'Aid' ? clamp(Math.round((d.qty / s.gdp) * 60000), 1, 15) : oil ? 2 : 6)
  post(s, 'Signed with ' + nations[d.id].name + ' — ' + summary(d) + '.')
  ;(s.chats[d.id] ??= []).push({ you: false, text: 'Agreement confirmed. ' + summary(d) + '.' })
  remember(s, d.id, 'Signed ' + summary(d)).last = d
  s.inbox = s.inbox.filter((i) => i.id !== d.id)
  delete s.drafts[d.id]
  return s
}
export function intervene(state: State, key: 'relief' | 'released' | 'spot') {
  const s = copyState(state)
  const qty = Math.max(0, remaining(s) - pending(s))
  const fee = key === 'relief' ? s.gdp * 0.0001 : key === 'spot' ? qty * (s.market + 22) : 0
  if (
    s.oilScenario === false ||
    s.day > 30 ||
    available(s) < fee ||
    (key !== 'spot' && s[key]) ||
    (key !== 'relief' && !qty)
  )
    return state
  s.cash -= fee
  if (key === 'released') {
    s.released = true
    s.stock += Math.min(qty, Math.ceil(s.need * 0.4))
    s.defense = clamp(s.defense - 4)
  }
  if (key === 'spot') s.stock += qty
  if (key === 'relief') s.relief = true
  post(
    s,
    key === 'relief'
      ? 'Transport subsidies approved for ' + money(fee) + '.'
      : key === 'spot'
        ? 'Emergency fuel purchased for ' + money(fee) + '.'
        : 'Strategic fuel released at the cost of four readiness points.',
  )
  return s
}

// Monthly decisions are based on the country's weakest indicators and rotating issues.
type Response = {
  title: string
  fee: number
  approval: number
  readiness: number
  output: number
  trust: number
}
export type Decision = { title: string; detail: string; choices: Response[]; id: string; until: number }
export function decision(s: State): Decision | null {
  const cycle = Math.floor((s.day - 1) / 30)
  if (!cycle || s.decisionCycle === cycle) return null
  const neighbors = all.filter(
    (n) => n.id !== s.player && n.region === nations[s.player].region && !blocked(s, s.player, n.id),
  )
  const peer = neighbors[hash(s.player + cycle) % neighbors.length] || nations[partner(s)]
  const opt = (
    title: string,
    fee: number,
    approval: number,
    readiness: number,
    output: number,
    trust: number,
  ) => ({ title, fee, approval, readiness, output, trust })
  const base = { id: peer.id, until: 30 * (cycle + 1) }
  const urgent = s.stability < 45 ? 0 : s.defense < 35 ? 1 : cycle % 5
  switch (urgent) {
    case 1:
      return {
        ...base,
        title: 'Regional security talks',
        detail:
          peer.name +
          ' invites you to joint disaster-response exercises. Defense officials want to modernize communications first.',
        choices: [
          opt('Upgrade emergency networks', 0.12, 1, 6, 0, 5),
          opt('Send a small delegation', 0.01, 0, 1, 0, 2),
          opt('Redirect field teams to public works', 0, 3, -4, 0.03, -3),
        ],
      }
    case 2:
      return {
        ...base,
        title: 'Technology partnership',
        detail:
          peer.name +
          ' proposes a joint chip research fund. Local manufacturers are asking for subsidies instead.',
        choices: [
          opt('Join the research fund', 0.24, -1, 0, 0.19, 9),
          opt('Subsidize domestic factories', 0.15, 2, 0, 0.08, -4),
          opt('Open talks without funding', 0, -1, 0, 0, 1),
        ],
      }
    case 3:
      return {
        ...base,
        title: 'Food price surge',
        detail:
          'A poor harvest pushes up food prices. ' +
          peer.name +
          ' offers to release grain from its reserves.',
        choices: [
          opt('Purchase emergency grain', 0.09, 5, 0, 0, 5),
          opt('Subsidize farmers', 0.17, 3, 0, 0.11, 0),
          opt('Lift import restrictions', 0, -2, 0, 0.03, 3),
        ],
      }
    case 4:
      return {
        ...base,
        title: 'Corridor financing',
        detail:
          peer.name +
          ' wants to expand regional transport links. The project could boost exports but will tie up capital.',
        choices: [
          opt('Fund a freight corridor', 0.35, 3, 0, 0.23, 8),
          opt('Upgrade customs only', 0.06, 1, 0, 0.04, 2),
          opt('Decline the project', 0, 0, 0, 0, -2),
        ],
      }
    default:
      return {
        ...base,
        title: 'Hospital strike',
        detail:
          'Health workers demand safer staffing ratios. A neighboring government offers to help train nurses.',
        choices: [
          opt('Expand public hospitals', 0.18, 8, 0, 0.02, 1),
          opt('Invite trainers from ' + peer.name, 0.05, 4, 0, 0, 6),
          opt('Reassign medical personnel', 0, 2, -3, 0, 0),
        ],
      }
  }
}
export function resolveDecision(state: State, index: number) {
  const issue = decision(state),
    option = issue?.choices[index]
  if (!issue || !option || available(state) < (option.fee * state.gdp) / 100) return state
  const s = copyState(state)
  s.decisionCycle = Math.floor((s.day - 1) / 30)
  s.cash -= (option.fee * s.gdp) / 100
  s.gdp *= 1 + option.output / 100
  s.stability = clamp(s.stability + option.approval)
  s.defense = clamp(s.defense + option.readiness)
  adjust(s, issue.id, option.trust)
  post(s, issue.title + ' — ' + option.title + '.')
  return s
}
