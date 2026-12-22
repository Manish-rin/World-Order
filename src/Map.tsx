import { administration, zones, crisisLevel } from './worldStart'
import { sectors, allies, warsOf, sanctions } from './security.ts'
import { file } from './files.ts'
import React, { useEffect, useRef, useState } from 'react'
import { geoOrthographic } from 'd3-geo'
import { all, nations, relationship, relationLabel, clamp, producers, type State } from './game.ts'

type XY = [number, number]
export type View = { x: number; y: number; zoom: number; globe: boolean }
export function home(id: string, globe = false): View {
  const c = nations[id]
  return {
    x: c.x + (globe || window.innerWidth < 680 ? 0 : 4),
    y: c.y - (id === 'IND' ? 2.8 : 0),
    globe,
    zoom: 1,
  }
}
export const layers = ['Political', 'Relations', 'Economy', 'Energy', 'Control'] as const
export type Layer = (typeof layers)[number]
type Shape = { id: string; path: Path2D; bounds: number[] }
type Context = CanvasRenderingContext2D
const rad = Math.PI / 180
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180
const palette = [
  '#63857f',
  '#998673',
  '#85768f',
  '#956560',
  '#6a8291',
  '#967b66',
  '#798464',
  '#84697b',
  '#598186',
  '#837d66',
  '#738497',
  '#8c675b',
  '#638477',
  '#9d8d6b',
]
const tones: Record<string, string> = {
  IND: '#d89d42',
  CHN: '#995c54',
  PAK: '#478575',
  IRN: '#957865',
  AFG: '#87728d',
  NPL: '#807692',
  BTN: '#b3905f',
  BGD: '#549785',
  MMR: '#657c91',
  THA: '#998365',
  LKA: '#967194',
  TJK: '#927356',
  UZB: '#618480',
  TKM: '#67869e',
  KGZ: '#7b8761',
  KAZ: '#76878a',
  SAU: '#79735d',
  OMN: '#90625c',
  ARE: '#569190',
  VNM: '#678578',
  LAO: '#815e72',
  MYS: '#538682',
  IDN: '#75875b',
}
type Props = {
  s: State
  view: View
  setView: (v: View) => void
  layer: Layer
  select: (id: string) => void
  selected: string
  labels: boolean
}
function tint(s: State, id: string, layer: Layer) {
  const n = nations[id]
  if (id === s.player) return '#d99d43'
  if (layer === 'Control') {
    if (warsOf(s, id).length) return '#bb5149'
    if (allies(s, s.player).includes(id)) return '#459a8a'
    if (sanctions(s, id, s.player) || sanctions(s, s.player, id)) return '#926098'
    if (crisisLevel(s, id)) return '#a66a46'
    return '#516578'
  }
  if (layer === 'Relations')
    return !n.playable || relationLabel(s.player, id, relationship(s, id)) === 'Unassessed'
      ? '#49575f'
      : relationship(s, id) >= 65
        ? '#388f77'
        : relationship(s, id) < 40
          ? '#a45248'
          : '#647789'
  if (layer === 'Economy') return n.gdp >= 1e12 ? '#3a9186' : n.gdp > 100e9 ? '#567b94' : '#68627b'
  if (layer === 'Energy') return producers.includes(id) ? '#39948b' : '#586679'
  return tones[id] && id !== 'IND' ? tones[id] : palette[n.color] || '#697789'
}
let shapes: Shape[] = []
const terrain = new Image(),
  sea = new Image()
async function init() {
  const data = (window.geography ?? (await (await fetch('./world.json')).json())) as {
    id: string
    polys: XY[][][]
  }[]
  shapes = data.map(({ id, polys }) => {
    const path = new Path2D()
    let x1 = 180,
      x2 = -180,
      y1 = 90,
      y2 = -90
    for (const poly of polys)
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          const [x, y] = ring[i]
          x1 = Math.min(x, x1)
          x2 = Math.max(x, x2)
          y1 = Math.min(y, y1)
          y2 = Math.max(y, y2)
          if (i === 0) path.moveTo(x, -y)
          else path.lineTo(x, -y)
        }
        path.closePath()
      }
    return { id, path, bounds: [x1, x2, y1, y2] }
  })
}
const outline = init()
terrain.src = file('relief.jpg')
sea.src = file('ocean.jpg')
// Clip a planar Voronoi cell to the country with the same world transform on both projections.
const paths = new Map<string, Path2D[]>()
function cells(id: string) {
  const cached = paths.get(id)
  if (cached) return cached
  const { x: cx, y: cy } = nations[id]
  const weight = Math.cos(cy * rad) ** 2
  const result = sectors[id].map(([x, y], i) => {
    let points: XY[] = [
      [cx - 180, -90],
      [cx + 180, -90],
      [cx + 180, 90],
      [cx - 180, 90],
    ]
    for (const [j, [a, b]] of sectors[id].entries()) {
      if (i === j) continue
      const side = ([u, v]: XY) => (u - (a + x) / 2) * (a - x) * weight + (v - (b + y) / 2) * (b - y)
      const cut: XY[] = []
      points.forEach((p, k) => {
        const q = points[(k + 1) % points.length],
          m = side(p),
          n = side(q)
        if (m <= 0) cut.push(p)
        if (m <= 0 !== n <= 0)
          cut.push([p[0] + ((q[0] - p[0]) * m) / (m - n), p[1] + ((q[1] - p[1]) * m) / (m - n)])
      })
      points = cut
    }
    const path = new Path2D()
    for (const shift of [-360, 0, 360]) {
      points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x + shift, -y) : path.lineTo(x + shift, -y)))
      path.closePath()
    }
    return path
  })
  paths.set(id, result)
  return result
}
const areas = Object.fromEntries(
  Object.entries(administration).map(([id, polys]) => {
    const path = new Path2D()
    for (const poly of polys)
      for (const ring of poly) {
        ring.forEach(([x, y], i) => (i ? path.lineTo(x, -y) : path.moveTo(x, -y)))
        path.closePath()
      }
    return [id, path]
  }),
)
function paintControl(c: Context, s: State, visible: Shape[], layer: Layer, z: number) {
  if (layer !== 'Control' && layer !== 'Political') return
  if (s.security.edition) {
    // The base atlas assigns Crimea to Russia. Separate political borders from administration.
    c.fillStyle = tint(s, 'UKR', layer)
    c.fill(areas.B89, 'evenodd')
    if (layer === 'Control') {
      c.fillStyle = '#267782'
      c.strokeStyle = '#90f0e3'
      c.lineWidth = 1.35 / z
      for (const r of zones(s)) {
        c.fill(areas[r.key], 'evenodd')
        c.stroke(areas[r.key])
      }
    }
  }
  for (const { id, path } of visible) {
    const control = s.security.control[id]
    if (!control && !(layer === 'Control' && (id === s.player || warsOf(s, id).length))) continue
    c.save()
    c.clip(path, 'evenodd')
    cells(id).forEach((cell, i) => {
      const owner = control?.[i]
      if (owner) {
        c.save()
        c.clip(cell)
        c.fillStyle = owner === s.player ? '#e4a44fbb' : '#9f423abf'
        c.fillRect(-180, -90, 360, 180)
        c.strokeStyle = '#ffe0a2bb'
        c.lineWidth = 1.6 / z
        c.beginPath()
        for (let t = -270; t < 270; t += 8 / z) {
          c.moveTo(t - 90, 90)
          c.lineTo(t + 90, -90)
        }
        c.stroke()
        c.restore()
      }
      if (layer === 'Control' || owner) {
        c.lineWidth = (owner ? 1.35 : 0.6) / z
        c.strokeStyle = owner ? '#ffe0a2' : '#ffffff42'
        c.stroke(cell)
      }
    })
    c.restore()
  }
}

function base(
  c: Context,
  w: number,
  h: number,
  D: number,
  center: XY,
  z: number,
  s: State,
  layer: Layer,
  selected: string,
  hover: string,
) {
  const [cx, cy] = center
  c.setTransform(D, 0, 0, D, 0, 0)
  c.fillStyle = '#102a3d'
  c.fillRect(0, 0, w, h)
  for (const offset of [0, -360, 360]) {
    const ox = w / 2 + (offset - cx) * z,
      oy = h / 2 + cy * z
    if (ox - 180 * z > w || ox + 180 * z < 0) continue
    c.save()
    c.translate(ox, oy)
    c.scale(z, z)
    const visible = shapes.filter(
      ({ bounds: [l, r, b, t] }) =>
        ox + l * z <= w && ox + r * z >= 0 && oy - b * z >= 0 && oy - t * z <= h,
    )
    if (sea.naturalWidth) {
      c.globalAlpha = 0.46
      c.globalCompositeOperation = 'luminosity'
      c.drawImage(sea, -180, -90, 360, 180)
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
      c.fillStyle = 'rgba(0,21,38,.73)'
      c.fillRect(-180, -90, 360, 180)
    }
    c.lineJoin = 'round'
    for (const { path } of visible) {
      c.lineWidth = 6 / z
      c.strokeStyle = 'rgba(75,164,180,.09)'
      c.stroke(path)
      c.lineWidth = 2.6 / z
      c.strokeStyle = 'rgba(120,200,200,.22)'
      c.stroke(path)
    }
    for (const { path, id } of visible) {
      c.fillStyle = tint(s, id, layer)
      c.fill(path, 'evenodd')
    }
    if (terrain.naturalWidth) {
      c.save()
      const land = new Path2D()
      for (const shape of visible) land.addPath(shape.path)
      c.clip(land, 'evenodd')
      c.globalCompositeOperation = 'multiply'
      c.globalAlpha = 0.85
      c.drawImage(terrain, -180, -90, 360, 180)
      c.globalCompositeOperation = 'overlay'
      c.globalAlpha = 0.38
      c.drawImage(terrain, -180, -90, 360, 180)
      c.restore()
    }
    paintControl(c, s, visible, layer, z)
    c.lineWidth = 0.55 / z
    c.strokeStyle = 'rgba(207,232,244,.13)'
    c.beginPath()
    for (let y = -80; y <= 80; y += 10) {
      c.moveTo(-180, y)
      c.lineTo(180, y)
    }
    for (let x = -180; x <= 180; x += 10) {
      c.moveTo(x, -90)
      c.lineTo(x, 90)
    }
    c.stroke()
    for (const { path } of visible) {
      c.lineWidth = 1.8 / z
      c.strokeStyle = 'rgba(14,19,28,.67)'
      c.stroke(path)
    }
    for (const { path, id } of visible) {
      c.lineWidth = 0.7 / z
      c.strokeStyle = 'rgba(241,226,198,.74)'
      c.stroke(path)
      if (id === hover || id === selected) {
        c.fillStyle = 'rgba(255,242,188,.14)'
        c.fill(path, 'evenodd')
        c.strokeStyle = '#ffeab4'
        c.lineWidth = 1.7 / z
        c.stroke(path)
      }
    }
    const me = visible.find((x) => x.id === s.player)
    if (me) {
      c.strokeStyle = '#ffcb65'
      c.shadowColor = '#ffac29'
      c.shadowBlur = 9 * D
      c.lineWidth = 2.2 / z
      c.stroke(me.path)
      c.shadowBlur = 0
      c.lineWidth = 1.1 / z
      c.strokeStyle = '#ffe597'
      c.stroke(me.path)
    }
    c.restore()
  }
}
// Reproject the same political texture onto the visible hemisphere of a rotating sphere.
let cached: { key: string; pixels: Uint8ClampedArray } | undefined
function globe(
  c: Context,
  w: number,
  h: number,
  D: number,
  v: View,
  r: number,
  s: State,
  layer: Layer,
  selected: string,
) {
  const key = [
    s.player,
    layer,
    selected,
    JSON.stringify([s.security.control, s.security.edition, s.security.returned]),
    layer === 'Control'
      ? JSON.stringify([
          s.security.wars.map((w) => w.a + w.b),
          s.security.bonds,
          s.security.sanctions,
          s.security.lifted,
          s.security.pressure,
        ])
      : '',
    layer === 'Relations' ? JSON.stringify(s.relations) : '',
  ].join()
  const W = 2880,
    H = W / 2
  if (cached?.key !== key) {
    const tex = document.createElement('canvas')
    tex.width = W
    tex.height = H
    const t = tex.getContext('2d')!
    base(t, W, H, 1, [0, 0], W / 360, s, layer, selected, '')
    cached = { key, pixels: t.getImageData(0, 0, W, H).data }
  }
  const tex = cached.pixels,
    lat = v.y * rad,
    sn = Math.sin(lat),
    cs = Math.cos(lat)
  const a = Math.min(1, 900 / (r * 2)),
    R = r * a,
    bw = Math.ceil(w * a),
    bh = Math.ceil(h * a)
  const block = document.createElement('canvas')
  block.width = bw
  block.height = bh
  const bc = block.getContext('2d')!,
    img = bc.createImageData(bw, bh),
    out = img.data
  for (let j = 0; j < bh; j++) {
    const y = (bh / 2 - j) / R
    for (let i = 0; i < bw; i++) {
      const x = (i - bw / 2) / R,
        f = 1 - x * x - y * y
      if (f < 0) continue
      const z = Math.sqrt(f)
      const lon = v.x + Math.atan2(x, cs * z - y * sn) / rad
      const u = Math.floor((((lon + 540) % 360) * W) / 360)
      const row = Math.min(
        H - 1,
        Math.floor((0.5 - Math.asin(clamp(y * cs + z * sn, -1, 1)) / Math.PI) * H),
      )
      const k = (j * bw + i) * 4,
        m = (row * W + u) * 4
      const shade = 0.51 + 0.58 * z - 0.19 * x + 0.13 * y,
        rim = 160 * Math.pow(1 - z, 4)
      for (let ch = 0; ch < 3; ch++) out[k + ch] = tex[m + ch] * shade + rim * (ch + 1) * 0.6
      out[k + 3] = 255
    }
  }
  bc.putImageData(img, 0, 0)
  c.setTransform(D, 0, 0, D, 0, 0)
  c.fillStyle = '#06101d'
  c.fillRect(0, 0, w, h)
  for (let i = 1; i < 500; i++) {
    c.fillStyle = 'rgba(192,217,245,' + (i % 6) * 0.09 + ')'
    c.fillRect((i * 113.73) % w, (i * i * 93.51) % h, 1, 1)
  }
  c.shadowBlur = 34
  c.shadowColor = '#4788c0'
  c.drawImage(block, 0, 0, w, h)
  c.shadowBlur = 0
}
const places: Record<string, [number, number, number, number?]> = {
  IND: [78.4, 21, 25],
  PAK: [68.3, 29.5, 14, -19],
  AFG: [65.8, 33.9, 12, -11],
  NPL: [85.4, 28.15, 10, 15],
  CHN: [95.8, 34.5, 22],
  BGD: [90.4, 24.25, 9],
  BTN: [90.5, 27.45, 9],
  LKA: [81, 6, 10],
  MMR: [96.1, 21.9, 12, -10],
  IRN: [54, 32.7, 17],
  ARE: [54.7, 23.4, 11],
  SAU: [44.3, 24, 16],
  THA: [101.5, 16, 11],
  OMN: [56.6, 20.6, 12, -25],
  TJK: [71.3, 38.5, 10],
  TKM: [59.5, 39.4, 11],
  UZB: [63, 42, 11],
  KAZ: [71, 47, 17],
  KGZ: [75, 41.5, 10],
  IDN: [111, -4, 16],
  RUS: [90, 60, 21],
  USA: [-99, 39, 17],
}
const short: Record<string, string> = {
  USA: 'United States',
  ARE: 'UAE',
  GBR: 'UK',
  SAU: 'Saudi Arabia',
  COD: 'DR Congo',
  TTO: 'Trinidad',
}
const cities: [number, number, string][] = [
  [72.87, 19.07, 'Mumbai'],
  [80.27, 13.08, 'Chennai'],
  [88.36, 22.57, 'Kolkata'],
  [77.59, 12.97, 'Bengaluru'],
  [67, 24.86, 'Karachi'],
  [55.27, 25.2, 'Dubai'],
  [96.17, 16.8, 'Yangon'],
  [74.35, 31.55, 'Lahore'],
  [78.48, 17.38, 'Hyderabad'],
  [121.47, 31.23, 'Shanghai'],
  [103.81, 1.35, 'Singapore'],
  [-74, 40.7, 'New York'],
  [-118.2, 34, 'Los Angeles'],
  [28.9, 41, 'Istanbul'],
]
type Project = (x: number, y: number) => XY | null
function labels(
  c: Context,
  w: number,
  h: number,
  project: Project,
  z: number,
  s: State,
  layer: Layer,
  show: boolean,
  isGlobe: boolean,
) {
  const occupied: number[][] = []
  function fits(x: number, y: number, width: number, height: number) {
    const box = [x - width / 2 - 2, y - height / 2 - 2, x + width / 2 + 2, y + height / 2 + 2]
    if (occupied.some(([l, t, r, b]) => box[2] > l && box[0] < r && box[3] > t && box[1] < b))
      return false
    occupied.push(box)
    return true
  }
  function text(str: string, x: number, y: number, color: string, outline: number) {
    c.strokeStyle = 'rgba(7,15,20,.68)'
    c.lineWidth = outline
    c.lineJoin = 'round'
    c.shadowColor = '#040a10'
    c.shadowBlur = 4
    c.shadowOffsetY = 1
    c.strokeText(str, x, y)
    c.fillStyle = color
    c.fillText(str, x, y)
    c.shadowBlur = 0
    c.shadowOffsetY = 0
  }
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  if (!isGlobe && z > 7) {
    const routes: XY[][] = [
      [
        [56.3, 25.4],
        [57.3, 24.4],
        [61, 22],
        [66, 20],
        [72.7, 18.94],
      ],
      [
        [43.5, 12],
        [51, 12.6],
        [59, 11],
        [66, 8.5],
        [73.5, 5.5],
        [79, 4.9],
        [83, 4.94],
        [92, 5.3],
        [98, 6.4],
        [103.9, 1.2],
      ],
      [
        [72.7, 18.94],
        [70.8, 16],
        [71.2, 12],
        [75.8, 7.6],
        [79.8, 6.9],
      ],
      [
        [80.3, 13],
        [82.8, 11.8],
        [87, 10.9],
        [91, 9.7],
        [98, 6.4],
      ],
      [
        [88.1, 21.6],
        [88.8, 18],
        [91, 14.5],
        [94, 10.2],
        [98, 6.4],
      ],
      [
        [67, 24.8],
        [65, 22.7],
        [62, 19.5],
        [55, 16.2],
        [51, 12.6],
      ],
    ]
    c.save()
    c.setLineDash([4, 5])
    c.strokeStyle = layer === 'Energy' ? '#ffc967' : 'rgba(229,220,172,.47)'
    c.lineWidth = 1.15
    for (const route of routes) {
      c.beginPath()
      let last: XY | null = null
      for (const [x, y] of route) {
        const pt = project(x, y)
        if (!pt) continue
        if (!last || Math.abs(last[0] - pt[0]) > z * 100) c.moveTo(...pt)
        else c.lineTo(...pt)
        last = pt
      }
      c.stroke()
    }
    c.restore()
    // Coastal traffic advances with game time, including the tutorial supplier's tanker.
    const cargo = s.contracts.find(
      (t) => s.player === 'IND' && t.id === 'ARE' && t.kind === 'Oil' && t.status === 'Active',
    )
    for (const [index, fraction] of [
      [0, cargo ? (s.day - cargo.start) / cargo.days : (0.48 + s.day * 0.025) % 1],
      [2, (0.23 + s.day * 0.018) % 1],
      [3, (0.55 + s.day * 0.027) % 1],
    ]) {
      const line = routes[index],
        pos = fraction * (line.length - 1),
        i = Math.floor(pos)
      const a = project(...line[i]),
        b = project(...line[i + 1])
      if (!a || !b || Math.abs(a[0] - b[0]) > 100 * z) continue
      const dx = b[0] - a[0],
        dy = b[1] - a[1]
      c.save()
      c.translate(a[0] + dx * (pos - i), a[1] + dy * (pos - i))
      c.rotate(Math.atan2(dy, dx))
      c.scale(0.84, 0.84)
      c.fillStyle = cargo && index === 0 ? '#ffca65' : '#d9deda'
      c.shadowBlur = 5
      c.shadowColor = '#001226'
      c.fill(new Path2D('M-9 -3H6L11 0L6 3H-9ZM-7 -4H-4V4H-7Z'))
      c.fillStyle = '#314555'
      c.fillRect(-2, -2, 7, 4)
      c.strokeStyle = '#d6e0e68a'
      c.lineWidth = 0.9
      c.stroke(new Path2D('M-7 -4L-18 -6M-7 4L-18 6'))
      c.restore()
    }
  }
  if (!show) return
  function city(name: string, x: number, y: number, home = false, cap = false) {
    const p = project(x, y)
    if (!p) return
    const [u, v] = p
    const fs = home ? 14 : clamp(z * 0.7, 10, 12)
    c.font = (home ? '650 ' : '500 ') + fs + 'px Inter'
    c.letterSpacing = '0px'
    const width = c.measureText(name).width
    if (!fits(u + width / 2 + 3, v, width + 15, fs + 3)) return
    c.beginPath()
    if (home) {
      c.fillStyle = '#172131'
      c.arc(u, v, 10, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#ffd376'
      c.lineWidth = 1.6
      c.stroke()
      c.font = 'bold 14px serif'
      c.fillStyle = '#ffda79'
      c.fillText('★', u, v + 0.7)
      c.font = '650 14px Inter'
    } else {
      c.arc(u, v, cap ? 3.3 : 2.4, 0, Math.PI * 2)
      c.fillStyle = '#f4e9d1'
      c.fill()
      c.strokeStyle = '#172131'
      c.lineWidth = 1.3
      c.stroke()
    }
    text(name, u + width / 2 + (home ? 15 : 7), v + 0.5, home ? '#fff2c9' : '#fff9eb', 2.5)
  }
  if (layer === 'Control') {
    c.font = 'bold 11px Inter'
    const centers: Record<string, XY> = {
      UA: [38.3, 48.4],
      B89: [34.3, 45.3],
      B08: [74.6, 35.6],
      B06: [76.7, 36],
      B07: [79.1, 34.7],
      B16: [35.7, 33],
    }
    if (z >= 10)
      for (const r of zones(s)) {
        if (!centers[r.key]) continue
        const p = project(...centers[r.key])
        if (!p || !fits(...p, 32, 16)) continue
        text(r.controller, p[0], p[1], '#9effee', 3)
      }
    for (const [id, owners] of Object.entries(s.security.control))
      owners.forEach((owner, i) => {
        if (!owner) return
        const [x, y] = sectors[id][i],
          p = project(wrap(x), y)
        if (!p || !fits(...p, 54, 19)) return
        c.fillStyle = '#291f19ed'
        c.strokeStyle = '#ebc67e'
        c.lineWidth = 1
        c.beginPath()
        c.roundRect(p[0] - 25, p[1] - 9, 50, 18, 4)
        c.fill()
        c.stroke()
        text(owner + ' · ' + (i + 1), p[0], p[1], '#ffdfaa', 1)
      })
  }
  const player = nations[s.player]
  city(player.capital, player.cx, player.cy, true)
  for (const n of [...all].sort((a, b) =>
    a.id === s.player ? -1 : b.id === s.player ? 1 : a.rank - b.rank,
  )) {
    const own = n.id === s.player
    if (!own && z < n.rank * 2.7 - 0.5) continue
    const [x, y, sz, angle = 0] = places[n.id] || [n.x, n.y, clamp(20 - n.rank * 2.35, 9, 19)]
    const p = project(x, y)
    if (!p) continue
    let size = clamp(sz * Math.pow(z / 17, 0.5), 9, own ? 32 : 24)
    if (own && z > 10) size = Math.max(size, 17)
    c.font = '600 ' + size + 'px "Source Serif 4",Georgia,serif'
    c.letterSpacing = (sz >= 20 ? size * 0.3 : sz < 11 ? 0.85 : size * 0.14) + 'px'
    const str = (short[n.id] || n.name).toUpperCase(),
      width = c.measureText(str).width
    if (!fits(...p, width, size)) continue
    c.save()
    c.translate(...p)
    c.rotate(angle * rad)
    text(str, 0, 0, own ? '#fff2c7' : '#f6ecd7', own ? 3 : 2.1)
    c.restore()
  }
  if (z >= 8) {
    for (const n of all)
      if (n.id !== s.player && z >= n.rank * 3.7) city(n.capital, n.cx, n.cy, false, true)
    if (z > 11) for (const [x, y, name] of cities) city(name, x, y)
  }
  if (!isGlobe && z >= 9)
    for (const [x, y, title, angle] of [
      [62.4, 14.4, 'Arabian Sea', -8],
      [86.8, 14.5, 'Bay of Bengal', -9],
      [78, 0, 'Indian Ocean', 0],
      [137, 16, 'Pacific Ocean', 0],
      [-38, 10, 'Atlantic Ocean', 0],
    ] as const) {
      const p = project(x, y)
      if (!p) continue
      c.save()
      c.translate(...p)
      c.rotate(angle * rad)
      c.fillStyle = 'rgba(183,212,226,.66)'
      c.font = 'italic ' + clamp(z * 0.97, 13, 22) + 'px Georgia'
      c.letterSpacing = '2px'
      c.fillText(title, 0, 0)
      c.restore()
    }
  c.letterSpacing = '0px'
}
export function MapView({ view: v, setView, s, layer, selected, select, labels: show }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null)
  const [[w, h], size] = useState([window.innerWidth, window.innerHeight])
  const [rev, refresh] = useState(0),
    [hover, highlight] = useState('')
  const z = Math.min(h / 43, w < 680 ? Math.min(w / 40, 14) : Math.max(10, w / 74)) * v.zoom,
    r = Math.min(w * 0.44, h * 0.401) * v.zoom
  const projection = geoOrthographic()
    .rotate([-v.x, -v.y])
    .translate([w / 2, h / 2])
    .scale(r)
  useEffect(() => {
    const load = () => refresh((x) => x + 1)
    outline.then(load)
    terrain.onload = sea.onload = load
    document.fonts.ready.then(load)
    const ro = new ResizeObserver(([e]) => size([e.contentRect.width, e.contentRect.height]))
    ro.observe(canvas.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const f = requestAnimationFrame(() => {
      const el = canvas.current!,
        D = Math.min(2, window.devicePixelRatio)
      if (!w || !h) return
      el.width = w * D
      el.height = h * D
      const c = el.getContext('2d')!
      if (v.globe) globe(c, w, h, D, v, r, s, layer, selected)
      else base(c, w, h, D, [v.x, v.y], z, s, layer, selected, hover)
      const proj: Project = (x, y) => {
        if (v.globe) {
          if (
            Math.sin(y * rad) * Math.sin(v.y * rad) +
              Math.cos(y * rad) * Math.cos(v.y * rad) * Math.cos((x - v.x) * rad) <
            0.08
          )
            return null
          return projection([x, y])
        }
        const u = wrap(x - v.x) * z + w / 2,
          b = h / 2 - (y - v.y) * z
        return u < -120 || u > w + 120 || b < -20 || b > h + 20 ? null : [u, b]
      }
      labels(c, w, h, proj, v.globe ? r * rad : z, s, layer, show, v.globe)
    })
    return () => cancelAnimationFrame(f)
  }, [w, h, v, rev, selected, hover, layer, show, s.player, s.day, s.contracts, s.relations, s.security])
  function hit(e: React.PointerEvent<HTMLCanvasElement>) {
    const el = canvas.current!,
      rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top
    if (v.globe && Math.hypot(x - w / 2, y - h / 2) > r) return ''
    const [lon, lat] = v.globe
      ? projection.invert!([x, y])!
      : [wrap(v.x + (x - w / 2) / z), v.y - (y - h / 2) / z]
    const c = el.getContext('2d')!
    c.save()
    c.resetTransform()
    const region =
      layer === 'Control'
        ? zones(s).find((r) => c.isPointInPath(areas[r.key], lon, -lat, 'evenodd'))
        : undefined
    const crimea =
      s.security.edition &&
      (layer === 'Political' || layer === 'Control') &&
      c.isPointInPath(areas.B89, lon, -lat, 'evenodd')
    const id =
      region?.home ||
      (crimea ? 'UKR' : '') ||
      shapes.find(
        ({ path, bounds: [l, t, b, n], id }) =>
          nations[id].playable &&
          lon >= l &&
          lon <= t &&
          lat >= b &&
          lat <= n &&
          c.isPointInPath(path, lon, -lat, 'evenodd'),
      )?.id
    c.restore()
    return id || ''
  }
  return (
    <canvas
      ref={canvas}
      aria-label="Interactive world map"
      className="world"
      style={{ cursor: hover ? 'pointer' : 'grab' }}
      onWheel={(e) =>
        setView({ ...v, zoom: clamp(v.zoom * Math.exp(-e.deltaY * 0.0015), v.globe ? 0.65 : 0.24, 6) })
      }
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, v, moved: false }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) {
          if (!v.globe) highlight(hit(e))
          return
        }
        const dx = e.clientX - d.x,
          dy = e.clientY - d.y
        if (!d.moved && Math.hypot(dx, dy) < 4) return
        d.moved = true
        highlight('')
        const scale = v.globe ? r * rad : z
        setView({ ...v, x: wrap(d.v.x - dx / scale), y: clamp(d.v.y + dy / scale, -85, 85) })
      }}
      onPointerLeave={() => highlight('')}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={(e) => {
        if (drag.current && !drag.current.moved) {
          const id = hit(e)
          if (id) select(id)
        }
        drag.current = null
      }}
    />
  )
}
