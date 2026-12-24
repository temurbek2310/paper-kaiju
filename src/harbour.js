// Night things: a paper moon on a thread, stars, and the lighthouse beam.
import * as THREE from 'three'
import { C, rng } from './paper.js'

const { sin, max, min, hypot, exp } = Math
export function makeNight(scene) {
  const sky = new THREE.Group(); scene.add(sky); sky.visible = false
  const glow = (c, k) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .9, side: THREE.DoubleSide })
  const thread = new THREE.CylinderGeometry(.04, .04, 60, 4), string = new THREE.MeshStandardMaterial({ color: C.cream })
  const hung = []
  const hang = (geo, mat, x, y, z, top) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat), t = new THREE.Mesh(thread, string); t.position.y = top + 30; g.add(m, t); g.position.set(x, y, z); sky.add(g); hung.push({ g, y }) }
  const crescent = new THREE.Shape(); crescent.absarc(0, 0, 5, .55, Math.PI * 2 - .55, false); crescent.absarc(2.6, 0, 3.1, Math.PI * 2 - 1.02, 1.02, true)
  hang(new THREE.ExtrudeGeometry(crescent, { depth: .3, bevelEnabled: false, curveSegments: 40 }), glow(0xffe6a8, .55), -24, 17.5, -36, 5)
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? .45 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, sin(a) * d) }
  const sg = new THREE.ExtrudeGeometry(star, { depth: .12, bevelEnabled: false }), sm = glow(0xffd98a, .7), r = rng(4)
  for (let i = 0; i < 9; i++) hang(sg, sm, -44 + i * 11 + r() * 5, 13 + r() * 9, -33 - r() * 5, .9)

  const light = new THREE.SpotLight(0xffe9b0, 0, 0, .15, .35, 0); light.visible = false; scene.add(light, light.target)
  const cone = new THREE.CylinderGeometry(.5, 1, 1, 40, 1, true); cone.translate(0, -.5, 0)
  const tint = { value: new THREE.Color() }, strength = { value: 0 }
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({
    uniforms: { tint, strength }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float t; varying vec3 n, e; void main(){t=-position.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float t; varying vec3 n, e; uniform vec3 tint; uniform float strength; void main(){float k=pow(abs(dot(normalize(n),normalize(e))),1.6)*(1.-t*.75)*strength; gl_FragColor=vec4(tint*k*.34,1.);}'
  }))
  beam.frustumCulled = false; beam.visible = false; scene.add(beam)
  const pool = new THREE.Vector3(), from = new THREE.Vector3(), dir = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), calmC = new THREE.Color(1, .82, .45), hot = new THREE.Color(1, .22, .06)
  let t = 0, lit = 0, rise = 0
  const N = { light, beam, sky, caught: 0, pool, R: 5.4 }
  N.reset = on => { t = 0; lit = rise = N.caught = 0; pool.set(10, 0, -6); light.visible = on; sky.visible = on; beam.visible = on; light.intensity = 0; strength.value = 0 }
  N.update = (dt, city, k, playing) => {
    if (!light.visible) return
    t += dt; rise = min(1, rise + dt * .7)
    const q = 1 - (1 - rise) ** 3; hung.forEach((h, i) => { h.g.position.y = h.y + (1 - q) * 44; h.g.rotation.z = sin(t * .8 + i) * .05 })
    const b = city.lighthouse, on = b && !b.flat && city.lampOn()
    lit += ((on ? 1 : 0) - lit) * (1 - exp(-dt * (on ? 1.5 : 9)))
    // Roams the page, and follows whatever it finds more slowly than a monster can run.
    const near = hypot(pool.x - k.pos.x, pool.z - k.pos.z), seen = playing && on && lit > .6 && near < N.R
    const gx = seen ? k.pos.x : sin(t * .23 + .4) * 35 - 3, gz = seen ? k.pos.z : sin(t * .37 + 1) * 20, d = hypot(gx - pool.x, gz - pool.z) || 1, v = min(d, dt * (seen ? 4.6 : 9))
    pool.x += (gx - pool.x) / d * v; pool.z += (gz - pool.z) / d * v
    N.caught = max(0, min(1, N.caught + (seen ? dt * 3 : -dt * 1.2)))
    if (b) from.set(b.x, b.top - 3.4, b.z)
    dir.subVectors(pool, from); const L = dir.length(); dir.divideScalar(L)
    light.position.copy(from); light.target.position.copy(pool); light.angle = Math.atan(N.R / L); light.color.copy(calmC).lerp(hot, N.caught); light.intensity = lit * 6.5
    beam.position.copy(from); beam.quaternion.setFromUnitVectors(down, dir); beam.scale.set(N.R * .92, L, N.R * .92); tint.value.copy(light.color); strength.value = lit
  }
  return N
}
