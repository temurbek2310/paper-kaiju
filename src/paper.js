// Everything on the desk is paper: shared colours, printed textures and materials.
import * as THREE from 'three'

export const C = {
  cream: 0xf3e6cb, white: 0xfff8e8, red: 0xd8362a, deepRed: 0x9c1f1d, blue: 0x24417f, navy: 0x172a55,
  sky: 0x8fb0cf, kraft: 0xc79a66, gold: 0xf0a92e, sage: 0x6f9384
}

// Deterministic random numbers, so the city is the same on every visit.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d')]
}

// Tileable paper fibre: short curved hairs plus tooth.
export function fibreTexture() {
  const S = 512, [c, g] = canvas(S, S), r = rng(5)
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, a = r() * 6.28, l = 6 + r() * 26, b = (r() - .5) * 14
    g.strokeStyle = r() > .5 ? `rgba(255,255,255,${.05 + r() * .16})` : `rgba(0,0,0,${.04 + r() * .13})`
    g.lineWidth = .5 + r() * 1.1
    for (const ox of [0, x < 40 ? S : -S]) for (const oy of [0, y < 40 ? S : -S]) {
      g.beginPath(); g.moveTo(x + ox, y + oy)
      g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 - Math.sin(a) * b, y + oy + Math.sin(a) * l * .5 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l)
      g.stroke()
    }
  }
  const d = g.getImageData(0, 0, S, S)
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - .5) * 26
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n
  }
  g.putImageData(d, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

// Printed facades. Red channel = ink, green channel = solid paper (for cut-outs).
export const CELL = {
  blank: 0, windows: 1, bay: 2, shop: 3, door: 4, strips: 5, brick: 6, tiles: 7, clock: 8, grid: 9, stripes: 10,
  waves: 11, soba: 12, news: 13, star: 14, leaves: 15, person: 16, personB: 17, dots: 18, vent: 19, cinema: 20
}
export function atlasTexture() {
  const N = 256, [c, g] = canvas(2048, 1024), r = rng(9)
  g.fillStyle = '#00ff00'; g.fillRect(0, 0, 2048, 1024)
  const ink = 'rgb(255,255,0)', paper = 'rgb(0,255,0)', half = a => `rgba(255,255,0,${a})`
  const cell = (id, draw) => {
    g.save(); g.translate((id % 8) * N, Math.floor(id / 8) * N)
    g.beginPath(); g.rect(0, 0, N, N); g.clip()
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = 7
    draw(); g.restore()
  }
  const hatch = (x, y, w, h, gap = 9, a = 1) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.lineWidth = 3; g.strokeStyle = half(a)
    for (let i = -h; i < w; i += gap) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.stroke() }
    g.restore()
  }
  const pane = (x, y, w, h) => {
    g.fillStyle = ink; g.fillRect(x, y, w, h)
    g.fillStyle = paper; g.fillRect(x + w * .5 - 3, y, 6, h); g.fillRect(x, y + h * .42, w, 6)
    g.beginPath(); g.moveTo(x + 6, y + h * .36); g.lineTo(x + w * .3, y + 6); g.lineTo(x + w * .42, y + 6); g.lineTo(x + 6, y + h * .55); g.fill()
    g.fillStyle = ink; g.fillRect(x - 9, y + h + 5, w + 18, 9)
  }
  const line = () => { g.fillStyle = half(.85); g.fillRect(0, 0, N, 8) }
  cell(CELL.blank, () => hatch(0, 0, N, 26, 9, .5))
  cell(CELL.windows, () => { line(); pane(34, 58, 74, 118); pane(148, 58, 74, 118); hatch(0, 214, N, 42, 10, .4) })
  cell(CELL.bay, () => { line(); pane(44, 48, 168, 134); hatch(0, 214, N, 42, 10, .4) })
  cell(CELL.shop, () => {
    g.fillRect(22, 116, 212, 108); g.fillStyle = paper; g.fillRect(34, 128, 92, 84); g.fillRect(140, 128, 82, 96)
    g.fillStyle = ink; hatch(34, 128, 92, 84, 14, .8); g.fillRect(206, 168, 8, 18)
    for (let i = 0; i < 8; i++) if (i % 2) { g.fillStyle = ink; g.fillRect(i * 32, 60, 32, 44); g.beginPath(); g.arc(i * 32 + 16, 104, 16, 0, 7); g.fill() }
    g.fillRect(0, 50, N, 10)
  })
  cell(CELL.door, () => {
    line(); g.fillRect(82, 74, 92, 182); g.fillStyle = paper; g.fillRect(94, 88, 68, 56); g.fillRect(94, 158, 68, 88)
    g.fillStyle = ink; hatch(94, 158, 68, 88, 11); g.beginPath(); g.arc(150, 168, 7, 0, 7); g.fill()
  })
  cell(CELL.strips, () => { line(); for (const y of [50, 142]) { g.fillStyle = ink; g.fillRect(0, y, N, 58); g.fillStyle = paper; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 29, y, 6, 58); hatch(0, y + 64, N, 14, 8, .4) } })
  cell(CELL.brick, () => {
    g.lineWidth = 3; g.strokeStyle = half(.6)
    for (let y = 0; y < 10; y++) { g.beginPath(); g.moveTo(0, y * 26); g.lineTo(N, y * 26); g.stroke(); for (let x = 0; x < 5; x++) { g.beginPath(); g.moveTo(x * 52 + (y % 2) * 26, y * 26); g.lineTo(x * 52 + (y % 2) * 26, y * 26 + 26); g.stroke() } }
    g.fillStyle = paper; g.fillRect(72, 44, 112, 154); pane(86, 58, 84, 116)
  })
  cell(CELL.tiles, () => { g.lineWidth = 6; for (let y = -1; y < 8; y++) for (let x = -1; x < 9; x++) { g.beginPath(); g.arc(x * 32 + (y & 1) * 16, y * 34, 19, 0, Math.PI); g.stroke() } })
  cell(CELL.clock, () => {
    g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill(); g.fillStyle = paper; g.beginPath(); g.arc(128, 128, 88, 0, 7); g.fill()
    g.fillStyle = ink
    for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillRect(-5, -80, 10, i % 3 ? 14 : 26); g.restore() }
    g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(92, 92); g.lineTo(128, 128); g.lineTo(168, 72); g.stroke()
  })
  cell(CELL.grid, () => { g.fillRect(0, 0, N, N); g.fillStyle = paper; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 5, 0, 10, N); g.fillRect(0, i * 64 - 5, N, 10) } for (let i = 0; i < 5; i++) g.fillRect(Math.floor(r() * 4) * 64, Math.floor(r() * 4) * 64, 64, 64) })
  cell(CELL.stripes, () => { for (let i = 0; i < 8; i += 2) g.fillRect(i * 32, 0, 32, N) })
  cell(CELL.waves, () => { g.lineWidth = 6; for (let y = 8; y >= 0; y--) for (let x = -1; x < 5; x++) { const X = x * 64 + (y & 1) * 32, Y = y * 32 + 32; g.fillStyle = paper; g.beginPath(); g.arc(X, Y, 34, 0, 7); g.fill(); for (const q of [32, 21, 10]) { g.beginPath(); g.arc(X, Y, q, 0, 7); g.stroke() } } })
  const sign = (id, text, size) => cell(id, () => { g.fillRect(0, 0, N, N); g.fillStyle = paper; g.font = `400 ${size}px "Dela Gothic One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(128, 134); g.scale(1, 1.7); g.fillText(text, 0, 0); g.restore(); g.lineWidth = 8; g.strokeStyle = paper; g.strokeRect(12, 12, 232, 232) })
  sign(CELL.soba, 'SOBA', 74); sign(CELL.news, 'NEWS', 72); sign(CELL.cinema, 'FILM', 80)
  cell(CELL.star, () => { g.fillRect(0, 0, N, N); g.fillStyle = paper; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 44 : 104; g.lineTo(128 + Math.cos(a) * q, 134 + Math.sin(a) * q) } g.fill() })
  cell(CELL.leaves, () => { g.lineWidth = 5; for (let i = 0; i < 70; i++) { const x = r() * N, y = r() * N; g.strokeStyle = half(.75); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 12, y + 20); g.moveTo(x, y); g.lineTo(x + 12, y + 20); g.stroke() } })
  cell(CELL.dots, () => { for (let y = 0; y < 12; y++) for (let x = 0; x < 11; x++) { g.beginPath(); g.arc(x * 24 + (y & 1) * 12, y * 22, 3 + y * .55, 0, 7); g.fill() } })
  cell(CELL.vent, () => { for (let i = 0; i < 6; i++) g.fillRect(24, 26 + i * 36, 208, 16) })
  const person = (id, hat) => cell(id, () => {
    g.clearRect(0, 0, N, N); g.fillStyle = '#000'; g.fillRect(0, 0, N, N)
    g.fillStyle = paper; g.beginPath(); g.arc(128, 56, 38, 0, 7); g.fill()
    g.beginPath(); g.moveTo(96, 92); g.lineTo(160, 92); g.lineTo(236, 40); g.lineTo(246, 66); g.lineTo(176, 134); g.lineTo(188, 254); g.lineTo(140, 254); g.lineTo(128, 196); g.lineTo(116, 254); g.lineTo(68, 254); g.lineTo(80, 134); g.lineTo(10, 66); g.lineTo(20, 40); g.fill()
    g.fillStyle = ink; g.beginPath(); g.moveTo(92, 96); g.lineTo(164, 96); g.lineTo(176, 180); g.lineTo(80, 180); g.fill()
    g.beginPath(); g.arc(114, 54, 5, 0, 7); g.arc(142, 54, 5, 0, 7); g.fill(); g.beginPath(); g.arc(128, 72, 9, 0, 7); g.fill()
    if (hat) { g.fillRect(84, 26, 88, 10); g.fillRect(100, 2, 56, 26) }
  })
  person(CELL.person, false); person(CELL.personB, true)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return t
}

export const fibre = { value: null }, atlas = { value: null }, clock = { value: 0 }, soaked = { value: 0 }, night = { value: 0 }
export function initPaper() { fibre.value = fibreTexture(); atlas.value = atlasTexture() }

const cardVertexHead = /* glsl */`
  attribute vec4 aCell; attribute vec3 aInk; attribute vec4 aFx;
  varying vec2 vP; varying vec3 vL; varying vec4 vCell; varying vec3 vInk; varying vec4 vFx; varying float vTall;`
// aFx: burn, shape (1 triangle, 2 cut-out), seed, scorch
const cardVertex = /* glsl */`
  vP = position.xy + .5; vL = normal; vCell = aCell; vInk = aInk; vFx = aFx;
  if (abs(aFx.y - 1.) < .1) transformed.x *= .5 - position.y;`
const cardFragHead = /* glsl */`
  uniform sampler2D uFibre, uAtlas;
  varying vec2 vP; varying vec3 vL; varying vec4 vCell; varying vec3 vInk; varying vec4 vFx; varying float vTall;
  float uIsWindow() { float c = floor(vCell.x * 8. + .5) + (3. - floor(vCell.y * 4. + .5)) * 8.; return step(.5, c) * step(c, 3.5) + step(4.5, c) * step(c, 6.5) + step(8.5, c) * step(c, 9.5); }
  vec2 cellUv() { return vCell.xy + clamp(vP, .012, .988) * vCell.zw; }
  float burnAt() { return texture2D(uFibre, vP * .19 + vFx.z).r * .42 + texture2D(uFibre, vP * .045 + vFx.z * 1.7).g * .58 + (1. - vFx.x) * .001; }`
const cardCut = /* glsl */`
  float burnEdge = (burnAt() - .28) * 2.2 - vFx.x * 1.25 + .12;
  if (vFx.x > .001 && burnEdge < 0.) discard;
  if (vFx.y > 1.5 && texture2D(uAtlas, cellUv()).g < .5) discard;`

// One material for every wall, slab, roof, tree and passer-by.
export function cardMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .93, metalness: 0 })
  m.onBeforeCompile = s => {
    s.uniforms.uFibre = fibre; s.uniforms.uAtlas = atlas; s.uniforms.uClock = clock; s.uniforms.uSoaked = soaked; s.uniforms.uNight = night
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + cardVertexHead)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + cardVertex + '\nvTall = (instanceMatrix * vec4(transformed, 1.)).y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClock, uSoaked, uNight;' + cardFragHead)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        ${cardCut}
        float face = step(.5, abs(vL.z));
        float front = step(.5, vL.z);
        vec3 sheet = diffuseColor.rgb;
        // The print sits a hair out of register, like a cheap two-colour press.
        float ink = texture2D(uAtlas, cellUv()).r;
        float ghost = texture2D(uAtlas, cellUv() + vec2(.0016, -.0022)).r;
        float tooth = texture2D(uFibre, vP * vec2(.55, .5) + vFx.z).r;
        vec3 printed = mix(sheet, vInk, clamp(ink * (.86 + .4 * (tooth - .5)), 0., 1.));
        printed = mix(printed, printed * vec3(.86, .8, .78), max(0., ghost - ink) * .7);
        float corrugated = .5 + .5 * sin(vP.x * 95.);
        vec3 inside = mix(vec3(.55, .36, .2), vec3(.72, .5, .3), corrugated);
        vec3 card = mix(inside, printed, vFx.y > 1.5 ? 1. : front);
        vec2 q = min(vP, 1. - vP);
        float border = min(q.x, q.y);
        card = mix(card, vec3(.98, .94, .85), (1. - smoothstep(.004, .026, border)) * .55 * step(vFx.y, .5));
        card = mix(vec3(.93, .87, .75), card, face);
        card *= .9 + .2 * tooth;
        card *= mix(.6, 1., smoothstep(-.1, 1.7, vTall));
        float lit = step(.001, vFx.x);
        card = mix(card, vec3(.035, .025, .022), lit * (1. - smoothstep(.04, .42, burnEdge)));
        card = mix(card, vec3(.05, .04, .04), vFx.w * .75);
        diffuseColor.rgb = card * mix(vec3(1.), vec3(.66, .73, .84), uSoaked * (.7 + .5 * tooth));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .55, uSoaked);')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        float ember = lit * (1. - smoothstep(0., .1, burnEdge));
        // After dark, solid printed panes light up, a few at a time.
        vec2 pane = floor(vP * 4.);
        float home = step(.52, fract(sin(dot(pane, vec2(12.9, 78.2)) + floor(vFx.z * 997. + .5) * .137) * 4375.5));
        float window = smoothstep(.5, .8, texture2D(uAtlas, cellUv(), 2.5).r) * step(.5, vL.z) * step(vFx.y, .5) * (1. - lit);
        totalEmissiveRadiance += uNight * window * home * uIsWindow() * vec3(1.5, .72, .2) * (.75 + .4 * tooth);
        totalEmissiveRadiance += ember * vec3(3.1, .5, .05) * (.75 + .25 * sin(uClock * 17. + vFx.z * 40.));`)
  }
  return m
}
export function cardDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.uniforms.uFibre = fibre; s.uniforms.uAtlas = atlas
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + cardVertexHead)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + cardVertex + '\nvTall = 0.;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + cardFragHead)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + cardCut)
  }
  return m
}

// A pool of cards drawn in one call.
const ONE = new THREE.Color()
export class Cards {
  constructor(max) {
    const g = new THREE.BoxGeometry(1, 1, 1)
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.ink = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3)
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.fx.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aCell', this.cell); g.setAttribute('aInk', this.ink); g.setAttribute('aFx', this.fx)
    const m = this.mesh = new THREE.InstancedMesh(g, cardMaterial(), max)
    m.customDepthMaterial = cardDepth()
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    m.count = 0
  }
  add(cell, paper, ink, shape = 0, seed = Math.random()) {
    const i = this.mesh.count++
    this.cell.setXYZW(i, (cell % 8) / 8, 1 - (Math.floor(cell / 8) + 1) / 4, 1 / 8, 1 / 4)
    ONE.set(ink); this.ink.setXYZ(i, ONE.r, ONE.g, ONE.b)
    this.fx.setXYZW(i, 0, shape, seed, 0)
    this.mesh.setColorAt(i, ONE.set(paper))
    return i
  }
}

// Folded paper with a printed side, a pale reverse and worn white creases.
export function foldMaterial(o = {}, wet = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ roughness: .84, vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...o })
  m.onBeforeCompile = s => {
    s.uniforms.uFibre = fibre; s.uniforms.uAtlas = atlas; s.uniforms.uSoggy = wet
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aBary; attribute vec3 aSheet; varying vec3 vB; varying vec3 vS;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aBary; vS = aSheet;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uSoggy; uniform sampler2D uFibre, uAtlas; varying vec3 vB; varying vec3 vS;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float tooth = texture2D(uFibre, vS.xy * .23).r;
        vec2 w = fract(vS.xy * .62);
        float motif = texture2D(uAtlas, vec2(3., 2.) / vec2(8., 4.) + clamp(w, .01, .99) / vec2(8., 4.)).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.7, .5, .52), motif * .38 * vS.z);
        diffuseColor.rgb *= .87 + .26 * tooth;
        vec3 fw = fwidth(vB) * .7 + .002;
        vec3 e = smoothstep(vec3(0.), fw + .007, vB);
        float crease = 1. - min(min(e.x, e.y), e.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .82, .68), crease * .42 * (1. - uSoggy * .6));
        // Water creeps through the sheet in blotches.
        float damp = smoothstep(0., .25, uSoggy * 1.25 - texture2D(uFibre, vS.xy * .06).g);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.48, .42, .55), damp);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .4, damp);')
  }
  return m
}
