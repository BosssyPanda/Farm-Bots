// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/audio.js). Changes: D0, D5 (the game's audio bus: createAudio takes the bus's context and its sfx and ambient inputs, with no mute or context of its own; the beds stop with the tab, the island and the page; one pitch spread per play; the answer tones). To re-sync: copy the file again and re-apply the named changes.
// Synthesised sound for the look samples. Web Audio API only: no files, no network.
import { mulberry32, clamp, lerp, smoothstep, noise2 } from './util.mjs';

const MAX_VOICES = 24;
const AUDIO_SEED = 20261212 ^ 0x5a17;
const BED_INTERVAL = 0.05; // bed parameters are refreshed at 20 Hz, smoothed by setTargetAtTime
const LOOKAHEAD = 0.15; // seconds of birdsong and cricket bursts scheduled ahead on the audio clock
const MUTE_FADE = 0.15;
const UNLOCK_FADE = 1.2;
const C5 = 523.2511;
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
// D5: each play shifts every oscillator and noise of the sound by up to this many cents (70 cents is 4.1 %, under the 5 % the owner allowed).
const JITTER_CENTS = 70;

const db = (d) => Math.pow(10, d / 20);
const unit = (v) => clamp(Number(v) || 0, 0, 1);
const settle = (p) => {
  if (p && typeof p.catch === 'function') p.catch(() => {});
};

function createSilentAudio() {
  let muted = false;
  return {
    unlock() {},
    setMuted(b) {
      muted = !!b;
    },
    isMuted() {
      return muted;
    },
    update() {},
    play() {},
    windmillTick() {},
    setBeds() {},
    dispose() {},
  };
}

// D5: `io` puts the synth on the game's one AudioContext: { context, events: the sfx bus input, beds: the ambient bus input }. The bus owns
// mute, volume and the unlock, so the synth keeps no context, no mute fade and no suspend of its own; its limiter stays in front of each bus.
export function createAudio(ctx, io) {
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : undefined;
  if (!io && !AC) return createSilentAudio();

  const rng = mulberry32(AUDIO_SEED);
  const rand = (a, b) => a + (b - a) * rng();

  let ac = null;
  let master = null;
  let beds = null;
  let events = null;
  let whiteBuf = null;
  let brownBuf = null;
  let muted = false;
  let suspendTimer = 0;
  let bedClock = BED_INTERVAL;
  let gustT = 0;
  let nextBird = -Infinity;
  let nextCricket = 0;
  let lastCreak = -Infinity;
  const busLinks = []; // D5: the limiters and trims in front of the buses, taken off the buses by dispose()
  let bedsOut = null; // D5: the gain every bed source feeds, so the beds can be taken away whole
  let bedSources = [];
  let bedsWanted = false;
  let jitterCents = 0;
  let disposed = false;
  const timers = new Set();
  const bed = {};
  const voices = [];

  const hidden = () => typeof document !== 'undefined' && document.hidden === true;
  const audible = () => !muted && !hidden();

  // ---------- graph ----------

  function filter(type, freq, q) {
    const n = ac.createBiquadFilter();
    n.type = type;
    n.frequency.value = freq;
    n.Q.value = q;
    return n;
  }

  function gainNode(value) {
    const g = ac.createGain();
    g.gain.value = value;
    return g;
  }

  function makeWhite() {
    const len = Math.floor(ac.sampleRate * 4);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = rng() * 2 - 1;
    return buf;
  }

  function makeBrown() {
    const len = Math.floor(ac.sampleRate * 4);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (rng() * 2 - 1)) / 1.02;
      d[i] = last;
      sum += last;
    }
    // Tilt the walk so the last sample meets the first: the loop point is then seamless.
    const mean = sum / len;
    const step = d[len - 1] - d[0];
    let peak = 0;
    for (let i = 0; i < len; i++) {
      d[i] = d[i] - mean - step * (i / (len - 1));
      peak = Math.max(peak, Math.abs(d[i]));
    }
    const k = peak > 0 ? 0.95 / peak : 0;
    for (let i = 0; i < len; i++) d[i] *= k;
    return buf;
  }

  function pulseWave() {
    const real = new Float32Array(6);
    const imag = new Float32Array(6);
    imag[1] = 1;
    imag[3] = 0.33 * 0.7;
    imag[5] = 0.2 * 0.4;
    return ac.createPeriodicWave(real, imag);
  }

  function loopSource(buf, offset) {
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(0, offset);
    bedSources.push(s);
    return s;
  }

  function buildBeds() {
    const out = gainNode(1);
    out.connect(beds);
    bedsOut = out;
    bed.windFilter = filter('lowpass', 420, 0.6);
    bed.wind = gainNode(0);
    loopSource(brownBuf, 0).connect(bed.windFilter);
    bed.windFilter.connect(bed.wind);
    bed.wind.connect(out);

    const fallBand = filter('bandpass', 1400, 0.5);
    const fallLow = filter('lowpass', 3200, 0.707);
    bed.waterfall = gainNode(0);
    loopSource(whiteBuf, 1.3).connect(fallBand);
    fallBand.connect(fallLow);
    fallLow.connect(bed.waterfall);
    bed.waterfall.connect(out);

    const rainHigh = filter('highpass', 2000, 0.707);
    const rainLow = filter('lowpass', 9000, 0.707);
    bed.rain = gainNode(0);
    loopSource(whiteBuf, 2.7).connect(rainHigh);
    rainHigh.connect(rainLow);
    rainLow.connect(bed.rain);
    bed.rain.connect(out);

    // Crickets: 4.3 kHz carrier, amplitude 0.5 + 0.5 * pulse(38 Hz), gated into bursts.
    const carrier = ac.createOscillator();
    carrier.frequency.value = 4300;
    const am = gainNode(0.5);
    const pulse = ac.createOscillator();
    pulse.setPeriodicWave(pulseWave());
    pulse.frequency.value = 38;
    const depth = gainNode(0.5);
    pulse.connect(depth);
    depth.connect(am.gain);
    bed.burst = gainNode(0);
    bed.crickets = gainNode(0);
    carrier.connect(am);
    am.connect(bed.burst);
    bed.burst.connect(bed.crickets);
    bed.crickets.connect(out);
    carrier.start();
    pulse.start();
    bedSources.push(carrier, pulse);
  }

  // The compressor adds automatic makeup gain ((1 / curve(1.0)) ^ 0.6 = +3.4 dB for these settings); -4 dB of trim brings a
  // full-scale input back to about -6.3 dBFS. Returns the limiter's input. D5: the game's buses take less of the sample's own level
  // (measured offline at the default sliders: no event above -12 dBFS peak, no bed above -30 LUFS).
  function limiterTo(dest, trimDb) {
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.12;
    const trim = gainNode(db(trimDb));
    busLinks.push(limiter, trim);
    limiter.connect(trim);
    trim.connect(dest);
    return limiter;
  }

  function build() {
    if (io) {
      ac = io.context;
    } else {
      try {
        ac = new AC({ latencyHint: 'interactive' });
      } catch {
        try {
          ac = new AC();
        } catch {
          ac = null;
          return false;
        }
      }
    }
    beds = gainNode(1);
    events = gainNode(1);
    if (io) {
      // D5: the beds and the events each get a limiter in front of their bus; the bus owns the mute and the volume.
      beds.connect(limiterTo(io.beds, -10));
      events.connect(limiterTo(io.events, -7));
    } else {
      master = gainNode(0);
      beds.connect(master);
      events.connect(master);
      master.connect(limiterTo(ac.destination, -4));
    }

    whiteBuf = makeWhite();
    brownBuf = makeBrown();
    if (!io) buildBeds();
    return true;
  }

  function ramp(param, target, dur) {
    const t = ac.currentTime;
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(t);
    } else {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
    }
    param.linearRampToValueAtTime(target, t + dur);
  }

  // Fades the master to match mute/visibility, then suspends the context once it is silent.
  function applyState(dur) {
    if (!ac) return;
    if (io) {
      syncBeds(dur);
      return;
    }
    if (suspendTimer) {
      clearTimeout(suspendTimer);
      suspendTimer = 0;
    }
    const on = audible();
    if (on && ac.state !== 'running') settle(ac.resume());
    ramp(master.gain, on ? 1 : 0, dur);
    if (!on) {
      suspendTimer = setTimeout(() => {
        suspendTimer = 0;
        if (ac && !audible() && ac.state === 'running') settle(ac.suspend());
      }, dur * 1000 + 60);
    }
  }

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  }

  // D5: stops the bed sources and drops their gain after a fade, so nothing of the beds keeps running.
  function retireBeds(out, sources, dur) {
    ramp(out.gain, 0, dur);
    later(() => {
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      }
      out.disconnect();
    }, dur * 1000 + 60);
  }

  // D5: the beds exist while they are wanted and the tab is shown; leaving either takes them away whole.
  function syncBeds(dur) {
    const want = bedsWanted && audible() && !disposed;
    if (want && !bedsOut) {
      buildBeds();
      bedsOut.gain.value = 0;
      ramp(bedsOut.gain, 1, dur);
    } else if (!want && bedsOut) {
      const out = bedsOut;
      const sources = bedSources;
      bedsOut = null;
      bedSources = [];
      retireBeds(out, sources, dur);
    }
  }

  // ---------- voices ----------

  function voice(name, bus, pan) {
    const out = ac.createGain();
    const v = { name, out, nodes: [out], sources: [], pending: 0, released: false };
    if (pan !== undefined && typeof ac.createStereoPanner === 'function') {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      out.connect(p);
      p.connect(bus);
      v.nodes.push(p);
    } else {
      out.connect(bus);
    }
    if (bus === events) voices.push(v);
    return v;
  }

  function release(v) {
    if (v.released) return;
    v.released = true;
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    for (const s of v.sources) s.onended = null;
    for (const n of v.nodes) {
      try {
        n.disconnect();
      } catch {
        // already disconnected
      }
    }
  }

  function kill(v) {
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    const t = ac.currentTime;
    const g = v.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + 0.012);
    for (const s of v.sources) {
      try {
        s.stop(t + 0.02);
      } catch {
        // source already finished
      }
    }
    // Sources stopped before their start time may never fire onended in every engine.
    setTimeout(() => release(v), 250);
  }

  function reserve() {
    while (voices.length >= MAX_VOICES) {
      let idx = voices.findIndex((v) => v.name === 'pluck' || v.name === 'pop');
      if (idx < 0) idx = 0;
      kill(voices[idx]);
    }
  }

  function track(v, src, t0, t1, offset) {
    v.nodes.push(src);
    v.sources.push(src);
    v.pending++;
    if (jitterCents !== 0) {
      if (src.detune) src.detune.value = jitterCents;
      else if (src.playbackRate) src.playbackRate.value = Math.pow(2, jitterCents / 1200);
    }
    src.onended = () => {
      v.pending--;
      if (v.pending <= 0) release(v);
    };
    if (offset === undefined) src.start(t0);
    else src.start(t0, offset);
    src.stop(t1);
  }

  function vGain(v, value) {
    const g = gainNode(value);
    v.nodes.push(g);
    return g;
  }

  function vFilter(v, type, freq, q) {
    const f = filter(type, freq, q);
    v.nodes.push(f);
    return f;
  }

  function vOsc(v, type, freq, t0, t1) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    track(v, o, t0, t1);
    return o;
  }

  function vNoise(v, t0, dur) {
    const s = ac.createBufferSource();
    s.buffer = whiteBuf;
    const offset = rng() * Math.max(0, whiteBuf.duration - dur - 0.01);
    track(v, s, t0, t0 + dur, offset);
    return s;
  }

  function env(param, t, attack, peak, decay) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(peak * 0.001, t + attack + decay);
  }

  function chain(...nodes) {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  }

  // ---------- one-shots ----------

  function crackleTrain(v, t0, count, span, lo, hi) {
    const times = [];
    for (let i = 0; i < count; i++) times.push(t0 + rng() * span);
    times.sort((a, b) => a - b);
    const ticks = [];
    let end = t0;
    for (let ct of times) {
      if (ct < end + 0.045) ct = end + 0.045;
      const d = rand(0.02, 0.04);
      ticks.push({ t: ct, d, peak: rand(lo, hi) });
      end = ct + d;
    }
    const hp = vFilter(v, 'highpass', 3200, 0.7);
    const g = vGain(v, 0);
    chain(vNoise(v, t0, end - t0 + 0.02), hp, g, v.out);
    for (const k of ticks) {
      g.gain.setValueAtTime(0, k.t);
      g.gain.linearRampToValueAtTime(k.peak, k.t + 0.002);
      g.gain.exponentialRampToValueAtTime(k.peak * 0.001, k.t + k.d);
    }
  }

  const sounds = new Map([
    [
      'click',
      (t) => {
        const v = voice('click', events);
        const bp = vFilter(v, 'bandpass', 2200, 0.9);
        const ng = vGain(v, 0);
        chain(vNoise(v, t, 0.045), bp, ng, v.out);
        env(ng.gain, t, 0.0015, db(-14), 0.035);
        const o = vOsc(v, 'sine', 180, t, t + 0.05);
        o.frequency.setValueAtTime(180, t);
        o.frequency.exponentialRampToValueAtTime(120, t + 0.04);
        const og = vGain(v, 0);
        chain(o, og, v.out);
        env(og.gain, t, 0.002, db(-20), 0.038);
      },
    ],
    [
      'pluck',
      (t, opts) => {
        const step = clamp(Math.round(Number(opts.step) || 0), 0, 11);
        const f = C5 * Math.pow(2, PENTATONIC[step] / 12);
        const cents = rand(-4, 4);
        const v = voice('pluck', events);
        const tri = vOsc(v, 'triangle', f, t, t + 0.3);
        const oct = vOsc(v, 'sine', f * 2, t, t + 0.3);
        tri.detune.value = cents;
        oct.detune.value = cents;
        const lp = vFilter(v, 'lowpass', Math.min(9000, f * 6), 0.5);
        const g1 = vGain(v, 0);
        const g2 = vGain(v, 0);
        chain(tri, lp, g1, v.out);
        chain(oct, g2, v.out);
        env(g1.gain, t, 0.004, db(-15), 0.26);
        env(g2.gain, t, 0.004, db(-27), 0.2);
      },
    ],
    [
      'pop',
      (t) => {
        const v = voice('pop', events);
        const o = vOsc(v, 'sine', 520, t, t + 0.1);
        o.frequency.setValueAtTime(520, t);
        o.frequency.exponentialRampToValueAtTime(180, t + 0.07);
        const g = vGain(v, 0);
        chain(o, g, v.out);
        env(g.gain, t, 0.003, db(-17), 0.08);
        const hp = vFilter(v, 'highpass', 2500, 0.7);
        const ng = vGain(v, 0);
        chain(vNoise(v, t, 0.014), hp, ng, v.out);
        env(ng.gain, t, 0.001, db(-24), 0.011);
      },
    ],
    [
      'whoosh',
      (t) => {
        const v = voice('whoosh', events);
        const bp = vFilter(v, 'bandpass', 400, 1.4);
        bp.frequency.setValueAtTime(400, t);
        bp.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
        const g = vGain(v, 0);
        chain(vNoise(v, t, 0.47), bp, g, v.out);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.8, t + 0.2);
        g.gain.linearRampToValueAtTime(0, t + 0.45);
      },
    ],
    [
      'firework',
      (t) => {
        const v = voice('firework', events, rand(-0.35, 0.35));
        const w = vOsc(v, 'sine', 600, t, t + 0.36);
        w.frequency.setValueAtTime(600, t);
        w.frequency.exponentialRampToValueAtTime(1500, t + 0.35);
        const wg = vGain(v, 0);
        chain(w, wg, v.out);
        wg.gain.setValueAtTime(0, t);
        wg.gain.linearRampToValueAtTime(db(-30), t + 0.04);
        wg.gain.setValueAtTime(db(-30), t + 0.3);
        wg.gain.linearRampToValueAtTime(0, t + 0.35);

        const tb = t + 0.35;
        const lp = vFilter(v, 'lowpass', 4000, 0.7);
        lp.frequency.setValueAtTime(4000, tb);
        lp.frequency.exponentialRampToValueAtTime(500, tb + 0.9);
        const bg = vGain(v, 0);
        chain(vNoise(v, tb, 0.92), lp, bg, v.out);
        env(bg.gain, tb, 0.005, db(-7), 0.9);

        const th = vOsc(v, 'sine', 60, tb, tb + 0.4);
        th.frequency.setValueAtTime(60, tb);
        th.frequency.exponentialRampToValueAtTime(42, tb + 0.3);
        const tg = vGain(v, 0);
        chain(th, tg, v.out);
        env(tg.gain, tb, 0.004, db(-12), 0.35);

        crackleTrain(v, tb + 0.08, 6 + Math.floor(rng() * 5), 0.6, db(-26), db(-19));
      },
    ],
    [
      'crackle',
      (t) => {
        const v = voice('crackle', events, rand(-0.3, 0.3));
        crackleTrain(v, t, 2 + Math.floor(rng() * 3), 0.12, db(-24), db(-18));
      },
    ],
    [
      'bell',
      (t) => {
        const v = voice('bell', events);
        const ratios = [1, 2.01, 2.76, 4.07, 5.2];
        const decays = [2.4, 1.8, 1.2, 0.8, 0.5];
        const amps = [1, 0.55, 0.4, 0.25, 0.15];
        const norm = db(-14) / amps.reduce((a, b) => a + b, 0);
        for (let i = 0; i < ratios.length; i++) {
          const o = vOsc(v, 'sine', 660 * ratios[i], t, t + decays[i] + 0.05);
          const g = vGain(v, 0);
          chain(o, g, v.out);
          env(g.gain, t, 0.002, amps[i] * norm, decays[i]);
        }
        const bp = vFilter(v, 'bandpass', 3000, 1.5);
        const ng = vGain(v, 0);
        chain(vNoise(v, t, 0.012), bp, ng, v.out);
        env(ng.gain, t, 0.001, db(-20), 0.01);
      },
    ],
    [
      'fanfare',
      (t) => {
        const v = voice('fanfare', events);
        const semis = [0, 4, 7, 12];
        const peak = db(-16);
        for (let i = 0; i < semis.length; i++) {
          const tn = t + i * 0.12;
          const last = i === semis.length - 1;
          const hold = last ? 0.6 : 0.16;
          const end = tn + hold + (last ? 0.25 : 0.12);
          const f = C5 * Math.pow(2, semis[i] / 12);
          const tri = vOsc(v, 'triangle', f, tn, end);
          const sq = vOsc(v, 'square', f, tn, end);
          const sqLow = vFilter(v, 'lowpass', 2200, 0.5);
          const sqGain = vGain(v, 0.12);
          const ng = vGain(v, 0);
          chain(tri, ng);
          chain(sq, sqLow, sqGain, ng);
          ng.connect(v.out);
          ng.gain.setValueAtTime(0, tn);
          ng.gain.linearRampToValueAtTime(peak, tn + 0.01);
          ng.gain.linearRampToValueAtTime(peak * 0.7, tn + 0.09);
          ng.gain.setValueAtTime(peak * 0.7, tn + hold);
          ng.gain.exponentialRampToValueAtTime(peak * 0.0007, end);
          if (last) {
            const lfo = vOsc(v, 'sine', 5.5, tn, end);
            const depth = vGain(v, 0);
            depth.gain.setValueAtTime(0, tn);
            depth.gain.linearRampToValueAtTime(14, tn + 0.3); // cents
            lfo.connect(depth);
            depth.connect(tri.detune);
            depth.connect(sq.detune);
          }
        }
      },
    ],
    [
      'splash',
      (t) => {
        const v = voice('splash', events, rand(-0.2, 0.2));
        const lp = vFilter(v, 'lowpass', 2400, 0.8);
        lp.frequency.setValueAtTime(2400, t);
        lp.frequency.exponentialRampToValueAtTime(600, t + 0.22);
        const g = vGain(v, 0);
        chain(vNoise(v, t, 0.24), lp, g, v.out);
        env(g.gain, t, 0.008, db(-15), 0.21);
      },
    ],
    [
      'cluck',
      (t) => {
        const v = voice('cluck', events, rand(-0.3, 0.3));
        const k = rand(0.95, 1.05);
        const blip = (tt, f0) => {
          const f = f0 * k;
          const o = vOsc(v, 'square', f, tt, tt + 0.09);
          o.frequency.setValueAtTime(f, tt);
          o.frequency.exponentialRampToValueAtTime(f * 0.78, tt + 0.07);
          const lp = vFilter(v, 'lowpass', 1800, 1);
          const g = vGain(v, 0);
          chain(o, lp, g, v.out);
          env(g.gain, tt, 0.004, db(-22), 0.07);
        };
        blip(t, 780);
        blip(t + 0.1, 620);
      },
    ],
    // D5, the one new sound: a soft answer to a right and to a wrong check. Quiet, short, from the pentatonic above.
    // The row of right answers (founder, 23 Dec 2026): the same soft phrase, 1 step of the pentatonic higher for each right answer in the row, up to 5.
    ...[0, 1, 2, 3, 4, 5].map((lift) => [
      lift === 0 ? 'right' : `right${lift + 1}`,
      (t) => {
        const v = voice('right', events);
        [2, 4].forEach((step, i) => {
          const tn = t + i * 0.09;
          const f = C5 * Math.pow(2, PENTATONIC[step + lift] / 12);
          const o = vOsc(v, 'triangle', f, tn, tn + 0.2);
          const lp = vFilter(v, 'lowpass', 3200, 0.5);
          const g = vGain(v, 0);
          chain(o, lp, g, v.out);
          env(g.gain, tn, 0.006, db(-17), 0.15);
        });
      },
    ]),
    [
      'wrong',
      (t) => {
        const v = voice('wrong', events);
        const f = C5 / 2;
        const o = vOsc(v, 'sine', f, t, t + 0.26);
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.2);
        const g = vGain(v, 0);
        chain(o, g, v.out);
        env(g.gain, t, 0.012, db(-15), 0.2);
      },
    ],
  ]);

  // ---------- beds ----------

  function gust(t) {
    const n = noise2(t * 0.17, 3.7) * 0.65 + noise2(t * 0.53, 11.2) * 0.35;
    return smoothstep(0.25, 0.8, n);
  }

  function birdPhrase(t0, level) {
    const v = voice('bird', beds, rand(-0.35, 0.35));
    const count = 2 + Math.floor(rng() * 4);
    const base = rand(2600, 3800);
    const dir = rng() < 0.5 ? 1 : -1;
    const peak = db(-24) * level;
    let t = t0;
    for (let i = 0; i < count; i++) {
      const dur = rand(0.06, 0.11);
      const f0 = clamp(base + rand(-300, 300), 2400, 4200);
      const sweep = rand(300, 900) * (rng() < 0.8 ? dir : -dir);
      const o = vOsc(v, 'sine', f0, t, t + dur + 0.01);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 + sweep, t + dur);
      const g = vGain(v, 0);
      chain(o, g, v.out);
      env(g.gain, t, 0.008, peak, dur - 0.008);
      t += dur + rand(0.03, 0.09);
    }
  }

  function scheduleCrickets(now) {
    if (nextCricket < now) nextCricket = now + 0.05;
    const p = bed.burst.gain;
    while (nextCricket < now + LOOKAHEAD) {
      const s = nextCricket;
      const d = rand(0.5, 0.9);
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(1, s + 0.02);
      p.setValueAtTime(1, s + d - 0.03);
      p.linearRampToValueAtTime(0, s + d);
      nextCricket = s + d + rand(0.3, 0.8);
    }
  }

  // ---------- public API ----------

  function unlock() {
    if (disposed) return;
    if (!ac) {
      if (!build()) return;
      applyState(UNLOCK_FADE);
      return;
    }
    if (io) return; // D5: the bus resumes its own context
    if (audible() && ac.state !== 'running') settle(ac.resume());
  }

  function setMuted(b) {
    muted = !!b;
    applyState(MUTE_FADE);
  }

  function isMuted() {
    return muted;
  }

  function update(dt, state) {
    // Param events queue up while the clock is frozen, so do nothing unless it is running.
    if (!ac || ac.state !== 'running') return;
    if (io) {
      syncBeds(UNLOCK_FADE);
      if (!bedsOut) return;
    }
    const e = state || ctx.env || {};
    const step = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    gustT += step;
    bedClock += step;
    const now = ac.currentTime;
    const night = unit(e.night);
    const rain = unit(e.rain);
    const wind = unit(e.wind ?? 0.4);
    const zoom = Number.isFinite(e.zoom) ? clamp(e.zoom, 0, 1) : 0.5;
    const dist = Number.isFinite(e.waterfallDist) ? e.waterfallDist : Infinity;

    if (bedClock >= BED_INTERVAL) {
      bedClock = 0;
      const g = gust(gustT) * (0.3 + 0.7 * wind);
      const windLevel = (db(-29) + (db(-22) - db(-29)) * g) * lerp(0.9, 1.15, zoom);
      bed.wind.gain.setTargetAtTime(windLevel, now, 0.15);
      bed.windFilter.frequency.setTargetAtTime(300 + 600 * g, now, 0.15);
      bed.waterfall.gain.setTargetAtTime(db(-20) * (1 - smoothstep(12, 90, dist)), now, 0.25);
      bed.rain.gain.setTargetAtTime(db(-18) * rain, now, 0.3);
      bed.crickets.gain.setTargetAtTime(db(-30) * night * (1 - rain * 0.6), now, 0.4);
    }

    if (nextBird < now - 1) nextBird = now + rand(0.4, 1.5);
    if (nextBird <= now + LOOKAHEAD) {
      const level = (1 - night) * (1 - rain * 0.7) * lerp(1, 0.75, zoom);
      if (level > 0.03) birdPhrase(Math.max(nextBird, now + 0.01), level);
      nextBird = Math.max(nextBird, now) + rand(2.5, 6);
    }

    scheduleCrickets(now);
  }

  function play(name, opts) {
    if (!ac || !audible() || disposed) return;
    const fn = sounds.get(name);
    if (!fn) return;
    const o = opts || {};
    const delay = Number.isFinite(o.delay) ? Math.max(0, o.delay) : 0;
    jitterCents = io ? rand(-JITTER_CENTS, JITTER_CENTS) : 0;
    try {
      reserve();
      fn(ac.currentTime + 0.005 + delay, o);
    } finally {
      jitterCents = 0;
    }
  }

  function windmillTick() {
    if (!ac || !audible()) return;
    const now = ac.currentTime;
    if (now - lastCreak < 0.4) return;
    lastCreak = now;
    reserve();
    const t = now + 0.005;
    const v = voice('creak', events, rand(-0.15, 0.15));
    const f = rand(70, 95);
    const o = vOsc(v, 'sawtooth', f, t, t + 0.2);
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * rand(0.88, 0.95), t + 0.18);
    const bp = vFilter(v, 'bandpass', 520 * rand(0.95, 1.05), 6);
    const g = vGain(v, 0);
    chain(o, bp, g, v.out);
    // Only the 6th-7th sawtooth harmonic passes the Q 6 band (about -20 dB), so the voice
    // gain is -8 dB to land the creak near -28 dB.
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(db(-8), t + 0.03);
    g.gain.exponentialRampToValueAtTime(db(-8) * 0.001, t + 0.18);
  }

  // D5: whether the beds run (the host calls update() only while the ambient bus is audible and the island is on screen).
  function setBeds(on) {
    bedsWanted = !!on;
    if (ac) syncBeds(bedsWanted ? UNLOCK_FADE : MUTE_FADE);
  }

  // D5: the island or the page is gone: the beds and the voices stop, the visibility listener goes.
  function dispose() {
    if (disposed) return;
    disposed = true;
    bedsWanted = false;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
    if (!ac) return;
    syncBeds(MUTE_FADE);
    for (const v of voices.slice()) kill(v);
    // After the fades: nothing of the synth stays connected to the buses.
    later(() => {
      for (const n of [beds, events, ...busLinks]) {
        try {
          n.disconnect();
        } catch {
          // already disconnected
        }
      }
    }, 500);
  }

  const onVisible = () => applyState(MUTE_FADE);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);

  return { unlock, setMuted, isMuted, update, play, windmillTick, setBeds, dispose };
}
