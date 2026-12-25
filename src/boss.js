// The Scissors. Steel, not paper: the one thing on the desk a folded monster should fear.
import * as THREE from 'three'
import { C } from './paper.js'

const { sin, cos, PI, min, max, abs, hypot, exp, atan2 } = Math
const damp = (a, b, r, dt) => a + (b - a) * (1 - exp(-r * dt))
const wrap = a => atan2(sin(a), cos(a))
const clamp = (x, a, b) => min(b, max(a, x))
const BLADE = 9.2, FULL = 100, STEP = FULL / 3

export function makeBoss(scene, fx, city) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d2da, metalness: .35, roughness: .3, emissive: 0xff3a08, emissiveIntensity: 0 })
  const grip = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: .38, emissive: 0xff3a08, emissiveIntensity: 0 })
  const flat = (c, k = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, side: THREE.DoubleSide, emissive: c, emissiveIntensity: k })
  const cream = flat(C.cream, .18), ink = flat(0x0b1222), red = flat(C.red, .2), gold = new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: .4, roughness: .35 })
  const extrude = (s, depth, bevel) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return g }

  const root = new THREE.Group(); root.rotation.order = 'YXZ'; root.visible = false; scene.add(root)
  const halves = [1, -1].map(s => {
    const h = new THREE.Group(); h.position.z = s * .27; root.add(h)
    const put = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; h.add(o); return o }
    const b = new THREE.Shape(); [[-s * .95, 1.1], [s * .7, 1.1], [s * .95, -.6], [s * .62, -BLADE + 1.6], [-s * .12, -BLADE], [-s * .55, -1.2]].forEach(([x, y], i) => b[i ? 'lineTo' : 'moveTo'](x, y)); b.closePath(); put(extrude(b, .3, .07), steel)
    const arm = new THREE.Shape(); [[s * .75, .9], [-s * 1.0, .9], [-s * 2.6, 3.2], [-s * .9, 3.4]].forEach(([x, y], i) => arm[i ? 'lineTo' : 'moveTo'](x, y)); arm.closePath(); put(extrude(arm, .75, .14), grip)
    const cx = -s * 2.05, cy = 5.2, ring = new THREE.Shape(); ring.absellipse(cx, cy, 2.0, 2.55, 0, PI * 2); const hole = new THREE.Path(); hole.absellipse(cx, cy, 1.32, 1.85, 0, PI * 2, true); ring.holes.push(hole); put(extrude(ring, .85, .16), grip)
    // the finger holes make a pair of eyes
    const eye = put(new THREE.CircleGeometry(1, 30), cream, cx, cy, .1); eye.scale.set(1.36, 1.9, 1)
    const pupil = put(new THREE.CircleGeometry(.62, 24), ink, cx, cy, .2), glint = put(new THREE.CircleGeometry(.17, 12), cream, cx, cy, .24)
    const lid = new THREE.Shape(); lid.moveTo(-1.6, 2.4); lid.lineTo(1.6, 2.4); lid.lineTo(1.6, s > 0 ? -.1 : 1.0); lid.lineTo(-1.6, s > 0 ? 1.0 : -.1); lid.closePath()
    const brow = put(extrude(lid, .12, .05), red, cx, cy + .55, .55); brow.scale.set(.95, .62, 1)
    return { s, h, eye, pupil, glint, brow, cx, cy }
  })
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, 1.5, 24), gold); screw.rotation.x = PI / 2; screw.castShadow = true; root.add(screw)
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.0, .16, .1), ink); slot.position.z = .78; root.add(slot)

  // ---- marks on the page ----
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: { len: { value: 1 }, k: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q;uniform float len;void main(){q=vec2(position.x,(position.z+.5)*len);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;uniform float len,k,t;void main(){float a=abs(q.x),d=fract((q.y-t*5.)/2.6);float dash=step(a,.085)*step(d,.58),band=step(a,.5)*.2,edge=step(.44,a);float on=step(q.y,k*len);gl_FragColor=vec4(mix(vec3(.95,.12,.05),vec3(1.,.95,.84),dash),max(max(dash,band),edge*.75)*on);}'
  })); line.visible = false; line.renderOrder = 1; scene.add(line)
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;uniform float k;void main(){float r=length(q),a=atan(q.y,q.x);float rim=step(.88,r)*step(r,1.)*step(.4,fract(a*2.5465)),fill=step(r,k*.88)*.42;if(r>1.)discard;gl_FragColor=vec4(.95,.12,.05,max(rim,fill));}'
  })); ring.visible = false; ring.renderOrder = 1; scene.add(ring)
  const slits = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x140d18, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m })
  let slit = 0

  // ---- drawing pins ----
  const point = new THREE.ConeGeometry(.13, 1.5, 8).rotateX(PI).translate(0, -.75, 0), cap = new THREE.CylinderGeometry(.42, .62, .75, 14).translate(0, .3, 0), knob = new THREE.CylinderGeometry(.66, .66, .2, 16).translate(0, .75, 0)
  const pinMat = new THREE.MeshStandardMaterial({ color: C.gold, roughness: .4, emissive: C.gold, emissiveIntensity: .15 })
  const pins = Array.from({ length: 24 }, () => { const g = new THREE.Group(); for (const [a, b] of [[point, steel], [cap, pinMat], [knob, pinMat]]) { const m = new THREE.Mesh(a, b); m.castShadow = true; g.add(m) } g.scale.setScalar(1.25); g.visible = false; scene.add(g); return { g, v: new THREE.Vector3(), life: 0, back: false, stuck: false } })

  const B = { root, on: false, hp: FULL, phase: 0, state: 'off', t: 0, pos: root.position, heat: 0, damage: 0, time: 0, idle: 0, onHit: null, onPhase: null, onDown: null, onSound: null, onShake: null, onClang: null }
  let open = .3, openTo = .3, pitch = 0, yaw = 0, roll = 0, lift = BLADE, vy = 0, shots = 0, tick = 0, flash = 0, stride = 0, hops = 0, travelled = 0, apart = 0
  const from = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, 1), aim = new THREE.Vector3(), UP = new THREE.Vector3(0, -1, 0), V = new THREE.Vector3()
  const go = s => { B.state = s; B.t = 0; tick = 0 }
  const sound = (n, ...a) => B.onSound?.(n, ...a)
  B.reset = active => {
    B.on = active; B.hp = FULL; B.phase = 0; B.heat = B.idle = B.time = 0; apart = flash = roll = pitch = 0; yaw = 0; open = openTo = .3; hops = 0
    line.visible = ring.visible = false; for (const s of slits) s.visible = false; for (const p of pins) { p.life = 0; p.g.visible = false }
    root.visible = false; root.position.set(0, 60, -10); lift = 60; vy = 0; go(active ? 'wait' : 'off')
    for (const h of halves) { h.h.position.set(0, 0, h.s * .27); h.h.rotation.set(0, 0, 0) } screw.position.set(0, 0, 0); screw.visible = slot.visible = true
  }
  B.enter = () => { if (B.on) { root.visible = true; go('enter') } }
  B.stuck = () => B.state === 'stuck'
  // Where a blow has to land. Lying down, the whole length counts.
  B.reach = (x, z) => { const l = sin(-pitch) * BLADE * .55; return min(hypot(x - root.position.x, z - root.position.z), hypot(x - root.position.x - sin(yaw) * l, z - root.position.z - cos(yaw) * l)) }
  B.hurt = n => {
    if (!B.on || ['wait', 'enter', 'stagger', 'dead', 'off'].includes(B.state) || n <= 0) return 0
    const floor = FULL - STEP * (B.phase + 1), was = B.hp
    B.hp = max(floor < .5 ? 0 : floor, B.hp - n); flash = 1; B.idle = 0
    if (B.hp <= 0) { go('dead'); line.visible = ring.visible = false; for (const p of pins) if (!p.stuck) p.life = min(p.life, .01); vy = 13; B.onDown?.() }
    else if (B.hp <= floor + .001) { B.phase++; go('stagger'); line.visible = ring.visible = false; shots = 0; B.onPhase?.(B.phase) }
    return was - B.hp
  }
  B.slam = (x, z) => {
    if (!B.on) return false
    const d = B.reach(x, z); if (d > 9 || lift > 11.5) return false
    const n = B.hurt(B.state === 'stuck' ? (B.phase === 0 ? 12 : 7) : 3); if (n) { fx.burst(root.position.x, 4, root.position.z, 18, 16, C.gold); B.onClang?.(n > 5) } return n > 0
  }
  B.burn = (mouth, d, dt) => {
    if (!B.on) return
    const x = root.position.x - mouth.x, z = root.position.z - mouth.z, along = x * d.x + z * d.z, side = abs(x * d.z - z * d.x) / (hypot(d.x, d.z) || 1)
    if (along > -2 && along < 21 && side < 4.4) { B.heat = min(1, B.heat + dt * 1.1); B.hurt(dt * (B.phase === 2 ? 4.6 : 1.8) * (.45 + B.heat * .75)) }
  }
  B.grind = (x, z, dt, spin) => { if (B.on && B.reach(x, z) < (spin ? 5 : 4.4) && lift < 11.5) { const n = B.hurt(dt * (spin ? 5 : 2.5) * (B.state === 'stuck' ? 1.5 : .5)); return n > 0 } return false }

  function throwPin(k, off) {
    const p = pins.find(p => p.life <= 0); if (!p) return
    p.g.position.set(root.position.x + sin(yaw) * 1.5, lift + 3.5, root.position.z + cos(yaw) * 1.5)
    const dx = k.pos.x - p.g.position.x, dz = k.pos.z - p.g.position.z, d = hypot(dx, dz) || 1, T = .62 + d * .021, alt = k.height + (k.form === 'dragon' ? 5 : k.form === 'turtle' ? 1.8 : 4.6)
    p.v.set((dx - dz / d * off) / T + k.vel.x * .4, (alt - p.g.position.y) / T + 9 * T, (dz + dx / d * off) / T + k.vel.z * .4)
    p.life = 5; p.back = p.stuck = false; p.g.visible = true
  }
  function flyPins(dt, k, live) {
    for (const p of pins) {
      if (p.life <= 0) { p.g.visible = false; continue }
      p.life -= dt; const P = p.g.position
      if (p.stuck) { p.g.scale.setScalar(1.25 * min(1, p.life * 3)); continue }
      p.g.scale.setScalar(1.25)
      if (p.back) {
        V.set(root.position.x - P.x, lift + 2 - P.y, root.position.z - P.z); const d = V.length(); V.multiplyScalar(46 / d); p.v.lerp(V, 1 - exp(-9 * dt)); P.addScaledVector(p.v, dt)
        if (d < 3.4) { p.life = 0; p.g.visible = false; if (B.hurt(B.phase === 1 ? 2.6 : 1.8)) { fx.burst(P.x, P.y, P.z, 12, 15, C.gold); B.onClang?.(false) } }
      } else {
        p.v.y -= 18 * dt; P.addScaledVector(p.v, dt)
        const alt = k.height + (k.form === 'dragon' ? 5 : k.form === 'turtle' ? 1.8 : 4.6), d = hypot(P.x - k.pos.x, (P.y - alt) * .5, P.z - k.pos.z)
        if (live && k.refold < 0 && k.spin > .5 && d < 4.8) { p.back = true; p.life = 3; p.v.multiplyScalar(-1); fx.burst(P.x, P.y, P.z, 5, 9, C.gold); sound('ping') }
        else if (live && k.refold < 0 && d < 2.3) { p.life = 0; p.g.visible = false; B.onHit?.(P, 1) }
        else if (P.y < 1.2) { P.y = 1.7; p.stuck = true; p.life = 1.6; p.g.rotation.set((Math.random() - .5) * .5, 0, (Math.random() - .5) * .5); fx.burst(P.x, .3, P.z, 3, 5, C.white); continue }
      }
      p.g.quaternion.setFromUnitVectors(UP, V.copy(p.v).normalize())
    }
  }
  const room = (x, z, dx, dz) => { let d = 60; if (abs(dx) > .01) d = min(d, ((dx > 0 ? 35 : -35) - x) / dx); if (abs(dz) > .01) d = min(d, ((dz > 0 ? 17.5 : -20) - z) / dz); return max(0, d) }
  function walk(dt, x, z, v) {
    const dx = x - root.position.x, dz = z - root.position.z, d = hypot(dx, dz), go = min(d, v * dt)
    if (d > .5) { root.position.x = clamp(root.position.x + dx / d * go, -39, 39); root.position.z = clamp(root.position.z + dz / d * go, -23, 23); const was = sin(stride); stride += dt * v * .8; roll = sin(stride) * .2; if (was * sin(stride) < 0) { sound('step'); fx.puff(root.position.x + cos(yaw) * 3, root.position.z - sin(yaw) * 3, 3, 1.3); B.onShake?.(.14) } }
    else roll = damp(roll, 0, 8, dt)
    return d
  }

  B.update = (dt, k, live) => {
    if (!B.on) return
    const P = root.position, dx = k.pos.x - P.x, dz = k.pos.z - P.z, dist = hypot(dx, dz), face = atan2(dx, dz)
    B.t += dt; if (live) { B.time += dt; B.idle += dt }
    let turn = 4, wantPitch = 0, wantLift = null
    const s = B.state
    if (s === 'enter') {
      vy -= 70 * dt; lift += vy * dt; openTo = .5
      if (lift < BLADE * .93) { lift = BLADE * .93; if (vy < -5) { sound('slam'); B.onShake?.(.8); fx.puff(P.x, P.z, 18, 6); fx.shock(P.x, P.z, 13); fx.burst(P.x, 1, P.z, 30, 18) } vy = 0 }
      if (B.t > 1.5) { openTo = .3 + abs(sin(B.t * 9)) * .4; if (floorTick(.35)) sound('snip') }
      if (B.t > 2.7) go('stalk')
    } else if (s === 'stalk') {
      // Phase one closes in. Phase two backs off to throw.
      openTo = .34
      if (B.phase === 1) { const a = atan2(P.x - k.pos.x, P.z - k.pos.z), gx = clamp(k.pos.x + sin(a) * 22, -32, 32), gz = clamp(k.pos.z + cos(a) * 22, -18, 14); walk(dt, gx, gz, 9); if (B.t > 1.3) go(hops++ % 4 === 3 ? 'aim' : 'throw') }
      else { if (dist > 13) walk(dt, k.pos.x, k.pos.z, 8.5); if (B.t > (B.hp < 85 ? 1.0 : 1.5)) go('aim') }
    } else if (s === 'aim') {
      // Lie down along a dotted line, then cut it.
      const T = B.phase ? 1.0 : 1.15; wantPitch = -1.42; wantLift = 1.7; openTo = .62; turn = B.t < T * .62 ? 7 : 0
      dir.set(sin(yaw), 0, cos(yaw)); travelled = min(room(P.x, P.z, dir.x, dir.z), 54)
      const len = travelled + BLADE; line.visible = true; line.position.set(P.x + dir.x * len / 2, .1, P.z + dir.z * len / 2); line.rotation.y = yaw; line.scale.set(6.2, 1, len); line.material.uniforms.len.value = len; line.material.uniforms.k.value = min(1, B.t / (T * .6)); line.material.uniforms.t.value = B.t
      if (floorTick(.3)) sound('ticktock')
      if (B.t > T) { go('cut'); from.copy(P); B.struck = false; line.visible = false; sound('dash') }
    } else if (s === 'cut') {
      wantPitch = -1.45; wantLift = 1.5; turn = 0; openTo = .32 + .3 * sin(B.t * 34)
      const step = min(50 * dt, travelled - P.distanceTo(V.set(from.x, P.y, from.z))); P.x += dir.x * max(0, step); P.z += dir.z * max(0, step)
      if (floorTick(.09)) { sound('snip'); fx.burst(P.x + dir.x * 7, .5, P.z + dir.z * 7, 4, 10, C.cream) }
      city().damage(P.x + dir.x * 6, 1.4, P.z + dir.z * 6, 3, dir.x, dir.z, 9, 'cut')
      const rx = k.pos.x - P.x, rz = k.pos.z - P.z, al = rx * dir.x + rz * dir.z, side = abs(rx * dir.z - rz * dir.x)
      if (live && !B.struck && al > -2 && al < 11 && side < 3.7 && k.height < 2.6) { B.struck = true; if (k.spin > .5) { sound('clang'); fx.burst(k.pos.x, 2, k.pos.z, 14, 14, C.gold); B.onShake?.(.4) } else B.onHit?.(k.pos, 2) }
      if (step <= .01) {
        const m = slits[slit++ % slits.length], len = P.distanceTo(V.set(from.x, P.y, from.z)) + BLADE; m.visible = true; m.material.opacity = .85; m.position.set(from.x + dir.x * len / 2, .085, from.z + dir.z * len / 2); m.rotation.y = yaw; m.scale.set(.42, 1, len)
        go('stuck'); B.wedge = B.phase === 0 ? 3.4 : 2.6; sound('thud'); B.onShake?.(.4)
      }
    } else if (s === 'throw') {
      openTo = .5 + (tick % .55 < .15 ? .3 : 0); wantPitch = -.1; roll = damp(roll, 0, 8, dt)
      if (B.t > .45 && floorTick(.75)) { for (const off of shots % 3 === 2 ? [0, 5, -5, 10, -10] : [0, 4.5, -4.5]) throwPin(k, off); shots++; sound('snip'); openTo = .1 }
      if (B.t > 2.5) go('stalk')
    } else if (s === 'hover') {
      wantLift = 15; openTo = .3 + abs(sin(B.t * 7)) * .32; wantPitch = .12
      if (floorTick(.45)) sound('snip')
      if (dist > 9) { P.x = clamp(P.x + dx / dist * 6 * dt, -38, 38); P.z = clamp(P.z + dz / dist * 6 * dt, -22, 22) }
      roll = sin(B.t * 2.2) * .12
      if (B.t > 4.2) { go('mark'); aim.set(clamp(k.pos.x, -38, 38), 0, clamp(k.pos.z, -22, 22)) }
    } else if (s === 'mark') {
      wantLift = 19; openTo = .05; const T = 1.15
      if (B.t < T * .6) { aim.x = damp(aim.x, clamp(k.pos.x, -38, 38), 6, dt); aim.z = damp(aim.z, clamp(k.pos.z, -22, 22), 6, dt) }
      P.x = damp(P.x, aim.x, 9, dt); P.z = damp(P.z, aim.z, 9, dt); ring.visible = true; ring.position.set(aim.x, .11, aim.z); ring.scale.setScalar(5); ring.material.uniforms.k.value = min(1, B.t / T)
      if (floorTick(.25)) sound('ticktock')
      if (B.t > T) { go('dive'); vy = -20; sound('dash') }
    } else if (s === 'dive') {
      openTo = .03; turn = 0; vy -= 190 * dt; lift += vy * dt; if (live && k.height > 3 && dist < 4 && lift < 17 && !B.struck) { B.struck = true; B.onHit?.(k.pos, 2) }
      if (lift < BLADE - 1.2) {
        lift = BLADE - 1.2; vy = 0; ring.visible = false; sound('slam'); B.onShake?.(.7); fx.shock(P.x, P.z, 9); fx.puff(P.x, P.z, 14, 4); fx.burst(P.x, 1, P.z, 20, 15); city().damage(P.x, 1, P.z, 4, 0, 0, 9, 'cut')
        if (live && !B.struck && dist < 5) { if (k.spin > .5) sound('clang'); else B.onHit?.(k.pos, 2) }
        B.struck = false; go('stuck'); B.wedge = 2.0
      }
    } else if (s === 'stuck') {
      // Wedged in the page: tug, tug, free.
      turn = 0; wantPitch = B.phase === 2 ? sin(B.t * 13) * .07 : -1.2; wantLift = B.phase === 2 ? BLADE - 1.2 : 2.6; openTo = .12; roll = sin(B.t * 19) * .11
      if (B.t > B.wedge) { fx.puff(P.x, P.z, 6, 2); go(B.phase === 2 ? 'hover' : 'stalk') }
    } else if (s === 'stagger') {
      openTo = .8 + sin(B.t * 20) * .15; roll = sin(B.t * 15) * .3 * max(0, 1 - B.t / 2); yaw += dt * 9 * max(0, 1 - B.t / 1.4); turn = 0; if (B.phase === 2 && B.t > 1.4) wantLift = 15
      if (floorTick(.16)) fx.burst(P.x, lift, P.z, 3, 12, C.gold)
      if (B.t > 2.2) go(B.phase === 2 ? 'hover' : 'stalk')
    } else if (s === 'dead') {
      // The screw goes and the halves part.
      apart += dt; screw.position.y += dt * (18 - apart * 26); screw.position.z += dt * 5; slot.visible = false; if (screw.position.y < -lift) screw.visible = false
      vy -= 34 * dt; lift = max(1.1, lift + vy * dt); pitch = damp(pitch, -PI / 2, 3.4, dt); roll = damp(roll, 0, 6, dt)
      for (const h of halves) { h.h.position.x = damp(h.h.position.x, h.s * 5.5, 2.4, dt); h.h.rotation.z = damp(h.h.rotation.z, h.s * 1.25, 2.6, dt) }
      if (lift <= 1.1 && vy < -6) { vy = 0; sound('slam'); B.onShake?.(.9); fx.puff(P.x, P.z, 8, 9); fx.shock(P.x, P.z, 18) }
      if (apart < 2.6 && floorTick(.07)) fx.burst(P.x + (Math.random() - .5) * 26, 9 + Math.random() * 9, P.z + (Math.random() - .5) * 18, 9, 9)
    }
    if (B.state !== 'cut') for (const m of slits) if (m.visible && (m.material.opacity -= dt * .09) <= 0) m.visible = false
    if (turn && live) yaw = wrap(yaw + wrap(face - yaw) * (1 - exp(-turn * dt)))
    if (s !== 'dead') {
      pitch = damp(pitch, wantPitch, s === 'aim' ? 6 : 9, dt); open = damp(open, openTo, 22, dt)
      if (s !== 'enter' && s !== 'dive' && s !== 'wait') lift = damp(lift, wantLift ?? BLADE * cos(open) * .99 + abs(sin(stride)) * .5, 7, dt)
      for (const h of halves) h.h.rotation.z = h.s * open
    }
    flash = max(0, flash - dt * 5); B.heat = max(0, B.heat - dt * .22)
    steel.emissiveIntensity = B.heat * 1.7 + flash * .5; grip.emissiveIntensity = B.heat * .5 + flash * .35
    P.y = lift; root.rotation.set(pitch, yaw, roll)
    const dizzy = s === 'stuck' || s === 'stagger' || s === 'dead', look = clamp(wrap(face - yaw), -1, 1)
    for (const h of halves) {
      const ex = dizzy ? cos(B.time * 11 + h.s) * .5 : look * .55, ey = dizzy ? sin(B.time * 11 + h.s) * .7 : -.55
      h.pupil.position.set(h.cx + ex, h.cy + ey, .2); h.glint.position.set(h.cx + ex + .2, h.cy + ey + .25, .24); h.brow.position.y = h.cy + (dizzy ? 1.25 : .55)
    }
    flyPins(dt, k, live && s !== 'dead')
  }
  function floorTick(every) { const was = Math.floor(tick / every); tick += lastDt; return Math.floor(tick / every) > was }
  let lastDt = .016
  const step = B.update; B.update = (dt, k, live) => { lastDt = dt; step(dt, k, live) }
  B.parts = [line, ring, ...slits, ...pins.map(p => p.g), root]
  return B
}
