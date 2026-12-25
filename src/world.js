// The desk: cutting mat, book, lamp and the maker's tools.
import * as THREE from 'three'
import { C, canvas, rng, fibre, foldMaterial } from './paper.js'
import { Folds } from './kaiju.js'
import { soakable } from './rain.js'

const { sin, cos, PI, max } = Math
export const PW = 49, PD = 60 // one page
const hex = n => '#' + n.toString(16).padStart(6, '0')

function pageTexture(side, city, aniso) {
  const plan = city.plan, COLS = plan.cols, ROWS = plan.rows, PARK = plan.park ?? [-1, -1]
  const W = matchMedia('(pointer: coarse)').matches ? 1100 : 1536, H = Math.round(W * PD / PW), [c, g] = canvas(W, H), k = W / PW, r = rng(side + 40)
  const X = x => (side < 0 ? x + PW : x) * k, Z = z => (z + PD / 2) * k
  g.fillStyle = hex(C.cream); g.fillRect(0, 0, W, H)
  const x0 = side < 0 ? -46.4 : 0, x1 = side < 0 ? 0 : 46.4
  // roads: one flat pass of blue
  g.fillStyle = plan.night ? '#8296bd' : '#a9bdd0'; g.fillRect(X(x0), Z(-27.6), (x1 - x0) * k, 55.2 * k)
  g.fillStyle = 'rgba(36,65,127,.16)'
  for (let y = 0; y < 230; y++) for (let x = 0; x < 200; x++) { g.beginPath(); g.arc(X(x0) + x * 8 + (y & 1) * 4, Z(-27.6) + y * 8, 1.7, 0, 7); g.fill() }
  g.strokeStyle = hex(C.white); g.lineWidth = .16 * k; g.setLineDash([1.1 * k, .9 * k])
  const line = (a, b, d, e) => { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(d), Z(e)); g.stroke() }
  for (const z of plan.streets) line(x0, z, x1, z)
  for (const x of plan.lanes) if (Math.sign(x) === side) line(x, -27, x, 27)
  g.setLineDash([])
  if (plan.boss) {
    // A stage: rays around a pale sun, right across the fold.
    g.save(); g.beginPath(); g.rect(X(x0), Z(-27.6), (x1 - x0) * k, 55.2 * k); g.clip(); g.fillStyle = '#24417f'; g.fillRect(0, 0, W, H); g.translate(X(0), Z(0)); g.fillStyle = '#31539a'
    for (let i = 0; i < 24; i++) { g.rotate(PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(-3.4 * k, -60 * k); g.lineTo(3.4 * k, -60 * k); g.fill() }
    for (const [d, col] of [[19.5, '#8fb0cf'], [18.6, hex(C.cream)], [17.4, '#e2cfa6'], [17.1, hex(C.cream)]]) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, d * k, 0, 7); g.fill() }
    g.strokeStyle = 'rgba(36,65,127,.5)'; g.lineWidth = .13 * k; g.setLineDash([.9 * k, .7 * k]); for (const d of [6, 11.5]) { g.beginPath(); g.arc(0, 0, d * k, 0, 7); g.stroke() }
    g.beginPath(); g.moveTo(-17 * k, 0); g.lineTo(17 * k, 0); g.stroke(); g.restore(); g.setLineDash([])
  }
  for (const [cx, [a, b]] of COLS.entries()) {
    if (Math.sign(a) !== side) continue
    for (const [cz, [p, q]] of ROWS.entries()) {
      const park = cx === PARK[0] && cz === PARK[1]
      // zebra crossings
      g.fillStyle = hex(C.white)
      for (let i = 0; i < 5; i++) g.fillRect(X(a + .4 + i * .75), Z(q + .55), .42 * k, 1.5 * k)
      g.fillStyle = park ? '#a7bd9b' : '#efe0c1'; g.strokeStyle = hex(C.blue); g.lineWidth = 3
      g.beginPath(); g.roundRect(X(a) - (side < 0 ? 0 : 0), Z(p), (b - a) * k, (q - p) * k, .7 * k); g.fill(); g.stroke()
      g.strokeStyle = 'rgba(36,65,127,.22)'; g.lineWidth = 1.5
      if (park) {
        g.save(); g.clip(); g.fillStyle = '#87a37f'; for (let i = 0; i < 500; i++) { g.beginPath(); g.arc(X(a + r() * (b - a)), Z(p + r() * (q - p)), 2 + r() * 3, 0, 7); g.fill() }
        g.fillStyle = '#6d92bd'; g.beginPath(); g.ellipse(X((a + b) / 2), Z((p + q) / 2), 2.7 * k, 1.8 * k, .3, 0, 7); g.fill(); g.strokeStyle = hex(C.white); g.lineWidth = 5; g.stroke(); g.restore()
      } else for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(X(a + (b - a) * i / 8), Z(p)); g.lineTo(X(a + (b - a) * i / 8), Z(q)); g.stroke() }
    }
  }
  if (plan.piers && side > 0) {
    // Printed sea: rows of overlapping wave scales.
    const s0 = X(plan.shore), z0 = Z(-27.6), z1 = Z(27.6), xe = X(x1), rad = 1.5 * k
    g.save(); g.beginPath(); g.rect(s0, z0, xe - s0, z1 - z0); g.clip(); g.fillStyle = '#2d5596'; g.fillRect(s0, z0, xe - s0, z1 - z0)
    for (let j = 0, y = z0; y < z1 + rad * 2; y += rad * .5, j++) for (let x = s0 - rad + (j & 1) * rad; x < xe + rad; x += rad * 2)
      for (const [f, col] of [[1, '#cfe0ea'], [.93, '#2d5596'], [.7, '#7fa6cf'], [.62, '#3a66a8'], [.38, '#cfe0ea'], [.3, '#2d5596']]) { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad * f, 0, 7); g.fill() }
    g.restore()
    const slab = (a, b, p, q) => {
      g.fillStyle = 'rgba(20,28,60,.45)'; g.fillRect(X(a) - 4, Z(p) + 9, (b - a) * k + 16, (q - p) * k + 9)
      g.fillStyle = '#d9b98a'; g.fillRect(X(a), Z(p), (b - a) * k, (q - p) * k); g.strokeStyle = 'rgba(90,50,30,.4)'; g.lineWidth = 2
      for (let x = a; x < b; x += .8) { g.beginPath(); g.moveTo(X(x), Z(p)); g.lineTo(X(x), Z(q)); g.stroke() }
      g.strokeStyle = hex(C.red); g.lineWidth = 7; g.strokeRect(X(a), Z(p), (b - a) * k, (q - p) * k)
    }
    for (const [a, b, p, q] of plan.piers) slab(a - .4, b, p, q)
    const [ix, iz, ir] = plan.island
    for (const [f, col] of [[1.12, '#cfe0ea'], [1, '#d9b98a'], [.8, '#9db592']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, d = ir * f * (.94 + .1 * sin(i * 5.1)); g.lineTo(X(ix + cos(a) * d), Z(iz + sin(a) * d)) } g.fill() }
    g.fillStyle = hex(C.cream); g.fillRect(s0 - 10, z0, 10, z1 - z0)
  }
  // glue marks and contact shade under every building
  for (const b of city.buildings) {
    if (Math.sign(b.x) !== side) continue
    const q = b.r * k * (b.kind === 'tree' ? 1.5 : plan.piers && x0 === 0 ? (b.w === 8 || !b.w ? .8 : 1.2) : 1.55), f = g.createRadialGradient(X(b.x), Z(b.z), q * .3, X(b.x), Z(b.z), q)
    f.addColorStop(0, 'rgba(50,34,40,.62)'); f.addColorStop(.6, 'rgba(50,34,40,.36)'); f.addColorStop(1, 'rgba(50,34,40,0)')
    g.fillStyle = f; g.fillRect(X(b.x) - q, Z(b.z) - q, q * 2, q * 2)
  }
  // printed frame and caption
  g.strokeStyle = hex(C.red); g.lineWidth = 7; g.strokeRect(X(x0) + (side < 0 ? 0 : -20), Z(-27.6), (x1 - x0) * k + 20, 55.2 * k)
  g.fillStyle = hex(C.red); g.font = `${1.15 * k}px "Dela Gothic One",sans-serif`; g.textBaseline = 'middle'
  g.textAlign = side < 0 ? 'left' : 'right'
  g.fillText(plan.captions[side < 0 ? 0 : 1], X(side < 0 ? -46.4 : 46.4), Z(28.85))
  // the gutter
  const f = g.createLinearGradient(X(0), 0, X(side * 5), 0)
  f.addColorStop(0, 'rgba(45,25,30,.62)'); f.addColorStop(.18, 'rgba(45,25,30,.26)'); f.addColorStop(1, 'rgba(45,25,30,0)')
  g.fillStyle = f; g.fillRect(0, 0, W, H)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso
  return t
}

function coverTexture(aniso) {
  const W = 1200, H = Math.round(W * PD / PW), [c, g] = canvas(W, H)
  g.fillStyle = hex(C.red); g.fillRect(0, 0, W, H)
  // rising rays in the lower half, behind a black-blue skyline
  g.save(); g.translate(W / 2, H * .66)
  g.fillStyle = '#c42c22'
  for (let i = 0; i < 16; i++) { g.rotate(PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-170, -1700); g.lineTo(170, -1700); g.fill() }
  g.restore()
  g.fillStyle = hex(C.cream); g.beginPath(); g.arc(W / 2, H * .6, 415, 0, 7); g.fill()
  // folded monster, a fan of triangles
  const T = (pts, col) => { g.fillStyle = col; g.beginPath(); for (const [x, y] of pts) g.lineTo(W / 2 + x, H * .62 + y); g.closePath(); g.fill() }
  const a = '#c62d22', b = '#8f1c1a', d = '#e2503f', e = '#24417f'
  T([[-40, 330], [-150, 60], [40, -60], [130, 330]], a); T([[-150, 60], [-90, -150], [40, -60]], d); T([[-90, -150], [30, -230], [40, -60]], b); T([[30, -230], [120, -130], [40, -60]], a)
  T([[-90, -150], [-60, -290], [30, -230]], d); T([[-60, -290], [70, -330], [30, -230]], a); T([[70, -330], [250, -262], [30, -230]], b); T([[30, -230], [230, -238], [120, -180]], e)
  T([[-60, -290], [-130, -350], [-20, -306]], e); T([[-90, -150], [-190, -190], [-115, -60]], e); T([[-115, -60], [-220, -60], [-150, 60]], e); T([[-150, 60], [-250, 90], [-120, 150]], e)
  T([[-40, 330], [-150, 60], [-330, 330]], b); T([[40, -60], [130, -20], [70, 50]], d); T([[130, -20], [190, 30], [120, 30]], e); T([[78, -292], [128, -282], [84, -270]], hex(C.cream))
  // skyline
  g.fillStyle = hex(C.navy); const r = rng(12); for (let x = 0; x < W; x += 66) { const h = 130 + r() * 230 * (Math.abs(x - W / 2) / W + .35); g.fillRect(x, H * .87 - h, 67, h + 400); g.fillStyle = hex(C.cream); for (let y = 0; y < h / 40; y++) for (let q = 0; q < 2; q++) if (r() > .35) g.fillRect(x + 12 + q * 24, H * .87 - h + 18 + y * 38, 14, 20); g.fillStyle = hex(C.navy) }
  g.fillStyle = hex(C.cream); g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = '205px "Dela Gothic One",sans-serif'; g.fillText('PAPER', W / 2, 165, W - 150); g.fillText('KAIJU', W / 2, 375, W - 150)
  g.font = '44px "Dela Gothic One",sans-serif'; g.fillText('A pop-up book', W / 2, H - 92)
  g.strokeStyle = hex(C.cream); g.lineWidth = 9; g.strokeRect(34, 34, W - 68, H - 68)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso
  return t
}

export function makeWorld(scene, renderer, cities) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const sheetBump = fibre.value.clone(); sheetBump.repeat.set(5, 6); sheetBump.needsUpdate = true
  const paper = o => new THREE.MeshStandardMaterial({ roughness: .95, bumpMap: sheetBump, bumpScale: .9, ...o })
  const mesh = (g, m, x, y, z, parent = scene, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o }

  // ---- book ----
  const book = new THREE.Group(); scene.add(book)
  const left = new THREE.Group(); book.add(left)
  const edge = (() => { const [c, g] = canvas(8, 64), r = rng(2); for (let y = 0; y < 64; y++) { g.fillStyle = `hsl(39 ${30 + r() * 20}% ${62 + r() * 26}%)`; g.fillRect(0, y, 8, 1) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return paper({ map: t, bumpMap: null }) })()
  const prints = cities.map(c => ({ '-1': pageTexture(-1, c, aniso), 1: pageTexture(1, c, aniso) })), sheets = {}
  for (const s of [-1, 1]) {
    const g = s < 0 ? left : book
    const page = mesh(new THREE.PlaneGeometry(PW, PD), sheets[s] = soakable(paper({ map: prints[0][s] })), s * PW / 2, 0, 0, g, false); page.rotation.x = -PI / 2
    mesh(new THREE.BoxGeometry(PW, 2, PD), edge, s * PW / 2, -1.03, 0, g)
    mesh(new THREE.BoxGeometry(PW + 1.6, .5, PD + 2.6), paper({ color: C.deepRed }), s * (PW + 1.6) / 2, -2.3, 0, g)
  }
  // cover art on the outside of the left board
  const art = new THREE.PlaneGeometry(PW + 1.6, PD + 2.6), uv = art.attributes.uv
  const cover = mesh(art, paper({ map: coverTexture(aniso) }), -(PW + 1.6) / 2, -2.57, 0, left, false); cover.rotation.set(PI / 2, 0, 0)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i))
  mesh(new THREE.BoxGeometry(2.4, .5, PD + 2.6), paper({ color: C.deepRed }), 0, -2.45, 0, book)

  // ---- the leaf that turns: one curved sheet, printed on both sides ----
  const N = 28, curve = Array.from({ length: N + 1 }, () => ({ x: 0, y: 0, a: 0 })), leaf = new THREE.Group(); leaf.visible = false; book.add(leaf)
  const pos = new Float32Array((N + 1) * 6), nor = new Float32Array((N + 1) * 6), idx = []
  for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  const flank = back => {
    const g = new THREE.BufferGeometry(), uv = [], n = back ? new Float32Array(nor.length) : nor
    for (let i = 0; i <= N; i++) for (const v of [1, 0]) uv.push(back ? 1 - i / N : i / N, v)
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(back ? idx.flatMap((_, i) => i % 3 ? [] : [idx[i], idx[i + 2], idx[i + 1]]) : idx)
    const m = new THREE.Mesh(g, paper({})); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; leaf.add(m); return m
  }
  const recto = flank(false), verso = flank(true)
  recto.material.map = prints[0][1]; verso.material.map = prints[0][-1]
  function bend(turn) { // 0 lying right, 1 lying left
    const root = turn * PI, lag = sin(root)
    let x = 0, y = .06
    for (let i = 0; i <= N; i++) {
      const s = i / N, a = Math.min(PI, max(0, root + lag * (.42 - s * 1.05))), c = curve[i]
      if (i) { x += cos(a) * PW / N; y = max(.06, y + sin(a) * PW / N) }
      c.x = x; c.y = y; c.a = a
      for (const j of [0, 1]) { const o = (i * 2 + j) * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = (j ? 1 : -1) * PD / 2; nor[o] = -sin(a); nor[o + 1] = cos(a); verso.geometry.attributes.normal.setXYZ(i * 2 + j, sin(a), -cos(a), 0) }
    }
    for (const m of [recto, verso]) { m.geometry.attributes.position.needsUpdate = m.geometry.attributes.normal.needsUpdate = true }
  }
  bend(0)
  const spot = { x: 0, y: 0, a: 0 }
  const at = d => { const f = Math.min(N - .001, max(0, d / PW * N)), i = Math.floor(f), t = f - i, p = curve[i], q = curve[i + 1]; spot.x = p.x + (q.x - p.x) * t; spot.y = p.y + (q.y - p.y) * t; spot.a = p.a + (q.a - p.a) * t; return spot }
  const spread = n => { leaf.visible = false; for (const s of [-1, 1]) sheets[s].map = prints[n][s] }
  const lift = (from, to) => { recto.material.map = prints[from][1]; verso.material.map = prints[to][-1]; sheets[1].map = prints[to][1]; bend(0); leaf.visible = true }

  // ---- cutting mat ----
  const [mc, g] = canvas(1024, 1024); g.fillStyle = '#1b3a5c'; g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i <= 40; i++) { g.strokeStyle = i % 5 ? 'rgba(190,215,230,.13)' : 'rgba(210,230,240,.36)'; g.lineWidth = i % 5 ? 1.5 : 2.5; const p = i * 25.6; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 1024); g.moveTo(0, p); g.lineTo(1024, p); g.stroke() }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace; mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(5, 5); mt.anisotropy = aniso
  const mat = mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ map: mt, roughness: .72, bumpMap: sheetBump, bumpScale: .5 }), 0, -2.62, 0, scene, false); mat.rotation.x = -PI / 2; mat.rotation.z = .05

  // ---- tools ----
  const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o })
  const pencil = new THREE.Group(); scene.add(pencil)
  const cyl = (a, b, h, n, m, y) => { const o = mesh(new THREE.CylinderGeometry(a, b, h, n), m, 0, y, 0, pencil); return o }
  cyl(1.35, 1.35, 52, 6, flat(C.gold, { flatShading: true }), 0); cyl(.32, 1.33, 4.6, 12, flat(0xe2bd88), 28.3); cyl(.02, .33, 1.3, 10, flat(0x22252e), 31.2); cyl(1.42, 1.42, 3, 16, flat(0xb9bcc0, { metalness: .8, roughness: .35 }), -27.4); cyl(1.35, 1.3, 2.6, 16, flat(0xd9766c), -30)
  pencil.position.set(-14, -1.3, 44); pencil.rotation.set(0, .16, PI / 2)
  mesh(new THREE.LatheGeometry([[5.6, 0], [8.6, 0], [8.6, 3.6], [6.2, 3.6], [6.2, 3.3], [5.6, 3.3], [5.6, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), paper({ color: C.red, side: THREE.DoubleSide, flatShading: true }), 65, -2.6, -20); mesh(new THREE.CylinderGeometry(5.7, 5.7, 3.5, 40, 1, true), paper({ color: C.kraft, side: THREE.DoubleSide }), 65, -.8, -20)
  const mug = new THREE.Group(); mug.position.set(-72, -2.6, -34); scene.add(mug)
  const prof = [[0, 0], [8, 0], [8.8, 1], [9.2, 17], [8.5, 17], [8.1, 13]].map(([x, y]) => new THREE.Vector2(x, y))
  mesh(new THREE.LatheGeometry(prof, 40), flat(C.cream, { side: THREE.DoubleSide, roughness: .4 }), 0, 0, 0, mug); mesh(new THREE.CircleGeometry(8.4, 32), flat(0x3a2014, { roughness: .15 }), 0, 13.5, 0, mug).rotation.x = -PI / 2
  const handle = mesh(new THREE.TorusGeometry(4.6, 1.1, 10, 24), flat(C.cream, { roughness: .4 }), 11, 8.5, 0, mug); handle.scale.y = 1.15
  // paper cranes that watch from the desk
  const crane = colour => new Folds()
    .tri([0, 0, 1.6], [.9, 1.0, 0], [0, 1.5, 0], colour, 0).tri([0, 0, 1.6], [0, 1.5, 0], [-.9, 1.0, 0], colour, 0).tri([0, 0, -1.6], [0, 1.5, 0], [.9, 1.0, 0], colour, 0).tri([0, 0, -1.6], [-.9, 1.0, 0], [0, 1.5, 0], colour, 0)
    .tri([0, 0, 1.6], [0, -.1, 0], [.9, 1, 0], colour, 0).tri([0, 0, 1.6], [-.9, 1, 0], [0, -.1, 0], colour, 0).tri([0, 0, -1.6], [.9, 1, 0], [0, -.1, 0], colour, 0).tri([0, 0, -1.6], [0, -.1, 0], [-.9, 1, 0], colour, 0)
    .tri([.1, 1.0, .8], [.1, 1.0, -.8], [3.5, 2.6, -.3], colour, 1).tri([-.1, 1.0, .8], [-3.5, 2.6, -.3], [-.1, 1.0, -.8], colour, 1)
    .tri([.14, .4, 1.0], [-.14, .4, 1.0], [0, 3.1, 2.6], colour, 0).tri([.14, .4, -1.0], [0, 3.2, -2.9], [-.14, .4, -1.0], colour, 0).geometry()
  const cm = foldMaterial()
  for (const [x, z, s, r, c] of [[60, 24, 3.0, -2.2, C.sky], [70, 9, 2.2, -1.7, C.gold], [-60, 26, 2.6, 2.3, C.white], [28, -46, 2.6, -.3, C.cream], [-30, -48, 2.2, .5, C.sky]]) { const o = mesh(crane(c), cm, x, -2.55, z); o.scale.setScalar(s); o.rotation.y = r }
  // offcuts
  const rr = rng(77), bit = new THREE.PlaneGeometry(1, 1)
  for (let i = 0; i < 26; i++) { const a = rr() * 6.28, d = 60 + rr() * 34, o = mesh(bit, paper({ color: [C.red, C.cream, C.sky, C.kraft][i % 4], side: THREE.DoubleSide }), cos(a) * d * 1.08, -2.5 + i * .003, sin(a) * d * .72 + 2, scene, false); o.rotation.set(-PI / 2, 0, rr() * 6); o.scale.set(1.5 + rr() * 5, 1 + rr() * 3, 1) }

  // ---- light ----
  const lamp = new THREE.SpotLight(0xffdfb0, 52000, 0, .66, .62, 2)
  lamp.position.set(-46, 88, 30); lamp.target.position.set(3, 0, -2); lamp.castShadow = true
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 40; lamp.shadow.camera.far = 170; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .06; lamp.shadow.radius = 2.6; lamp.shadow.intensity = .94
  scene.add(lamp, lamp.target)
  const fill = new THREE.HemisphereLight(0xb9c6e2, 0xa8765a, 1.25); scene.add(fill)
  const rim = new THREE.DirectionalLight(0x7da4ff, 1.15); rim.position.set(30, 26, -50); scene.add(rim)
  const fire = new THREE.PointLight(0xff7a22, 0, 34, 1.6); scene.add(fire)
  scene.background = new THREE.Color(0x0d1828); scene.fog = new THREE.Fog(0x0d1828, 170, 380)

  return { spread, lift, bend, at, leaf, book, left, lamp, fill, fire, rim }
}
