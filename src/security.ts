import {
  profiles,
  initialAllies,
  guaranteed,
  restricted,
  penalties,
  crises,
  crisisLevel,
  inheritedOccupation,
  zones,
  unarmed,
  protectors,
  restrictions,
} from './worldStart'
import countries from './countries.json'
import geography from '../data/sectors.json'
import { keyOf, marketWeight, trustBetween, baseline } from './relations.ts'
import { interests, remember } from './agents.ts'
import { available, copyState, type State, type Deal } from './game.ts'

const states = countries.filter((n) => n.playable)
const country = Object.fromEntries(states.map((n) => [n.id, n]))
const name = (id: string) => country[id].name
export const sectors: Record<string, number[][]> = geography.sectors
const adjacent: Record<string, string[]> = geography.adjacent
const limit = (v: number, hi = 100) => Math.min(hi, Math.max(0, v))
export type Posture = 'Advance' | 'Hold' | 'Withdraw'
export type Settlement = 'Peace' | 'Armistice'
export type SecurityDeal = 'Alliance' | Settlement
export type Order =
  | Posture
  | 'Mobilize'
  | 'Stand down'
  | 'Declare war'
  | 'Impose sanctions'
  | 'Lift sanctions'
  | 'Return territory'
type Pair = { a: string; b: string }
export type War = Pair & {
  since?: string
  limited?: boolean
  start: number
  orders: Record<string, Posture>
  pressure: number
  losses: Record<string, number>
  displaced: number
  offered: number
}
type Bond = Pair & { kind: SecurityDeal; end: number }
type Force = {
  mobilized: boolean
  changed: number
  readiness: number
  treasury: number
  stability: number
  output: number
  losses: number
  replaced: number
  displaced: number
  damage: number
  fatigue: number
}
type Security = {
  edition?: string
  lifted?: string[]
  returned?: string[]
  pressure?: Record<string, number>
  wars: War[]
  sanctions: (Pair & { start: number })[]
  bonds: Bond[]
  forces: Record<string, Force>
  control: Record<string, string[]>
  log: { day: number; text: string }[]
  warning: Record<string, number>
}
export function securityStart(snapshot = false): Security {
  const s: Security = {
    wars: [],
    sanctions: [],
    bonds: [],
    forces: {},
    control: {},
    log: [],
    warning: {},
  }
  if (!snapshot) return s
  s.edition = '2026-12-22'
  s.pressure = Object.fromEntries(Object.entries(crises).map(([id, c]) => [id, c.level]))
  s.pressure.PSX = 3
  s.pressure.LBN = 2
  s.lifted = []
  s.returned = []
  function front(a: string, b: string, since: string, limited = false) {
    const start = 1 - Math.round((Date.parse(s.edition!) - Date.parse(since)) / 86400000)
    s.wars.push({
      a,
      b,
      start,
      since,
      limited,
      pressure: 0,
      orders: { [a]: limited ? 'Hold' : 'Advance', [b]: 'Hold' },
      losses: { [a]: 0, [b]: 0 },
      displaced: 0,
      offered: 0,
    })
  }
  front('RUS', 'UKR', '2022-02-24')
  front('USA', 'IRN', '2026-02-28', true)
  front('ISR', 'IRN', '2026-02-28', true)
  s.log = [
    {
      day: 1,
      text: 'Russia–Ukraine · Full-scale war since February 2022. Initial control from 15 December 2026.',
    },
    {
      day: 1,
      text: 'Iran conflict · US and Israeli involvement modeled as limited hostilities. No ground front assumed.',
    },
  ]
  return s
}
const involves = (p: Pair, id: string) => p.a === id || p.b === id
export const other = (p: Pair, id: string) => (p.a === id ? p.b : p.a)
const pair = (p: Pair, a: string, b: string) => (p.a === a && p.b === b) || (p.b === a && p.a === b)
export const warsOf = (s: State, id: string) => s.security.wars.filter((p) => involves(p, id))
export const warWith = (s: State, a: string, b: string) => s.security.wars.find((p) => pair(p, a, b))
export const bond = (s: State, a: string, b: string) =>
  s.security.bonds.find((p) => pair(p, a, b)) ??
  (guaranteed(s, a, b) ? { a, b, kind: 'Alliance' as const, end: Infinity } : undefined)
export const sanctions = (s: State, a: string, b: string) =>
  s.security.sanctions.some((p) => p.a === a && p.b === b) || !!restricted(s, a, b)
export const blocked = (s: State, a: string, b: string) =>
  !!warWith(s, a, b) ||
  s.security.sanctions.some((p) => pair(p, a, b)) ||
  [restricted(s, a, b), restricted(s, b, a)].some(
    (p) => p?.scope === 'Trade suspension' || p?.scope === 'Broad restrictions',
  )
export const allies = (s: State, id: string) => [
  ...(initialAllies(s, id) ?? []),
  ...s.security.bonds.filter((p) => p.kind === 'Alliance' && involves(p, id)).map((p) => other(p, id)),
]
export const occupied = (s: State, home: string, by?: string) =>
  s.security.control[home]?.filter((owner) => owner && (by ? owner === by : owner !== home)).length || 0
export const lossOfControl = (s: State, id: string, by?: string) =>
  Math.min(8, occupied(s, id, by) + inheritedOccupation(s, id, by))
const gdp = (id: string) => country[id].gdp || 1e8
const empty = (): Force => ({
  mobilized: false,
  changed: -30,
  readiness: 67,
  treasury: 0.085,
  stability: 78,
  output: 1,
  losses: 0,
  replaced: 0,
  displaced: 0,
  damage: 0,
  fatigue: 0,
})
const force = (s: State, id: string) => s.security.forces[id] ?? empty()
const update = (s: State, id: string) => (s.security.forces[id] ??= empty())
const readiness = (s: State, id: string) => (id === s.player ? s.defense : force(s, id).readiness)
const funds = (s: State, id: string) => (id === s.player ? available(s) / s.gdp : force(s, id).treasury)
const stability = (s: State, id: string) => (id === s.player ? s.stability : force(s, id).stability)
export function military(s: State, id: string) {
  const f = force(s, id),
    pop = country[id].pop
  const profile = s.security.edition ? profiles[id] : undefined
  const regular =
    profile?.active ??
    Math.round(
      Math.min(
        pop * 0.009,
        Math.pow(pop, 0.72) * Math.pow(gdp(id) / 1e5, 0.28) * (interests(id).security ? 0.006 : 0.0035),
      ),
    )
  const reserve = profile ? (profile.reserve ?? 0) : Math.round(regular * 0.65)
  const progress = f.mobilized ? limit((s.day - f.changed) / 7, 1) : 0
  const active = Math.max(0, regular + Math.round(progress * reserve) - f.losses + (f.replaced || 0))
  const economy = id === s.player ? s.gdp : gdp(id) * f.output
  const power =
    Math.pow(active, 0.52) *
    Math.pow(economy / 1e6, 0.32) *
    (0.2 + readiness(s, id) / 100) *
    (1 - f.fatigue / 160) *
    (funds(s, id) < 0 ? 0.55 : 1) *
    (1 - lossOfControl(s, id) * 0.07) *
    (1 - crisisLevel(s, id) * 0.04)
  return {
    ...f,
    regular,
    reserve,
    active,
    progress,
    power,
    readiness: readiness(s, id),
    stability: stability(s, id),
    economy,
  }
}
function event(s: State, text: string) {
  const item = { day: s.day, text }
  for (const log of [s.news, s.security.log]) {
    log.unshift(item)
    if (log.length > 80) log.pop()
  }
}
function shift(s: State, a: string, b: string, change: number, subject: string) {
  const trust = limit(trustBetween(s, a, b) + change)
  if (a === s.player || b === s.player) {
    const id = a === s.player ? b : a
    s.relations[id] = trust
    remember(s, id, name(a) + ' · ' + subject)
  } else s.world[keyOf(a, b)] = { day: s.day, actor: a, subject, trust, accept: change > 0 }
}
function domestic(s: State, id: string, cost: number, approval: number) {
  if (id === s.player) {
    s.cash -= s.gdp * cost
    s.stability = limit(s.stability + approval)
  } else {
    const f = update(s, id)
    f.treasury -= cost
    f.stability = limit(f.stability + approval)
  }
}
function sever(s: State, a: string, b: string) {
  if (a !== s.player && b !== s.player) return
  const id = a === s.player ? b : a
  s.inbox = s.inbox.filter((m) => m.id !== id)
  delete s.drafts[id]
  for (const t of s.contracts)
    if (t.id === id && t.status === 'Active' && (t.kind === 'Trade' || t.kind === 'Oil')) {
      t.status = 'Cancelled'
      event(
        s,
        t.kind +
          ' agreement with ' +
          name(id) +
          ' cancelled.' +
          (t.kind === 'Oil' ? ' The deposit is forfeited.' : ''),
      )
      remember(s, id, t.kind + ' contract cancelled.')
    }
}
const inPact = (s: State, a: string, b: string) =>
  [a, b].includes(s.player) &&
  s.contracts.some(
    (t) => t.kind === 'Non-aggression' && t.status === 'Active' && t.id === (a === s.player ? b : a),
  )
export function orderProblem(s: State, a: string, b: string, order: Order): string {
  if (!country[a] || !country[b] || a === b) return 'Select another country.'
  const f = force(s, a),
    war = warWith(s, a, b),
    p = bond(s, a, b)
  switch (order) {
    case 'Mobilize':
      if (s.security.edition && !profiles[a].reserve) return 'No verified reserve contingent available.'
      return f.mobilized
        ? 'Already mobilized.'
        : funds(s, a) < 0.001
          ? 'Insufficient available funds.'
          : ''
    case 'Stand down':
      return !f.mobilized ? 'No reserves called up.' : ''
    case 'Declare war':
      if (s.security.edition && unarmed(a)) return 'No deployable regular military.'
      if (war) return 'Already at war.'
      if (p || inPact(s, a, b)) return 'A binding security treaty prevents war.'
      if (funds(s, a) < 0.002) return 'Insufficient available funds.'
      if (warsOf(s, a).length >= 3) return 'Already fighting on three fronts.'
      if (readiness(s, a) < 25 || stability(s, a) < 20 || f.fatigue > 75)
        return 'Readiness, stability or exhaustion prevents war.'
      return ''
    case 'Impose sanctions':
      return sanctions(s, a, b)
        ? 'Sanctions already active.'
        : p?.kind === 'Alliance'
          ? 'A defense alliance prevents sanctions.'
          : ''
    case 'Lift sanctions':
      return sanctions(s, a, b) ? '' : 'No sanctions to lift.'
    case 'Withdraw':
      if (war?.limited) return 'No ground presence to withdraw.'
      return war ? '' : 'No active war.'
    case 'Return territory':
      return !war && lossOfControl(s, b, a) ? '' : 'No occupied sectors to return outside war.'
    case 'Advance':
      if (war?.limited) return 'Limited hostilities have no ground front.'
      if (s.security.edition && unarmed(a)) return 'No deployable regular military.'
      if (f.fatigue >= 95 || stability(s, a) <= 5 || funds(s, a) < -0.025) return 'Forces exhausted.'
      return war ? '' : 'No active war.'
    default:
      return war ? '' : 'No active war.'
  }
}
function release(s: State, a: string, b: string) {
  for (const region of zones(s))
    if (region.home === b && region.controller === a && region.weight)
      s.security.returned!.push(region.key)
  const sites = s.security.control[b]
  if (!sites) return
  s.security.control[b] = sites.map((x) => (x === a ? '' : x))
  if (!occupied(s, b)) delete s.security.control[b]
}
function enact(s: State, a: string, b: string, order: Order) {
  if (orderProblem(s, a, b, order)) return
  const f = update(s, a)
  if (order === 'Mobilize' || order === 'Stand down') {
    f.mobilized = order === 'Mobilize'
    f.changed = s.day
    if (f.mobilized) domestic(s, a, 0.001, -1)
    event(
      s,
      name(a) + (f.mobilized ? ' begins a seven-day reserve call-up.' : ' stands down its reserves.'),
    )
  } else if (order === 'Impose sanctions') {
    s.security.sanctions.push({ a, b, start: s.day })
    sever(s, a, b)
    shift(s, a, b, -10, 'Imposed sanctions')
    event(s, name(a) + ' imposes trade sanctions on ' + name(b) + '.')
  } else if (order === 'Lift sanctions') {
    if (restricted(s, a, b)) s.security.lifted!.push(a + b)
    s.security.sanctions = s.security.sanctions.filter((p) => p.a !== a || p.b !== b)
    shift(s, a, b, 5, 'Lifted sanctions')
    event(s, name(a) + ' lifts sanctions on ' + name(b) + '.')
  } else if (order === 'Return territory') {
    release(s, a, b)
    shift(s, a, b, 10, 'Returned occupied territory')
    event(s, name(a) + ' returns control of occupied sectors to ' + name(b) + '.')
  } else if (order === 'Declare war') {
    s.security.wars.push({
      a,
      b,
      start: s.day,
      orders: { [a]: 'Advance', [b]: 'Hold' },
      losses: { [a]: 0, [b]: 0 },
      pressure: 0,
      displaced: 0,
      offered: 0,
    })
    delete s.security.warning[a + b]
    sever(s, a, b)
    shift(s, a, b, -100, 'Declared war')
    domestic(s, a, 0.002, -6)
    domestic(s, b, 0, -2)
    // Diplomatic fallout extends beyond treaty partners, especially for wars against friendly states.
    for (const peer of states) {
      if (peer.id === a || peer.id === b) continue
      const alignment = trustBetween(s, peer.id, b)
      const partner = bond(s, peer.id, b)?.kind === 'Alliance'
      if (partner || (alignment >= 74 && alignment > trustBetween(s, peer.id, a))) {
        shift(s, a, peer.id, partner ? -20 : -7, 'Attacked a partner of ' + name(peer.id))
      }
    }
    s.market = limit(s.market + (interests(a).energy || interests(b).energy ? 7 : 2), 130)
    event(
      s,
      name(a) +
        ' declares war on ' +
        name(b) +
        '. ' +
        (supports(s, warWith(s, a, b)!).length
          ? 'Defense partners provide support.'
          : 'Trade is suspended.'),
    )
  } else warWith(s, a, b)!.orders[a] = order
}
export function orderState(state: State, id: string, order: Order) {
  if (orderProblem(state, state.player, id, order)) return state
  const s = copyState(state)
  enact(s, s.player, id, order)
  return s
}
export function treatyProblem(s: State, a: string, b: string, kind: SecurityDeal) {
  const war = warWith(s, a, b)
  if (kind === 'Alliance') {
    if (blocked(s, a, b) || bond(s, a, b) || sanctions(s, a, b) || sanctions(s, b, a))
      return 'Resolve the conflict, sanctions or existing treaty first.'
    if (
      [a, b].some(
        (id) => s.security.bonds.filter((p) => p.kind === 'Alliance' && involves(p, id)).length >= 4,
      )
    )
      return 'A government has reached its four-alliance limit.'
    if (warsOf(s, a).length || warsOf(s, b).length)
      return 'Both sides must be at peace to enter an alliance.'
    const minimum = interests(b).security ? 76 : 72
    if (trustBetween(s, a, b) < minimum)
      return 'A defense alliance requires ' + minimum + ' trust with ' + name(b) + '.'
    if (funds(s, b) < 0 || stability(s, b) < 30)
      return name(b) + ' cannot sustain a new defense commitment.'
    return ''
  }
  if (!war) return 'A peace settlement requires an active war.'
  const days = s.day - (war.since ? 1 : war.start)
  if (days < 7)
    return war.since
      ? 'Talks open after seven campaign days.'
      : 'Talks can open after seven days of fighting.'
  const holding = lossOfControl(s, a, b),
    lost = lossOfControl(s, b, a)
  const exhaustion = force(s, b).fatigue
  const resolve =
    (interests(b).security ? 8 : 4) +
    Math.min(14, Math.round(Math.log10(gdp(b) / 1e6))) +
    Math.min(8, holding * 1.5)
  if (kind === 'Armistice' && lost > holding && exhaustion < resolve + 7 && days < 90)
    return name(b) + ' insists on the return of occupied sectors.'
  if (kind === 'Peace' && holding > lost && exhaustion < resolve && days < 84)
    return name(b) + ' seeks an armistice along the current lines.'
  if (days < 14 && exhaustion < 15 && lost <= holding)
    return name(b) + ' is not ready to end hostilities. Reopen talks after two weeks.'
  return ''
}
export function bind(s: State, a: string, b: string, kind: SecurityDeal, days: number) {
  const war = warWith(s, a, b)
  if (war && kind !== 'Alliance') {
    s.security.wars = s.security.wars.filter((w) => w !== war)
    for (const id of [a, b])
      if (id !== s.player && !warsOf(s, id).length && force(s, id).mobilized)
        enact(s, id, id === a ? b : a, 'Stand down')
    if (kind === 'Peace') {
      release(s, a, b)
      release(s, b, a)
    }
    domestic(s, a, 0, 3)
    domestic(s, b, 0, 3)
    s.security.warning[a + b] = s.security.warning[b + a] = s.day + days + 90
  }
  s.security.bonds.push({ a, b, kind, end: s.day + days })
  shift(s, a, b, kind === 'Alliance' ? 5 : 12, 'Signed ' + kind.toLowerCase())
  event(
    s,
    name(a) +
      ' and ' +
      name(b) +
      ' sign ' +
      (kind === 'Alliance'
        ? 'a defense alliance.'
        : kind === 'Peace'
          ? 'a peace treaty restoring territorial control.'
          : 'an armistice freezing current control.') +
      (war
        ? ' ' + (war.losses[a] + war.losses[b]).toLocaleString('en-US') + ' military casualties.'
        : ''),
  )
}
export function supports(s: State, war: War) {
  return allies(s, war.b).filter(
    (id) =>
      !(s.security.edition && protectors[id] === war.b) &&
      id !== war.a &&
      !warWith(s, id, war.b) &&
      !bond(s, id, war.a) &&
      funds(s, id) > 0,
  )
}
export function securityEffects(s: State, id: string) {
  const f = force(s, id),
    wars = warsOf(s, id),
    abroad =
      (id === 'RUS' ? inheritedOccupation(s, 'UKR', id) : 0) +
      Object.keys(s.security.control).reduce((sum, k) => sum + occupied(s, k, id), 0)
  const internal = crisisLevel(s, id)
  const lost = lossOfControl(s, id),
    support = s.security.wars.filter((w) => supports(s, w).includes(id)).length
  const intensity = wars.reduce((sum, w) => sum + (w.limited ? 0.2 : 1), 0)
  const advancing = wars.filter((w) => !w.limited && w.orders[id] === 'Advance').length
  const embargo = new Set(s.security.sanctions.filter((p) => involves(p, id)).map((p) => other(p, id)))
  let isolation = penalties(s, id)
  for (const peer of embargo)
    isolation +=
      (sanctions(s, peer, id) ? 0.6 : 0.12) +
      marketWeight(id, peer) * 0.48 +
      marketWeight(peer, id) * 0.16
  const drag =
    internal * 1.4 +
    Math.min(12, isolation) +
    lost * 3.5 +
    intensity * 6 +
    f.damage * 0.18 +
    (f.mobilized ? 1.2 : 0)
  const spending =
    internal * 0.005 +
    (f.mobilized ? 0.016 : 0) +
    intensity * 0.055 +
    advancing * 0.03 +
    abroad * 0.006 +
    support * 0.008 +
    f.damage * 0.0004 +
    isolation * 0.0008 +
    (!wars.length && f.losses > (f.replaced || 0) && funds(s, id) > 0 ? 0.002 : 0)
  return {
    drag,
    spending,
    approval:
      -internal * 0.012 -
      intensity * 0.055 -
      f.fatigue * 0.0009 -
      lost * 0.018 -
      isolation * 0.005 -
      (f.mobilized ? 0.012 : 0),
    readiness: -intensity * 0.11 - advancing * 0.12 - support * 0.025 - (funds(s, id) < 0 ? 0.25 : 0),
  }
}
function distance(x: number, y: number, b: string) {
  const t = country[b],
    r = Math.PI / 180
  return Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        Math.sin(y * r) * Math.sin(t.y * r) +
          Math.cos(y * r) * Math.cos(t.y * r) * Math.cos((x - t.x) * r),
      ),
    ),
  )
}
function reach(a: string, b: string) {
  return adjacent[a].includes(b) ? 1 : 0.68 / (1 + distance(country[a].x, country[a].y, b) * 0.65)
}
function changeControl(s: State, winner: string, loser: string) {
  if (!occupied(s, winner, loser) && inheritedOccupation(s, winner, loser)) {
    const region = zones(s)
      .reverse()
      .find((r) => r.home === winner && r.controller === loser && r.weight)!
    s.security.returned!.push(region.key)
    event(s, name(winner) + ' regains control of ' + region.label + '.')
    return
  }
  const liberating = occupied(s, winner, loser) > 0
  const home = liberating ? winner : loser
  const control = (s.security.control[home] ??= Array(8).fill(''))
  const candidates = sectors[home]
    .map(([x, y], i) => ({ i, d: distance(x, y, liberating ? loser : winner) }))
    .filter(({ i }) => (liberating ? control[i] === loser : !control[i]))
    .sort((a, b) => (liberating ? b.d - a.d : a.d - b.d))
  if (!candidates.length) return
  const index = candidates[0].i
  control[index] = liberating ? '' : winner
  if (!occupied(s, home)) delete s.security.control[home]
  domestic(s, loser, 0, -2)
  event(
    s,
    name(winner) +
      (liberating ? ' retakes' : ' occupies') +
      ' sector ' +
      (index + 1) +
      ' in ' +
      name(home) +
      '.',
  )
}
function fight(s: State, w: War) {
  const { a, b } = w
  const A = military(s, a),
    B = military(s, b)
  const support = supports(s, w).reduce((n, k) => n + military(s, k).power * 0.22, 0)
  const left = A.power / warsOf(s, a).length
  // A country without regular forces can still be defended by its treaty partners.
  const alliedPower = s.security.edition && unarmed(b) ? support : Math.min(B.power * 0.8, support)
  const right = (B.power + alliedPower) / warsOf(s, b).length
  const attacking = (id: string) => w.orders[id] === 'Advance'
  const retreat = (id: string) => w.orders[id] === 'Withdraw'
  const pressure = (id: string, enemy: string, power: number, opposing: number) => {
    if (w.limited || !attacking(id) || !power) return 0
    const supply = lossOfControl(s, id, enemy)
      ? 1
      : reach(id, enemy) / (1 + lossOfControl(s, enemy, id) * 0.17)
    const ratio =
      (power * supply) / Math.max(1, opposing * (retreat(enemy) ? 0.38 : attacking(enemy) ? 1 : 1.18))
    return Math.min(7.5, Math.max(0, (ratio - 0.74) * 6))
  }
  const swing = pressure(a, b, left, right) - pressure(b, a, right, left)
  w.pressure = w.pressure * (w.since ? 0.999 : 0.99) + swing * (w.since ? 0.09 : 1)
  if (retreat(a) && lossOfControl(s, b, a)) w.pressure -= 18
  if (retreat(b) && lossOfControl(s, a, b)) w.pressure += 18
  if (Math.abs(w.pressure) >= 100) {
    changeControl(s, w.pressure > 0 ? a : b, w.pressure > 0 ? b : a)
    w.pressure = 0
  }
  const tempo = (attacking(a) || attacking(b) ? 1 : 0.18) * (w.limited ? 0.045 : w.since ? 0.45 : 1)
  for (const [id, own, power, opposing] of [
    [a, A, left, right],
    [b, B, right, left],
  ] as const) {
    const f = update(s, id)
    const loss = Math.min(
      own.active,
      Math.ceil(
        Math.min(A.active, B.active) *
          tempo *
          (attacking(id) ? 0.0022 : 0.0015) *
          Math.min(2, opposing / Math.max(power, 1)),
      ),
    )
    w.losses[id] += loss
    f.losses += loss
    f.fatigue = limit(
      f.fatigue +
        (w.limited ? 0.08 : 0.26) +
        (loss / Math.max(1, own.active)) * 50 +
        (funds(s, id) < 0 ? 0.45 : 0),
    )
    if (id === b || lossOfControl(s, id)) {
      const exposure = (1 + lossOfControl(s, id)) * 0.000017 * tempo
      const displaced = Math.min(country[id].pop - f.displaced, Math.ceil(country[id].pop * exposure))
      w.displaced += displaced
      f.displaced += displaced
      f.damage = limit(f.damage + 0.06 * tempo + exposure * 400)
    }
  }
}
function invite(s: State, id: string, kind: SecurityDeal) {
  if (s.inbox.some((i) => i.id === id && i.kind === kind)) return
  const text =
    kind === 'Alliance'
      ? 'We propose a mutual defense alliance for one year.'
      : kind === 'Peace'
        ? 'We propose peace and a return to prewar borders.'
        : 'We propose an armistice along the current lines of control.'
  s.inbox = [{ id, kind, text, day: s.day }, ...s.inbox.filter((i) => i.id !== id)].slice(0, 16)
  ;(s.chats[id] ??= []).push({ you: false, text })
  remember(s, id, text)
  event(s, name(id) + ' requests talks on ' + kind.toLowerCase() + '.')
}
function reviewFront(s: State, w: War) {
  const days = s.day - (w.since ? 1 : w.start)
  for (const id of [w.a, w.b]) {
    if (id === s.player) {
      if (force(s, id).fatigue >= 95 || stability(s, id) <= 5 || funds(s, id) < -0.025) {
        if (w.orders[id] === 'Advance') {
          w.orders[id] = 'Hold'
          event(s, 'Domestic strain forces a halt to the advance against ' + name(other(w, id)) + '.')
        }
      }
      continue
    }
    const enemy = other(w, id),
      f = military(s, id)
    if (!w.since && !f.mobilized && f.fatigue < 45) enact(s, id, enemy, 'Mobilize')
    if (days % 7 !== 0) continue
    if (w.since && days < 28) continue
    const rival = military(s, enemy)
    w.orders[id] = w.limited
      ? 'Hold'
      : f.fatigue > 72 || funds(s, id) < 0
        ? 'Withdraw'
        : f.power > rival.power * 0.92 && f.fatigue < 55
          ? 'Advance'
          : 'Hold'
    if (days < 14 || days - w.offered < 14) continue
    const cost =
      f.fatigue + lossOfControl(s, id, enemy) * 5 + f.damage * 0.5 + Math.max(0, 60 - f.stability) * 0.5
    const resolve =
      14 +
      (interests(id).security ? 7 : 0) +
      (id === w.a ? 6 : 0) +
      Math.min(6, lossOfControl(s, enemy, id) * 2)
    if (cost < resolve && days < 119 && funds(s, id) > 0.01) continue
    const first: Settlement = lossOfControl(s, enemy, id) > 0 && days < 85 ? 'Armistice' : 'Peace'
    for (const kind of [first, first === 'Peace' ? 'Armistice' : 'Peace'] as const) {
      if (treatyProblem(s, enemy, id, kind)) continue
      if (enemy === s.player) {
        invite(s, id, kind)
        w.offered = days
        return
      }
      if (treatyProblem(s, id, enemy, kind)) continue
      bind(s, id, enemy, kind, kind === 'Peace' ? 365 : 120)
      return
    }
  }
}
let candidates: Record<string, string[]> | undefined
function decide(s: State, a: string) {
  if (!candidates) {
    candidates = {}
    for (const x of states)
      candidates[x.id] = states
        .filter((y) => x !== y && (baseline(x.id, y.id).score >= 75 || baseline(x.id, y.id).score <= 30))
        .map((y) => y.id)
  }
  const peers = [...new Set([...candidates[a], ...adjacent[a], s.player])].filter((x) => x !== a)
  const trust = (b: string) => trustBetween(s, a, b)
  const foe = peers.sort((l, r) => trust(l) - trust(r))[0]
  const ally = peers
    .slice()
    .reverse()
    .find(
      (b) =>
        trust(b) >= 80 && !treatyProblem(s, a, b, 'Alliance') && !treatyProblem(s, b, a, 'Alliance'),
    )
  const atWar = warsOf(s, a).length
  const f = force(s, a)
  if (
    !atWar &&
    ally &&
    allies(s, a).length < 2 &&
    (trust(foe) < 35 || interests(a).security || trust(ally) >= 86)
  ) {
    if (ally !== s.player) bind(s, a, ally, 'Alliance', 365)
    else if (!s.memory[a]?.events.some((e) => e.includes('mutual defense'))) invite(s, a, 'Alliance')
  }
  for (const p of s.security.sanctions.filter((p) => p.a === a)) {
    if (
      !warWith(s, a, p.b) &&
      s.day - p.start >= 90 &&
      (trust(p.b) > 22 || bond(s, a, p.b) || marketWeight(a, p.b) >= 3 || s.day - p.start >= 180)
    ) {
      enact(s, a, p.b, 'Lift sanctions')
      s.security.warning[a + p.b] = Math.max(s.day + 90, s.security.warning[a + p.b] || 0)
    }
  }
  // Reconsider inherited measures only after sustained de-escalation.
  if (s.security.edition && s.day > 90 && !atWar) {
    for (const key of restrictions[a] || []) {
      if (!key.startsWith(a)) continue
      const b = key.slice(3)
      if (!restricted(s, a, b) || warsOf(s, b).length || sanctions(s, b, a)) continue
      if (trust(b) >= Math.max(45, baseline(a, b).score + 12) || bond(s, a, b)?.kind === 'Peace') {
        enact(s, a, b, 'Lift sanctions')
        s.security.warning[key] = s.day + 90
      }
    }
  }
  // Governments independently weigh sanctions on an aggressor against lost exports.
  if (!atWar)
    for (const w of s.security.wars) {
      if (
        a === w.a ||
        a === w.b ||
        blocked(s, a, w.a) ||
        sanctions(s, a, w.a) ||
        bond(s, a, w.a) ||
        s.security.warning[a + w.a] > s.day
      )
        continue
      const alignment = trust(w.b) - trust(w.a)
      if (
        (bond(s, a, w.b)?.kind === 'Alliance' || (trust(w.b) >= 75 && alignment > 32)) &&
        marketWeight(a, w.a) < 3
      ) {
        enact(s, a, w.a, 'Impose sanctions')
        break
      }
    }
  if (atWar) return
  if (s.security.edition && unarmed(a)) return
  for (const home of Object.keys(s.security.control)) {
    if (
      occupied(s, home, a) &&
      !bond(s, a, home) &&
      (funds(s, a) < 0.04 || f.fatigue > 25 || trust(home) > 20)
    )
      enact(s, a, home, 'Return territory')
  }
  if (f.mobilized && s.day - f.changed >= 30) enact(s, a, foe, 'Stand down')
  const key = a + foe
  if (trust(foe) > 20 || bond(s, a, foe) || inPact(s, a, foe) || s.security.warning[key] > s.day) return
  if (!blocked(s, a, foe) && !sanctions(s, a, foe) && marketWeight(a, foe) < 4) {
    enact(s, a, foe, 'Impose sanctions')
    s.security.warning[key] = s.day + 20
    return
  }
  if (
    trust(foe) > 12 ||
    (s.security.edition && trust(foe) >= baseline(a, foe).score && restricted(s, a, foe)) ||
    !adjacent[a].includes(foe) ||
    warsOf(s, foe).length >= 2 ||
    f.fatigue > 15 ||
    funds(s, a) < 0.02
  )
    return
  const edge = military(s, a).power / (military(s, foe).power || 1)
  if (edge < 1.18 + allies(s, foe).length * 0.2 || s.security.wars.length >= 5) return
  if (!force(s, a).mobilized) {
    if (orderProblem(s, a, foe, 'Mobilize')) return
    enact(s, a, foe, 'Mobilize')
    s.security.warning[key] = s.day + 10
    event(s, name(a) + ' threatens war with ' + name(foe) + '.')
  } else if (s.day - f.changed >= 7) enact(s, a, foe, 'Declare war')
}
export function securityTurn(s: State) {
  const k = s.security
  k.bonds = k.bonds.filter((p) => {
    if (p.end > s.day) return true
    event(s, p.kind + ' guarantees lapse between ' + name(p.a) + ' and ' + name(p.b) + '.')
    return false
  })
  for (const w of [...k.wars]) {
    reviewFront(s, w)
    if (!k.wars.includes(w)) continue
    fight(s, w)
  }
  for (let i = (s.day - 1) % 21; i < states.length; i += 21) {
    const id = states[i].id
    if (id !== s.player) decide(s, id)
  }
  const active = new Set([s.player, ...Object.keys(k.forces)])
  if (k.edition) {
    for (const id of Object.keys(restrictions)) active.add(id)
    active.add('PRK')
  }
  if (k.pressure) {
    for (const id of Object.keys(k.pressure)) {
      const level = k.pressure[id]
      if (level <= 0) continue
      active.add(id)
      const f = update(s, id)
      f.damage = limit(f.damage + 0.009 * level)
      f.displaced = Math.min(
        country[id].pop,
        f.displaced + Math.ceil(country[id].pop * level * 0.000003),
      )
      if (s.day % 60 === 0) {
        const recovering = stability(s, id) > 55 && funds(s, id) > 0 && !warsOf(s, id).length
        k.pressure[id] = limit(level + (recovering ? -0.25 : 0.25), 3)
        if (!k.pressure[id]) event(s, name(id) + ' reports a sustained reduction in conflict pressure.')
      }
    }
  }

  for (const p of [...k.sanctions, ...k.wars]) {
    active.add(p.a)
    active.add(p.b)
  }
  for (const war of k.wars) for (const id of supports(s, war)) active.add(id)
  for (const id of active) {
    const f = update(s, id)
    if (!warsOf(s, id).length) {
      if (f.losses > (f.replaced || 0) && funds(s, id) > 0) {
        const trained = Math.min(
          f.losses - (f.replaced || 0),
          Math.ceil(military(s, id).regular * 0.00035),
        )
        f.replaced = (f.replaced || 0) + trained
      }
      f.fatigue = limit(f.fatigue - 0.19)
      if (!crisisLevel(s, id)) f.damage = limit(f.damage - 0.035)
      if (!crisisLevel(s, id)) f.displaced = Math.max(0, Math.floor(f.displaced * 0.995))
    }
    if (id === s.player) continue
    const e = securityEffects(s, id)
    f.treasury = Math.min(0.11, f.treasury + (0.006 - e.spending) / 365)
    f.readiness = limit(f.readiness + (67 - f.readiness) * 0.01 + e.readiness)
    f.stability = limit(f.stability + (78 - f.stability) * 0.006 + e.approval)
    f.output *= 1 + (2.5 - e.drag) / 36500
  }
}
export const isSecurity = (kind: Deal['kind']): kind is SecurityDeal =>
  kind === 'Alliance' || kind === 'Peace' || kind === 'Armistice'
export const securityText = (kind: SecurityDeal) =>
  kind === 'Alliance'
    ? 'Mutual defense support and shared costs when either side is attacked.'
    : kind === 'Peace'
      ? 'End hostilities and return all occupied sectors between both sides.'
      : 'End hostilities and keep current lines of control. Occupation costs continue.'
