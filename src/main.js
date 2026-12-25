import * as THREE from 'three'
import { initPaper, clock, soaked, night, C } from './paper.js'
import { makeCity } from './city.js'
import { PLANS } from './plans.js'
import { makeBoss } from './boss.js'
import { makeNight } from './harbour.js'
import { makeWorld } from './world.js'
import { makeKaiju } from './kaiju.js'
import { makeFx, makeFolk, makeArmy } from './fx.js'
import { makeRain } from './rain.js'
import { makePost } from './post.js'
import { makeAudio } from './audio.js'

const $ = id => document.getElementById(id)
const { sin, cos, PI, min, max, hypot, exp, abs } = Math
const damp = (a, b, r, dt) => a + (b - a) * (1 - exp(-r * dt))
const ease = x => { x = min(1, max(0, x)); return x * x * x * (x * (6 * x - 15) + 10) }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = { get: k => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } }

async function boot() {
  const canvas = $('view')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  // Printed signs are drawn to canvas, so the display face must be ready first.
  await Promise.race([document.fonts.load('60px "Dela Gothic One"', 'PAPER KAIJU'), new Promise(r => setTimeout(r, 3500))]).catch(() => {})
  initPaper()
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 6, 420)
  const cities = PLANS.map(p => makeCity(scene, p)), world = makeWorld(scene, renderer, cities), dark = makeNight(scene), kaiju = makeKaiju(scene)
  let page = 0, plan = PLANS[0], city = cities[0]; for (const c of cities.slice(1)) c.mesh.visible = false
  const fx = makeFx(scene, camera), folk = makeFolk(scene), army = makeArmy(scene, fx), rain = makeRain(scene, cities[0]), post = makePost(renderer, camera), audio = makeAudio(), boss = makeBoss(scene, fx, () => city)

  // ---- picture quality: a pixel budget that follows the frame rate ----
  const budgets = [2560 * 1440, 1920 * 1080, 1600 * 900, 1280 * 720, 960 * 540, 720 * 405]
  let tier = matchMedia('(pointer: coarse)').matches ? 3 : 1, slow = 0, good = 0, winT = 0, winN = 0, patience = 7
  function resize() {
    const w = innerWidth, h = innerHeight, ratio = min(devicePixelRatio || 1, 2, Math.sqrt(budgets[tier] / (w * h)))
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false)
    post.resize(Math.round(w * ratio), Math.round(h * ratio), ratio, tier < 4 ? 4 : 0)
    camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  function pace(dt) {
    winT += dt; winN++
    if (winT < 1) return
    const ms = winT / winN * 1000; winT = winN = 0
    slow = ms > 21 ? slow + 1 : 0; good = ms < 17.6 ? good + 1 : 0
    if ((slow >= 2 || ms > 34) && tier < budgets.length - 1) { tier++; slow = good = 0; patience = min(40, patience * 2); resize() }
    else if (good >= patience && tier > 0) { tier--; good = 0; resize() }
  }

  // ---- input ----
  const keys = new Set(), touch = { x: 0, z: 0, act: false }, wish = { x: 0, z: 0 }
  let act = false, actEdge = false, foldEdge = '', padA = false, padB = false, padX = false, padStart = false
  const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
  addEventListener('keydown', e => {
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return
    if (MOVE[e.code] || e.code === 'Space') e.preventDefault()
    if (e.repeat) return
    keys.add(e.code)
    if (e.code === 'Space') actEdge = true
    if (e.code === 'KeyE') foldEdge = 'dragon'
    if (e.code === 'KeyQ') foldEdge = 'turtle'
    if (e.code === 'KeyM') setMute(!audio.muted)
    if (e.code === 'Escape' || e.code === 'KeyP') pause(state !== 'paused')
    if (e.code === 'Enter' && (state === 'title' || (state === 'over' && !$('over').hidden))) go()
  })
  addEventListener('keyup', e => keys.delete(e.code))
  addEventListener('blur', () => { keys.clear(); mouse = false; if (state === 'play') pause(true) })
  let mouse = false
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { mouse = actEdge = true; canvas.focus() } else stickStart(e) })
  addEventListener('pointerup', e => { mouse = false; if (e.pointerId === stick) { stick = null; touch.x = touch.z = 0; $('stick').hidden = true } })
  addEventListener('pointercancel', e => { if (e.pointerId === stick) { stick = null; touch.x = touch.z = 0; $('stick').hidden = true } })
  let stick = null, sx = 0, sy = 0
  function stickStart(e) { if (stick !== null || state !== 'play') return; stick = e.pointerId; sx = e.clientX; sy = e.clientY; const s = $('stick'); s.hidden = false; s.style.left = sx + 'px'; s.style.top = sy + 'px'; $('knob').style.transform = '' }
  addEventListener('pointermove', e => { if (e.pointerId !== stick) return; let x = (e.clientX - sx) / 52, y = (e.clientY - sy) / 52; const l = max(1, hypot(x, y)); touch.x = x / l; touch.z = y / l; $('knob').style.transform = `translate(${touch.x * 40}px,${touch.z * 40}px)` })
  const hold = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); down() }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, () => up?.()) }
  hold('act', () => { touch.act = actEdge = true }, () => { touch.act = false }); hold('fold', () => { foldEdge = 'dragon' }); hold('fold2', () => { foldEdge = 'turtle' })
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch') })
  function poll() {
    let x = touch.x, z = touch.z
    for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1] }
    act = keys.has('Space') || mouse || touch.act
    const p = navigator.getGamepads?.()?.[0] ?? null
    if (p) {
      const a = p.axes[0], b = p.axes[1]; if (hypot(a, b) > .2) { x += a; z += b }
      const A = p.buttons[0]?.pressed || p.buttons[7]?.pressed, B = p.buttons[3]?.pressed, X = p.buttons[2]?.pressed, S = p.buttons[9]?.pressed
      if (A && !padA) { actEdge = true; if (state === 'title' || (state === 'over' && !$('over').hidden)) go() } if (B && !padB) foldEdge = 'dragon'; if (X && !padX) foldEdge = 'turtle'; if (S && !padStart) pause(state !== 'paused'); act ||= A; padA = A; padB = B; padX = X; padStart = S
    }
    const l = max(1, hypot(x, z)), c = cos(az), s = sin(az)
    wish.x = (x * c + z * s) / l; wish.z = (-x * s + z * c) / l
  }

  // ---- game ----
  const HP = 8
  let state = 'title', t = 0, left = 100, hp = HP, ink = 0, trauma = 0, freeze = 0, az = 0, inkFull = false, tornNow = 0, chain = 0, chainT = 0, spotted = false, returned = false, whirlT = 0,  tip = '', tipT = 0, shock = -1, heavy = false, wading = false, dry = 0, lastTick = 0, score = 0, dominoes = 0, ended = 0
  const shockAt = new THREE.Vector3(), tmp = new THREE.Vector3(), colour = new THREE.Color(), focus = new THREE.Vector3(24, 0, 0), eye = new THREE.Vector3(), look = new THREE.Vector3(24, 0, 0)
  const shake = k => { trauma = min(1, trauma + (calm ? k * .15 : k)) }
  function say(text, s = 3.5) { tip = text; tipT = s; $('tip').textContent = text; $('tip').classList.add('on') }

  const bestKey = n => 'paper-kaiju-best' + (n ? '-' + (n + 1) : ''), bestOf = n => +(store.get(bestKey(n)) || 0), unlocked = n => +(store.get('paper-kaiju-page') || 0) >= n || bestOf(n - 1) >= 50
  for (const city of cities) {
  city.onFree = (i, why) => {
    tornNow++; score++
    if (kaiju.form === 'rex' && kaiju.refold < 0) ink = min(1, ink + .0026)
    if (Math.random() < .3) { city.at(i, tmp); fx.burst(tmp.x, tmp.y, tmp.z, 1, 7, city.colourOf(i, colour)) }
  }
  city.onTopple = b => { if (b.kind === 'tree' || b.counted) return; b.counted = true; chain++; chainT = 3.2; audio.topple(); if (chain > 1) { dominoes = max(dominoes, chain); $('chain').textContent = chain + ' in a row'; $('chain').classList.remove('on'); void $('chain').offsetWidth; $('chain').classList.add('on') } }
  city.onCrash = (x, z, h, dx, dz, n) => { shake(.16 + h * .022); fx.puff(x, z, 9, 2 + h * .28); fx.burst(x, 1, z, 10, 12); audio.crash(n); army.crush(x, z, 3.5) }
  }
  kaiju.onStep = (p, run) => {
    audio.step(run); shake(.05 + run * .06); fx.puff(p.x, p.z, 3, 1.1, .2); city.kick(p.x, p.z, 1.9, 4)
    if (army.crush(p.x, p.z, 3)) { ink = min(1, ink + .06) }
  }
  kaiju.onLand = soft => {
    const p = kaiju.pos
    audio.slam(); shake(soft ? .3 : .62); fx.puff(p.x, p.z, 16, soft ? 3 : 5); fx.shock(p.x, p.z, soft ? 6 : 13); fx.burst(p.x, .5, p.z, 26, 17); city.kick(p.x, p.z, 7, 9)
    army.crush(p.x, p.z, soft ? 4 : 8); shock = 0; shockAt.copy(p); shockAt.y = soft ? 6 : 11.5
    if (!soft) freeze = .05
    if (!soft) boss.slam(p.x + kaiju.aim.x * 2, p.z + kaiju.aim.z * 2)
  }
  kaiju.onBounce = () => { audio.thud(); shake(.3); fx.puff(kaiju.pos.x, kaiju.pos.z, 6, 2) }
  army.onBounce = p => { audio.ping(); shake(.12); fx.burst(p.x, p.y, p.z, 6, 10, C.gold); if (!returned && state === 'play') { returned = true; say('Shots bounce straight back while you spin.', 2.5) } }
  kaiju.onFold = () => { audio.fold(); shake(.15) }
  boss.onHit = (p, n) => wound(p, n); boss.onShake = shake; boss.onSound = n => audio[n]?.(); boss.onClang = big => { audio.clang(); shake(big ? .55 : .25); if (big) freeze = .07; ink = min(1, ink + (big ? .16 : .03)) }
  const HINTS = [() => 'It gets stuck after every cut. Leap on it then.', () => (touching() ? 'Tap Turtle' : 'Press Q for the turtle') + ', then spin to knock the pins back.', () => (touching() ? 'Tap Dragon' : 'Press E for the dragon') + ' and melt it while it hovers.']
  boss.onPhase = n => { ink = 1; inkFull = kaiju.form === 'rex'; shake(.6); audio.clang(); audio.bell(true); say(HINTS[n](), 6) }
  boss.onDown = () => { audio.clang(); audio.bell(true); shake(.9); freeze = .12; finish(true) }
  army.onHit = p => wound(p, 1)
  let safe = 0
  function wound(p, n) { if (state !== 'play' || kaiju.hurt > .1 || (plan.boss && boss.time < safe)) return; safe = boss.time + 1.3; const was = hp; hp = max(0, hp - n); kaiju.hurt = 1; kaiju.limp = 1 - hp / HP; audio.hit(); shake(.3); fx.burst(p.x, p.y, p.z, 12, 11, C.red); fx.burst(p.x, p.y, p.z, 5, 9, C.white); if (was > 3 && hp <= 3) say('You are getting crumpled. Refold to smooth out.'); if (hp <= 0) finish(false) }
  army.onFire = () => audio.shot()
  army.onCrush = (x, z) => { fx.puff(x, z, 8, 2); fx.burst(x, 1, z, 14, 11, C.blue); audio.crash(10); score += 15 }
  const touching = () => document.body.classList.contains('touch')
  rain.onPhase = (phase, n) => {
    if (phase === 'warn') { audio.cloud(); say(n ? 'More rain, and the wind has turned.' : 'Rain is coming. Shelter on the dotted patches beside tall buildings.', n ? 3 : 6) }
    if (phase === 'dry' && state === 'play') say('The rain has stopped. Fire will catch again.', 2.5)
  }
  // Wet paper is slow. Soaked paper cannot leap or hold a fold.
  function soak(dt) {
    const k = kaiju, dragon = k.form === 'dragon'
    dry = rain.cover(k.pos.x, k.pos.z, dragon ? k.height : 0)
    const falling = rain.amount * (1 - dry), sea = k.grounded && plan.wet(k.pos.x, k.pos.z), wade = k.form === 'rex' && sea, waxed = k.form === 'turtle', warm = city.burning > 0 && city.warm(k.pos.x, k.pos.z, 9)
    k.wet = min(1, max(0, k.wet + dt * (waxed ? -.5 : wade ? .13 + falling * .06 : falling * (dragon ? .2 : .15) - (1 - falling) * .24 - (warm ? .3 : 0))))
    k.swim = waxed && sea; wading = wade; if (sea && k.speed > 2) { audio.splash(); if (Math.random() < dt * 14) fx.burst(k.pos.x, .4, k.pos.z, 2, 7, Math.random() < .5 ? C.sky : C.white) }
    if (k.wet >= 1 && !heavy && k.refold < 0) {
      heavy = true; audio.squelch(); shake(.2)
      if (dragon) { ink = 0; inkFull = false; k.startRefold('rex'); say('Too wet to fly. Dry off behind a building or beside a fire.', 5) }
      else say('Soaked! You cannot leap or refold until you dry off.', 5)
    } else if (heavy && k.wet < .5) { heavy = false; audio.ready(); say('Dry enough to fold again.', 2) }
  }
  folk.onSquash = (x, z) => { fx.burst(x, .5, z, 4, 5, C.white); audio.tear(2) }

  function setMute(v) { audio.mute(v); store.set('paper-kaiju-mute', v ? '1' : ''); $('mute').textContent = v ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', v) }
  function setPage(n) {
    page = n; plan = PLANS[n]; city = cities[n]; cities.forEach((c, i) => { c.mesh.visible = i === n })
    world.spread(n); dark.reset(n === 1); boss.reset(!!plan.boss); safe = 0; $('ruinname').textContent = plan.label
  }
  function open(n = page) {
    audio.start(); audio.page(); turned = false; setPage(n); night.value = plan.night
    begin(); t = 0
  }
  // The leaf lifts from the right, wreckage and all, and the next page is under it.
  function turnPage() {
    audio.start(); state = 'turning'; t = 0; $('over').hidden = true; to = page + 1; store.set('paper-kaiju-page', Math.max(to, +(store.get('paper-kaiju-page') || 0)))
    world.lift(page, to); fx.clear(); army.reset(); kaiju.vy = 0; from = kaiju.pos.y = kaiju.height; audio.roar(true); canvas.focus()
  }
  let to = 1, from = 0, turned = false, paged = false
  function turning(dt) {
    t += dt
    const up = max(0, t - .1); kaiju.root.position.y = from + up * up * 130; if (up > .8) kaiju.root.visible = false
    folk.update(dt, { pos: { x: 0, z: 200 }, grounded: false }, 0, max(0, 1 - t * 2))
    rain.update(dt * 5, false)
    const k = ease((t - .5) / 1.9); if (t > .5 && !paged) { paged = true; audio.page() }
    world.bend(k); city.turn(world.at, ease(t / .9)); night.value = damp(night.value, PLANS[to].night, 2.2, dt)
    if (k >= 1) { paged = false; setPage(to); turned = true; begin(); t = 1.45; city.pose(-1, 0); shake(.25); fx.puff(-24, 0, 14, 9, .4) }
  }
  function begin() {
    state = 'opening'; $('title').hidden = $('over').hidden = true
    city.reset(); folk.reset(plan); army.reset(plan); rain.reset(city); spotted = false; dark.caught = 0; heavy = false; dry = 0; fx.clear(); kaiju.reset(); kaiju.root.visible = false
    left = plan.time; hp = HP; city.dark = false; ink = 0; inkFull = false; score = 0; chain = dominoes = 0; shock = -1; trauma = 0; popped = 0; dropped = false; canvas.focus()
  }
  function pause(v) {
    if (v && state === 'play') { state = 'paused'; $('pause').hidden = false; audio.hold(true); $('resume').focus() }
    else if (!v && state === 'paused') { state = 'play'; $('pause').hidden = true; audio.hold(false); last = 0; canvas.focus() }
  }
  function finishBoss(won) {
    state = 'over'; ended = 0; audio.band(false); $('hud').hidden = true; $('tip').classList.remove('on'); $('chain').classList.remove('on')
    const took = Math.round(boss.time), old = bestOf(2), isBest = won && (!old || took < old), clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (isBest) store.set(bestKey(2), took)
    $('rank').textContent = won ? 'Paper beats scissors' : hp <= 0 ? 'Cut to ribbons' : 'Bedtime'
    $('result').textContent = won ? `You took the Scissors apart in ${clock(took)}, with ${hp} of ${HP} folds left.` : `The Scissors had ${Math.ceil(boss.hp)}% left. ${HINTS[boss.phase]()}`
    $('stats').textContent = isBest ? 'That is your fastest win yet.' : old ? `Your fastest win: ${clock(old)}.` : ''
    $('turn').hidden = true; $('back').hidden = false; $('again').className = 'go'
    audio.bell(won); setTimeout(() => { if (state === 'over') { $('over').hidden = false; $('again').focus() } }, won ? 3400 : 1500)
  }
  function finish(won) {
    if (plan.boss) return finishBoss(won && hp > 0 && boss.hp <= 0)
    state = 'over'; ended = 0; audio.band(false); $('hud').hidden = true; $('chain').classList.remove('on'); $('tip').classList.remove('on')
    const pct = Math.round(city.ruin * 100), crumpled = hp <= 0
    const rank = pct >= 90 ? (page ? 'Harbour folded flat' : 'City folded flat') : pct >= 70 ? 'Proper menace' : pct >= 45 ? 'Neighbourhood nuisance' : pct >= 20 ? 'Loose page' : 'Bookmark'
    $('rank').textContent = crumpled ? 'Crumpled!' : rank
    $('result').textContent = crumpled ? `The paper army balled you up with ${pct}% of the ${plan.noun} torn down.` : pct >= 90 ? `You tore down ${pct}% of the ${plan.noun} with ${Math.ceil(left)} seconds to spare.` : `Bedtime. You tore down ${pct}% of the ${plan.noun}.`
    const isBest = pct > bestOf(page), best = max(pct, bestOf(page)); if (isBest) store.set(bestKey(page), pct)
    const next = page < 2 && (unlocked(page + 1) || pct >= 50); $('turn').textContent = page ? 'Turn to the last page' : 'Turn the page'; $('turn').hidden = !next; $('back').hidden = page === 0; $('again').className = next ? 'plain' : 'go'
    if (page < 2 && !next) $('result').textContent += ' Reach 50% to turn the page.'
    $('stats').textContent = (dominoes > 1 ? `Longest domino run: ${dominoes} buildings. ` : '') + (isBest ? 'That is your best page yet.' : `Your best page: ${best}%.`)
    audio.bell(!crumpled && pct >= 45); setTimeout(() => { if (state === 'over') { $('over').hidden = false; (next ? $('turn') : $('again')).focus() } }, 1500)
  }
  $('start').onclick = () => open(0); $('second').onclick = () => open(1); $('third').onclick = () => open(2); $('again').onclick = () => open(); $('back').onclick = () => open(0); $('turn').onclick = turnPage; $('resume').onclick = () => pause(false); $('restart').onclick = () => { $('pause').hidden = true; audio.hold(false); open() }; $('second').hidden = !unlocked(1); $('third').hidden = !unlocked(2)
  $('mute').onclick = () => setMute(!audio.muted); $('stop').onclick = () => pause(true)

  const go = () => state === 'over' && !$('turn').hidden ? turnPage() : open()
  let popped = 0, dropped = false
  function opening(dt) {
    t += dt
    const k = turned ? 1 : ease(t / 1.7); world.left.rotation.z = -PI * .982 * (1 - k)
    city.pose(t - 1.45, world.left.rotation.z)
    const up = city.buildings.filter(b => t - 1.45 > b.delay + .1).length
    if (up > popped) { popped = up; audio.pop() }
    folk.update(dt, { pos: { x: 0, z: 200 }, grounded: false }, 0, min(1, max(0, t - 2.7) * 3))
    if (t > 3.1 && !dropped) { dropped = true; kaiju.reset(); kaiju.pos.set(0, 0, 22.5); kaiju.reset(); kaiju.height = 34; kaiju.vy = -20; kaiju.root.visible = true }
    if (dropped) kaiju.update(dt, { x: 0, z: 0 })
    if (t > 4.6) {
      city.pose(99, 0); state = 'play'; $('hud').hidden = false; audio.band(true, page); kaiju.roar(); audio.roar(true); shake(.3)
      if (page === 2) { boss.enter(); say('The maker wants the page back. Stay off the dotted line!', 5) }
      else if (page) say('Dodge the lighthouse beam or knock the tower down. Wading makes you soggy.', 6)
      else say(document.body.classList.contains('touch') ? 'Drag to walk through the city. Tap Leap to flatten a block.' : 'Walk through the city. Press Space or click to leap and flatten a block.', 6)
    }
  }

  const fireDir = new THREE.Vector3(), rayP = new THREE.Vector3()
  function play(dt) {
    poll()
    left -= dt; chainT -= dt; if (chainT < 0) chain = 0
    const k = kaiju, dragon = k.form === 'dragon'
    soak(dt)
    const turtle = k.form === 'turtle', rex = k.form === 'rex'
    if (actEdge) { if (k.form === 'rex') heavy ? say('Too soggy to leap. Get dry first.', 2) : k.startSlam(); actEdge = false }
    if (foldEdge) { const shape = foldEdge; foldEdge = ''; if (rex && heavy) say('Wet paper will not hold a fold. Get dry first.', 2.5); else if (!rex && shape !== k.form && k.refold < 0 && ink > .2) { k.startRefold(shape); say(shape === 'turtle' ? 'Turtle!' : 'Dragon!', 1.5) } else if (rex && inkFull && k.refold < 0) { k.startRefold(shape); hp = HP; k.limp = 0; say(plan.boss ? (touching() ? 'Hold ' + (shape === 'turtle' ? 'Spin' : 'Fire') : 'Hold Space or the mouse button') + (shape === 'turtle' ? ' to spin. Pins bounce back at the Scissors.' : ' to breathe fire. Face the Scissors to heat the steel.') : shape === 'turtle' ? (touching() ? 'Hold Spin to bowl through buildings.' : 'Hold Space or the mouse button to spin through buildings.') + ' Water cannot hurt you.' : touching() ? 'Hold Fire to burn everything.' : 'Hold Space or the mouse button to breathe fire.', 4.5) } else if (rex && !heavy && !inkFull) say(plan.boss ? 'The Refold bar fills as you fight.' : 'Tear down more of the city before you can refold.', 2) }
    if (!rex && k.refold < 0) { ink -= dt / 13; if (ink <= 0) { ink = 0; inkFull = false; k.startRefold('rex') } }
    if (rex && ink >= 1 && !inkFull) { inkFull = true; audio.ready(); say(touching() ? 'Ready to refold. Tap Dragon or Turtle.' : 'Ready to refold. Press E for the dragon or Q for the turtle.', 5) }
    if (turtle && k.refold < 0) { if (act && !k.whirl) audio.whirl(); k.whirl = act }
    const was = k.refold; k.update(dt, wish)
    if (was >= 0 && k.refold < 0) { audio.roar(k.form === 'rex'); shake(.25); fx.burst(k.pos.x, k.height + 5, k.pos.z, 30, 14, C.red) }

    // the lighthouse calls in the guns
    dark.update(dt, city, k, true); army.alert = dark.caught
    if (dark.caught > .5 && !spotted) { spotted = true; audio.alarm(); say('Spotted! The guns fire faster while the light is on you.', 2.5) } else if (dark.caught === 0) spotted = false
    if (city.lighthouse?.flat && !city.dark) { city.dark = true; say('Lights out! The guns have lost you.', 3); audio.bell(true) }
    if (plan.boss) {
      if (rex) ink = min(1, ink + dt * .065)
      if (k.form !== 'dragon' && k.refold < 0 && (k.spin > .5 || Math.hypot(k.vel.x, k.vel.z) > 4) && boss.grind(k.pos.x, k.pos.z, dt, k.spin > .5) && k.spin > .5 && Math.random() < dt * 9) { audio.ping(); fx.burst(k.pos.x + k.aim.x * 3, 2, k.pos.z + k.aim.z * 3, 4, 12, C.gold) }
      if (boss.idle > 13) { boss.idle = 0; say(HINTS[boss.phase](), 4) }
    }
    // walking into things tears them
    if (k.form === 'rex' && k.refold < 0) {
      const claw = heavy ? 2.1 : 3, lead = 1.3, x = k.pos.x + k.aim.x * lead, z = k.pos.z + k.aim.z * lead
      let hit = city.damage(x, 1.8 + k.height, z, claw, k.aim.x, k.aim.z, 3 + k.speed * .55, 'walk') + city.damage(x, 6.8 + k.height, z, claw, k.aim.x, k.aim.z, 3 + k.speed * .55, 'walk')
      k.slow = damp(k.slow, hit ? .5 : 1, hit ? 30 : 3.2, dt)
      if (hit) { audio.tear(hit); shake(min(.2, hit * .012)) }
    } else if (turtle && k.refold < 0) {
      const f = k.spin > .5, hit = city.damage(k.pos.x + k.aim.x, 1.4, k.pos.z + k.aim.z, f ? 3.7 : 2.9, k.aim.x, k.aim.z, f ? 11 : 5, 'walk', -1, 1, f ? 1 : .75)
      k.slow = damp(k.slow, hit ? (f ? .62 : .5) : 1, hit ? 26 : 3.4, dt)
      if (hit) { audio.tear(hit); shake(min(.25, hit * .014)) }
      if (f) {
        army.crush(k.pos.x, k.pos.z, 4); city.kick(k.pos.x, k.pos.z, 3.4, 10); whirlT -= dt
        if (whirlT < 0) { whirlT = .07; if (k.swim) fx.burst(k.pos.x, .4, k.pos.z, 4, 11, Math.random() < .5 ? C.sky : C.white); else fx.puff(k.pos.x - k.aim.x * 2.5, k.pos.z - k.aim.z * 2.5, 2, 1.5, .3) }
      } else army.crush(k.pos.x, k.pos.z, 2.8)
    } else k.slow = 1
    // the leap's ripple knocks out ground floors
    if (shock >= 0) {
      const r0 = shock * shockAt.y; shock += dt / .32; const r1 = min(1, shock) * shockAt.y
      const n = city.damage(shockAt.x, .9, shockAt.z, r1, 0, 0, 8, 'shock', -1, r0 < 3 ? 1 : .34, 1.1); if (n) audio.tear(n)
      if (shock >= 1) shock = -1
    }
    // dragon fire
    k.fire = damp(k.fire, k.form === 'dragon' && k.refold < 0 && act ? 1 : 0, 10, dt)
    if (k.fire > .4) {
      const heat = 1 - rain.amount * .45
      fireDir.set(k.aim.x, -.5, k.aim.z).normalize(); fx.breathe(k.mouth, fireDir, 5)
      for (const d of [3, 7, 11, 15]) { rayP.copy(k.mouth).addScaledVector(fireDir, d); if (rayP.y > -.5) city.ignite(rayP.x, max(.8, rayP.y), rayP.z, (1.5 + d * .16) * heat, dt * 9 * heat) }
      rayP.copy(k.mouth).addScaledVector(fireDir, 13); army.crush(rayP.x, rayP.z, 3.6); shake(.012); boss.burn(k.mouth, k.aim, dt)
    }
    if (tornNow) { audio.tear(tornNow); tornNow = 0 }
    const s = Math.ceil(left); if (s <= 10 && s !== lastTick) { lastTick = s; audio.ticktock() }
    if (!plan.boss && city.ruin >= .9) finish(true); else if (left <= 0) { left = 0; finish(true) }
  }

  // ---- camera ----
  function shoot(dt, real) {
    const tall = camera.aspect < 1, wide = max(1, .95 / camera.aspect)
    let dist, pitch, a = 0, rate = 5
    if (state === 'title') { const w = performance.now() * .0002; focus.set(camera.aspect > 1.15 ? 24.5 - 15 * min(1, camera.aspect - 1.1) : 24.5, 0, tall ? 23 : 1); dist = max(158, 112 / camera.aspect); pitch = 1.02; a = calm ? -.1 : sin(w) * .05 - .1 }
    else if (state === 'turning' || (state === 'opening' && turned)) { focus.set(0, 5, 3); dist = 104 * wide; pitch = .54; rate = 2.4 }
    else if (state === 'opening') { const k = ease((t - .2) / 3); focus.set(24.5 * (1 - k), 2 * k, 6 * k); dist = max(158, 112 / camera.aspect) * (1 - k) + 96 * wide * k; pitch = 1.02 - .52 * k; a = -.12 * k; rate = 7 }
    else {
      const dragon = kaiju.form === 'dragon', f = kaiju.refold >= 0
      const low = kaiju.form === 'turtle' ? 2 : 0
      focus.set(min(33, max(-33, kaiju.pos.x * .93 + kaiju.vel.x * .32)), 5 - low + kaiju.height * .45, min(20, max(-16, kaiju.pos.z - 2.5 + kaiju.vel.z * .22)))
      dist = (dragon ? 66 : 54) * (f ? .74 : 1) * (tall ? 1.35 : 1); pitch = f ? .38 : .56 + (dragon ? .04 : 0); a = -kaiju.pos.x * .0052; rate = 4.2
      if (plan.boss && state === 'play') { const g = boss.pos, w = boss.state === 'wait' ? 0 : .36, sep = Math.hypot(g.x - kaiju.pos.x, g.z - kaiju.pos.z) * w * 2.4; focus.x += (g.x - focus.x) * w; focus.z += (g.z - focus.z) * w; focus.y += 1.5; dist = max(dist, 58 + sep * .8) * (tall ? 1.12 : 1); a = -focus.x * .004; rate = 3.4; pitch += .05 }
      if (state === 'over') { ended += real; plan.boss ? focus.set(boss.pos.x * .8, 3, boss.pos.z * .8) : focus.set(kaiju.pos.x * .5, 3, kaiju.pos.z * .4); dist = (plan.boss ? 60 : 88) * wide; pitch = plan.boss ? .72 : .5; a = ended * .06; rate = 1.6; if (plan.boss) a += kaiju.pos.x > boss.pos.x ? -.45 : .45 }
    }
    const snap = dt > 0 && shoot.fresh; shoot.fresh = false
    const r = snap ? 99 : rate
    look.x = damp(look.x, focus.x, r, real); look.y = damp(look.y, focus.y, r * .7, real); look.z = damp(look.z, focus.z, r, real)
    shoot.d = damp(shoot.d ?? dist, dist, snap ? 99 : 2.6, real); shoot.p = damp(shoot.p ?? pitch, pitch, snap ? 99 : 2.6, real); az = damp(az, a, snap ? 99 : 2.4, real)
    trauma = max(0, trauma - real * 1.7)
    const q = trauma * trauma, w = performance.now() * .001
    eye.set(look.x + sin(az) * cos(shoot.p) * shoot.d, look.y + sin(shoot.p) * shoot.d, look.z + cos(az) * cos(shoot.p) * shoot.d)
    camera.position.set(eye.x + sin(w * 61) * q * 1.3, eye.y + sin(w * 73 + 1) * q * 1.3, eye.z)
    camera.lookAt(look.x + sin(w * 57 + 2) * q * .7, look.y + sin(w * 67) * q * .7, look.z); camera.rotateZ(sin(w * 49) * q * .025)
    post.u.focus.value = shoot.d; post.u.range.value = state === 'title' ? 60 : 13 + (shoot.d - 40) * .42; post.u.strength.value = state === 'title' ? .5 : 1
  }
  shoot.fresh = true

  const hud = {}
  const put = (id, k, v) => { if (hud[id + k] !== v) { hud[id + k] = v; k === 'text' ? $(id).textContent = v : $(id).style.setProperty(k, v) } }
  function drawHud() {
    put('pct', 'text', (plan.boss ? Math.ceil(boss.hp) : Math.round(city.ruin * 100)) + '%'); put('ruin', '--v', (plan.boss ? boss.hp / 100 : min(1, city.ruin / .9)).toFixed(3))
    const s = max(0, Math.ceil(left)); put('time', 'text', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')); $('time').classList.toggle('late', s <= 10)
    put('ink', '--v', ink.toFixed(3)); $('ink').classList.toggle('full', inkFull && kaiju.form === 'rex')
    if (hud.hp !== hp) { hud.hp = hp; $('hp').innerHTML = Array.from({ length: HP }, (_, i) => `<i class="${i < hp ? '' : 'gone'}"></i>`).join(''); $('hp').setAttribute('aria-label', `${hp} of ${HP} folds left`) }
    const wetNow = kaiju.wet > .02 || rain.phase !== 'dry'; $('wetbox').hidden = !wetNow
    if (wetNow) { put('wet', '--v', kaiju.wet.toFixed(3)); put('wetlabel', 'text', heavy ? 'Soaked' : wading ? 'Wading' : kaiju.form === 'turtle' ? 'Waxed paper' : rain.phase === 'rain' ? (dry >= .6 ? 'Sheltered' : 'Getting soggy') : rain.phase === 'warn' ? 'Rain in ' + Math.ceil(rain.next) : 'Drying out'); $('wetbox').classList.toggle('heavy', heavy) }
    put('act', 'text', kaiju.form === 'dragon' ? 'Fire' : kaiju.form === 'turtle' ? 'Spin' : 'Leap')
    put('inklabel', 'text', kaiju.form === 'dragon' ? 'Dragon' : kaiju.form === 'turtle' ? 'Turtle' : inkFull ? (touching() ? 'Ready to refold' : 'E dragon, Q turtle') : 'Refold'); const swap = kaiju.form !== 'rex' && ink > .2 && kaiju.refold < 0, ready = inkFull && kaiju.form === 'rex' && !heavy; $('fold').disabled = !(ready || (swap && kaiju.form === 'turtle')); $('fold2').disabled = !(ready || (swap && kaiju.form === 'dragon'))
  }

  let last = 0
  function advance(real) {
    let dt = real
    if (freeze > 0) { freeze -= real; dt *= .08 }
    if (kaiju.refold >= 0) dt *= .8
    if (state === 'over') dt *= .55
    clock.value += dt
    if (state === 'opening') opening(dt)
    else if (state === 'turning') turning(dt)
    else if (state === 'play') play(dt)
    else if (state === 'over') { kaiju.fire = 0; const g = boss.pos, bx = kaiju.pos.x - g.x, bz = kaiju.pos.z - g.z - 6, bd = Math.hypot(bx, bz) || 1, back = plan.boss && hp > 0 && bd < 19 && ended < 2.5; kaiju.update(dt, back ? { x: bx / bd, z: -abs(bz) / bd } : { x: 0, z: 0 }) }
    if (state === 'play' || state === 'over') {
      rain.update(dt, state === 'play'); city.rain = folk.rain = rain.amount; city.soft = soaked.value = rain.soak
      const steps = dt > .025 ? 2 : 1; for (let i = 0; i < steps; i++) city.update(dt / steps)
      folk.update(dt, kaiju, az, 1)
      if (state === 'play' && !plan.boss) army.update(dt, kaiju)
      boss.update(dt, kaiju, state === 'play')
      if (city.burning) city.flames(60, (x, y, z, w, b) => { if (Math.random() < .2 && b < .85) fx.lick(x, y + .3, z, w) })
    }
    if (state === 'opening') { soaked.value = 0; if (t > 1.5) dark.update(dt, city, kaiju, false) } else if (state === 'over') dark.update(dt, city, kaiju, false)
    const n = night.value; world.lamp.color.setRGB(1 - n * .3, .74 + n * .02, .43 + n * .5); world.fill.color.setRGB(.49 - n * .12, .57 - n * .13, .76 - n * .1); world.rim.intensity = 1.15 + n * .9
    world.lamp.intensity = 52000 * (1 - rain.amount * .38) * (1 - n * .6); world.fill.intensity = 1.25 + rain.amount * .25 - n * .1
    fx.update(dt)
    const b = min(1, city.burning / 45) + kaiju.fire * .8
    world.fire.intensity = damp(world.fire.intensity, b * 210 * (.85 + .15 * sin(clock.value * 23)), 9, real); world.fire.position.set(kaiju.pos.x + kaiju.aim.x * 13, 7, kaiju.pos.z + kaiju.aim.z * 13)
    post.u.hurt.value = kaiju.hurt * .8; post.u.time.value = clock.value
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.remove('on')
    audio.tick(min(.6, kaiju.fire * .45 + kaiju.spin * .4 + min(.2, city.burning * .003)), state === 'play' && left < 20 ? 1 : 0, rain.amount * (state === 'play' ? .32 : .12))
    if (state === 'play') drawHud()
    shoot(dt, real)
  }
  function frame(now) {
    requestAnimationFrame(frame)
    const raw = last ? (now - last) / 1000 : .016; last = now
    if (state === 'paused') { poll(); return }
    if (state === 'title' || state === 'over') poll()
    advance(min(raw, .05))
    post.draw(scene)
    if (raw < .5 && !document.hidden) pace(raw)
  }
  setMute(!!store.get('paper-kaiju-mute'))
  resize()
  world.left.rotation.z = -PI * .982; city.pose(-1, world.left.rotation.z); folk.update(0, { pos: { x: 0, z: 200 } }, 0, 0); army.reset(); fx.update(0)
  // Compile everything, both shapes included, while the cover is up.
  kaiju.root.visible = true; for (const f of Object.values(kaiju.forms)) f.g.visible = true
  const hidden = []; scene.traverse(o => { if (!o.visible && o !== kaiju.root) { hidden.push(o); o.visible = true } })
  await renderer.compileAsync(scene, camera)
  dark.light.visible = false; await renderer.compileAsync(scene, camera)
  for (const o of hidden) o.visible = false
  kaiju.reset(); kaiju.root.visible = false
  shoot(.016, .016); post.draw(scene)
  $('loading').hidden = true; $('start').disabled = false
  if (location.hash === '#debug') window.game = { boss, rain, dark, turnPage, kaiju, get city() { return city }, army, fx, folk, world, camera, post, scene, renderer, open, advance, keys, draw: () => post.draw(scene), set: o => { if ('ink' in o) ink = o.ink; if ('left' in o) left = o.left; if ('hp' in o) hp = o.hp }, get: () => ({ page, state, t, left, hp, ink, ruin: city.ruin, tier, chain, dominoes, wet: kaiju.wet, heavy, dry, phase: rain.phase }) }
  else requestAnimationFrame(frame)
}
boot().catch(e => { console.error(e); $('loading').textContent = 'This book needs WebGL 2. Turn on hardware acceleration or try another browser.' })
