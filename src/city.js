// The pop-up city. Every wall, floor and roof is one card in a single draw call.
import * as THREE from 'three'
import { C, CELL, Cards, rng } from './paper.js'

const { sin, cos, PI, min, max, abs, hypot, exp, sqrt } = Math
export const FLOOR = 1.75
const T = .11
// card states
const STAND = 1, TOPPLE = 2, LOOSE = 3, REST = 4, SETTLE = 5, GONE = 6

export function makeCity(scene, plan) {
  const COLS = plan.cols, ROWS = plan.rows, is = (at, cx, cz) => at && at[0] === cx && at[1] === cz
  const cards = new Cards(3600), mesh = cards.mesh
  scene.add(mesh)
  const N = 3600
  const P = new Float32Array(N * 3), Q = new Float32Array(N * 4), SZ = new Float32Array(N * 3)
  const p = new Float32Array(N * 3), q = new Float32Array(N * 4), vel = new Float32Array(N * 3), spin = new Float32Array(N * 3)
  const state = new Uint8Array(N), bld = new Int16Array(N), floor = new Int8Array(N), wall = new Uint8Array(N)
  const burn = new Float32Array(N), timer = new Float32Array(N), live = []
  const buildings = [], chunks = [], fires = new Set()
  let n = 0, total = 0, gone = 0
  const out = { onFree: null, onCrash: null, onTopple: null, onBurn: null, rain: 0, soft: 0 }

  const e = new THREE.Euler(0, 0, 0, 'YXZ'), Qt = new THREE.Quaternion(), Qu = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), M = new THREE.Matrix4(), X = new THREE.Matrix4(), S = new THREE.Vector3()

  function card(b, f, isWall, x, y, z, ry, rx, w, h, cell, paper, ink, shape = 0) {
    const i = cards.add(cell, paper, ink, shape, (n * .6180339) % 1); n++
    P.set([x, y, z], i * 3); Qt.setFromEuler(e.set(rx, ry, 0)); Q.set([Qt.x, Qt.y, Qt.z, Qt.w], i * 4); SZ.set([w, h, T], i * 3)
    bld[i] = b.id; floor[i] = f; wall[i] = isWall ? 1 : 0
    return i
  }
  function begin(x, z, r, kind) { const b = { id: buildings.length, x, z, r, kind, start: n, end: n, floors: 0, walls: [], top: 0, burning: 0, delay: 0 }; buildings.push(b); return b }
  function finish(b) {
    b.end = n; b.walls = Array(b.floors + 1).fill(0)
    for (let i = b.start; i < b.end; i++) { if (wall[i]) b.walls[floor[i]]++; b.top = max(b.top, P[i * 3 + 1] + SZ[i * 3 + 1] / 2) }
    b.delay = .1 + abs(b.x) * .014 + (b.z + 26) * .012
    if (b.kind !== 'tree') total += b.end - b.start
  }
  const sides = [[0, 1], [PI, -1], [PI / 2, 1], [-PI / 2, -1]]
  function tower(x, z, w, d, floors, o) {
    const b = begin(x, z, hypot(w, d) / 2, 'building'); b.floors = floors; b.w = w; b.d = d
    for (let f = 0; f < floors; f++) {
      const y = (f + .5) * FLOOR
      for (let s = 0; s < 4; s++) {
        const long = s < 2 ? w : d, k = max(1, Math.round(long / 2.15)), pw = long / k
        for (let i = 0; i < k; i++) {
          const off = (i + .5) * pw - long / 2, a = sides[s][0]
          const cell = o.cell(f, s, i, k)
          card(b, f, true, x + (s < 2 ? off * sides[s][1] : sides[s][1] * (w / 2)), y, z + (s < 2 ? sides[s][1] * d / 2 : -off * sides[s][1]), a, 0, pw, FLOOR, cell, cell === CELL.clock ? C.white : o.paper, o.ink)
        }
      }
      card(b, f + 1, false, x, (f + 1) * FLOOR - .03, z, 0, -PI / 2, w - .12, d - .12, CELL.blank, f === floors - 1 ? o.lid ?? o.paper : C.cream, o.ink)
    }
    const y = floors * FLOOR
    if (o.roof === 'gable') {
      const H = o.h ?? 1.7, L = hypot(H, d / 2) + .22, a = Math.atan2(d / 2, H)
      for (const s of [0, 1]) card(b, floors, false, x, y + cos(a) * (L / 2 - .2), z + (s ? -1 : 1) * (d / 2 - sin(a) * (L / 2 - .2)), s ? PI : 0, -a, w + .45, L, CELL.tiles, o.tile, o.tileInk)
      for (const s of [1, -1]) card(b, floors, false, x + s * w / 2, y + H / 2, z, s * PI / 2, 0, d, H, CELL.blank, o.paper, o.ink, 1)
    } else if (o.roof === 'spire') {
      const H = o.h ?? 5
      for (let s = 0; s < 4; s++) {
        const half = (s < 2 ? d : w) / 2 + .2, L = hypot(H, half), a = Math.atan2(half, H), k = half - sin(a) * L / 2, u = sides[s][1]
        card(b, floors, false, x + (s < 2 ? 0 : u * k), y + cos(a) * L / 2, z + (s < 2 ? u * k : 0), sides[s][0], -a, (s < 2 ? w : d) + .4, L, CELL.tiles, o.tile, o.tileInk, 1)
      }
    } else {
      // parapet, then something on the roof
      for (let s = 0; s < 4; s++) card(b, floors, false, x + (s < 2 ? 0 : sides[s][1] * w / 2), y + .22, z + (s < 2 ? sides[s][1] * d / 2 : 0), sides[s][0], 0, s < 2 ? w : d, .44, CELL.blank, o.trim ?? o.paper, o.ink)
      if (o.sign) { const sw = min(w * .95, 4.4); card(b, floors, false, x, y + 1.75, z + d * .22, 0, -.06, sw, 2.3, o.sign, o.signPaper ?? C.red, C.white); for (const s of [-1, 1]) card(b, floors, false, x + s * sw * .32, y + .5, z + d * .1, 0, .5, .18, 1.5, CELL.blank, C.kraft, C.navy) }
      if (o.tank) for (let s = 0; s < 4; s++) { const r = .8; card(b, floors, false, x - w * .18 + (s < 2 ? 0 : sides[s][1] * r), y + 1.25, z - d * .15 + (s < 2 ? sides[s][1] * r : 0), sides[s][0], 0, r * 2, 1.6, CELL.stripes, C.cream, C.red) }
      if (o.vent) for (let s = 0; s < 4; s++) { const r = .55; card(b, floors, false, x + w * .2 + (s < 2 ? 0 : sides[s][1] * r), y + .5, z - d * .2 + (s < 2 ? sides[s][1] * r : 0), sides[s][0], 0, r * 2, 1, CELL.vent, C.white, C.navy) }
    }
    finish(b)
    return b
  }
  function tree(x, z, h, paper) {
    const b = begin(x, z, h * .3, 'tree'); b.floors = 1
    for (const a of [0, PI / 2]) {
      card(b, 0, true, x, h * .12, z, a, 0, .22, h * .3, CELL.blank, C.kraft, C.navy)
      card(b, 0, true, x, h * .46, z, a, 0, h * .62, h * .62, CELL.leaves, paper, C.navy, 1)
      card(b, 0, true, x, h * .74, z, a, 0, h * .46, h * .52, CELL.leaves, paper, C.navy, 1)
    }
    finish(b)
  }

  // Loose structures: a list of struts between two points, all in one plane or box.
  const rod = (b, f, isWall, x0, y0, x1, y1, z, w, paper, cell = CELL.blank, turn = 0) => {
    const L = hypot(x1 - x0, y1 - y0), i = card(b, f, isWall, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, w, L, cell, paper, C.navy)
    Qt.setFromAxisAngle(V.set(0, 0, 1), Math.atan2(y1 - y0, x1 - x0) - PI / 2); if (turn) Qt.multiply(Qu.setFromAxisAngle(V.set(0, 1, 0), turn)); Q.set([Qt.x, Qt.y, Qt.z, Qt.w], i * 4)
  }
  function wheel(x, z) {
    const b = begin(x, z, 4.6, 'building'), R = 4.7, y = 6.3; b.floors = 3
    for (const d of [-.95, .95]) for (const s of [-1, 1]) for (let f = 0; f < 3; f++) rod(b, f, true, x + s * 3.3 * (1 - f / 3), y * f / 3, x + s * 3.3 * (1 - (f + 1) / 3), y * (f + 1) / 3, z + d, .5, C.cream, CELL.stripes)
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, c = a + PI / 6
      for (const d of [-.55, .55]) { rod(b, 3, false, x, y, x + cos(a) * R, y + sin(a) * R, z + d, .22, i % 2 ? C.cream : C.sky); rod(b, 3, false, x + cos(a) * R, y + sin(a) * R, x + cos(c) * R, y + sin(c) * R, z + d, .42, i % 2 ? C.red : C.gold) }
      for (const d of [-.5, .5]) card(b, 3, false, x + cos(a) * (R + .15), y + sin(a) * (R + .15) - .65, z + d, d < 0 ? PI : 0, 0, 1.05, 1, CELL.bay, [C.red, C.gold, C.cream, C.sky][i % 4], C.navy)
    }
    finish(b)
  }
  function crane(x, z, s) {
    const b = begin(x, z, 3, 'building'), H = 9; b.floors = 3
    for (const u of [-1, 1]) for (const d of [-1.7, 1.7]) for (let f = 0; f < 3; f++) rod(b, f, true, x + u * (1.7 - f * .22), f * 3, x + u * (1.7 - (f + 1) * .22), (f + 1) * 3, z + d, .5, C.red)
    for (const d of [-1.7, 1.7]) { rod(b, 2, false, x - 1.6, 3, x + 1.2, 6, z + d, .28, C.gold); rod(b, 2, false, x + 1.6, 3, x - 1.2, 6, z + d, .28, C.gold) }
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) rod(b, 3, false, x - s * 2.6 + s * i * 2.6, H + .4 + max(0, i - 1) * .5, x + s * i * 2.6, H + .4 + i * .5, z + d, .75, C.red, CELL.stripes)
    for (let q = 0; q < 4; q++) card(b, 3, false, x + [0, 0, 1, -1][q], H + .9, z + [1, -1, 0, 0][q], sides[q][0], 0, 2, 1.7, CELL.windows, C.gold, C.navy)
    rod(b, 3, false, x + s * 5.4, 4.6, x + s * 5.4, H + 1.2, z, .1, C.navy); card(b, 3, false, x + s * 5.4, 4.2, z, 0, 0, 1.9, 1.1, CELL.vent, C.blue, C.cream)
    finish(b)
  }
  function ship(x, z, s, paper) {
    const b = begin(x, z, 5.2, 'building'), L = 9.4, w = 2.9; b.floors = 3; b.w = 8; b.d = w
    for (const d of [-1, 1]) {
      for (let i = 0; i < 3; i++) card(b, 0, true, x + s * (-L / 2 + 1.25 + i * 2.5), .95, z + d * w / 2, d < 0 ? PI : 0, d * .0, 2.5, 1.9, i ? CELL.strips : CELL.blank, paper, C.cream)
      const a = Math.atan2(w / 2, 2.1); card(b, 0, true, x + s * (L / 2 - .9), 1.1, z + d * w / 4, (d < 0 ? PI : 0) + s * a, 0, hypot(2.1, w / 2), 2.2, CELL.blank, paper, C.cream)
    }
    card(b, 0, true, x - s * L / 2, .95, z, -s * PI / 2, 0, w, 1.9, CELL.star, C.cream, C.red)
    card(b, 1, false, x - s * .9, 1.75, z, 0, -PI / 2, 7.4, w - .1, CELL.blank, C.kraft, C.navy)
    for (let f = 1; f < 3; f++) { for (let q = 0; q < 4; q++) card(b, f, true, x - s * 2.6 + (q < 2 ? 0 : sides[q][1] * (1.7 - f * .25)), 1 + f * 1.5, z + (q < 2 ? sides[q][1] * 1 : 0), sides[q][0], 0, q < 2 ? 3.4 - f * .5 : 2, 1.5, CELL.windows, C.cream, C.navy); card(b, f + 1, false, x - s * 2.6, 1.75 + f * 1.5, z, 0, -PI / 2, 3.4 - f * .5, 2, CELL.blank, C.white, C.navy) }
    for (let q = 0; q < 4; q++) card(b, 3, false, x - s * 2.8 + (q < 2 ? 0 : sides[q][1] * .5), 5.7, z + (q < 2 ? sides[q][1] * .5 : 0), sides[q][0], 0, 1, 1.9, CELL.stripes, C.red, C.cream)
    for (let q = 0; q < 4; q++) card(b, 1, false, x + s * 1.3 + (q < 2 ? 0 : sides[q][1] * 1.3), 2.4, z + (q < 2 ? sides[q][1] * .9 : 0), sides[q][0], 0, q < 2 ? 2.6 : 1.8, 1.2, CELL.vent, C.gold, C.navy)
    finish(b)
  }
  function harbour() {
    const crates = [C.red, C.gold, C.sky, C.blue, C.cream]
    for (const [pi, [x0, , z0, z1]] of plan.piers.entries()) {
      const z = (z0 + z1) / 2
      // one warehouse by the shore, a crane, then stacked crates out to the end
      tower(x0 + 5.6, z - .2, 8, 5.4, pi === 0 ? 3 : 2, { ...styles[pi === 1 ? 4 : pi], cell: (f, s, i, k) => f === 0 ? (s < 2 && i === (k >> 1) ? CELL.door : CELL.shop) : CELL.bay, roof: 'gable', h: 2.4 })
      crane(x0 + 14, z, pi === 1 ? -1 : 1)
      for (let i = 0; i < 3; i++) for (const d of [-1, 1]) { const p = crates[(i * 2 + pi + (d + 1) / 2) % 5]; tower(x0 + 18.4 + i * 2.75, z + d * 1.75, 2.35, 2.9, 1 + ((i * 7 + pi * 3 + d + 1) % 3), { paper: p, ink: p === C.cream || p === C.gold || p === C.sky ? C.navy : C.cream, lid: p, cell: f => f % 2 ? CELL.stripes : CELL.vent, roof: 'flat', trim: p }) }
    }
    ship(20, -6.2, 1, C.red); ship(22, 7.4, -1, C.navy); ship(38, 17, 1, C.blue); ship(18, -13, -1, C.blue)
    const [lx, lz] = plan.island
    out.lighthouse = tower(lx, lz, 3.6, 3.6, 7, { paper: C.cream, ink: C.red, lid: C.red, cell: f => f === 0 ? CELL.door : f === 6 ? CELL.grid : f % 2 ? CELL.stripes : CELL.brick, roof: 'spire', h: 2.6, tile: C.red, tileInk: C.deepRed })
  }

  // ---- plan ----
  const r = rng(plan.seed), pick = a => a[Math.floor(r() * a.length)]
  const styles = [
    { paper: C.cream, ink: C.blue, tile: C.red, tileInk: C.deepRed },
    { paper: C.white, ink: C.navy, tile: C.blue, tileInk: C.navy },
    { paper: C.sky, ink: C.navy, tile: C.cream, tileInk: C.blue },
    { paper: C.blue, ink: C.cream, tile: C.red, tileInk: C.deepRed, trim: C.cream },
    { paper: C.kraft, ink: C.navy, tile: C.blue, tileInk: C.navy, trim: C.cream },
    { paper: C.cream, ink: C.red, tile: C.blue, tileInk: C.navy, trim: C.red }
  ]
  const facade = (kind) => (f, s, i, k) => {
    if (f === 0) return s === 0 || s === 1 ? (i === (k >> 1) && k !== 1 ? CELL.door : CELL.shop) : kind
    return kind
  }
  COLS.forEach(([x0, x1], cx) => ROWS.forEach(([z0, z1], cz) => {
    const w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, central = abs(mx) < 26 && cz < 2
    if (is(plan.wheel, cx, cz)) { wheel(mx, mz); return }
    if (is(plan.park, cx, cz)) {
      for (let i = 0; i < 17; i++) { const a = i * 2.4, k = .55 + .42 * r(); tree(mx + cos(a) * k * w * .46, mz + sin(a) * k * d * .46, 2.4 + r() * 1.9, pick([C.sage, C.sage, C.sky, C.red])) }
      return
    }
    if (is(plan.clock, cx, cz)) { // the clock tower and its square
      tower(mx, mz - .3, 4.6, 4.6, 7, { ...styles[0], cell: f => f === 6 ? CELL.clock : f === 0 ? CELL.door : f % 2 ? CELL.windows : CELL.brick, roof: 'spire', h: 5.6 })
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tree(mx + a * w * .41, mz + b * d * .4, 2.3, C.sage)
      return
    }
    const layout = r()
    const lots = layout < .3 ? [[0, 0, 1, 1]] : layout < .65 ? [[-.25, 0, .5, 1], [.25, 0, .5, 1]] : [[-.25, -.25, .5, .5], [.25, -.25, .5, .5], [0, .25, 1, .5]]
    lots.forEach(([a, b, u, v], li) => {
      const lw = max(3, w * u - 1.1), ld = max(3, d * v - 1.1), st = pick(styles), small = lw * ld < 26
      // Low at the front so the monster stays in view, tall at the back for a skyline.
      let floors = Math.round((central ? 4.2 : 2.6) + r() * (cz === 0 ? 4 : cz === 3 ? 1 : 2.4))
      if (cz === 3) floors = min(floors, 3)
      const kind = floors > 5 ? pick([CELL.grid, CELL.strips]) : pick([CELL.windows, CELL.bay, CELL.brick, CELL.windows, CELL.strips])
      const flat = floors > 3 || (!small && r() < .55)
      const roll = r()
      tower(mx + a * w, mz + b * d, lw - r() * .5, ld - r() * .5, floors, {
        ...st, cell: facade(kind), roof: flat ? 'flat' : r() < .3 && small ? 'spire' : 'gable', h: small ? 1.9 : 2.3,
        sign: flat && roll < .45 ? pick([CELL.soba, CELL.news, CELL.star, CELL.cinema]) : 0, signPaper: pick([C.red, C.red, C.blue]), tank: flat && roll > .68, vent: flat
      })
    })
  }))
  if (plan.piers) harbour()
  else if (plan.boss) { for (let i = 0; i < 18; i++) { const x = -30 + i * 3.5; if (abs(x) > 4) for (const z of [-24.5, 24.5]) tree(x, z + r() * 1.4, 2 + r() * 1.4, pick([C.sky, C.gold, C.cream])) } }
  // street trees along the avenue
  else for (let z = -23; z < 25; z += 5.3) for (const s of [-1, 1]) if (abs(z + 13) > 2 && abs(z - .5) > 2.6 && abs(z - 14) > 2) tree(s * 3.35, z, 1.9 + r() * .6, C.sage)

  // ---- drawing ----
  function write(i, m) { mesh.setMatrixAt(i, m) }
  function place(i) {
    V.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); Qt.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); S.set(SZ[i * 3], SZ[i * 3 + 1], SZ[i * 3 + 2])
    write(i, M.compose(V, Qt, S))
  }
  const fold = new THREE.Matrix4(), page = new THREE.Matrix4()
  // Real pop-up motion: each building shears up from the page while the page turns.
  out.pose = (t, leftPage) => {
    for (const b of buildings) {
      const u = min(1, max(0, (t - b.delay) / .75))
      const up = u >= 1 ? 1 : max(.012, 1 - exp(-6.2 * u) * cos(u * 9.5))
      const a = min(1.2, up) * PI / 2, c = cos(a) * (b.x < 0 ? -1 : 1), s = max(.012, sin(a))
      fold.set(1, c, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
      if (b.x < 0 && leftPage) fold.premultiply(page.makeRotationZ(leftPage))
      for (let i = b.start; i < b.end; i++) {
        V.fromArray(P, i * 3); Qt.fromArray(Q, i * 4); S.fromArray(SZ, i * 3)
        write(i, M.compose(V, Qt, S).premultiply(fold))
      }
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  out.reset = () => {
    p.set(P); q.set(Q); vel.fill(0); spin.fill(0); burn.fill(0); state.fill(STAND); live.length = 0; chunks.length = 0; fires.clear(); gone = 0; out.rain = out.soft = 0
    for (const b of buildings) { b.flat = b.counted = false }
    for (let i = 0; i < n; i++) { cards.fx.array[i * 4] = 0; cards.fx.array[i * 4 + 3] = 0 }
    cards.fx.needsUpdate = true
  }

  // ---- breaking ----
  function free(i, vx, vy, vz, why) {
    if (state[i] === LOOSE || state[i] === GONE) return false
    const fresh = (state[i] === STAND || state[i] === TOPPLE) && burn[i] < .5
    state[i] = LOOSE; timer[i] = 0
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz
    for (let k = 0; k < 3; k++) spin[i * 3 + k] = (Math.random() - .5) * 11
    live.push(i)
    if (fresh) { const b = buildings[bld[i]]; if (b.kind !== 'tree') { gone++; out.onFree?.(i, why) } }
    return fresh
  }
  // Tear every card inside an ellipsoid. Returns how many came away.
  out.damage = (x, y, z, R, fx, fz, force, why = 'claw', skip = -1, chance = 1, high = .75) => {
    let hit = 0
    for (const b of buildings) {
      if (b.flat || b.id === skip) continue
      const d = hypot(b.x - x, b.z - z)
      if (d > R + b.r + .3 || y - R * 1.6 > b.top + 1) continue
      let k = 0
      for (let i = b.start; i < b.end; i++) {
        if (state[i] !== STAND) continue
        const dx = p[i * 3] - x, dy = (p[i * 3 + 1] - y) * high, dz = p[i * 3 + 2] - z
        if (dx * dx + dy * dy + dz * dz > R * R || (chance < 1 && Math.random() > chance)) continue
        const l = hypot(dx, dz) || 1
        free(i, dx / l * force * .5 + fx * force * (.6 + Math.random() * .6), 2 + Math.random() * force * .55, dz / l * force * .5 + fz * force * (.6 + Math.random() * .6), why)
        k++
      }
      if (k) { hit += k; support(b, x, z, fx, fz) }
    }
    return hit
  }
  function support(b, x, z, fx, fz) {
    if (b.flat) return
    const have = Array(b.floors + 1).fill(0)
    for (let i = b.start; i < b.end; i++) if (wall[i] && state[i] === STAND && burn[i] < .5) have[floor[i]]++
    for (let f = 0; f < b.floors; f++) {
      if (have[f] / b.walls[f] > .56 + out.soft * .1) continue
      const list = []
      for (let i = b.start; i < b.end; i++) if (state[i] === STAND && floor[i] > f) list.push(i)
      if (f === 0) b.flat = true
      if (b.kind === 'tree') { for (let i = b.start; i < b.end; i++) if (state[i] === STAND) free(i, fx * 5, 3, fz * 5); b.flat = true; return }
      if (!list.length) return
      // Topple away from the push, or towards the missing wall.
      let dx = fx + (b.x - x) * .12, dz = fz + (b.z - z) * .12, l = hypot(dx, dz)
      if (l < .05) { const a = Math.random() * 6.28; dx = cos(a); dz = sin(a); l = 1 }
      dx /= l; dz /= l
      for (const i of list) state[i] = TOPPLE
      const y = (f + 1) * FLOOR, r = b.r * .62
      chunks.push({ b, list, y, h: b.top - y, dx, dz, px: b.x + dx * r, pz: b.z + dz * r, ax: new THREE.Vector3(dz, 0, -dx), a: 0, w: .32, drop: 0, vy: 0, smash: 0, wait: 0 })
      out.onTopple?.(b, list.length)
      return
    }
  }
  out.shake = b => support(b, b.x, b.z, 0, 0)
  const samples = [.45, .72, 1]
  function toppling(c, dt) {
    c.vy += 22 * dt; c.drop = min(c.y, c.drop + c.vy * dt * .8)
    c.w += (3.4 * sin(c.a + .12) + .5) * dt * (5.5 / (3.5 + c.h * .32)); c.a += c.w * dt
    Qu.setFromAxisAngle(c.ax, c.a)
    for (const i of c.list) {
      if (state[i] !== TOPPLE) continue
      V.set(P[i * 3] - c.px, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.pz).applyQuaternion(Qu)
      p[i * 3] = V.x + c.px; p[i * 3 + 1] = max(.1, V.y + c.y - c.drop); p[i * 3 + 2] = V.z + c.pz
      Qt.fromArray(Q, i * 4).premultiply(Qu); q[i * 4] = Qt.x; q[i * 4 + 1] = Qt.y; q[i * 4 + 2] = Qt.z; q[i * 4 + 3] = Qt.w
      place(i)
    }
    // Hitting a neighbour starts the next domino.
    let stop = c.a > 1.42
    for (const s of samples) {
      const reach = sin(c.a) * c.h * s, y = c.y - c.drop + cos(c.a) * c.h * s
      if (y < .5 && c.a > .5) stop = true
      const k = out.damage(c.px + c.dx * reach, max(.8, y), c.pz + c.dz * reach, 1.45, c.dx, c.dz, 5, 'domino', c.b.id)
      if (k) { c.smash += k; c.w *= .62 }
    }
    if (c.smash > 13) stop = true
    if (!stop) return false
    for (const i of c.list) {
      if (state[i] !== TOPPLE) continue
      const h = max(0, p[i * 3 + 1])
      free(i, c.dx * c.w * h * .55 + (Math.random() - .5) * 5, Math.random() * 5 - c.w * 1.5, c.dz * c.w * h * .55 + (Math.random() - .5) * 5, 'fall')
    }
    const m = sin(c.a) * c.h * .5
    out.onCrash?.(c.px + c.dx * m, c.pz + c.dz * m, c.h, c.dx, c.dz, c.list.length)
    return true
  }

  // Scatter cards that are already on the ground.
  out.kick = (x, z, R, force) => {
    for (let i = 0; i < n; i++) {
      if (state[i] !== REST) continue
      const dx = p[i * 3] - x, dz = p[i * 3 + 2] - z, d = dx * dx + dz * dz
      if (d < R * R) { const l = sqrt(d) || 1; free(i, dx / l * force, 1.5 + Math.random() * force * .6, dz / l * force) }
    }
  }
  out.ignite = (x, y, z, R, amount) => {
    let hit = 0
    for (const b of buildings) {
      if (hypot(b.x - x, b.z - z) > R + b.r) continue
      for (let i = b.start; i < b.end; i++) {
        if (state[i] === GONE || burn[i] > 0) continue
        const dx = p[i * 3] - x, dy = (p[i * 3 + 1] - y) * .7, dz = p[i * 3 + 2] - z
        if (dx * dx + dy * dy + dz * dz < R * R && Math.random() < amount) { burn[i] = .01; timer[i] = Math.random() * .3; fires.add(i); hit++ }
      }
    }
    return hit
  }
  out.lampOn = () => { const b = out.lighthouse; for (let i = b.start; i < b.end; i++) if (floor[i] === 6 && wall[i] && state[i] === STAND && burn[i] < .5) return true; return false }
  // Carry the wreckage on the turning leaf, pressed flat.
  out.turn = (at, press) => {
    const k = max(.015, 1 - press)
    for (let i = 0; i < n; i++) {
      if (state[i] === GONE) continue
      V.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); Qt.fromArray(q, i * 4); S.fromArray(SZ, i * 3); M.compose(V, Qt, S)
      if (V.x > 0) { const f = at(min(48, V.x)), c = cos(f.a), s = sin(f.a); X.set(c, -s * k, 0, f.x - c * V.x, s, c * k, 0, f.y - s * V.x, 0, 0, 1, 0, 0, 0, 0, 1) } else X.makeScale(1, k, 1)
      write(i, M.premultiply(X))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  out.mesh = mesh; out.plan = plan
  // Is anything alight close by?
  out.warm = (x, z, R) => { for (const i of fires) if (hypot(p[i * 3] - x, p[i * 3 + 2] - z) < R) return true; return false }
  // Every building still standing, with its present height.
  out.roofs = fn => {
    for (const b of buildings) {
      if (b.flat || !b.w) continue
      let f = -1; for (let i = b.start; i < b.end; i++) if (wall[i] && state[i] === STAND && floor[i] > f) f = floor[i]
      if (f >= 0) fn(b.x, b.z, b.w, b.d, (f + 1) * FLOOR)
    }
  }
  out.flames = (max, fn) => { let k = 0; for (const i of fires) { if (k++ > max) break; fn(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], SZ[i * 3], burn[i]) } }
  Object.defineProperty(out, 'burning', { get: () => fires.size })

  out.update = dt => {
    for (let k = chunks.length - 1; k >= 0; k--) if (toppling(chunks[k], dt)) chunks.splice(k, 1)
    if (fires.size) {
      const weak = new Set()
      for (const i of fires) {
        // Rain puts out a young flame and leaves a scorch.
        if (burn[i] < .4 && Math.random() < out.rain * dt * 1.6) { burn[i] = 0; cards.fx.array[i * 4] = 0; cards.fx.array[i * 4 + 3] = .55; fires.delete(i); continue }
        const was = burn[i]; burn[i] = min(1, was + dt * .42)
        cards.fx.array[i * 4] = burn[i]
        const b = buildings[bld[i]]
        timer[i] -= state[i] === STAND ? dt : 0
        if (state[i] === STAND && timer[i] < 0) {
          timer[i] = .35
          for (let t = 0; t < 3; t++) {
            if (Math.random() < out.rain * .8) continue
            const j = b.start + Math.floor(Math.random() * (b.end - b.start))
            if (burn[j] === 0 && state[j] !== GONE && hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1] - .6, p[j * 3 + 2] - p[i * 3 + 2]) < 2.7) { burn[j] = .01; timer[j] = .3; fires.add(j) }
          }
        }
        if (was < .5 && burn[i] >= .5 && (state[i] === STAND || state[i] === TOPPLE)) { if (b.kind !== 'tree') { gone++; out.onFree?.(i, 'fire') } weak.add(b) }
        if (burn[i] >= 1) { state[i] = GONE; fires.delete(i); write(i, M.makeScale(0, 0, 0)) }
      }
      cards.fx.needsUpdate = true
      for (const b of weak) support(b, b.x + Math.random() - .5, b.z + Math.random() - .5, 0, 0)
    }
    const drag = exp(-.75 * dt)
    for (let k = live.length - 1; k >= 0; k--) {
      const i = live[k], a = i * 3, o = i * 4
      if (state[i] === GONE) { live[k] = live.at(-1); live.pop(); continue }
      if (state[i] === SETTLE) {
        // Lie flat, printed side up or down.
        timer[i] += dt
        Qt.fromArray(q, o); W.set(0, 0, 1).applyQuaternion(Qt); V.set(0, W.y >= 0 ? 1 : -1, 0)
        Qu.setFromUnitVectors(W, V); Qt.premultiply(Qu.slerp(S.identityQ ?? (S.identityQ = new THREE.Quaternion()), exp(-16 * dt)))
        Qt.toArray(q, o)
        p[a + 1] += (.07 + (i % 23) * .011 - p[a + 1]) * (1 - exp(-14 * dt))
        place(i)
        if (timer[i] > .45) { state[i] = REST; live[k] = live.at(-1); live.pop() }
        continue
      }
      timer[i] += dt
      vel[a + 1] -= 19 * dt
      if (vel[a + 1] < -9) vel[a + 1] = -9 // paper has a low terminal speed
      vel[a] = vel[a] * drag + sin(timer[i] * 7 + i) * 3.2 * dt; vel[a + 2] = vel[a + 2] * drag + cos(timer[i] * 6 + i * 2) * 3.2 * dt
      p[a] += vel[a] * dt; p[a + 1] += vel[a + 1] * dt; p[a + 2] += vel[a + 2] * dt
      const w = hypot(spin[a], spin[a + 1], spin[a + 2])
      if (w > .01) { Qt.fromArray(q, o); Qu.setFromAxisAngle(V.set(spin[a] / w, spin[a + 1] / w, spin[a + 2] / w), w * dt); Qt.premultiply(Qu).normalize().toArray(q, o) }
      const off = abs(p[a]) > 47.5 || abs(p[a + 2]) > 29.5, ground = off ? -2.6 : .12
      if (p[a + 1] < ground + .25 && vel[a + 1] < 0) {
        if (vel[a + 1] < -5 && timer[i] < 4) { vel[a + 1] *= -.24; vel[a] *= .6; vel[a + 2] *= .6; p[a + 1] = ground + .26 }
        else if (off) { p[a + 1] = ground; state[i] = REST; live[k] = live.at(-1); live.pop() }
        else { state[i] = SETTLE; timer[i] = 0 }
      }
      place(i)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  Object.defineProperty(out, 'ruin', { get: () => gone / total })
  Object.defineProperty(out, 'gone', { get: () => gone })
  out.total = total; out.buildings = buildings; out.cards = n
  out.colourOf = (i, c) => mesh.getColorAt(i, c)
  out.at = (i, v) => v.fromArray(p, i * 3)
  out.reset()
  return out
}
