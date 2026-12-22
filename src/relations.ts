import briefs from '../data/briefs.json'
import markets from '../data/markets.json'
import agreements from '../data/agreements.json'
import countries from './countries.json'
import type { State } from './game.ts'

const country = Object.fromEntries(countries.map((c) => [c.id, c]))
export const keyOf = (a: string, b: string) => (a < b ? a + b : b + a)
const group = (codes: string) => new Set(codes.split(' '))
export const nato = group(
  'ALB BEL BGR CAN HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LTU LUX MNE NLD MKD NOR POL PRT ROU SVK SVN ESP SWE TUR GBR USA',
)
export const eu = group(
  'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE',
)
const quad = group('IND USA JPN AUS')
export const gulf = group('BHR KWT OMN QAT SAU ARE')
const asia = group('BRN KHM IDN LAO MYS MMR PHL SGP THA VNM TLS')
const treaties = new Set(agreements)
type Evidence = { score: number; reason: string; url?: string }
const imf = 'https://data.imf.org/en/datasets/IMF.STA:IMTS'
const wto = 'https://rtais.wto.org/UI/PublicAllRTAList.aspx'
export const directory = 'https://www.mea.gov.in/foreign-relations.htm'
const reference: Record<string, [string, number]> = briefs as unknown as Record<string, [string, number]>
const supplements: Record<string, Evidence> = {
  FSM: {
    score: 60,
    reason: 'Diplomatic relations since 1996 and Pacific islands development cooperation.',
    url: 'https://www.mea.gov.in/Portal/ForeignRelation/India-_Federated_States_of_Micronesia_October_23.pdf',
  },
  TTO: {
    score: 70,
    reason: 'Warm ties and longstanding people-to-people links.',
    url: 'https://www.mea.gov.in/Portal/ForeignRelation/India-Trinidad-Tobago-2025.pdf',
  },
  SMR: {
    score: 66,
    reason: 'Cordial relations and multilateral cooperation.',
    url: 'https://www.fsi.mea.gov.in/Images/CPV/140725MEAAnnualReport2024English.pdf#page=171',
  },
  TWN: {
    score: 60,
    reason: 'Trade, cultural and educational exchanges.',
    url: 'https://www.mea.gov.in/Images/CPV/RTI_22020.pdf#page=4',
  },
  KOS: {
    score: 45,
    reason: 'India has not recognized Kosovo’s unilateral declaration of independence.',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1531213&lang=2&reg=48',
  },
}
const india: Record<string, [number, string]> = {
  HRV: [64, 'Bilateral engagement and cooperation through the European Union.'],
  CYP: [67, 'Longstanding ties and cooperation through the European Union.'],
  ITA: [74, 'Strategic partnership and cooperation in trade and technology.'],
  PAK: [12, 'Severe strain following cross-border security incidents and India’s 2025 restrictions.'],
  RUS: [88, 'Long-standing special and privileged strategic partnership, including energy and defence.'],
  USA: [81, 'Comprehensive global strategic partnership spanning technology, defence and commerce.'],
  CHN: [42, 'Renewed dialogue and substantial trade alongside unresolved boundary tensions.'],
  BTN: [92, 'Treaty of Friendship and close economic and hydropower cooperation.'],
  JPN: [86, 'Special strategic and global partnership, infrastructure investment and the Quad.'],
  FRA: [87, 'Long-standing strategic cooperation in space, defence and civil nuclear energy.'],
  AUS: [81, 'Comprehensive strategic partnership and Indo-Pacific cooperation.'],
  ARE: [85, 'Comprehensive strategic partnership, energy security and a bilateral trade agreement.'],
  CAN: [61, 'Renewed high-level engagement following diplomatic tensions.'],
  BGD: [53, 'Connectivity and commerce coexist with political sensitivities.'],
  LKA: [73, 'Maritime cooperation, economic assistance and regional connectivity.'],
  NPL: [70, 'Close people-to-people links, trade and cross-border infrastructure.'],
  MDV: [67, 'Development cooperation and Indian Ocean security dialogue.'],
  AFG: [47, 'Development assistance and engagement amid regional security concerns.'],
  DEU: [79, 'Strategic cooperation on industry, skills and green development.'],
  GBR: [77, 'Strategic cooperation in education, investment and technology.'],
  IRN: [60, 'Regional connectivity and port development cooperation.'],
  ISR: [77, 'Strategic partnership in agriculture, technology and defence.'],
  SGP: [83, 'Comprehensive strategic partnership in investment, technology and connectivity.'],
  SAU: [76, 'Strategic Partnership Council and energy cooperation.'],
  QAT: [74, 'Strategic partnership and energy cooperation.'],
  TUR: [44, 'Trade links alongside differences over regional security.'],
  PRK: [
    57,
    'Diplomatic engagement within the Non-Aligned Movement alongside non-proliferation concerns.',
  ],
}
const exceptions: Record<string, Evidence> = {}
function bilateral(a: string, b: string, score: number, reason: string, url?: string) {
  exceptions[keyOf(a, b)] = { score, reason, url }
}
bilateral(
  'CHN',
  'PAK',
  89,
  'Long-standing strategic cooperation and economic corridor.',
  'https://www.mfa.gov.cn/mfa_eng/xw/zyxw/202601/t20260120_11817406.html',
)
bilateral(
  'RUS',
  'CHN',
  79,
  'Strategic coordination and major energy ties.',
  'https://www.fmprc.gov.cn/eng/gjhdq_665435/3265_665445/3220_664356/202612/t20261209_12075691.html',
)
bilateral(
  'RUS',
  'UKR',
  3,
  'War between Russia and Ukraine.',
  'https://www.un.org/pga/80/2026/02/24/pga-remarks-at-the-general-assembly-eleventh-emergency-special-session-resumed-the-situation-in-temporarily-occupied-ukraine-delivered-by-vice-president/',
)
for (const [a, b, score] of [
  ['USA', 'CHN', 35],
  ['CHN', 'TWN', 17],
  ['CHN', 'PHL', 32],
  ['JPN', 'CHN', 39],
  ['KOR', 'PRK', 9],
  ['PRK', 'USA', 14],
  ['PRK', 'JPN', 17],
  ['USA', 'IRN', 8],
  ['ISR', 'IRN', 5],
  ['ISR', 'PSX', 7],
  ['ISR', 'LBN', 15],
  ['ARM', 'AZE', 38],
  ['PAK', 'AFG', 26],
  ['MAR', 'DZA', 21],
  ['SRB', 'KOS', 22],
  ['USA', 'CUB', 26],
  ['RUS', 'GEO', 30],
  ['ETH', 'ERI', 30],
  ['GRC', 'TUR', 41],
  ['CYP', 'TUR', 25],
  ['COD', 'RWA', 17],
  ['UKR', 'BLR', 16],
  ['RUS', 'BLR', 88],
  ['PRK', 'CHN', 74],
  ['PRK', 'RUS', 79],
  ['ISR', 'USA', 85],
  ['GBR', 'USA', 86],
  ['FRA', 'DEU', 86],
  ['AUS', 'NZL', 90],
  ['TUR', 'PAK', 79],
  ['TUR', 'AZE', 88],
  ['JPN', 'KOR', 62],
] as const)
  bilateral(
    a,
    b,
    score,
    score < 50
      ? 'Scenario assessment of bilateral political or security tensions.'
      : 'Scenario assessment of strategic cooperation.',
  )
for (const b of ['AUS', 'JPN', 'KOR', 'PHL'])
  bilateral(
    'USA',
    b,
    84,
    'Bilateral or regional defence treaty.',
    'https://2009-2017.state.gov/s/l/treaty/collectivedefense/',
  )

const exposure: Record<string, Record<string, number>> = {}
export const destinations: Record<string, string[]> = {}
for (const [id, bands] of Object.entries(markets)) {
  const row = (exposure[id] = {} as Record<string, number>)
  destinations[id] = []
  bands.forEach((str, i) => {
    for (const peer of str.match(/.../g) || []) {
      row[peer] = 4 - i
      destinations[id].push(peer)
    }
  })
}
export const marketWeight = (a: string, b: string) => exposure[a]?.[b] || 0
function initial(a: string, b: string): Evidence {
  if (a === b) return { score: 100, reason: 'Home country.' }
  const pair = keyOf(a, b)
  if (a === 'IND' || b === 'IND') {
    const peer = a === 'IND' ? b : a,
      ref = reference[peer]
    if (supplements[peer]) return supplements[peer]
    const url = ref
      ? 'https://www.mea.gov.in/Portal/ForeignRelation/' + encodeURIComponent(ref[0])
      : undefined
    const entry = india[peer]
    if (entry)
      return {
        score: entry[0],
        reason: entry[1],
        url:
          peer === 'PAK'
            ? 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2128747&lang=2&reg=48'
            : url,
      }
    if (ref) {
      const band = ref[1]
      return {
        score: [54, 59, 66, 73][band],
        reason: [
          'Bilateral engagement documented by India.',
          'Cooperation language in India’s bilateral brief.',
          'Friendly or close ties described in India’s bilateral brief.',
          'Strategic cooperation language in India’s bilateral brief.',
        ][band],
        url,
      }
    }
  }
  if (exceptions[pair]) return exceptions[pair]
  if ((a === 'RUS' && nato.has(b)) || (b === 'RUS' && nato.has(a)))
    return {
      score: [a, b].some((i) => ['TUR', 'HUN', 'SVK'].includes(i)) ? 45 : 22,
      reason: 'Russia–NATO security tensions, with variation in bilateral engagement.',
      url: 'https://www.nato.int/en/what-is-nato',
    }
  for (const [bloc, score, reason, url] of [
    [nato, 77, 'Shared NATO defence commitments.', 'https://www.nato.int/en/what-is-nato'],
    [
      eu,
      74,
      'Shared European Union institutions.',
      'https://european-union.europa.eu/principles-countries-history/eu-countries_en',
    ],
    [
      quad,
      76,
      'Cooperation through the Quad.',
      'https://www.mea.gov.in/Portal/ForeignRelation/Unclassified_Quad_Brief_Feb_2025.pdf',
    ],
    [gulf, 70, 'Gulf Cooperation Council membership.', wto],
    [asia, 61, 'ASEAN regional cooperation.', wto],
    [groupUSMCA, 68, 'North American free trade agreement.', wto],
  ] as const)
    if (bloc.has(a) && bloc.has(b)) return { score, reason, url }
  if (treaties.has(pair))
    return {
      score: 59,
      reason: 'A bilateral trade agreement is listed by the WTO. Political alignment is uncertain.',
      url: wto,
    }
  const weight = Math.max(marketWeight(a, b), marketWeight(b, a))
  if (weight)
    return {
      score: 50 + weight,
      reason: 'Goods trade reported in 2025. Political alignment is unassessed.',
      url: imf,
    }
  return {
    score: 50,
    reason: 'No specific bilateral evidence in this snapshot. Unassessed starting point.',
  }
}
const groupUSMCA = group('USA CAN MEX')
const cache = new Map<string, Evidence>()
export function baseline(a: string, b: string) {
  const k = keyOf(a, b)
  if (!cache.has(k)) cache.set(k, initial(a, b))
  return cache.get(k)!
}
export function trustBetween(s: State, a: string, b: string) {
  if (a === s.player || b === s.player)
    return s.relations[a === s.player ? b : a] ?? baseline(a, b).score
  return s.world?.[keyOf(a, b)]?.trust ?? baseline(a, b).score
}
export const marketsFor = (id: string) =>
  (destinations[id] || []).slice(0, 3).map((x) => country[x].name)
