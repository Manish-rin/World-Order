import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  all,
  available,
  cost,
  capacity,
  newGame as campaign,
  intervene,
  offer,
  problem,
  relationship,
  reserved,
  sign,
  effects,
  type State,
} from '../src/game.ts'
import { converse } from '../src/diplomacy.ts'
// Exercise pre-edition save semantics and the optional oil challenge in the original suite.
const newGame = (id = 'IND') => campaign(id, false)
const until = (s: State, day: number) => {
  while (s.day < day) s = advance(s)
  return s
}
const talk = (s: State, q: string) => converse(s, 'ARE', q)
test('every playable government can run its first year', () => {
  assert.equal(all.length, 197)
  for (const c of all) {
    const opening = campaign(c.id)
    assert.equal(
      opening.policy.reduce((a, b) => a + b, 0),
      100,
    )
    const s = until(opening, 366)
    assert.ok(Number.isFinite(s.cash) && s.gdp > 0 && s.news.length <= 80)
  }
})
test('first-day deal, reserve stock and settlement exactly once', () => {
  const s = newGame(),
    d = offer(s, 'ARE'),
    a = sign(s, d)
  assert.equal(cost(d), 48e6)
  assert.equal(s.cash - a.cash, 9.6e6)
  assert.equal(reserved(a), 38.4e6)
  assert.equal(available(a), s.cash - cost(d))
  assert.equal(capacity(a, d.id), 0)
  assert.equal(sign(a, d), a)
  const b = intervene(a, 'released')
  assert.equal(b.stock, 400000)
  assert.equal(intervene(b, 'released'), b)
  const day14 = until(b, 14)
  assert.equal(day14.stock, 400000)
  const day15 = advance(day14)
  assert.equal(day15.stock, 1e6)
  assert.equal(reserved(day15), 0)
  assert.equal(day15.contracts[0].status, 'Delivered')
  const end = until(day15, 31)
  assert.equal(end.stock, 1e6)
  assert.equal(end.shortage, 0)
  assert.equal(until(s, 31).shortage, 12)
})
test('relief softens the shortage without adding barrels', () => {
  const s = newGame(),
    a = until(intervene(s, 'relief'), 31),
    b = until(s, 31)
  assert.equal(a.shortage, 12)
  assert.ok(a.stability > b.stability && a.gdp > b.gdp)
})
test('offers, counteroffers, rephrasing, binding confirmation and withdrawal', () => {
  let s = talk(
    newGame(),
    'Could you deliver a million barrels before day 18? We can prepay 20% if you guarantee arrival.',
  )
  assert.equal(s.drafts.ARE.qty, 600000)
  assert.equal(s.drafts.ARE.price, 80)
  assert.equal(s.drafts.ARE.days, 14)
  s = talk(s, 'Buy 400,000 barrels at $76 each')
  assert.equal(s.drafts.ARE.qty, 400000)
  assert.equal(s.drafts.ARE.price, 78)
  s = talk(s, 'Make it 200,000')
  assert.equal(s.drafts.ARE.qty, 200000)
  assert.equal(s.drafts.ARE.price, 78)
  s = talk(s, 'What if delivery is late?')
  assert.equal(s.drafts.ARE.qty, 200000)
  s = talk(s, 'yes')
  assert.equal(s.contracts.length, 0)
  s = talk(s, 'Discard draft')
  assert.equal(s.drafts.ARE, undefined)
})
test('aid, pact expiry and trade bonuses', () => {
  let s = talk(newGame(), 'I offer $50 million in aid')
  assert.equal(s.drafts.ARE.qty, 50e6)
  s = sign(s, s.drafts.ARE)
  assert.ok(relationship(s, 'ARE') > 74)
  const d = talk(s, 'propose a 2 month trade agreement').drafts.ARE
  assert.equal(d.days, 60)
  const a = sign(s, d)
  assert.ok(problem(a, d))
  assert.ok(effects(a).growth > effects(s).growth)
  assert.equal(until(a, 61).contracts[0].status, 'Expired')
})
import { decision, resolveDecision } from '../src/game.ts'
test('cabinet choices are exclusive and refresh after the deadline', () => {
  const a = until(newGame(), 31)
  assert.ok(decision(a))
  const b = resolveDecision(a, 0)
  assert.ok(b.cash < a.cash && b.defense > a.defense)
  assert.equal(decision(b), null)
  assert.equal(resolveDecision(b, 0), b)
  assert.ok(decision(until(b, 61)))
  assert.ok(until(a, 61).stability < until(b, 61).stability)
})
test('unclear revisions require clarification, depleted offers cannot overspend', () => {
  const a = talk(newGame(), 'Offer oil')
  const b = talk(a, 'Cut it by ten')
  assert.match(b.chats.ARE.at(-1)!.text, /Which term/)
  assert.deepEqual(a.drafts, b.drafts)
  b.cash = 1000
  assert.ok(problem(b, b.drafts.ARE))
  assert.equal(sign(b, b.drafts.ARE), b)
})

import { baseline, trustBetween } from '../src/relations'
import { migrate, attitude } from '../src/game'
import { interests, policy, pairContext } from '../src/agents'
import { applyTurn } from '../src/intelligence'
import shapes from '../public/world.json'

test('all bilateral starting assessments are symmetric with bounded scores and traceable rules', () => {
  let count = 0,
    unassessed = 0,
    refs = 0
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1)) {
      const ref = baseline(a.id, b.id)
      assert.deepEqual(ref, baseline(b.id, a.id))
      assert.ok(Number.isInteger(ref.score) && ref.score >= 0 && ref.score <= 100 && ref.reason)
      if (ref.score === 50) unassessed++
      if (a.id === 'IND' || b.id === 'IND')
        assert.ok(ref.url && new URL(ref.url).hostname.endsWith('.gov.in'), a.id + b.id)
      if (ref.url) refs++
      count++
    }
  console.log({ count, unassessed, refs })
  assert.equal(count, 19306)
  const s = newGame()
  for (const [id, expected] of [
    ['PAK', 'Strained'],
    ['USA', 'Friendly'],
    ['RUS', 'Friendly'],
    ['CHN', 'Neutral'],
  ]) {
    assert.equal(attitude(relationship(s, id)), expected)
    assert.equal(relationship(s, id), relationship(newGame(id), 'IND'))
  }
  assert.ok(baseline('CHN', 'PAK').score > 80)
  assert.ok(baseline('UKR', 'RUS').score < 10)
  assert.ok(baseline('FRA', 'DEU').score > 75)
  assert.ok(relationship(newGame('IRN'), 'ARE') !== 74)
})
test('legacy campaigns retain changes on new starting scores without changing treaty history', () => {
  const s = sign(newGame(), offer(newGame(), 'ARE'))
  const copy = JSON.parse(JSON.stringify(s))
  delete copy.version
  delete copy.memory
  copy.relations.ARE = 76
  const current = migrate(copy)
  assert.equal(relationship(current, 'ARE'), baseline('IND', 'ARE').score + 2)
  assert.deepEqual(s.contracts, current.contracts)
  assert.deepEqual(migrate(current), current)
})
test('Pakistan declines, completed transactions and repeated withdrawals affect later offers', () => {
  const start = newGame(),
    refused = converse(start, 'PAK', 'Sign a trade pact')
  assert.equal(refused.drafts.PAK, undefined)
  assert.equal(refused.memory.PAK.refusals, 1)
  let s = start
  for (let i = 0; i < 3; i++) s = talk(talk(s, 'Offer oil'), 'Discard draft')
  assert.ok(policy(s, 'ARE').discount < policy(start, 'ARE').discount)
  assert.equal(s.memory.PAK, undefined)
  assert.equal(s.memory.ARE.withdrawals, 3)
  assert.equal(talk(s, 'Offer oil').drafts.ARE.price, 80)
  assert.match(talk(s, 'Do you remember our last offer?').chats.ARE.at(-1)!.text, /Withdrew/)
})
test('autonomous decisions change third-party ties and produce incoming negotiations', () => {
  const s = until(newGame(), 30)
  assert.ok(Object.keys(s.world).length > 100)
  assert.ok(s.inbox.length > 0)
  assert.ok(Object.values(s.world).some((t) => !t.accept))
  const [k, v] = Object.entries(s.world)[0],
    a = k.slice(0, 3),
    b = k.slice(3)
  assert.equal(trustBetween(s, a, b), v.trust)
  assert.ok(pairContext(s, v.actor).length)
  assert.notDeepEqual(interests('RUS'), interests('USA'))
  assert.ok(all.every((c) => interests(c.id).focus))
  assert.equal(new Set(all.map((c) => interests(c.id).focus)).size, 197)
})
test('a model proposal cannot execute a deal and ambiguous speech does not sign', () => {
  const s = newGame()
  const a = applyTurn(s, 'ARE', 'We would like four hundred thousand barrels.', {
    intent: 'oil',
    quantity: 400000,
    price: 78,
    days: 0,
    reply: 'Let us look at the terms.',
    note: 'Discussed four hundred thousand barrels.',
  })
  assert.equal(a.drafts.ARE.qty, 400000)
  assert.equal(a.contracts.length, 0)
  assert.equal(a.cash, s.cash)
  assert.equal(a.chats.ARE[0].text, 'We would like four hundred thousand barrels.')
  assert.ok(a.memory.ARE.notes.length > 0)
})
test('India-view polygons have unique ownership at representative points', () => {
  function owners(x: number, y: number) {
    return shapes
      .filter((f) =>
        f.polys.some(
          (poly) =>
            poly.filter((ring) => {
              let inside = false
              for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
                const [a, b] = ring[i],
                  [c, d] = ring[j]
                if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inside = !inside
              }
              return inside
            }).length %
              2 ===
            1,
        ),
      )
      .map((f) => f.id)
  }
  for (const [x, y] of [
    [74.31, 35.92],
    [73.47, 34.37],
    [73.75, 33.14],
    [79.6, 35.1],
    [77.35, 35.37],
    [76.4, 36.0],
    [93.6, 27.1],
  ])
    assert.deepEqual(owners(x, y), ['IND'], x + ',' + y)
  assert.deepEqual(owners(73.05, 33.69), ['PAK'])
  assert.deepEqual(owners(76.8, 36), ['CHN'])
  assert.deepEqual(owners(80, 37), ['CHN'])
})
import { contractNumbers } from '../src/numbers'
test('amounts written out and as digits are preserved even on a missed intent', () => {
  assert.equal(
    contractNumbers('1 million barrels for seventy-nine dollars'),
    '1 million barrels for 79 dollars',
  )
  assert.equal(
    contractNumbers('A grant of two million four hundred thousand dollars'),
    'A grant of 2400000 dollars',
  )
  const text = 'Could you supply four hundred thousand barrels at seventy-nine dollars per barrel?'
  const a = applyTurn(newGame(), 'ARE', text, {
    intent: 'conversation',
    price: 0,
    days: 0,
    quantity: 0,
    reply: 'We will review it.',
    note: 'Oil discussion',
  })
  assert.equal(a.drafts.ARE.price, 79)
  assert.equal(a.drafts.ARE.qty, 400000)
  assert.equal(a.chats.ARE.at(-2)!.text, text)
})
test('model commentary cannot overwrite agreed pricing or poison offer memory', () => {
  const text = 'We want 400000 barrels at $79.'
  const a = applyTurn(newGame(), 'ARE', text, {
    intent: 'oil',
    price: 76,
    days: 0,
    quantity: 400010,
    reply: 'We offer $76 and 400010 barrels.',
    note: 'Promised $76.',
  })
  assert.doesNotMatch(a.chats.ARE.at(-1)!.text, /76|400010/)
  assert.match(a.chats.ARE.at(-1)!.text, /400,000 barrels at \$79/)
  assert.deepEqual(a.memory.ARE.notes, [text])
})
test('natural treaty periods override inconsistent model durations', () => {
  for (const [period, expected] of [
    ['a year', 365],
    ['six-month', 180],
    ['two years', 730],
  ] as const) {
    const a = applyTurn(newGame(), 'FRA', 'Let us reduce tariffs for ' + period + '.', {
      intent: 'trade',
      price: 0,
      days: 6,
      quantity: 0,
      reply: 'We cannot commit.',
    })
    assert.equal(a.drafts.FRA.days, expected)
    assert.doesNotMatch(a.chats.FRA.at(-1)!.text, /cannot commit/)
  }
})

import {
  allies,
  bond,
  occupied,
  warWith,
  orderState,
  securityEffects,
  sectors,
  military,
  sanctions,
  supports,
} from '../src/security'
test('prior saves gain a security state with no retroactive wars', () => {
  const a = newGame()
  const old = JSON.parse(JSON.stringify(a))
  delete old.security
  assert.deepEqual(migrate(old), a)
  assert.ok(all.every((n) => sectors[n.id].length === 8 && military(a, n.id).active > 0))
})
test('mobilization costs money, takes seven days, and stand-down releases reserves', () => {
  const a = newGame(),
    b = orderState(a, 'FRA', 'Mobilize')
  assert.ok(b.cash < a.cash && b.stability < a.stability)
  assert.equal(military(a, 'IND').active, military(b, 'IND').active)
  assert.equal(orderState(b, 'FRA', 'Mobilize'), b)
  const c = until(b, 8),
    d = orderState(c, 'FRA', 'Stand down')
  assert.equal(military(c, 'IND').active, military(a, 'IND').regular + military(a, 'IND').reserve)
  assert.equal(military(d, 'IND').active, military(a, 'IND').active)
  assert.ok(effects(d).balance > effects(c).balance)
})
test('sanctions interrupt oil and trade, release liabilities, and hit both economies', () => {
  let s = newGame()
  for (const kind of ['Trade', 'Oil'] as const) s = sign(s, offer(s, 'ARE', kind))
  const a = orderState(s, 'ARE', 'Impose sanctions')
  assert.ok(sanctions(a, 'IND', 'ARE'))
  assert.ok(a.contracts.every((t) => t.status === 'Cancelled'))
  assert.equal(reserved(a), 0)
  assert.equal(a.cash, s.cash)
  assert.equal(capacity(a, 'ARE'), 0)
  assert.ok(effects(a).growth < effects(s).growth)
  assert.ok(securityEffects(a, 'ARE').drag > 0)
  const b = orderState(a, 'ARE', 'Lift sanctions')
  assert.equal(sanctions(b, 'IND', 'ARE'), false)
  assert.equal(until(b, 15).stock, 0)
  assert.equal(a.contracts[0].status, 'Cancelled')
})
test('alliances require consent, deter aggression and trigger defensive support', () => {
  const a = converse(newGame(), 'FRA', 'Propose a mutual defense alliance')
  assert.ok(a.drafts.FRA)
  assert.equal(allies(a, 'IND').length, 0)
  const b = sign(a, a.drafts.FRA)
  assert.deepEqual(allies(b, 'IND'), ['FRA'])
  assert.equal(orderState(b, 'FRA', 'Declare war'), b)
  assert.equal(orderState(b, 'FRA', 'Impose sanctions'), b)
  assert.equal(converse(newGame(), 'PAK', 'Propose an alliance').drafts.PAK, undefined)
  const ally = until(b, 5)
  ally.security.wars.push({
    a: 'PAK',
    b: 'IND',
    pressure: 0,
    orders: { IND: 'Hold', PAK: 'Advance' },
    start: 5,
    losses: { IND: 0, PAK: 0 },
    offered: 0,
    displaced: 0,
  })
  assert.ok(supports(ally, ally.security.wars[0]).includes('FRA'))
  assert.ok(securityEffects(ally, 'FRA').spending > 0)
})
test('peace ends war and restores control but damage, displacement and losses persist', () => {
  const start = newGame(),
    mobilized = orderState(start, 'PAK', 'Mobilize')
  const a = orderState(mobilized, 'PAK', 'Declare war')
  assert.ok(a.cash < mobilized.cash && a.stability < mobilized.stability)
  assert.equal(a.security.wars.length, 1)
  assert.equal(orderState(a, 'PAK', 'Declare war'), a)
  assert.ok(problem(a, offer(a, 'PAK', 'Peace')))
  const b = until(a, 19)
  assert.ok(occupied(b, 'PAK', 'IND') > 0)
  assert.ok(military(b, 'PAK').damage > 0 && military(b, 'PAK').displaced > 0)
  assert.ok(military(b, 'IND').losses > 0)
  const c = converse(b, 'PAK', 'Let us sign a peace treaty.')
  assert.equal(c.drafts.PAK.kind, 'Peace')
  const d = sign(c, c.drafts.PAK)
  assert.ok(!warWith(d, 'IND', 'PAK') && bond(d, 'IND', 'PAK'))
  assert.equal(occupied(d, 'PAK'), 0)
  assert.equal(orderState(d, 'PAK', 'Declare war'), d)
  assert.equal(sign(d, c.drafts.PAK), d)
  const e = until(d, 25)
  assert.ok(military(e, 'PAK').damage < military(d, 'PAK').damage)
  assert.ok(
    military(e, 'PAK').displaced > 0 && military(e, 'PAK').displaced < military(d, 'PAK').displaced,
  )
  assert.ok(military(e, 'IND').replaced > 0)
  assert.equal(a.security.control.PAK, undefined)
})
test('an armistice can preserve costly occupation and territory can be relinquished', () => {
  const start = orderState(newGame(), 'PAK', 'Declare war')
  const s = until(start, 25)
  assert.ok(occupied(s, 'PAK', 'IND') > 0)
  assert.ok(problem(s, offer(s, 'PAK', 'Armistice')))
  s.security.forces.PAK.fatigue = 85
  const b = sign(s, offer(s, 'PAK', 'Armistice'))
  assert.equal(warWith(b, 'PAK', 'IND'), undefined)
  assert.ok(occupied(b, 'PAK', 'IND') > 0)
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(b))), b)
  const c = orderState(b, 'PAK', 'Return territory')
  assert.equal(occupied(c, 'PAK'), 0)
  assert.ok(securityEffects(c, 'IND').spending < securityEffects(b, 'IND').spending)
})
test('AI governments mobilize, ally, sanction, fight and settle independently', () => {
  let s = newGame()
  const seen = new Set<string>()
  for (let i = 0; i < 245; i++) {
    s = advance(s)
    if (s.security.wars.length) seen.add('war')
    if (s.security.sanctions.length) seen.add('sanctions')
    if (Object.keys(s.security.control).length) seen.add('control')
    for (const b of s.security.bonds) seen.add(b.kind)
    for (const [id, f] of Object.entries(s.security.forces))
      if (f.mobilized && id !== s.player) seen.add('mobilized')
  }
  for (const key of ['Alliance', 'mobilized', 'control', 'war', 'sanctions', 'Peace', 'Armistice'])
    assert.ok(seen.has(key), key)
  assert.ok(!s.contracts.length)
})
test('untrusted dialogue cannot order war and a signed non-aggression pact prevents it', () => {
  const s = newGame()
  const a = applyTurn(s, 'FRA', 'Declare war', {
    intent: 'alliance',
    quantity: 0,
    price: 0,
    days: 0,
    reply: 'I agree.',
  })
  assert.equal(a.security.wars.length, 0)
  assert.equal(a.drafts.FRA, undefined)
  const b = sign(s, offer(s, 'FRA', 'Non-aggression'))
  assert.equal(orderState(b, 'FRA', 'Declare war'), b)
  const c = applyTurn(s, 'FRA', 'We should guarantee each other’s security.', {
    intent: 'alliance',
    quantity: 0,
    price: 0,
    days: 365,
    reply: 'Our interests align.',
  })
  assert.equal(c.drafts.FRA.kind, 'Alliance')
  assert.equal(c.security.bonds.length, 0)
})

test('a player can come under attack without issuing any military order', () => {
  const s = until(newGame('UKR'), 66)
  const war = s.security.wars.find((w) => w.b === s.player)
  assert.ok(war)
  assert.ok(war.start > 7 && war.orders.UKR === 'Hold')
  assert.ok(military(s, 'UKR').displaced > 0)
  assert.equal(s.contracts.length, 0)
})

test('defense proposals use the requested term even without inference', () => {
  const s = converse(newGame(), 'FRA', 'Can we form a defense alliance for two years?')
  assert.equal(s.drafts.FRA.days, 730)
  assert.equal(s.drafts.FRA.kind, 'Alliance')
  assert.equal(s.security.bonds.length, 0)
})

import { profiles, arrangements, commitments, crises, programs, zones } from '../src/worldStart'
import { blocked, orderProblem, lossOfControl, bind } from '../src/security'
test('real opening profiles cover every government and unavailable reserves stay unavailable', () => {
  const s = campaign()
  assert.equal(Object.keys(profiles).length, 197)
  for (const { id } of all) {
    const f = military(s, id)
    assert.equal(f.active, profiles[id].active)
    assert.ok(Number.isFinite(f.power) && f.power >= 0)
    if (!profiles[id].reserve) assert.ok(orderProblem(s, id, id === 'IND' ? 'USA' : 'IND', 'Mobilize'))
  }
  assert.equal(military(s, 'IND').active, 1500000)
  assert.equal(s.policy[2], 8)
  assert.equal(campaign('ISL').policy[2], 0)
  assert.equal(campaign('UKR').policy[2], 10)
  assert.equal(Object.values(profiles).filter((f) => f.spendingYear).length, 166)
  assert.equal(military(s, 'IND').reserve, 1155000)
  assert.equal(military(s, 'ISL').active, 0)
  assert.ok(orderProblem(s, 'ISL', 'USA', 'Declare war'))
  for (const p of programs) for (const id of [...p.issuers, ...p.targets]) assert.ok(profiles[id], id)
  for (const id of Object.keys(crises)) assert.ok(profiles[id], id)
})
test('standing commitments deduplicate overlapping treaties and deter attacks', () => {
  const s = campaign('FRA')
  assert.equal(arrangements[0].members.length, 32)
  assert.equal(arrangements[1].members.length, 27)
  assert.equal(commitments.DEUFRA.length, 2)
  assert.equal(allies(s, 'FRA').filter((id) => id === 'DEU').length, 1)
  assert.ok(orderProblem(s, 'FRA', 'DEU', 'Declare war'))
  assert.ok(!bond(s, 'RUS', 'ARM'))
  assert.ok(bond(s, 'USA', 'JPN'))
  assert.ok(!bond(s, 'IND', 'USA'))
  assert.ok(bond(s, 'PAK', 'SAU'))
  const war = orderState(campaign('CHN'), 'JPN', 'Declare war')
  assert.ok(supports(war, warWith(war, 'CHN', 'JPN')!).includes('USA'))
})
test('restrictions are directional and targeted measures allow trade', () => {
  const s = campaign()
  assert.ok(blocked(s, 'IND', 'PAK'))
  assert.ok(sanctions(s, 'USA', 'SDN') && !blocked(s, 'USA', 'SDN'))
  assert.ok(blocked(s, 'CUB', 'USA'))
  assert.ok(sanctions(s, 'DEU', 'RUS') && !blocked(s, 'DEU', 'RUS'))
  const a = orderState(s, 'PAK', 'Lift sanctions')
  assert.ok(!sanctions(a, 'IND', 'PAK') && blocked(a, 'IND', 'PAK'))
  assert.ok(sanctions(s, 'IND', 'PAK'))
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(a))), a)
})
test('opening fronts, settlement and domestic pressure survive save and time progression', () => {
  const s = campaign('UKR')
  assert.equal(s.security.wars.length, 3)
  assert.equal(s.security.pressure!.SDN, 3)
  assert.equal(zones(s).filter((r) => r.home === 'IND').length, 3)
  assert.equal(lossOfControl(s, 'UKR', 'RUS') / 8, 0.19)
  assert.ok(securityEffects(s, 'SDN').drag > 0)
  const a = until(s, 20)
  assert.ok(military(a, 'SDN').displaced > 0)
  assert.ok(military(a, 'UKR').losses > 0)
  assert.equal(occupied(a, 'IRN'), 0)
  assert.ok(orderProblem(a, 'USA', 'IRN', 'Advance'))
  bind(a, 'UKR', 'RUS', 'Peace', 365)
  assert.equal(lossOfControl(a, 'UKR', 'RUS'), 0)
  assert.ok(!warWith(migrate(JSON.parse(JSON.stringify(a))), 'RUS', 'UKR'))
  assert.equal(zones(s).length, 11)
  const b = until(campaign(), 121)
  assert.ok(!b.shortage && !b.report && Number.isFinite(b.cash))
  assert.ok(!warWith(b, 'IND', 'PAK'))
  assert.ok(all.every((n) => Number.isFinite(military(b, n.id).power)))
})
test('a compact protects its unarmed partner and does not require reciprocal deployment', () => {
  const chn = orderState(campaign('CHN'), 'PLW', 'Declare war')
  assert.deepEqual(supports(chn, warWith(chn, 'CHN', 'PLW')!), ['USA'])
  const attack = orderState(campaign('CHN'), 'USA', 'Declare war')
  assert.ok(!supports(attack, warWith(attack, 'CHN', 'USA')!).includes('PLW'))
})
test('a withdrawal can restore the two inherited regions without creating synthetic sectors', () => {
  const start = campaign('RUS')
  const a = until(orderState(start, 'UKR', 'Withdraw'), 15)
  assert.equal(lossOfControl(a, 'UKR'), 0)
  assert.equal(a.security.returned?.length, 2)
  assert.equal(occupied(a, 'RUS'), 0)
  assert.equal(start.security.returned?.length, 0)
})
