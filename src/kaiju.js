// One sheet of red paper, folded two ways: Rex and Dragon.
import * as THREE from 'three'
import { C, foldMaterial } from './paper.js'

const { sin, cos, PI, min, max, abs, hypot, atan2, exp } = Math
const damp = (a, b, r, dt) => a + (b - a) * (1 - exp(-r * dt))
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) }
export const wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI }

const col = new THREE.Color()
export class Folds {
  constructor() { this.p = []; this.c = []; this.b = []; this.s = []; this.n = 0 }
  tri(a, b, c, colour, print = 1) {
    // Each facet takes a slightly different tone, as though the sheet had been handled.
    const k = .9 + .2 * abs(sin(this.n++ * 12.9898) * 43758.5453 % 1)
    col.set(colour)
    for (const [v, bary] of [[a, [1, 0, 0]], [b, [0, 1, 0]], [c, [0, 0, 1]]]) {
      this.p.push(...v); this.c.push(col.r * k, col.g * k, col.b * k); this.b.push(...bary)
      this.s.push(v[2] + v[0] * .6, v[1] + v[0] * .4, print)
    }
    return this
  }
  quad(a, b, c, d, colour, print) { return this.tri(a, b, c, colour, print).tri(a, c, d, colour, print) }
  // Rings are [y, z, pitch in degrees, half width, dorsal, ventral].
  loft(rings, top = C.red, belly = C.cream) {
    const pts = rings.map(([y, z, a, w, d, v]) => {
      a *= PI / 180
      const ny = cos(a), nz = -sin(a)
      return [[0, y + ny * d, z + nz * d], [w, y, z], [0, y - ny * v, z - nz * v], [-w, y, z]]
    })
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 4; k++) {
      const a = pts[i][k], b = pts[i][(k + 1) % 4], c = pts[i + 1][(k + 1) % 4], d = pts[i + 1][k]
      const tone = k === 0 || k === 3 ? top : belly, print = tone === belly ? 0 : 1
      if ((i + k) % 2) this.tri(a, b, d, tone, print).tri(b, c, d, tone, print)
      else this.tri(a, b, c, tone, print).tri(a, c, d, tone, print)
    }
    const cap = (q, flip) => { const t = flip ? [q[3], q[2], q[1], q[0]] : q; this.tri(t[0], t[1], t[2], top).tri(t[0], t[2], t[3], top) }
    cap(pts[0], true); cap(pts.at(-1))
    return this
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3))
    f('position', this.p); f('color', this.c); f('aBary', this.b); f('aSheet', this.s)
    g.computeVertexNormals()
    return g
  }
}

export function makeKaiju(scene) {
  const S = 1.5
  const soggy = { value: 0 }, paint = foldMaterial({}, soggy)
  // A dotted silhouette where the city hides the monster.
  const ghost = new THREE.ShaderMaterial({
    depthFunc: THREE.GreaterDepth, depthWrite: false,
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'void main(){vec2 p=mod(gl_FragCoord.xy+vec2(mod(floor(gl_FragCoord.y/7.),2.)*3.5,0.),7.)-3.5;if(dot(p,p)>4.6)discard;gl_FragColor=vec4(.95,.13,.07,1.);}'
  })
  const root = new THREE.Group()
  scene.add(root)
  const forms = {}
  function part(parent, x, y, z, folds, order) {
    const joint = new THREE.Group(); joint.position.set(x, y, z); parent.add(joint)
    const flat = new THREE.Group(); joint.add(flat)
    joint.flat = flat; joint.order = order
    if (folds) {
      const g = folds.geometry(), m = new THREE.Mesh(g, paint), o = new THREE.Mesh(g, ghost)
      m.castShadow = m.receiveShadow = true; m.renderOrder = 3; o.renderOrder = 2
      flat.add(m, o)
    }
    joint.kids = flat
    return joint
  }
  const F = () => new Folds()
  const plate = (y, z, h, w, lean = -.4) => F().tri([0, y, z - w], [0, y, z + w], [0, y + h, z + lean], C.cream, 0)
    .tri([.13, y, z - w * .4], [.13, y, z + w * .5], [0, y + h * .62, z + lean * .6], C.gold, 0).tri([-.13, y, z - w * .4], [-.13, y, z + w * .5], [0, y + h * .62, z + lean * .6], C.gold, 0)

  function headOn(parent, x, y, z, order, k = 1) {
    const head = part(parent, x, y, z, F().loft([[.02, -.35, 10, .5, .42, .3], [.18, .35, 0, .86, .58, .2], [.12, 1.05, -8, .66, .4, .16], [-.02, 1.95, -10, .4, .26, .16], [-.12, 2.35, -20, .16, .1, .1]])
      // brow, cheek fins and horns
      .tri([.3, .72, .5], [.98, .5, .25], [.42, .62, 1.25], C.deepRed).tri([-.3, .72, .5], [-.98, .5, .25], [-.42, .62, 1.25], C.deepRed)
      .tri([.42, .58, .3], [.62, .25, -.2], [.78, 1.5 * k, -1.1 * k], C.cream, 0).tri([-.42, .58, .3], [-.62, .25, -.2], [-.78, 1.5 * k, -1.1 * k], C.cream, 0)
      .tri([.7, .2, .1], [.6, -.35, -.1], [1.25, -.05, -.85], C.gold, 0).tri([-.7, .2, .1], [-.6, -.35, -.1], [-1.25, -.05, -.85], C.gold, 0)
      // eyes: a cream sliver and a slit
      .tri([.79, .38, .5], [.56, .32, 1.12], [.84, .14, .72], C.white, 0).tri([-.79, .38, .5], [-.56, .32, 1.12], [-.84, .14, .72], C.white, 0)
      .tri([.79, .34, .7], [.74, .33, .85], [.85, .17, .75], C.navy, 0).tri([-.79, .34, .7], [-.74, .33, .85], [-.85, .17, .75], C.navy, 0)
      // teeth
      .tri([.42, 0, 1.3], [.4, 0, 1.55], [.4, -.3, 1.43], C.white, 0).tri([-.42, 0, 1.3], [-.4, 0, 1.55], [-.4, -.3, 1.43], C.white, 0)
      .tri([.33, -.04, 1.75], [.28, -.06, 1.98], [.3, -.36, 1.86], C.white, 0).tri([-.33, -.04, 1.75], [-.28, -.06, 1.98], [-.3, -.36, 1.86], C.white, 0), order)
    const jaw = part(head.kids, 0, -.14, .1, F().loft([[-.1, -.2, 0, .55, .14, .26], [-.14, .9, 4, .5, .12, .2], [-.08, 1.9, 8, .24, .08, .1]], C.deepRed, C.cream)
      .tri([.34, -.06, 1.1], [.3, -.05, 1.32], [.32, .2, 1.22], C.white, 0).tri([-.34, -.06, 1.1], [-.3, -.05, 1.32], [-.32, .2, 1.22], C.white, 0), order + .4)
    return { head, jaw }
  }
  function tailOn(parent, y, z, n, w, len, order, fin) {
    const out = []
    for (let i = 0; i < n; i++) {
      const a = w * (1 - i / n) + .08, b = w * (1 - (i + 1) / n) + .06
      const f = F().loft([[0, -len, 0, b, b * .9, b * .7], [0, 0, 0, a, a * .95, a * .8]])
      const j = part(parent, 0, y, z, f, order + i * .4)
      const s = plate(a * .7, -len * .5, .85 * (1 - i / n) + .16, len * .36, -.35)
      part(j.kids, 0, 0, 0, s, order + i * .4 + .3)
      if (fin && i === n - 1) part(j.kids, 0, 0, -len, F().quad([0, 0, .2], [.95, .1, -.5], [0, 0, -1.7], [0, .12, -.6], C.gold, 0).quad([0, 0, .2], [-.95, .1, -.5], [0, 0, -1.7], [0, .12, -.6], C.gold, 0), order + n * .4)
      out.push(j); parent = j.kids; y = 0; z = -len
    }
    return out
  }

  // ---- Rex ----
  {
    const g = new THREE.Group(); root.add(g)
    const body = part(g, 0, 3.3, 0, F().loft([[-.35, -1.25, 12, .75, .6, .55], [0, -.35, 40, 1.45, .95, 1.1], [1.15, .3, 66, 1.55, 1.05, 1.2], [2.45, .72, 74, 1.3, .95, 1.0], [3.35, 1.05, 58, .72, .6, .55]]), 0)
    part(body.kids, 0, 0, 0, plate(1.0, -1.15, 1.3, .62, -.8), 2)
    part(body.kids, 0, 0, 0, plate(2.1, -.95, 1.55, .6, -1.0), 2.4)
    part(body.kids, 0, 0, 0, plate(3.1, -.35, 1.15, .5, -.8), 2.8)
    const { head, jaw } = headOn(body.kids, 0, 3.55, 1.25, 3)
    const tail = tailOn(body.kids, -.3, -1.1, 5, .85, 1.35, 1, false)
    const arms = [-1, 1].map(s => {
      const a = part(body.kids, s * 1.15, 2.35, .95, F().loft([[.1, 0, -60, .3, .3, .3], [-.65, .3, -50, .27, .25, .25], [-1.0, .62, -20, .2, .16, .16]]), 2)
      const h = part(a.kids, 0, -1.0, .6, F().loft([[0, -.1, 0, .22, .16, .16], [.05, .6, 0, .24, .14, .14]])
        .tri([-.2, 0, .5], [-.06, 0, .5], [-.16, -.2, 1.05], C.white, 0).tri([.06, 0, .5], [.2, 0, .5], [.16, -.2, 1.05], C.white, 0), 2.5)
      a.hand = h; return a
    })
    const along = (l, a, b, c) => F().tri([a, 0, 0], [0, 0, a], [b, -l * .4, 0], C.red).tri([0, 0, a], [b * .4, -l * .4, b], [b, -l * .4, 0], C.red)
      .tri([-a, 0, 0], [-b, -l * .4, 0], [0, 0, a], C.red).tri([0, 0, a], [-b, -l * .4, 0], [b * .4, -l * .4, b], C.red)
      .tri([a, 0, 0], [b, -l * .4, 0], [0, 0, -a], C.deepRed).tri([0, 0, -a], [b, -l * .4, 0], [0, -l * .4, -b], C.deepRed)
      .tri([-a, 0, 0], [0, 0, -a], [-b, -l * .4, 0], C.deepRed).tri([0, 0, -a], [0, -l * .4, -b], [-b, -l * .4, 0], C.deepRed)
      .tri([b, -l * .4, 0], [b * .4, -l * .4, b], [c, -l, 0], C.red).tri([b * .4, -l * .4, b], [0, -l, c], [c, -l, 0], C.red)
      .tri([-b, -l * .4, 0], [-c, -l, 0], [b * .4, -l * .4, b], C.red).tri([b * .4, -l * .4, b], [-c, -l, 0], [0, -l, c], C.red)
      .tri([b, -l * .4, 0], [c, -l, 0], [0, -l * .4, -b], C.deepRed).tri([0, -l * .4, -b], [c, -l, 0], [0, -l, -c], C.deepRed)
      .tri([-b, -l * .4, 0], [0, -l * .4, -b], [-c, -l, 0], C.deepRed).tri([0, -l * .4, -b], [0, -l, -c], [-c, -l, 0], C.deepRed)
    const legs = [-1, 1].map(s => ({
      s,
      thigh: part(g, 0, 0, 0, along(1.75, .62, .92, .42), 1), shin: part(g, 0, 0, 0, along(1.75, .4, .5, .3), 1.5),
      foot: part(g, 0, 0, 0, F().loft([[.02, -.5, 0, .4, .25, .3], [.16, .15, -12, .62, .42, .46], [-.1, 1.05, -8, .6, .12, .2]])
        .tri([-.55, .02, .9], [-.22, .02, 1.0], [-.5, -.28, 1.6], C.white, 0).tri([-.16, .05, 1.0], [.16, .05, 1.0], [0, -.28, 1.75], C.white, 0).tri([.22, .02, 1.0], [.55, .02, .9], [.5, -.28, 1.6], C.white, 0), 2)
    }))
    forms.rex = { g, body, head, jaw, tail, arms, legs }
  }
  // ---- Dragon ----
  {
    const g = new THREE.Group(); root.add(g)
    const body = part(g, 0, 3.2, 0, F().loft([[-.1, -1.7, 0, .55, .5, .5], [0, -.8, 0, 1.0, .8, .8], [.1, .5, 6, 1.15, .85, 1.0], [.35, 1.5, 20, .62, .55, .55]]), 0)
    part(body.kids, 0, 0, 0, plate(.7, -.7, .95, .5, -.7), 2); part(body.kids, 0, 0, 0, plate(.75, .4, 1.05, .5, -.7), 2.3)
    const neck = []
    let p = body.kids, y = .3, z = 1.35
    for (let i = 0; i < 4; i++) {
      const a = .6 - i * .07, b = .53 - i * .07
      const j = part(p, 0, y, z, F().loft([[0, -.08, 0, a, a * .9, a * .9], [0, .85, 0, b, b * .9, b * .9]]), 1 + i * .4)
      part(j.kids, 0, 0, 0, plate(a * .7, .3, .55, .28, -.4), 1.4 + i * .4)
      neck.push(j); p = j.kids; y = 0; z = .82
    }
    const { head, jaw } = headOn(p, 0, .02, .85, 3, 1.35)
    const tail = tailOn(body.kids, -.1, -1.55, 6, .55, 1.15, 1, true)
    const wings = [-1, 1].map(s => {
      const v = (x, y, z) => [s * x, y, z]
      // Pleats: alternate ridge and valley folds from the shoulder out.
      const inner = F().tri(v(0, 0, .9), v(2.9, .25, 1.0), v(2.4, -.12, -1.2), C.red).tri(v(0, 0, .9), v(2.4, -.12, -1.2), v(1.5, .3, -2.4), C.cream, 0)
        .tri(v(0, 0, .9), v(1.5, .3, -2.4), v(.7, -.1, -1.5), C.red).tri(v(0, 0, .9), v(.7, -.1, -1.5), v(0, .1, -1.6), C.cream, 0)
        .tri(v(2.9, .25, 1.0), v(3.0, .1, -2.9), v(2.4, -.12, -1.2), C.cream, 0).tri(v(0, .1, 1.1), v(2.9, .4, 1.25), v(2.9, .2, .9), C.gold, 0)
      const w = part(body.kids, s * .75, .55, .5, inner, 1.5)
      const outer = F().tri(v(0, 0, 0), v(1.7, .2, -1.6), v(.1, -.15, -3.9), C.red).tri(v(0, 0, 0), v(3.4, .1, -1.0), v(1.7, .2, -1.6), C.cream, 0)
        .tri(v(1.7, .2, -1.6), v(3.4, .1, -1.0), v(2.7, -.1, -3.7), C.red).tri(v(0, 0, 0), v(5.1, .35, -.7), v(3.4, .1, -1.0), C.red)
        .tri(v(3.4, .1, -1.0), v(5.1, .35, -.7), v(5.0, 0, -3.0), C.cream, 0).tri(v(0, 0, 0), v(6.6, 0, -1.9), v(5.1, .35, -.7), C.gold, 0)
      const o = part(w.kids, s * 2.9, .25, 1.0, outer, 2.4)
      return { s, w, o }
    })
    const legs = [-1, 1].map(s => part(body.kids, s * .7, -.45, -.4, F().loft([[0, 0, -120, .32, .35, .35], [-.75, .15, -110, .3, .3, .3], [-1.05, -.6, -160, .16, .14, .14]])
      .tri([-.16, -1.0, -.55], [.02, -1.0, -.55], [-.1, -1.55, -.45], C.white, 0).tri([-.02, -1.0, -.55], [.16, -1.0, -.55], [.1, -1.55, -.45], C.white, 0), 2))
    forms.dragon = { g, body, neck, head, jaw, tail, wings, legs }
  }
  // ---- Turtle: a faceted shell with everything else tucked under it ----
  {
    const g = new THREE.Group(); root.add(g)
    const at = (k, r, y, lean = 0) => { const a = (k + .5) * PI / 4; return [sin(a) * r, y, cos(a) * r * 1.16 + lean] }
    const shell = F()
    for (let k = 0; k < 8; k++) {
      const c = k % 2 ? C.red : C.deepRed, d = k % 2 ? C.deepRed : C.red
      shell.tri([0, 2.75, -.1], at(k, 1.05, 2.45), at(k + 1, 1.05, 2.45), c)
      shell.tri(at(k, 1.05, 2.45), at(k, 2.05, 1.75), at(k + 1, 1.05, 2.45), d).tri(at(k + 1, 1.05, 2.45), at(k, 2.05, 1.75), at(k + 1, 2.05, 1.75), c)
      shell.tri(at(k, 2.05, 1.75), at(k, 2.75, .72), at(k + 1, 2.05, 1.75), c).tri(at(k + 1, 2.05, 1.75), at(k, 2.75, .72), at(k + 1, 2.75, .72), d)
      // a pleated cream hem that catches the light when it spins
      shell.tri(at(k, 2.75, .72), at(k + .5, 3.25, .5), at(k + 1, 2.75, .72), k % 2 ? C.cream : C.gold, 0)
      shell.tri(at(k, 2.75, .72), at(k + 1, 2.75, .72), [0, .35, 0], C.cream, 0)
    }
    for (let k = 0; k < 8; k++) shell.tri(at(k - .16, 1.95, 1.8), at(k + .16, 1.95, 1.8), at(k, 2.35, 2.5), C.gold, 0)
    for (const z of [-.95, .1, 1.0]) shell.tri([0, 2.5, z + .5], [0, 2.4, z - .55], [0, 3.35, z - .45], C.gold, 0).tri([.14, 2.45, z + .3], [-.14, 2.45, z + .3], [0, 3.1, z - .4], C.cream, 0)
    const body = part(g, 0, 0, 0, shell, 0)
    const neck = part(body.kids, 0, 1.15, 2.5, F().loft([[-.1, -.5, 0, .62, .5, .5], [.1, .45, -14, .55, .46, .46], [.32, 1.0, -18, .46, .4, .4]], C.blue, C.cream), 1.5)
    const { head, jaw } = headOn(neck.kids, 0, .34, 1.05, 2, .7)
    const fins = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
      const v = (x, y, z) => [s * x, y, z * f], L = f > 0 ? 1.45 : .9
      const j = part(body.kids, s * 1.75, .85, f > 0 ? 1.75 : -1.95, F()
        .tri(v(0, .12, .6), v(1.5 * L, .28, .75 * L), v(.9 * L, .3, -.1), C.blue).tri(v(0, .12, .6), v(.9 * L, .3, -.1), v(0, .1, -.6), C.sky)
        .tri(v(1.5 * L, .28, .75 * L), v(3.3 * L, 0, -.9 * L), v(.9 * L, .3, -.1), C.sky).tri(v(.9 * L, .3, -.1), v(3.3 * L, 0, -.9 * L), v(1.3 * L, .02, -.85 * L), C.blue)
        .tri(v(0, .1, -.6), v(.9 * L, .3, -.1), v(1.3 * L, .02, -.85 * L), C.blue).tri(v(0, -.12, .6), v(0, -.12, -.6), v(1.5 * L, 0, .4 * L), C.cream, 0), f > 0 ? 1.5 : 2)
      return { s, f, j }
    })
    const tail = part(body.kids, 0, .85, -2.9, F().tri([-.4, .1, .2], [.4, .1, .2], [0, -.1, -1.5], C.sky).tri([-.3, .05, 0], [0, .55, -.5], [0, -.05, -1.4], C.gold, 0).tri([.3, .05, 0], [0, -.05, -1.4], [0, .55, -.5], C.gold, 0), 2.5)
    forms.turtle = { g, body, neck, head, jaw, fins, tail }
  }
  for (const f of Object.values(forms)) {
    f.joints = []
    f.g.traverse(o => { if (o.flat) f.joints.push(o) })
    f.last = max(...f.joints.map(j => j.order))
  }
  // The bare sheet between two shapes. Its four corners fold to the centre.
  const sheet = new THREE.Group(); root.add(sheet)
  const H = 2.6
  const add = (parent, f) => { const m = new THREE.Mesh(f.geometry(), paint); m.castShadow = true; m.renderOrder = 3; parent.add(m) }
  add(sheet, F().tri([H, 0, 0], [0, H, 0], [0, 0, 0], C.red).tri([0, H, 0], [-H, 0, 0], [0, 0, 0], C.red).tri([-H, 0, 0], [0, -H, 0], [0, 0, 0], C.red).tri([0, -H, 0], [H, 0, 0], [0, 0, 0], C.red))
  const flaps = [0, 1, 2, 3].map(i => {
    const turn = new THREE.Group(), hinge = new THREE.Group(), L = H * Math.SQRT1_2
    turn.rotation.z = i * PI / 2 + PI / 4; hinge.position.x = L; turn.add(hinge); sheet.add(turn)
    add(hinge, F().tri([0, -L, .01], [L, 0, .01], [0, 0, .01], C.red).tri([0, 0, .01], [L, 0, .01], [0, L, .01], C.red))
    return hinge
  })
  sheet.visible = false

  function crumple(f, k) {
    // k = 1 fully shaped, 0 folded away. Tips go first and return last.
    for (const j of f.joints) {
      const q = clamp(k * (f.last + 2.2) - j.order, 0, 1), e = q >= 1 ? 1 : 1 + 1.9 * (q - 1) ** 3 + .9 * (q - 1) ** 2
      j.flat.scale.set(max(.001, smooth(q)), max(.001, e), max(.001, e))
      j.flat.rotation.set((1 - q) * -2.2, 0, (1 - q) * 1.4)
    }
    f.g.visible = k > .01
  }

  const K = {
    root, forms, form: 'rex', pos: new THREE.Vector3(0, 0, 20), yaw: PI, vel: new THREE.Vector3(), speed: 0, height: 0, vy: 0,
    refold: -1, refoldTo: 'dragon', slam: -1, fire: 0, hurt: 0, scale: S, mouth: new THREE.Vector3(), aim: new THREE.Vector3(), grounded: true,
    turn: 0, onStep: null, onLand: null, onFold: null, slow: 1, limp: 0, wet: 0, spin: 0, whirl: false, swim: false
  }
  const feet = [-1, 1].map(s => ({ s, at: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, yaw: PI }))
  const home = (f, out, lead) => out.set(K.pos.x + (cos(K.yaw) * f.s * 1.15) * S + K.vel.x * lead, 0, K.pos.z - (sin(K.yaw) * f.s * 1.15) * S + K.vel.z * lead)
  K.reset = () => {
    K.pos.set(0, 0, 20); K.yaw = PI; K.vel.set(0, 0, 0); K.speed = K.height = K.vy = 0; K.refold = K.slam = -1; K.fire = K.hurt = K.limp = K.wet = 0; K.form = 'rex'; K.slow = 1
    for (const f of feet) { home(f, f.at, 0); f.t = 1; f.yaw = K.yaw }
    K.spin = 0; K.whirl = K.swim = false; crumple(forms.rex, 1); crumple(forms.dragon, 0); crumple(forms.turtle, 0); sheet.visible = false
  }
  K.startRefold = to => { if (K.refold < 0) { K.refold = 0; K.refoldTo = to; K.slam = -1; K.fire = 0; K.onFold?.(to) } }
  K.startSlam = () => { if (K.form === 'rex' && K.slam < 0 && K.refold < 0) K.slam = 0 }

  const v = new THREE.Vector3(), knee = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), ankle = new THREE.Vector3(), hip = new THREE.Vector3(), dir = new THREE.Vector3()
  let time = 0, squash = 0, jaw = 0, roarT = 0
  K.roar = () => { roarT = 1.3 }
  K.update = (dt, wish) => {
    time += dt; soggy.value = K.wet
    const dragon = K.form === 'dragon', turtle = K.form === 'turtle', busy = K.refold >= 0
    if (!turtle || busy) K.whirl = false
    K.spin = damp(K.spin, K.whirl ? 1 : 0, K.whirl ? 9 : 6, dt)
    const top = (dragon ? 17 : turtle ? (K.whirl ? 19 : K.swim ? 15 : 8.5) : 10.5) * K.slow * (1 - K.wet * .45)
    const want = busy || (K.slam > .25 && K.slam < .4) ? 0 : (K.whirl ? 1 : min(1, hypot(wish.x, wish.z))) * top * (K.slam >= 0 ? 1.25 : 1)
    K.speed = damp(K.speed, want, want > K.speed ? 5 : dragon ? 2.4 : 9, dt)
    const before = K.yaw
    if (want > .5 && hypot(wish.x, wish.z) > .1) K.yaw += wrap(atan2(wish.x, wish.z) - K.yaw) * (1 - exp(-(dragon || K.whirl ? 3.6 : 6.5) * dt))
    K.yaw = wrap(K.yaw)
    K.turn = damp(K.turn, clamp(wrap(K.yaw - before) / max(dt, .001), -4, 4), 6, dt)
    K.vel.set(sin(K.yaw) * K.speed, 0, cos(K.yaw) * K.speed)
    // A spinning shell comes back off the edge of the page.
    if (K.whirl) {
      const x = K.pos.x + K.vel.x * dt, z = K.pos.z + K.vel.z * dt; let b = false
      if (abs(x) >= 43 && x * K.vel.x > 0) { K.yaw = wrap(-K.yaw); b = true }
      if (abs(z) >= 25.5 && z * K.vel.z > 0) { K.yaw = wrap(PI - K.yaw); b = true }
      if (b) K.onBounce?.()
    }
    K.pos.x = clamp(K.pos.x + K.vel.x * dt, -43, 43); K.pos.z = clamp(K.pos.z + K.vel.z * dt, -25.5, 25.5)
    // Leap: crouch, spring, fall.
    if (K.slam >= 0) {
      const was = K.slam; K.slam += dt
      if (was < .16 && K.slam >= .16) K.vy = 20
      if (K.slam >= .16) {
        K.vy -= (K.vy > 0 ? 46 : 95) * dt; K.height = max(0, K.height + K.vy * dt)
        if (K.height === 0 && K.vy < 0) {
          K.slam = -1; K.vy = 0; squash = 1
          for (const f of feet) { home(f, f.at, 0); f.t = 1; f.yaw = K.yaw }
          K.onLand?.()
        }
      } else squash = damp(squash, .8, 22, dt)
    } else if (!busy) {
      const goal = dragon ? 6.2 - K.wet * 2 + sin(time * 2.1) * .35 : 0
      const sunk = turtle && K.swim ? -.95 : 0
      if (!dragon && K.height <= 0 && K.vy <= 0 && K.vy > -9) { K.height = damp(K.height, sunk + (K.swim && turtle ? sin(time * 2.4) * .12 : 0), 7, dt); K.vy = 0 }
      else K.height = dragon ? damp(K.height, goal, 2.2, dt) : max(0, K.height + (K.vy -= 40 * dt) * dt)
      if (!dragon && K.height === 0) { if (K.vy < -9) { squash = .8; K.onLand?.(true) } K.vy = 0 }
      if (dragon) K.vy = 0
      squash = damp(squash, 0, 7, dt)
    }
    K.grounded = K.height < .3
    K.hurt = max(0, K.hurt - dt * 2.2)

    // ---- refold ----
    if (busy) {
      const T = 1.5; K.refold += dt / T
      const r = K.refold, a = forms[K.form], b = forms[K.refoldTo]
      crumple(a, 1 - clamp(r / .4)); crumple(b, clamp((r - .55) / .45))
      const show = smooth(clamp((r - .2) / .16)) * (1 - smooth(clamp((r - .6) / .16)))
      sheet.visible = show > .01
      sheet.scale.setScalar(max(.01, show))
      sheet.position.set(0, 4.2 / S + 1.2, 0)
      sheet.rotation.set(sin(r * 6) * .5, r * PI * 5, r * 2)
      flaps.forEach((f, i) => { f.rotation.y = -smooth(clamp((r - .36 - i * .035) / .16)) * PI * .97 })
      K.height = damp(K.height, 3.2, 5, dt)
      if (r >= 1) { K.refold = -1; K.form = K.refoldTo; K.vy = 0; crumple(b, 1); crumple(a, 0); sheet.visible = false; for (const f of feet) { home(f, f.at, 0); f.t = 1; f.yaw = K.yaw } K.roar() }
    }

    root.position.set(K.pos.x, K.height, K.pos.z)
    root.rotation.y = K.yaw
    const shiver = K.hurt * sin(time * 60) * .06
    root.scale.set(S * (1 + squash * .1 + shiver), S * (1 - squash * .14 - K.limp * .1 - K.wet * .1), S * (1 + squash * .1 - shiver))
    roarT = max(0, roarT - dt)
    jaw = damp(jaw, K.fire > .1 ? .75 : roarT > .1 ? .8 : .1 + .06 * sin(time * 2.4), 12, dt)

    // ---- Rex pose, feet planted in the world ----
    {
      const R = forms.rex, run = clamp(K.speed / 10)
      for (let i = 0; i < 2; i++) {
        const f = feet[i], o = feet[1 - i]
        home(f, v, .17 + .03 * run)
        if (f.t < 1) {
          f.t = min(1, f.t + dt / (.3 - .08 * run))
          f.to.lerp(v, 1 - exp(-14 * dt))
          f.at.lerpVectors(f.from, f.to, smooth(f.t)); f.at.y = sin(f.t * PI) * (1 + .5 * run)
          f.yaw += wrap(K.yaw - f.yaw) * (1 - exp(-12 * dt))
          if (f.t >= 1) { f.at.y = 0; if (K.form === 'rex' && K.grounded && !busy) K.onStep?.(f.at, run) }
        } else if (K.grounded && !busy && o.t >= .62) {
          const lag = f.at.distanceTo(v), twist = abs(wrap(K.yaw - f.yaw)), rival = o.t < 1 ? 0 : home(o, ankle, .17).distanceTo(o.at)
          if ((lag > .55 + run * 1.1 && lag >= rival) || twist > .5) { f.from.copy(f.at); f.to.copy(v); f.t = 0 }
        }
      }
      const lift = (feet[0].at.y + feet[1].at.y) * .13, air = clamp(K.height / 2)
      const shift = (feet[0].t < 1 ? 1 : 0) - (feet[1].t < 1 ? 1 : 0)
      R.body.position.x = damp(R.body.position.x, shift * .22, 9, dt)
      R.body.position.y = 3.3 + lift - squash * .75 + sin(time * 1.9) * .04
      R.body.rotation.set(.1 + run * .24 - air * .25 + squash * .3 + K.hurt * -.25, -K.turn * .03, -K.turn * .05 - shift * .05)
      R.head.rotation.set(-.1 + K.wet * .38 - run * .18 + sin(time * 1.3) * .05 - (roarT > .1 ? .55 : 0), clamp(K.turn * .16, -.6, .6) + sin(time * .7) * .1 * (1 - run), 0)
      R.jaw.rotation.x = jaw
      R.tail.forEach((j, i) => { j.rotation.y = damp(j.rotation.y, clamp(-K.turn * .13, -.4, .4) + sin(time * (2 + run * 4) - i * .75) * (.09 + .07 * run), 8 - i, dt); j.rotation.x = (i ? .02 : .22) + air * .16 - run * .05 - K.wet * (i ? .03 : .3) })
      R.arms.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.set(-.25 + K.wet * .5 + sin(time * 2 + i * 2.6) * .1 - air * 1.3 + sin(time * 9 + i * PI) * .2 * run, 0, s * (.12 + air * .8)); j.hand.rotation.x = .2 + sin(time * 2.2 + i) * .15 })
      for (let i = 0; i < 2; i++) {
        const L = R.legs[i], f = feet[i]
        hip.set(L.s * 1.02, -.05, -.05).applyEuler(R.body.rotation).add(R.body.position)
        if (K.grounded && !busy) {
          const dx = (f.at.x - K.pos.x) / S, dz = (f.at.z - K.pos.z) / S, c = cos(K.yaw), s = sin(K.yaw)
          ankle.set(dx * c - dz * s, f.at.y / S + .42, dx * s + dz * c - .15)
        } else ankle.set(L.s * 1.2, .5 + air * .75, .5 * air + .1)
        dir.subVectors(ankle, hip)
        const A = 1.75, B = 1.75, d = min(dir.length(), A + B - .02); dir.normalize(); ankle.copy(hip).addScaledVector(dir, d)
        const a = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(max(0, A * A - a * a))
        // the knee bends forward and a little outward
        v.set(L.s * .28, 0, 1); v.addScaledVector(dir, -v.dot(dir)).normalize()
        knee.copy(hip).addScaledVector(dir, a).addScaledVector(v, h)
        L.thigh.position.copy(hip); L.thigh.quaternion.setFromUnitVectors(down, v.subVectors(knee, hip).normalize())
        L.shin.position.copy(knee); L.shin.quaternion.setFromUnitVectors(down, v.subVectors(ankle, knee).normalize())
        L.foot.position.copy(ankle); L.foot.rotation.set(f.t < 1 && K.grounded ? sin(f.t * PI) * .55 : air * .6, wrap(f.yaw - K.yaw), 0)
      }
    }
    // ---- Dragon pose ----
    {
      const D = forms.dragon, run = clamp(K.speed / 17), beat = time * (6.2 - run * 1.6), flap = sin(beat)
      D.body.position.y = 3.2 - flap * .28
      D.body.rotation.set(run * .2 + flap * .04 + K.fire * .1 + K.hurt * -.3, 0, clamp(-K.turn * .24, -.7, .7))
      D.wings.forEach(({ s, w, o }) => { w.rotation.set(0, s * (.12 + run * .18), s * (.22 + flap * .6)); o.rotation.set(0, s * run * .15, s * (-.12 + sin(beat - .95) * .62)) })
      const pitch = [-.5, -.3, .12, .3]
      D.neck.forEach((j, i) => j.rotation.set(pitch[i] * (1 - K.fire * .35) + sin(time * 2 - i * .6) * .04, clamp(K.turn * .09, -.25, .25), 0))
      D.head.rotation.set(.32 + K.fire * .3 - (roarT > .1 ? .5 : 0), clamp(K.turn * .1, -.3, .3), 0)
      D.jaw.rotation.x = jaw
      D.tail.forEach((j, i) => { j.rotation.y = damp(j.rotation.y, clamp(-K.turn * .1, -.3, .3) + sin(time * 2.6 - i * .7) * .1, 7, dt); j.rotation.x = sin(time * 3.1 - i * .6) * .07 - .03 })
      D.legs.forEach((j, i) => { j.rotation.x = .5 + run * .6 + sin(time * 2.4 + i) * .06 })
    }
    // ---- Turtle pose ----
    {
      const T = forms.turtle, run = clamp(K.speed / 9), pace = time * (K.swim ? 3.4 : 3 + run * 7), q = 1 - K.spin
      T.g.rotation.y = K.spin > .02 ? T.g.rotation.y + dt * K.spin * 24 : 0
      T.body.position.y = (K.swim ? .17 : .12) - (K.swim ? 0 : K.spin * .45) + abs(sin(pace)) * .18 * run * q
      T.body.rotation.set(sin(pace * .5) * .05 * q + K.spin * .1 + K.hurt * -.2, 0, K.swim ? clamp(-K.turn * .12, -.35, .35) : sin(pace) * .07 * run * q)
      const tuck = max(.03, q)
      T.neck.scale.setScalar(tuck); T.neck.position.z = 2.5 - K.spin * 1.6; T.neck.rotation.set(sin(time * 1.6) * .06 - (roarT > .1 ? .4 : 0), clamp(K.turn * .16, -.5, .5), 0); T.jaw.rotation.x = jaw
      T.tail.scale.setScalar(tuck); T.tail.rotation.y = sin(time * 3) * .3
      for (const { s, f, j } of T.fins) {
        j.scale.setScalar(tuck)
        if (K.swim) j.rotation.set(0, s * f * (.25 + sin(pace) * .25), -s * (sin(pace - .7) * .55))
        else { const w = pace + (s * f > 0 ? 0 : PI); j.rotation.set(0, s * sin(w) * .45 * run, s * (-.22 + max(0, cos(w)) * .45 * run)) }
      }
    }
    root.updateMatrixWorld(true)
    const H2 = forms[K.form].head
    H2.localToWorld(K.mouth.set(0, -.1, 2.0))
    K.aim.set(sin(K.yaw), 0, cos(K.yaw))
  }
  K.reset()
  return K
}
