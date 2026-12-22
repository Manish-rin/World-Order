import { contractNumbers } from './numbers.ts'
import { warWith, securityText, blocked } from './security.ts'
import { remember, policy, interests } from './agents.ts'
import { copyState } from './game.ts'
import {
  type State,
  type Deal,
  summary,
  problem,
  clamp,
  capacity,
  offer,
  lead,
  price,
  nations,
  pretty,
  relationship,
} from './game.ts'

function amount(value?: string) {
  if (!value) return 0
  const s = value
    .replaceAll(',', '')
    .trim()
    .replace(/^a |^one /, '1 ')
  return Math.round(
    parseFloat(s) *
      (/billion|bn|b$/i.test(s) ? 1e9 : /million|m$/i.test(s) ? 1e6 : /thousand|k$/i.test(s) ? 1000 : 1),
  )
}
// A local interpreter with a deliberately bounded negotiation vocabulary.
// Speech only changes a draft. The engine validates the final signature separately.
export function converse(state: State, id: string, text: string): State {
  const s = copyState(state),
    q = text.toLowerCase().replace(/[’]/g, "'").replaceAll('non-aggression', 'nonaggression')
  const prev = s.drafts[id],
    messages = (s.chats[id] ??= [])
  messages.push({ text, you: true })
  s.inbox = s.inbox.filter((m) => m.id !== id)
  const limits = policy(s, id),
    record = s.memory[id]
  function reply(text: string, d?: Deal) {
    if (d) {
      s.drafts[id] = d
      remember(s, id, 'Drafted ' + summary(d)).last = { ...d }
    } else if (/stronger ties|no available export|already active/.test(text)) {
      remember(s, id, 'Declined proposal · ' + text).refusals++
      delete s.drafts[id]
    }
    messages.push({ text, you: false })
    return s
  }
  if (/declare war|impose sanctions|lift sanctions|mobilize/.test(q))
    return reply('Use Defense to issue government orders. We can discuss the consequences here.')
  if (/^(reject|decline|withdraw|never mind|discard|cancel( the)? (draft|offer))/.test(q)) {
    if (prev) {
      const m = remember(s, id, 'Withdrew ' + summary(prev))
      m.withdrawals++
      m.last = { ...prev }
    }
    delete s.drafts[id]
    return reply('We have withdrawn the proposal. Existing treaties remain in effect.')
  }
  if (/remember|our history|previous|last (deal|time|talk|offer)|what did we/.test(q))
    return reply(
      record?.events.length
        ? 'Our record shows ' + record.events.slice(-3).join('. ') + '.'
        : 'We have no previous negotiation on file.',
    )
  if (/priorit|interest|your goals|your objective|what do you want/.test(q))
    return reply('Our priorities include ' + interests(id).focus + '.')
  const atWar = warWith(s, s.player, id)
  if (!/what if|hypothetical|do not|don't/.test(q)) {
    const kind = /armistice|cease.?fire|freeze (the )?(front|lines)/.test(q)
      ? 'Armistice'
      : /peace treaty|end (the )?(war|hostilities)|restore (the )?borders/.test(q) ||
          (atWar && /peace/.test(q))
        ? 'Peace'
        : /alliance|mutual defen[cs]e|defen[cs]e pact/.test(q)
          ? 'Alliance'
          : undefined
    if (kind) {
      const proposal = offer(s, id, kind)
      const term = contractNumbers(q).match(/(\d+)\s*(days?|weeks?|months?|years?)/)
      if (term)
        proposal.days = +term[1] * ({ y: 365, m: 30, w: 7, d: 1 } as Record<string, number>)[term[2][0]]
      const reason = problem(s, proposal)
      if (reason) {
        delete s.drafts[id]
        remember(s, id, 'Declined ' + kind + ' · ' + reason).refusals++
        return reply(reason)
      }
      return reply(
        'We propose the following terms. ' + summary(proposal) + '. ' + securityText(kind),
        proposal,
      )
    }
  }
  if (blocked(s, s.player, id))
    return reply(
      atWar
        ? 'Hostilities have suspended trade. We can discuss a peace treaty or an armistice.'
        : 'Sanctions are blocking trade. Both sides must lift restrictions first.',
    )
  if (/what if|late|refund|penalt|cancel|breach/.test(q))
    return reply(
      'Oil settles on the agreed day. War or trade suspensions cancel pending shipments and forfeit deposits. Drafts can be discarded freely.',
    )
  if (/^(accept|agree|yes|deal|ok)\b/.test(q) && prev)
    return reply('Please confirm the terms on the agreement below to finalize it.')
  if (/relation|how (do|are) (you|we)|trust/.test(q))
    return reply(
      'Our current trust is ' +
        relationship(s, id) +
        '/100. We need ' +
        limits.trade +
        ' for trade and ' +
        limits.peace +
        ' for a security pact. Repeated withdrawals make a deal harder.',
    )
  const kind: Deal['kind'] | undefined = /oil|crude|barrel|fuel|energy|shipment|deliver|supply/.test(q)
    ? 'Oil'
    : /peace|nonaggression|non aggression|security pact|avoid conflict/.test(q)
      ? 'Non-aggression'
      : /\baid\b|grant|donat/.test(q)
        ? 'Aid'
        : /trade|tariff|export|import|market access|commerce/.test(q)
          ? 'Trade'
          : prev?.kind === 'Alliance' || prev?.kind === 'Peace' || prev?.kind === 'Armistice'
            ? undefined
            : prev?.kind
  if (
    !kind ||
    /nuclear|military alliance|declare war|technology|investment|semiconductor|weapon/.test(q)
  )
    return reply(
      'We can discuss defense alliances, peace terms, oil purchases, mutual trade, non-aggression and development aid from ' +
        nations[s.player].name +
        '. What would you like to propose?',
    )
  if (prev && /cut it|reduce it|increase it|change it by/i.test(q))
    return reply('Which term should change? Please specify barrels, USD per barrel or days.')
  const d = prev?.kind === kind ? { ...prev } : offer(s, id, kind)
  const time = q.match(/(\d+)\s*(days?|weeks?|months?|years?)\b/)
  const days = time
    ? +time[1] * ({ d: 1, w: 7, m: 30, y: 365 } as Record<string, number>)[time[2][0]]
    : undefined
  if (kind === 'Oil') {
    const cap = capacity(s, id)
    if (!cap)
      return reply(
        'We have no available export capacity this month. Try another supplier or propose a trade pact.',
      )
    if (/\bsell (you|our)|buy from us/.test(q))
      return reply('We can supply your country with oil. Our delegation is not buying at this time.')
    const n =
      q.match(/((?:one |a |[\d.,]+\s*)(?:million|thousand|k|m)?)\s*(?:barrels?|bbl)/)?.[1] ||
      q.match(
        /(?:make (?:it|that)|only|just|to|send|buy|supply|about|instead|offer|want)\s+([\d,]{3,}\s*(?:million|thousand|k|m)?)/,
      )?.[1]
    const p =
      q.match(
        /(?:\$|price of |at |for |pay )\s*(\d+(?:\.\d+)?)(?![\d,]|\s*(?:%|barrel|day|week|million|thousand|month))/,
      )?.[1] || q.match(/([\d.]+)\s*(?:usd|dollars)/)?.[1]
    const deadline = q.match(/(by|before|on) day (\d+)/)
    const wanted = n
      ? amount(n)
      : /half/.test(q)
        ? Math.ceil(d.qty / 2)
        : /max|all available|how much|how many/.test(q)
          ? cap
          : d.qty
    const proposed = p
      ? Number(p)
      : /lower|cheaper|discount|better price/.test(q)
        ? d.price - 2
        : d.price
    const requested = deadline
      ? Number(deadline[2]) - s.day - Number(deadline[1] === 'before')
      : (days ?? d.days)
    const minimum = price(s, id) - limits.discount
    if (
      !Number.isFinite(wanted) ||
      wanted <= 0 ||
      !Number.isFinite(proposed) ||
      proposed <= 0 ||
      proposed > 1000
    )
      return reply('Please specify a positive quantity in barrels and a price in USD per barrel.')
    d.qty = Math.min(wanted, cap)
    d.price = Math.max(minimum, Math.min(proposed, price(s, id)))
    d.days = clamp(
      deadline && deadline[1] !== 'on' ? Math.min(requested, lead(s, id)) : requested,
      lead(s, id),
      90,
    )
    const changes = [
      wanted > cap ? 'We can release only ' + pretty(cap) + ' barrels.' : '',
      requested < d.days ? 'Our earliest delivery is day ' + (s.day + d.days) + '.' : '',
      d.price > proposed ? 'Our minimum is $' + minimum + ' per barrel.' : '',
    ].filter(Boolean)
    return reply(
      changes.join(' ') +
        ' ' +
        (changes.length ? 'Our counteroffer is ' : 'We can offer ') +
        summary(d) +
        '. We require 20% up front and 80% on arrival.',
      d,
    )
  }
  if (kind === 'Aid') {
    const dollars = q.match(/\$?([\d,.]+\s*(?:billion|million|thousand|bn|[bmk])?)/)?.[1]
    if (/send us|give us|request|receive/.test(q))
      return reply('We cannot offer grants. We can receive aid from your country.')
    if (dollars) d.qty = amount(dollars)
    if (!Number.isFinite(d.qty) || d.qty <= 0) return reply('What amount in USD are you offering?')
  } else d.days = clamp(days ?? d.days, 30, limits.duration)
  const blocker = problem(s, d)
  if (blocker) return reply(blocker + ' Our immediate priorities are ' + interests(id).focus + '.')
  return reply(
    'We are ready to agree to ' +
      summary(d) +
      '. ' +
      (kind === 'Trade'
        ? 'Both sides will lower trade barriers.'
        : kind === 'Aid'
          ? 'This will strengthen ties.'
          : 'Both parties will commit to peaceful relations.'),
    d,
  )
}
