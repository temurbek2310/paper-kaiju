// Showers. Rain falls at a slant, so anything tall keeps a dry patch behind it.
import * as THREE from 'three'
import { C, clock, rng } from './paper.js'

const { min, max, hypot, exp, floor } = Math
const W = 128, H = 78, X0 = -49, Z0 = -30, SX = 98 / W, SZ = 60 / H, TOP = 26
const LONG = 13, WARN = 4 // seconds

// R: how wet the page is. G: how high up the falling rain is blocked.
const data = new Uint8Array(W * H * 4), tex = new THREE.DataTexture(data, W, H)
tex.magFilter = tex.minFilter = THREE.LinearFilter
export const wetMap = { value: tex }, mark = { value: 0 }

// Lets a page darken where rain has landed.
export function soakable(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uWet = wetMap; s.uniforms.uMark = mark
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPage;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPage = ((modelMatrix * vec4(position, 1.)).xz - vec2(${X0}., ${Z0}.)) / vec2(98., 60.);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPage; uniform sampler2D uWet; uniform float uMark;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float wet = smoothstep(.12, .75, texture2D(uWet, vPage).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .52, .68), wet);
        // Good shelter is overprinted in warm dots with a solid rim.
        float roof = texture2D(uWet, vPage).g * ${TOP}., safe = smoothstep(2., 2.5, roof), rim = safe * (1. - smoothstep(2.6, 3.4, roof));
        vec2 dot2 = fract(vPage * vec2(98., 60.) * mat2(.707, .707, -.707, .707) * 1.7) - .5;
        float print = uMark * max(safe * (1. - smoothstep(.27, .34, length(dot2))) * .85, rim);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .62, .12), print);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.62, .3, .04) * print;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .38, wet);')
  }
  return m
}

export function makeRain(scene, city) {
  let [FIRST, GAP] = city.plan.rain
  const block = new Float32Array(W * H), wet = new Float32Array(W * H), wind = new THREE.Vector2(.85, .35)
  const shared = { uWet: wetMap, uClock: clock, uWind: { value: wind }, uAmount: { value: 0 } }
  const seeds = (n, r) => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return new THREE.InstancedBufferAttribute(a, 4) }
  const instanced = (n, seed, vertex, fragment) => {
    const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n
    g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aSeed', seeds(n, rng(seed)))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: shared, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aSeed; uniform sampler2D uWet; uniform float uClock, uAmount; uniform vec2 uWind; varying vec2 vQ; varying float vK;
        float blocked(vec2 p) { return texture2D(uWet, (p - vec2(${X0}., ${Z0}.)) / vec2(98., 60.)).g * ${TOP}.; }
        void main() { vQ = position.xy; vK = 0.; ${vertex} }`,
      fragmentShader: 'varying vec2 vQ; varying float vK; void main() {' + fragment + '}'
    }))
    m.frustumCulled = false; m.visible = false; scene.add(m); return m
  }
  // Drops are thin strips of pale paper.
  const drops = instanced(900, 5, `
    float turn = uClock * (1.35 + aSeed.z * .35) + aSeed.y, y = ${TOP}. * (1. - fract(turn));
    vec2 land = vec2(${X0}., ${Z0}.) + fract(aSeed.xw * 7.31 + floor(turn) * vec2(.618, .381)) * vec2(98., 60.);
    vec3 at = vec3(land.x - uWind.x * y, y, land.y - uWind.y * y), fall = normalize(vec3(uWind.x, -1., uWind.y));
    vec3 across = normalize(cross(fall, cameraPosition - at));
    at += fall * position.y * (1.3 + aSeed.x) + across * position.x * .085;
    vK = aSeed.z;
    gl_Position = aSeed.w > uAmount || y < blocked(land) ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(at, 1.);`,
  'gl_FragColor = vec4(mix(vec3(.42, .58, .82), vec3(.86, .93, 1.), vK), 1.);')
  // Rings where they land.
  const rings = instanced(260, 9, `
    float turn = uClock * 2.1 + aSeed.y, k = fract(turn);
    vec2 land = vec2(-46., -27.5) + fract(aSeed.xw * 5.17 + floor(turn) * vec2(.754, .569)) * vec2(92., 55.);
    vK = k;
    gl_Position = aSeed.z > uAmount || blocked(land) > .4 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(land.x + position.x * (.3 + k * 1.3), .06, land.y + position.y * (.3 + k * 1.3), 1.);`,
  'float d = length(vQ) * 2.; if (d > 1. || d < .55 + vK * .4) discard; gl_FragColor = vec4(.72, .84, .98, 1.);')

  // Cardboard clouds let down on threads behind the skyline.
  const clouds = new THREE.Group(); scene.add(clouds)
  const lump = (s, d) => {
    const g = new THREE.Shape(); g.moveTo(-5 * s, 0); g.lineTo(5 * s, 0)
    g.absarc(5 * s, 1.5 * s, 1.5 * s, -Math.PI / 2, Math.PI * .6, false); g.absarc(2.4 * s, 3.1 * s, 2.3 * s, 0, Math.PI * .8, false); g.absarc(-1.4 * s, 3.3 * s, 2.7 * s, Math.PI * .2, Math.PI * .95, false); g.absarc(-4.8 * s, 1.6 * s, 1.6 * s, Math.PI * .45, Math.PI * 1.5, false)
    return new THREE.ExtrudeGeometry(g, { depth: d, bevelEnabled: false, curveSegments: 14 })
  }
  const paper = c => new THREE.MeshStandardMaterial({ color: c, roughness: .95 }), front = lump(1, .25), back = lump(1.22, .25), thread = new THREE.CylinderGeometry(.04, .04, 60, 4)
  const mats = [paper(C.white), paper(0x7d95b8), paper(C.cream)]
  const hung = [[-38, 12, -33, 1.1], [-17, 17, -35, 1.35], [7, 13.5, -34, 1.15], [27, 17, -36, 1.4], [44, 11, -32, 1]].map(([x, y, z, s], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); clouds.add(g)
    const add = (geo, m, X, Y, Z) => { const o = new THREE.Mesh(geo, m); o.position.set(X, Y, Z); o.castShadow = true; g.add(o) }
    add(back, mats[1], .8, .3, -.9); add(front, mats[0], 0, 0, 0); add(thread, mats[2], -2.5, 34, -.3); add(thread, mats[2], 3, 34, -.3)
    return { g, y, i }
  })
  clouds.visible = false

  let since = 0, remap = 0, drop = 0, was = 'dry'
  const R = { amount: 0, soak: 0, phase: 'dry', next: FIRST, side: 1, onPhase: null }
  // Project every standing building along the wind on to the page.
  function shade() {
    block.fill(0)
    city.roofs((x, z, w, d, h) => {
      for (let y = 0; y <= h; y += .6) {
        const cx = x + wind.x * y, cz = z + wind.y * y
        const a = max(0, Math.round((cx - w / 2 - X0) / SX)), b = min(W - 1, Math.round((cx + w / 2 - X0) / SX) - 1), c = max(0, Math.round((cz - d / 2 - Z0) / SZ)), e = min(H - 1, Math.round((cz + d / 2 - Z0) / SZ) - 1)
        for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) if (block[j * W + i] < y) block[j * W + i] = y
      }
    })
  }
  function upload(dt) {
    const gain = R.amount * dt * .55, loss = dt * .11 * (1 - R.amount)
    for (let i = 0; i < W * H; i++) {
      wet[i] = min(1, max(0, wet[i] + (block[i] > .5 ? -dt * .06 : gain) - loss))
      data[i * 4] = wet[i] * 255; data[i * 4 + 1] = min(255, block[i] / TOP * 255)
    }
    tex.needsUpdate = true
  }
  R.reset = (to = city) => { city = to; [FIRST, GAP] = city.plan.rain; since = drop = R.amount = R.soak = 0; R.phase = was = 'dry'; R.next = FIRST; wet.fill(0); wind.set(-.85, .35); R.side = -1; shade(); upload(0); show() }
  // How sheltered something of this height is, 0 to 1.
  R.cover = (x, z, y = 0) => {
    let k = 0
    for (const [a, b] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) {
      const i = floor((x + a + wind.x * y - X0) / SX), j = floor((z + b + wind.y * y - Z0) / SZ)
      if (i >= 0 && j >= 0 && i < W && j < H && block[j * W + i] > y + 2.2) k++
    }
    return k / 5
  }
  function show() {
    shared.uAmount.value = R.amount; drops.visible = rings.visible = R.amount > .01
    clouds.visible = drop > .01; mark.value = R.phase === 'dry' ? R.amount : min(1, drop * 1.4)
    const k = 1 - (1 - drop) ** 3; for (const c of hung) { c.g.position.y = c.y + (1 - k) * 46; c.g.rotation.z = Math.sin(clock.value * .9 + c.i * 2) * .035 }
  }
  R.update = (dt, running) => {
    if (running) since += dt
    const n = max(0, floor((since - FIRST + WARN) / GAP)), start = FIRST + n * GAP, into = since - start
    R.next = max(0, start - since)
    R.phase = !running || into < -WARN || into > LONG ? 'dry' : into < 0 ? 'warn' : 'rain'
    if (R.phase !== was) {
      // The wind swaps sides before each shower.
      if (R.phase === 'warn') { R.side = n % 2 ? 1 : -1; wind.set(.85 * R.side, .35); shade() }
      was = R.phase; R.onPhase?.(R.phase, n)
    }
    const goal = R.phase === 'rain' ? 1 : 0
    R.amount += (goal - R.amount) * (1 - exp(-dt * 1.7)); if (!goal && R.amount < .01) R.amount = 0
    drop = min(1, max(0, drop + (R.phase === 'dry' ? -dt * .5 : dt * .45)))
    R.soak = min(1, max(0, R.soak + dt * (R.amount * .16 - (1 - R.amount) * .06)))
    remap += dt
    if (remap > .16) { if (R.phase !== 'dry' || R.amount) shade(); if (R.phase !== 'dry' || R.soak > 0) upload(remap); remap = 0 }
    show()
  }
  R.skip = s => { since = s } // tests
  return R
}
