import clipping from 'polygon-clipping'
import claims from '../data/india-claims.json' with { type: 'json' }

// Apply the Natural Earth India worldview once at build time. All map layers, picking
// and the globe share one subdivision, without overlapping selectable territories.
export function indiaMap(features) {
  const byId = Object.fromEntries(features.map((f) => [f.id, f]))
  const india = byId.IND
  const round = (poly) =>
    JSON.parse(JSON.stringify(poly, (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v)))
  for (const area of claims) {
    const source = byId[area.from]
    const transfer = round(area.coordinates)
    source.polys = clipping.difference(round(source.polys), transfer)
    india.polys = clipping.union(round(india.polys), transfer)
  }
  return features.filter((f) => f.id !== 'KAS')
}
