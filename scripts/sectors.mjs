// Partition each country's existing geometry into eight game sectors. A deterministic
// land sample keeps the sites inside the boundary, including for island states.
import fs from 'node:fs'
import countries from '../src/countries.json' with { type: 'json' }
import world from '../public/world.json' with { type: 'json' }
const played = countries.filter((c) => c.playable)
const owners = new Map(),
  sectors = {},
  adjacent = {}
let seed = 781
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (const { id, x: cx, y: cy } of played) {
  const polys = world.find((w) => w.id === id).polys
  const cos = Math.max(0.2, Math.cos((cy * Math.PI) / 180))
  const wrap = (x) => (x - cx > 180 ? x - 360 : x - cx < -180 ? x + 360 : x)
  const land = [],
    neighbors = new Set()
  for (const [ring] of polys)
    for (const pt of ring) {
      const k = pt.join(',')
      if (!owners.has(k)) owners.set(k, new Set())
      for (const n of owners.get(k))
        if (n !== id) {
          neighbors.add(n)
          if (!adjacent[n].includes(id)) adjacent[n].push(id)
        }
      owners.get(k).add(id)
    }
  adjacent[id] = [...neighbors]
  const boxes = polys.map((poly) => {
    const coords = poly[0],
      xs = coords.map((p) => p[0]),
      ys = coords.map((p) => p[1])
    const x = Math.min(...xs),
      y = Math.min(...ys),
      w = Math.max(...xs) - x,
      h = Math.max(...ys) - y
    return { poly, x, y, w, h, size: w * h }
  })
  const total = boxes.reduce((s, b) => s + b.size, 0)
  for (const { poly, x, y, w, h, size } of boxes) {
    for (let i = 0; i < Math.round((2800 * size) / total); i++) {
      const a = x + random() * w,
        b = y + random() * h
      let inside = false
      for (const ring of poly)
        for (let j = 1; j < ring.length; j++) {
          const [x1, y1] = ring[j - 1],
            [x2, y2] = ring[j]
          if (y1 > b !== y2 > b && a < ((x2 - x1) * (b - y1)) / (y2 - y1) + x1) inside = !inside
        }
      if (inside) land.push([wrap(a), b])
    }
  }
  if (land.length < 8) throw Error(id)
  const dist = ([x, y], [a, b]) => ((x - a) * cos) ** 2 + (y - b) ** 2
  let sites = [land[0]]
  while (sites.length < 8) {
    let best = -1,
      pick
    for (const p of land) {
      const d = Math.min(...sites.map((q) => dist(p, q)))
      if (d > best) {
        best = d
        pick = p
      }
    }
    sites.push(pick)
  }
  for (let i = 0; i < 8; i++) {
    const cells = sites.map(() => [])
    for (const p of land) {
      const ds = sites.map((q) => dist(p, q))
      cells[ds.indexOf(Math.min(...ds))].push(p)
    }
    sites = cells.map((points) => {
      const avg = points.reduce(
        ([a, b], [x, y]) => [a + x / points.length, b + y / points.length],
        [0, 0],
      )
      return points.reduce((a, p) => (dist(p, avg) < dist(a, avg) ? p : a))
    })
  }
  sectors[id] = sites.map((p) => p.map((x) => +x.toFixed(5)))
}
fs.writeFileSync('data/sectors.json', JSON.stringify({ sectors, adjacent }) + '\n')
console.log('Sectors', Object.keys(sectors).length * 8, adjacent.IND)
