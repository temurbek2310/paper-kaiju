// All sound is synthesised: crumpled noise, thumps and a small wind-up band.
export function makeAudio() {
  let ctx, out, sfx, music, noise, muted = false, next = 0, beat = 0, on = false, heat, wet, tense = 0, mood = 0
  const R = Math.random, last = {}
  function start() {
    if (ctx) { ctx.resume?.(); return }
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    ctx = new A()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5
    out = ctx.createGain(); out.gain.value = muted ? 0 : .8; comp.connect(out).connect(ctx.destination)
    sfx = ctx.createGain(); sfx.connect(comp); music = ctx.createGain(); music.gain.value = .5; music.connect(comp)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0); let hold = 0
    // paper crackles: sparse clicks over soft hiss
    for (let i = 0; i < d.length; i++) { if (R() < .004) hold = R() * 1.6; hold *= .985; d[i] = (R() * 2 - 1) * (.16 + hold) }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 900; heat = ctx.createGain(); heat.gain.value = 0; s.connect(f).connect(heat).connect(sfx); s.start()
    const w = ctx.createBufferSource(), h = ctx.createBiquadFilter(); w.buffer = noise; w.loop = true; w.playbackRate.value = 1.35; h.type = 'highpass'; h.frequency.value = 1500; wet = ctx.createGain(); wet.gain.value = 0; w.connect(h).connect(wet).connect(sfx); w.start()
  }
  const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d) }
  function rip(vol, freq, len, q = .7, type = 'bandpass') {
    if (!ctx) return
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise; s.playbackRate.value = .8 + R() * .5; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq * (1.2 + R() * .3), t); f.frequency.exponentialRampToValueAtTime(freq * .5, t + len)
    env(g, t, vol, .006, len); s.connect(f).connect(g).connect(sfx); s.start(t, R() * 1.5, len + .1)
  }
  function thump(vol, freq, len) {
    if (!ctx) return
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(freq * 2.2, t); o.frequency.exponentialRampToValueAtTime(freq, t + .07); env(g, t, vol, .004, len); o.connect(g).connect(sfx); o.start(t); o.stop(t + len + .1)
  }
  const limit = (k, s) => { if (!ctx || ctx.currentTime - (last[k] ?? -9) < s) return false; last[k] = ctx.currentTime; return true }
  function pluck(t, midi, vol, len, type = 'triangle', to = music) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((midi - 69) / 12); env(g, t, vol, .004, len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .1)
  }
  function tap(t, vol, freq, len) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4; env(g, t, vol, .003, len); s.connect(f).connect(g).connect(music); s.start(t, R(), len + .05) }
  // A sneaky two-bar march in D minor pentatonic.
  const bass = [38, 0, 0, 38, 0, 0, 41, 0, 36, 0, 0, 36, 0, 33, 0, 36], bossBass = [38, 38, 0, 38, 0, 38, 41, 0, 38, 38, 0, 38, 44, 0, 43, 41], bossTune = [74, 0, 73, 0, 74, 0, 0, 77, 0, 76, 0, 73, 0, 0, 69, 0, 74, 0, 73, 0, 74, 0, 0, 80, 0, 79, 77, 76, 0, 73, 0, 0], nightBass = [38, 0, 0, 0, 45, 0, 0, 0, 34, 0, 0, 0, 41, 0, 33, 0], nightTune = [74, 0, 0, 72, 0, 0, 69, 0, 70, 0, 0, 0, 65, 0, 67, 0, 69, 0, 0, 67, 0, 0, 65, 0, 64, 0, 0, 0, 61, 0, 57, 0], tune = [62, 0, 65, 0, 67, 0, 0, 65, 0, 69, 0, 67, 65, 0, 60, 0, 62, 0, 65, 0, 67, 0, 72, 0, 69, 0, 67, 0, 65, 0, 62, 0]
  return {
    start,
    get muted() { return muted },
    mute(v) { muted = v; if (ctx) out.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .03) },
    hold(v) { if (ctx) v ? ctx.suspend() : ctx.resume() },
    band(v, m = mood) { on = v; mood = m; if (ctx) next = ctx.currentTime + .1; if (v) beat = 0 },
    tick(fire, urgency, rain) {
      if (!ctx || ctx.state !== 'running') return
      heat.gain.setTargetAtTime(fire, ctx.currentTime, .08); wet.gain.setTargetAtTime(rain, ctx.currentTime, .15); tense = urgency
      if (!on) return
      if (next < ctx.currentTime - .5) next = ctx.currentTime
      while (next < ctx.currentTime + .15) {
        const i = beat % 16, b = [bass, nightBass, bossBass][mood][i], n = [tune, nightTune, bossTune][mood][beat % 32], phrase = Math.floor(beat / 32) % 4
        if (b) { pluck(next, b, .5, .3); pluck(next, b + 12, .12, .18, 'square') }
        if (n && phrase !== 0) pluck(next, n + (phrase === 3 ? 12 : 0), .2, .34)
        if (i % 8 === 0) tap(next, .8, 120, .16); if (i % 8 === 4) tap(next, .55, 1500, .09); if (i % 2) tap(next, .14, 6500, .03)
        next += [.152, .172, .132][mood] - tense * .03; beat++
      }
    },
    step(run = .8) { thump(.5 + run * .25, 44, .22); rip(.16 + run * .12, 900, .12) },
    slam() { thump(1, 34, .55); rip(.85, 700, .5); rip(.4, 2600, .25) },
    tear(n) { if (limit('tear', .045)) rip(Math.min(.55, .12 + n * .035), 1500 + R() * 1500, .1 + Math.min(.25, n * .012), 1) },
    topple() { if (limit('top', .2)) { rip(.3, 380, .8, 2); } },
    crash(n) { if (limit('crash', .06)) { thump(.7, 40, .4); rip(Math.min(.9, .35 + n * .01), 900, .5); setTimeout(() => rip(.3, 2200, .5), 90) } },
    pop() { if (limit('pop', .03)) { rip(.13, 1800 + R() * 1400, .07, 2); pluck(ctx.currentTime, 60 + Math.floor(R() * 5) * 3, .05, .1, 'triangle', sfx) } },
    page() { rip(.5, 700, 1.1, .5); setTimeout(() => thump(.4, 50, .3), 1000) },
    shot() { thump(.25, 130, .1); rip(.2, 1800, .06) },
    hit() { rip(.7, 1100, .22); thump(.4, 70, .16) },
    fold() { for (let i = 0; i < 6; i++) setTimeout(() => { rip(.42, 1300 + i * 330, .11, 1.6); if (ctx) pluck(ctx.currentTime, [62, 65, 67, 69, 72, 77][i], .14, .4, 'triangle', sfx) }, i * 175) },
    roar(low) {
      if (!ctx) return
      const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(low ? 420 : 800, t); f.frequency.linearRampToValueAtTime(low ? 800 : 1500, t + .25); f.frequency.exponentialRampToValueAtTime(low ? 250 : 480, t + 1.05)
      env(g, t, .75, .07, 1.05)
      for (const k of [1, 1.013, 1.49]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; const b = (low ? 66 : 128) * k; o.frequency.setValueAtTime(b * .8, t); o.frequency.linearRampToValueAtTime(b * 1.5, t + .24); o.frequency.exponentialRampToValueAtTime(b * .55, t + 1.05); o.connect(f); o.start(t); o.stop(t + 1.2) }
      f.connect(g).connect(sfx); rip(.4, low ? 700 : 1500, 1, .6)
    },
    bell(good) { if (ctx) (good ? [62, 69, 74, 77, 81] : [57, 53, 50]).forEach((n, i) => pluck(ctx.currentTime + i * .13, n, .3, .9, 'triangle', sfx)) },
    cloud() { rip(.35, 260, 1.2, 1.2); thump(.35, 38, .9) },
    alarm() { if (ctx) for (let i = 0; i < 4; i++) pluck(ctx.currentTime + i * .13, i % 2 ? 76 : 81, .16, .12, 'square', sfx) },
    splash() { if (limit('spl', .25)) rip(.3, 520, .3, .8) },
    snip() { if (limit('snip', .06)) { rip(.3, 5200, .07, 3, 'highpass'); setTimeout(() => { rip(.35, 3800, .06, 4); if (ctx) pluck(ctx.currentTime, 103, .06, .09, 'square', sfx) }, 45) } },
    clang() { if (ctx) for (const [m, v] of [[79, .3], [86, .22], [91, .15], [98, .1]]) pluck(ctx.currentTime, m + .3, v, .55, 'triangle', sfx); rip(.4, 3000, .12, 2); thump(.7, 70, .2) },
    dash() { rip(.6, 1500, .4, 1) },
    thud() { thump(.7, 48, .3); rip(.35, 800, .15) },
    ping() { if (ctx) { pluck(ctx.currentTime, 86, .2, .16, 'triangle', sfx); pluck(ctx.currentTime + .05, 93, .14, .2, 'triangle', sfx) } thump(.3, 160, .1) },
    whirl() { for (let i = 0; i < 3; i++) setTimeout(() => rip(.4, 500 + i * 380, .2, 2), i * 85) },
    squelch() { thump(.5, 90, .25); rip(.45, 420, .35, 3) },
    ready() { if (ctx) [69, 74, 81].forEach((n, i) => pluck(ctx.currentTime + i * .07, n, .16, .3, 'triangle', sfx)) },
    ticktock() { if (ctx) tap(ctx.currentTime, .5, 2400, .04) }
  }
}
