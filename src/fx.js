// Scraps, paper smoke, flames, passers-by, cars, tanks and paper balls.
import * as THREE from 'three'
import { C, CELL, Cards, foldMaterial, rng } from './paper.js'
import { PLANS } from './plans.js'
import { Folds } from './kaiju.js'

const { sin, cos, PI, hypot, abs, max, min, exp, atan2 } = Math
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), K = new THREE.Color()

class Pool {
  constructor(scene, geo, mat, n, shadow) {
    this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.n = n; this.i = 0
    this.a = Array.from({ length: n }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, s: 1 }))
    for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, M.makeScale(0, 0, 0)); this.m.setColorAt(i, K.set(C.cream)) }
    scene.add(this.m)
  }
  emit(o, colour) {
    const i = this.i = (this.i + 1) % this.n, q = this.a[i]
    Object.assign(q, { rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - .5) * 14, wy: (Math.random() - .5) * 14 }, o); q.max = q.life
    this.m.setColorAt(i, K.set(colour)); this.m.instanceColor.needsUpdate = true
    return q
  }
}

export function makeFx(scene, camera) {
  const R = Math.random
  const tri = new THREE.BufferGeometry()
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.35, .08, .05, .55, 0], 3)); tri.computeVertexNormals()
  const scraps = new Pool(scene, tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), 700, true)
  const disc = new THREE.CircleGeometry(.5, 9)
  const smoke = new Pool(scene, disc, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, flatShading: true }), 150, true)
  const flame = new Pool(scene, tri, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 520, false)
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64), new THREE.MeshStandardMaterial({ color: C.white, roughness: 1, transparent: true, side: THREE.DoubleSide }))
  ring.rotation.x = -PI / 2; ring.visible = false; scene.add(ring)
  let ringT = 1, ringR = 10
  const palette = [C.cream, C.white, C.red, C.blue, C.sky, C.kraft]
  const HOT = [new THREE.Color(5, 2.5, .5), new THREE.Color(3.6, .75, .07), new THREE.Color(1.7, .16, .03), new THREE.Color(.06, .045, .05)]

  const fx = {
    burst(x, y, z, n, force, colour) { for (let i = 0; i < n; i++) scraps.emit({ x, y, z, vx: (R() - .5) * force, vy: R() * force * .8 + 1, vz: (R() - .5) * force, life: 2.2 + R() * 1.6, s: .14 + R() * .26, g: 9 }, colour ?? palette[Math.floor(R() * 6)]) },
    puff(x, z, n, r, y = .4) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), d = r * (.5 + R() * .5); smoke.emit({ x: x + cos(a) * d * .5, y: y + R() * .5, z: z + sin(a) * d * .5, vx: cos(a) * r * 1.3, vy: .8 + R() * 1.4, vz: sin(a) * r * 1.3, life: .75 + R() * .5, s: .8 + R() * r * .42 }, R() > .5 ? C.white : C.cream) } },
    shock(x, z, r) { ring.position.set(x, .16, z); ringT = 0; ringR = r; ring.visible = true },
    breathe(o, d, spread) {
      for (let i = 0; i < 5; i++) flame.emit({ x: o.x + d.x * i * .3, y: o.y + d.y * i * .3, z: o.z + d.z * i * .3, vx: d.x * 27 + (R() - .5) * spread, vy: d.y * 27 + (R() - .5) * spread, vz: d.z * 27 + (R() - .5) * spread, life: .42 + R() * .24, s: .5 + R() * .55, grow: 3.4, g: -5 }, 0xffffff)
    },
    lick(x, y, z, w) { flame.emit({ x: x + (R() - .5) * w, y, z: z + (R() - .5) * w * .5, vx: (R() - .5) * 1.4, vy: 3.2 + R() * 3, vz: (R() - .5) * 1.4, life: .4 + R() * .45, s: .35 + R() * .6, grow: -.4, g: -3 }, 0xffffff) },
    clear() { for (const p of [scraps, smoke, flame]) for (const q of p.a) q.life = 0; ring.visible = false }
  }
  const step = (P, dt, fn) => { P.a.forEach((q, i) => { if (q.life <= 0) { if (q.on) { q.on = false; P.m.setMatrixAt(i, M.makeScale(0, 0, 0)) } return } q.on = true; q.life -= dt; fn(q, i, 1 - max(0, q.life) / q.max) }); P.m.instanceMatrix.needsUpdate = true }
  fx.update = dt => {
    step(scraps, dt, (q, i, t) => {
      q.vy = max(-3.4, q.vy - q.g * dt); const d = exp(-1.6 * dt); q.vx *= d; q.vz *= d
      q.x += (q.vx + sin(q.life * 5 + i) * 1.2) * dt; q.z += q.vz * dt; q.y += q.vy * dt
      if (q.y < .14) { q.y = .14; q.vy = q.vx = q.vz = 0; q.rx += (PI / 2 - q.rx) * .3 } else { q.rx += q.wx * dt; q.ry += q.wy * dt }
      M.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.rx, q.ry, q.rz)), S.setScalar(q.s * min(1, q.life * 2))); scraps.m.setMatrixAt(i, M)
    })
    step(smoke, dt, (q, i, t) => {
      const d = exp(-3 * dt); q.vx *= d; q.vz *= d; q.vy *= exp(-1.2 * dt); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt
      const s = q.s * (1 - (1 - t) ** 4) * (t > .55 ? 1 - ((t - .55) / .45) ** 2 : 1) * 1.5
      Q.setFromEuler(E.set(0, 0, q.rz)).premultiply(camera.quaternion); M.compose(V.set(q.x, q.y, q.z), Q, S.setScalar(max(.001, s))); smoke.m.setMatrixAt(i, M)
    })
    step(flame, dt, (q, i, t) => {
      q.vy -= q.g * dt; const d = exp(-1.8 * dt); q.vx *= d; q.vz *= d; q.x += q.vx * dt; q.y = max(.2, q.y + q.vy * dt); q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt
      const k = t * 3, a = min(2, Math.floor(k)); flame.m.setColorAt(i, K.copy(HOT[a]).lerp(HOT[a + 1], k - a))
      M.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.rx, q.ry, q.rz)), S.setScalar(q.s * (1 + q.grow * t * .7) * (1 - t * t))); flame.m.setMatrixAt(i, M)
    })
    flame.m.instanceColor.needsUpdate = true
    if (ring.visible) { ringT += dt / .5; const k = 1 - (1 - min(1, ringT)) ** 2; ring.scale.setScalar(1 + k * ringR); ring.material.opacity = 1 - ringT; if (ringT >= 1) ring.visible = false }
  }
  return fx
}

// ---- the townsfolk ----
export function makeFolk(scene, seed = 3) {
  let r = rng(seed), plan = PLANS[0]
  const n = 64, cards = new Cards(n)
  scene.add(cards.mesh)
  const dome = new THREE.ConeGeometry(.75, .42, 8, 1, true), tops = new THREE.InstancedMesh(dome, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, flatShading: true, roughness: .8 }), n)
  tops.frustumCulled = false; tops.castShadow = true; tops.visible = false; scene.add(tops)
  for (let i = 0; i < n; i++) tops.setColorAt(i, K.set([C.red, C.gold, C.cream, C.blue][i % 4]))
  let open = 0
  const people = Array.from({ length: n }, (_, i) => {
    cards.add(i % 3 ? CELL.person : CELL.personB, [C.cream, C.white, C.kraft][i % 3], [C.red, C.blue, C.navy, C.red][i % 4], 2, r())
    return { hx: 0, hz: 0, x: 0, z: 0, h: r() * 6, k: .85 + r() * .35, t: r() * 9, flat: 0, panic: 0, fall: 0 }
  })
  const out = { onSquash: null, rain: 0 }
  out.reset = (to = plan) => {
    plan = to; r = rng(seed + 5)
    people.forEach((p, i) => {
      const pier = plan.piers && i % 4 === 0 && plan.piers[i / 4 % 3], c = pier || plan.cols[Math.floor(r() * plan.cols.length)], w = pier ? [pier[2] + 1.4, pier[3] - 1.4] : plan.rows[Math.floor(r() * plan.rows.length)], side = Math.floor(r() * (pier ? 2 : 4))
      p.x = side < 2 ? c[0] + r() * (c[1] - c[0]) : side === 2 ? c[0] - 1.1 : c[1] + 1.1; p.z = side < 2 ? (side ? w[0] - 1.1 : w[1] + 1.1) : w[0] + r() * (w[1] - w[0]); p.flat = p.panic = p.fall = 0
    })
  }
  out.reset()
  out.update = (dt, k, yaw, up) => {
    open += ((out.rain > .15 ? 1 : 0) - open) * (1 - exp(-dt * 6)); tops.visible = open > .02
    people.forEach((p, i) => {
      p.t += dt
      const dx = p.x - k.pos.x, dz = p.z - k.pos.z, d = hypot(dx, dz)
      if (!p.flat) {
        if (d < 15) p.panic = 2.5
        p.panic -= dt
        const run = p.panic > 0
        if (run) { const a = atan2(dx, dz) + sin(p.t * 1.7 + i) * .7; p.h += Math.atan2(sin(a - p.h), cos(a - p.h)) * min(1, dt * 7) } else p.h += sin(p.t * .7 + i) * dt
        const v = run ? 5.2 : .7
        const nx = max(-44.5, min(44.5, p.x + sin(p.h) * v * dt)), nz = max(-27, min(27, p.z + cos(p.h) * v * dt))
        if (plan.wet(nx, nz)) p.h += 2.2; else { p.x = nx; p.z = nz }
        if (d < 2.4 && k.grounded && k.form !== 'dragon') { p.flat = 1; out.onSquash?.(p.x, p.z) }
      } else p.fall = min(1, p.fall + dt * 6)
      const hop = p.flat ? 0 : abs(sin(p.t * (p.panic > 0 ? 11 : 4.5))) * (p.panic > 0 ? .5 : .1), h = 1.25 * p.k
      E.set(-PI / 2 * p.fall, p.flat ? i : yaw + sin(p.t * 3) * .15, p.flat ? 0 : sin(p.t * (p.panic > 0 ? 11 : 4.5)) * .16, 'YXZ')
      M.compose(V.set(p.x, max(.13, (h / 2) * (1 - p.fall) + hop) * up + .02, p.z), Q.setFromEuler(E), S.set(h * .8, h * max(.02, up), .07)); cards.mesh.setMatrixAt(i, M)
      if (tops.visible) tops.setMatrixAt(i, p.flat ? M.makeScale(0, 0, 0) : M.compose(V.set(p.x, h + hop + .22, p.z), Q.setFromEuler(E.set(0, i, sin(p.t * 5) * .12)), S.set(open, max(.05, open), open)))
      E.order = 'XYZ'
    })
    cards.mesh.instanceMatrix.needsUpdate = tops.instanceMatrix.needsUpdate = true
  }
  return out
}

// ---- the paper army ----
export function makeArmy(scene, fx) {
  const mat = foldMaterial()
  const box = (f, w, h, d, y, z, c, taper = .8) => {
    const a = [[-w, y, z - d], [w, y, z - d], [w, y, z + d], [-w, y, z + d]], b = a.map(([X, , Z]) => [X * taper, y + h, z + (Z - z) * taper])
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.quad(a[j], a[i], b[i], b[j], c, 0) }
    return f.quad(b[3], b[2], b[1], b[0], c, 0)
  }
  const hull = box(box(box(new Folds(), .42, .5, 1.3, .02, 0, C.navy, .9), 1.02, .42, 1.42, .34, 0, C.blue, .8), .3, .1, .3, .76, -.9, C.cream)
  hull.quad([.6, .02, -1.3], [1.05, .02, -1.3], [1.05, .02, 1.3], [.6, .02, 1.3], C.navy, 0)
  const tracks = new Folds(); for (const s of [-1, 1]) { const g = new Folds(); box(g, .24, .5, 1.45, .02, 0, C.navy, .85); for (let i = 0; i < g.p.length; i += 3) g.p[i] += s * .92; for (const k of ['p', 'c', 'b', 's']) tracks[k].push(...g[k]) }
  const top = box(new Folds(), .66, .5, .72, .78, -.05, C.sky, .7); box(top, .11, .2, .95, .92, 1.25, C.red, .8)
  const geo = [hull.geometry(), tracks.geometry(), top.geometry()]
  const mesh = (g, p) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m }
  // The boat everyone learns to fold.
  const f = new Folds()
  for (const s of [-1, 1]) {
    f.tri([0, 1.15, 2.6], [s * 1.05, 1.0, 0], [0, 0, 1.2], C.cream).tri([0, 1.15, -2.6], [0, 0, -1.2], [s * 1.05, 1.0, 0], C.cream).tri([s * 1.05, 1.0, 0], [0, 0, -1.2], [0, 0, 1.2], C.white)
    f.tri([s * .1, .5, 1.15], [s * .1, .5, -1.15], [0, 2.7, 0], C.red)
  }
  const sail = f.geometry()
  const tanks = Array.from({ length: 5 }, () => { const g = new THREE.Group(), t = new THREE.Group(); mesh(geo[0], g); mesh(geo[1], g); mesh(geo[2], t); g.add(t); g.scale.setScalar(1.15); scene.add(g); const land = [...g.children], boat = mesh(sail, g); boat.visible = false; return { g, t, land, boat, sea: false, x: 0, z: 0, yaw: 0, wait: 0, reload: 2, alive: false, flat: 0, axis: 0 } })
  const ballGeo = new THREE.IcosahedronGeometry(.42, 1), jig = rng(8), bp = ballGeo.attributes.position, seen = {}
  for (let i = 0; i < bp.count; i++) { const k = [bp.getX(i), bp.getY(i), bp.getZ(i)].map(v => v.toFixed(3)).join(); const s = seen[k] ??= .72 + jig() * .5; bp.setXYZ(i, bp.getX(i) * s, bp.getY(i) * s, bp.getZ(i) * s) }
  const bm = new THREE.MeshStandardMaterial({ color: C.white, flatShading: true, roughness: .95 })
  const balls = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(ballGeo, bm); m.castShadow = true; m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), life: 0 } })
  let plan = PLANS[0], { lanes, streets } = plan
  const out = { onHit: null, onFire: null, onCrush: null }
  function spawn(t, k) {
    for (const m of t.land) m.visible = !t.sea; t.boat.visible = t.sea
    if (t.sea) { t.axis = 0; t.x = 44; t.z = [...plan.channels].sort((a, b) => abs(a - k.pos.z) - abs(b - k.pos.z))[Math.random() < .65 ? 0 : 1]; t.yaw = -PI / 2; t.alive = true; t.flat = t.pop = 0; t.reload = 2 + Math.random() * 2; return }
    const edge = Math.floor(Math.random() * 3)
    t.axis = edge < 2 ? 1 : 0
    if (edge < 2) { t.x = lanes[Math.floor(Math.random() * lanes.length)]; t.z = edge ? 26 : -26; t.yaw = edge ? PI : 0 } else { t.x = plan.channels || Math.random() < .5 ? -44 : 44; t.z = streets[Math.floor(Math.random() * 3)]; t.yaw = t.x < 0 ? PI / 2 : -PI / 2 }
    t.alive = true; t.flat = 0; t.reload = 1.5 + Math.random() * 2; t.pop = 0
  }
  out.alert = 0
  out.reset = (to = plan) => { plan = to; ({ lanes, streets } = plan); out.alert = 0; tanks.forEach((t, i) => { t.alive = false; t.sea = !!plan.channels && i % 2 === 1; t.wait = plan.guns[0] + i * plan.guns[1]; t.flat = 0; t.g.visible = false }); for (const b of balls) { b.life = 0; b.m.visible = false } }
  out.crush = (x, z, r) => { let k = 0; for (const t of tanks) if (t.alive && hypot(t.x - x, t.z - z) < r) { t.alive = false; t.flat = 1; t.wait = 12 + Math.random() * 8; k++; out.onCrush?.(t.x, t.z) } return k }
  out.near = (x, z, r) => tanks.some(t => t.alive && hypot(t.x - x, t.z - z) < r)
  out.update = (dt, k) => {
    const alt = k.height + (k.form === 'dragon' ? 5 : k.form === 'turtle' ? 2.4 : 5.4)
    for (const t of tanks) {
      if (!t.alive) {
        t.wait -= dt
        if (t.flat) { t.g.scale.y = max(.05, t.g.scale.y - dt * 12); if (t.wait < .8) t.g.scale.multiplyScalar(exp(-6 * dt)) }
        if (t.wait <= 0) { spawn(t, k); t.g.visible = true }
        continue
      }
      t.pop = min(1, t.pop + dt * 3)
      const dx = k.pos.x - t.x, dz = k.pos.z - t.z, d = hypot(dx, dz)
      if (t.sea) {
        const v = 4 * dt, go = abs(dx) > 7 ? Math.sign(dx) : 0; t.x = max(9, min(44, t.x + go * v)); const y = go ? go * PI / 2 : t.yaw; t.yaw += atan2(sin(y - t.yaw), cos(y - t.yaw)) * min(1, dt * 3)
      } else if (d > 14) {
        const v = 3.4 * dt
        // drive along the printed roads, turning at crossings towards the monster
        const list = t.axis ? streets : lanes, c = t.axis ? t.z : t.x, cross = list.find(s => abs(s - c) < .12)
        if (cross !== undefined && !t.turned) { t.turned = .8; if (t.axis ? abs(dx) > abs(dz) : abs(dz) > abs(dx)) { t.axis ^= 1; if (t.axis) t.x = cross; else t.z = cross } }
        t.turned = max(0, (t.turned || 0) - dt)
        if (t.axis) t.z += Math.sign(dz) * v; else t.x = plan.channels ? min(3, t.x + Math.sign(dx) * v) : t.x + Math.sign(dx) * v
        const y = t.axis ? (dz > 0 ? 0 : PI) : dx > 0 ? PI / 2 : -PI / 2; t.yaw += atan2(sin(y - t.yaw), cos(y - t.yaw)) * min(1, dt * 7)
      }
      t.reload -= dt * (1 + out.alert * 1.6)
      if (t.reload < 0 && d < 34 && k.refold < 0) {
        t.reload = 4.2 + Math.random() * 2.4
        const b = balls.find(b => b.life <= 0)
        if (b) {
          const T = .55 + d * .035, g = 16
          b.m.position.set(t.x + dx / d * 2, 1.6, t.z + dz / d * 2); b.life = 3; b.back = false; b.m.visible = true
          b.v.set((dx - dx / d * 2) / T + k.vel.x * .35, (alt - 1.6) / T + g * T / 2, (dz - dz / d * 2) / T + k.vel.z * .35)
          t.kick = 1; out.onFire?.(t.x, t.z); fx.puff(t.x + dx / d * 2.4, t.z + dz / d * 2.4, 3, .7, 1.4)
        }
      }
      t.kick = (t.kick || 0) * exp(-9 * dt)
      t.g.position.set(t.x, .04 + (t.sea ? .12 + sin(t.x + performance.now() * .003) * .1 : 0), t.z); t.g.rotation.z = t.sea ? sin(performance.now() * .0022 + t.z) * .09 : 0; t.g.rotation.y = t.yaw; t.g.scale.setScalar(1.15 * (1 - (1 - t.pop) ** 3)); t.t.rotation.y = atan2(dx, dz) - t.yaw; t.t.position.set(0, 0, 0).z = -t.kick * .3
    }
    for (const b of balls) {
      if (b.life <= 0) continue
      b.life -= dt; b.v.y -= 16 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 8; b.m.rotation.y += dt * 5
      const P = b.m.position
      if (hypot(P.x - k.pos.x, (P.y - alt) * .5, P.z - k.pos.z) < 2.5 && k.refold < 0 && !b.back) {
        // A spinning shell sends the shot back where it came from.
        if (k.spin > .5) {
          let to = null, near = 1e9; for (const t of tanks) if (t.alive) { const e = hypot(t.x - P.x, t.z - P.z); if (e < near) { near = e; to = t } }
          const T = .5 + min(near, 40) * .025; b.back = true; b.life = 3; b.v.set(to ? (to.x - P.x) / T : -b.v.x, (.5 - P.y) / T + 8 * T, to ? (to.z - P.z) / T : -b.v.z); out.onBounce?.(P)
        } else { b.life = 0; out.onHit?.(P) }
      }
      if (P.y < .4 && b.v.y < 0) { b.life = 0; if (b.back) out.crush(P.x, P.z, 3.2); fx.burst(P.x, .5, P.z, 4, 4, C.white) }
      if (b.life <= 0) b.m.visible = false
    }
  }
  return out
}
