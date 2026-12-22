import { nato, eu, gulf, keyOf } from './relations'
import type { State } from './game'
import forces from '../data/forces.json'
import conflictData from '../data/conflicts.json'
import polygons from '../data/administration.json'

export type Profile = {
  spending?: number
  spendingYear?: number
  active: number
  year: number | null
  archive: string
  source?: string
  note?: string
  range?: number[]
  reserve: number | null
}
export const profiles: Record<string, Profile> = forces
export const crises: Record<string, { level: number; actors: string[] }> = conflictData
export const ucdp = 'https://ucdp.uu.se/downloads/#candidate'
export const reservesUrl =
  'https://en.wikipedia.org/wiki/List_of_countries_by_number_of_military_and_paramilitary_personnel'
export const archiveUrl = (id: string) =>
  'https://github.com/factbook/factbook.json/blob/master/' + profiles[id].archive
export function forceUrl(id: string) {
  const f = profiles[id]
  if (f.source === 'IISS') return reservesUrl
  if (f.source === 'Guard')
    return 'https://www.guardiasvizzera.ch/en/stiftungen/en/foundation-of-the-guard/funding-areas/'
  if (f.source === 'GFP')
    return (
      'https://www.globalfirepower.com/country-military-strength-detail.php?country_id=' +
      (id === 'LBY' ? 'libya' : 'syria')
    )
  return archiveUrl(id)
}
export const unarmed = (id: string) => profiles[id]?.active === 0 || id === 'VAT'
export const report =
  'https://www.russiamatters.org/news/russia-ukraine-war-report-card/russia-ukraine-war-report-card-dec-16-2026'
export const iranReport = 'https://apnews.com/article/661aee895953eaab69243c6b619f54e3'
const us = 'https://2009-2017.state.gov/s/l/treaty/collectivedefense/'
const group = (list: string) => list.split(' ')
const pact = (name: string, members: Iterable<string>, url: string, guarantor?: string) => ({
  name,
  members: [...members],
  url,
  guarantor,
})
export const arrangements = [
  pact(
    'NATO · Article 5',
    nato,
    'https://www.nato.int/en/what-we-do/introduction-to-nato/collective-defence-and-article-5',
  ),
  pact('European Union · Article 42(7)', eu, 'https://www.eeas.europa.eu/node/421069_fr'),
  pact(
    'CSTO · active participation',
    group('RUS BLR KAZ KGZ TJK'),
    'https://en.odkb-csto.org/news/news_odkb/k-godovshchine-podpisaniya-ustava-odkb/',
  ),
  pact(
    'Gulf Cooperation Council',
    gulf,
    'https://www.gcc-sg.org/en/MediaCenter/News/Pages/news2026-3-1-2.aspx',
  ),
  pact(
    'Makkah joint defense agreement',
    group('PAK SAU TUR'),
    'https://www.mofa.gov.pk/press-releases/message-to-the-nation-on-the-signing-of-the-makkah-joint-defence-agreement',
  ),
  pact(
    'US–Thailand · Manila Pact',
    ['USA', 'THA'],
    'https://2021-2025.state.gov/the-u-s-thai-alliance-and-u-s-partnership-with-asean/',
  ),
  ...['PLW', 'FSM', 'MHL'].map((id) =>
    pact(
      'US protection · Compact of Free Association · ' + id,
      ['USA', id],
      'https://www.doi.gov/ocl/affiliated-islands-issues',
      'USA',
    ),
  ),
  pact('US–Japan security treaty', ['USA', 'JPN'], us),
  pact('US–South Korea mutual defense', ['USA', 'KOR'], us),
  pact('US–Philippines mutual defense', ['USA', 'PHL'], us),
  pact('ANZUS · US and Australia', ['USA', 'AUS'], us),
  pact('ANZUS · Australia and New Zealand', ['AUS', 'NZL'], us),
  pact(
    'China–DPRK mutual assistance',
    ['CHN', 'PRK'],
    'https://english.www.gov.cn/news/202607/11/content_WS6a51986ac6d00ca5f9a0c204.html',
  ),
  pact(
    'Russia–DPRK strategic partnership',
    ['RUS', 'PRK'],
    'https://www.gov.uk/government/news/continued-military-cooperation-between-dprk-and-russia-g7-and-partners-joint-statement-16-december-2024',
  ),
]
// Keep static obligations outside campaign saves. Overlapping agreements count just once.
export const protectors: Record<string, string> = {}
for (const p of arrangements)
  if (p.guarantor) for (const id of p.members) if (id !== p.guarantor) protectors[id] = p.guarantor
const partners: Record<string, Set<string>> = {}
export const commitments: Record<string, string[]> = {}
for (const p of arrangements)
  for (const a of p.members)
    for (const b of p.members)
      if (a !== b) {
        ;(partners[a] ??= new Set()).add(b)
        if (a < b) (commitments[keyOf(a, b)] ??= []).push(p.name)
      }
export const initialAllies = (s: State, id: string) => (s.security.edition ? partners[id] : undefined)
export const guaranteed = (s: State, a: string, b: string) => !!initialAllies(s, a)?.has(b)
const ofac = 'https://ofac.treasury.gov/sanctions-programs-and-country-information'
const council = 'https://www.consilium.europa.eu/topics/sanctions/'
const uk = 'https://www.gov.uk/government/collections/uk-sanctions-regimes-under-the-sanctions-act'
const au =
  'https://www.dfat.gov.au/international-relations/security/sanctions/sanctions-regimes-currently-implemented-under-australian-sanction-law'
const ca =
  'https://international.canada.ca/en/global-affairs/transparency/internal-audits-evaluation/2025-2026-sanctions-report'
type Scope = 'Trade suspension' | 'Broad restrictions' | 'Sectoral' | 'Targeted'
const program = (
  name: string,
  issuers: Iterable<string>,
  targets: string,
  scope: Scope,
  url: string,
) => ({ name, issuers: [...issuers], targets: group(targets), scope, url })
export const programs = [
  program(
    'India · Pakistan import and transit ban',
    ['IND'],
    'PAK',
    'Trade suspension',
    'https://egazette.gov.in/WriteReadData/2025/263414.pdf',
  ),
  program(
    'Pakistan · India bilateral trade suspension',
    ['PAK'],
    'IND',
    'Trade suspension',
    'https://mea.gov.in/Images/arebic/ru2648_00.pdf',
  ),
  program('US · OFAC', ['USA'], 'CUB IRN PRK', 'Broad restrictions', ofac),
  program('US · OFAC', ['USA'], 'RUS BLR VEN', 'Sectoral', ofac),
  program('US · OFAC', ['USA'], 'MMR SDN SOM LBY COD YEM HTI LBN', 'Targeted', ofac),
  program('European Union', eu, 'RUS BLR IRN PRK', 'Sectoral', council),
  program('European Union', eu, 'MMR VEN SYR SDN LBY SOM COD HTI YEM', 'Targeted', council),
  program('United Kingdom', ['GBR'], 'RUS BLR IRN PRK', 'Sectoral', uk),
  program('United Kingdom', ['GBR'], 'MMR SYR VEN LBY SOM SDN YEM HTI', 'Targeted', uk),
  program('Australia', ['AUS'], 'RUS IRN PRK', 'Sectoral', au),
  program('Australia', ['AUS'], 'MMR SYR LBY SOM SDN YEM', 'Targeted', au),
  program('Canada', ['CAN'], 'RUS IRN PRK BLR', 'Sectoral', ca),
  program(
    'Japan',
    ['JPN'],
    'RUS',
    'Sectoral',
    'https://www.mofa.go.jp/press/release/pressite_000001_02701.html',
  ),
  program(
    'Norway',
    ['NOR'],
    'RUS',
    'Sectoral',
    'https://www.regjeringen.no/no/aktuelt/gjennomforing-av-eus-21.-sanksjonspakke-i-norsk-rett/id3179837/',
  ),
  program(
    'Switzerland',
    ['CHE'],
    'BLR',
    'Sectoral',
    'https://www.seco.admin.ch/de/massnahmen-gegenueber-belarus',
  ),
  program(
    'Russia · food import restrictions',
    ['RUS'],
    [...eu, 'USA', 'AUS', 'CAN', 'NOR'].join(' '),
    'Sectoral',
    'https://ustr.gov/sites/default/files/files/Press/Reports/2025NTE.pdf#page=319',
  ),
  program(
    'China · designated US companies',
    ['CHN'],
    'USA',
    'Targeted',
    'https://www.mfa.gov.cn/eng/xw/wjbxw/202512/t20251226_11787632.html',
  ),
  program('Canada', ['CAN'], 'MMR CHN VEN HTI LBY SYR', 'Targeted', ca),
]
export type Program = (typeof programs)[number]
export const measures: Record<string, Program> = {}
export const restrictions: Record<string, string[]> = {}
for (const p of programs)
  for (const a of p.issuers)
    for (const b of p.targets) {
      const key = a + b
      measures[key] = p
      ;(restrictions[a] ??= []).push(key)
      ;(restrictions[b] ??= []).push(key)
    }
export const restricted = (s: State, a: string, b: string) =>
  s.security.edition && !s.security.lifted?.includes(a + b) ? measures[a + b] : undefined
export function restrictionsFor(s: State, id: string) {
  return s.security.edition
    ? (restrictions[id] || []).filter((k) => !s.security.lifted?.includes(k))
    : []
}
export function penalties(s: State, id: string) {
  if (!s.security.edition) return 0
  let impact = id === 'PRK' ? 2 : 0
  for (const key of restrictionsFor(s, id)) {
    const p = measures[key]
    const v = { 'Trade suspension': 0.35, 'Broad restrictions': 1.8, Sectoral: 0.72, Targeted: 0.06 }[
      p.scope
    ]
    impact += (v * (key.startsWith(id) ? 0.08 : 1)) / (p.issuers.length > 1 ? p.issuers.length : 1)
  }
  return Math.min(6, impact)
}
export const administration: Record<string, number[][][][]> = polygons
const area = (key: string, home: string, controller: string, label: string, weight = 0) => ({
  key,
  home,
  controller,
  label,
  weight,
})
export const regions = [
  area('B89', 'UKR', 'RUS', 'Crimea', 0.36),
  area('UA', 'UKR', 'RUS', 'Eastern and southern Ukraine', 1.16),
  area('B08', 'IND', 'PAK', 'Pakistan-administered Kashmir and Gilgit-Baltistan'),
  area('B06', 'IND', 'CHN', 'Shaksgam Valley'),
  area('B07', 'IND', 'CHN', 'Aksai Chin'),
  area('B16', 'SYR', 'ISR', 'Occupied Golan Heights'),
  area('B20', 'CYP', '', 'Northern Cyprus · separate administration'),
  area('B35', 'GEO', '', 'Abkhazia · de facto authorities'),
  area('B37', 'GEO', '', 'South Ossetia · de facto authorities'),
  area('B36', 'MDA', '', 'Transnistria · de facto authorities'),
  area('B30', 'SOM', '', 'Somaliland · separate administration'),
]
export const zones = (s: State) =>
  s.security.edition ? regions.filter((r) => !s.security.returned?.includes(r.key)) : []
export const inheritedOccupation = (s: State, home: string, by?: string) =>
  home === 'UKR' && s.security.edition && (!by || by === 'RUS')
    ? zones(s).reduce((v, r) => v + r.weight, 0)
    : 0
export const crisisLevel = (s: State, id: string) => s.security.pressure?.[id] || 0

// Context separate from UCDP's primary-government grouping. No bilateral war implied.
export const context: Record<string, [string, string]> = {
  SDN: [
    'The SAF and the RSF-led coalition contest Sudan. The RSF controls much of Darfur. Boundaries are fluid.',
    'https://dppa.un.org/en/node/138097',
  ],
  PSX: [
    'Violence and displacement continue in Gaza despite a fragile ceasefire. Control varies within the territory.',
    'https://dppa.un.org/en/node/137708',
  ],
  LBN: [
    'Fighting involving Hezbollah affects southern Lebanon. The Lebanese government is a separate actor.',
    'https://peacekeeping.un.org/en/news/lebanon-warns-of-vacuum-we-must-avoid-as-un-peacekeepers-prepare-to-leave',
  ],
  YEM: [
    'Authority remains divided between Ansar Allah and the internationally recognized government.',
    'https://dppa.un.org/en/press-releases/special-envoy-for-yemens-remarks-to-the-security-council-as-delivered',
  ],
}
export const recentIncidents = [
  ['AFG', 'PAK'],
  ['ERI', 'ETH'],
  ['IND', 'PAK'],
  ['ISR', 'SYR'],
]
export const unDprk = 'https://main.un.org/securitycouncil/en/sanctions/1718'
export const naturalEarth = 'https://www.naturalearthdata.com/about/disputed-boundaries-policy/'
export const controlSource = 'https://github.com/cyterat/deepstate-map-data'
