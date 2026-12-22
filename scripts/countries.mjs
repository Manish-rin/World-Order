import { indiaMap } from './india-map.mjs'
// Build a compact, dated geographic snapshot. Run after downloading the source files in README.
import fs from 'node:fs'
const read = (name) => JSON.parse(fs.readFileSync((process.argv[2] || '/tmp') + '/' + name + '.json'))
const data = read('ne').features,
  registry = read('countries')[1]
const indicator = (name) => Object.fromEntries(read(name)[1].map((x) => [x.countryiso3code, x]))
const gdps = indicator('gdp'),
  pops = indicator('pop')
let countries = []
const overrides = {
  USA: 'United States',
  GBR: 'United Kingdom',
  RUS: 'Russia',
  CHN: 'China',
  PRK: 'North Korea',
  KOR: 'South Korea',
  VNM: 'Vietnam',
  IRN: 'Iran',
  LAO: 'Laos',
  SYR: 'Syria',
  COD: 'DR Congo',
  COG: 'Congo',
  CIV: 'Ivory Coast',
  TWN: 'Taiwan',
  TUR: 'Türkiye',
  CZE: 'Czechia',
  PSX: 'Palestine',
  KOS: 'Kosovo',
  VAT: 'Vatican City',
  FSM: 'Micronesia',
  SWZ: 'Eswatini',
  MKD: 'North Macedonia',
}
const custom = {
  PAK: ['Islamabad', 73.05, 33.69],
  ISR: ['Jerusalem', 35.22, 31.78],
  TWN: ['Taipei', 121.56, 25.04],
  VAT: ['Vatican City', 12.45, 41.9],
  PSX: ['Ramallah', 35.2, 31.9],
  IDN: ['Jakarta', 106.8, -6.2],
  KAZ: ['Astana', 71.4, 51.16],
  MMR: ['Naypyidaw', 96.12, 19.76],
  LKA: ['Sri Jayawardenepura Kotte', 79.9, 6.9],
  EGY: ['Cairo', 31.24, 30.04],
  BRA: ['Brasília', -47.88, -15.8],
  NGA: ['Abuja', 7.49, 9.05],
  TZA: ['Dodoma', 35.75, -6.17],
}
for (const f of data) {
  const p = f.properties,
    id = p.ADM0_A3,
    iso = p.ISO_A2_EH
  const wb = registry.find((k) => k.iso2Code === iso)
  const g = gdps[wb?.id],
    pop = pops[wb?.id]
  const [capital, cx, cy] = custom[id] || [wb?.capitalCity, Number(wb?.longitude), Number(wb?.latitude)]
  const playable =
    Boolean(
      capital &&
      (p.TYPE === 'Sovereign country' ||
        p.TYPE === 'Country' ||
        ['CUB', 'KAZ', 'ISR', 'PSX', 'TWN', 'KOS', 'VAT'].includes(id)),
    ) &&
    ![
      'CUW',
      'SXM',
      'IOA',
      'ATC',
      'GRL',
      'PRI',
      'ABW',
      'HKG',
      'MAC',
      'FRO',
      'GIB',
      'IMN',
      'BMU',
      'CYM',
      'TCA',
      'VGB',
      'GUM',
      'MNP',
      'ASM',
      'VIR',
      'NCL',
      'PYF',
    ].includes(id)
  const name = overrides[id] || p.NAME_EN
  countries.push({
    id,
    iso: iso.toLowerCase(),
    name,
    capital: capital || '',
    cx: cx || p.LABEL_X,
    cy: cy || p.LABEL_Y,
    x: p.LABEL_X,
    y: p.LABEL_Y,
    region: p.SUBREGION,
    playable,
    pop: pop?.value ?? Math.max(0, p.POP_EST),
    py: pop?.date || p.POP_YEAR,
    gdp: Math.round(g?.value ?? Math.max(0, p.GDP_MD * 1e6)),
    gy: g?.date || p.GDP_YEAR,
    color: p.MAPCOLOR13,
    rank: p.MIN_LABEL,
  })
}
const compact = data.map(({ geometry, properties: p }) => ({
  id: p.ADM0_A3,
  polys: geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
}))
fs.writeFileSync(
  'public/world.json',
  JSON.stringify(indiaMap(compact), (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v)),
)
fs.writeFileSync(
  'src/countries.json',
  JSON.stringify(
    countries.sort((a, b) => a.name.localeCompare(b.name)),
    null,
    1,
  ),
)
console.log(
  'playable',
  countries.filter((x) => x.playable).length,
  countries
    .filter((x) => x.playable)
    .map((x) => x.id)
    .join(' '),
)
console.log(
  'other areas',
  countries
    .filter((x) => !x.playable)
    .map((x) => x.id)
    .join(' '),
)
