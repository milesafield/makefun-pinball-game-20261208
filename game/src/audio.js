// audio.js — synthesized sound effects for the pinball table.
// One job: turn game events into short WebAudio tones. No audio files, no
// network, nothing to load. Everything is an oscillator plus an envelope.

export function createAudio() {
  const state = {
    ctx: null,
    master: null,
    muted: false,
    ready: false,
  };

  function ensure() {
    if (state.ready) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      state.ctx = new Ctx();
      state.master = state.ctx.createGain();
      state.master.gain.value = 0.5;
      state.master.connect(state.ctx.destination);
      state.ready = true;
      return true;
    } catch {
      return false;
    }
  }

  // Resume the context from a user gesture; browsers block audio before one.
  function unlock() {
    if (ensure() && state.ctx.state === 'suspended') {
      state.ctx.resume();
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (state.muted || !ensure()) return;
    const t0 = state.ctx.currentTime;
    const osc = state.ctx.createOscillator();
    const gain = state.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(state.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, lowFreq) {
    if (state.muted || !ensure()) return;
    const t0 = state.ctx.currentTime;
    const len = Math.max(1, Math.floor(state.ctx.sampleRate * dur));
    const buffer = state.ctx.createBuffer(1, len, state.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = state.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = state.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = state.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(state.master);
    src.start(t0);
  }

  return {
    unlock,
    get muted() {
      return state.muted;
    },
    toggleMute() {
      state.muted = !state.muted;
      return state.muted;
    },
    flipper() {
      tone(190, 0.06, 'square', 0.16, 120);
    },
    bumper() {
      tone(230, 0.09, 'sine', 0.5, 90);
      noiseBurst(0.06, 0.25, 900);
    },
    sling() {
      tone(150, 0.07, 'triangle', 0.35, 90);
    },
    target() {
      tone(880, 0.12, 'sine', 0.4, 880);
      tone(1320, 0.1, 'sine', 0.2, 1320);
    },
    lane() {
      tone(660, 0.08, 'sine', 0.3, 660);
    },
    ramp() {
      tone(660, 0.1, 'sine', 0.35, 660);
      setTimeout(() => tone(880, 0.1, 'sine', 0.35, 880), 90);
      setTimeout(() => tone(1320, 0.16, 'sine', 0.35, 1320), 180);
    },
    jackpot() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.4, f), i * 110));
    },
    multiball() {
      [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.4, f), i * 100));
    },
    launch() {
      tone(120, 0.18, 'sine', 0.4, 320);
    },
    drain() {
      tone(420, 0.45, 'sawtooth', 0.25, 70);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.35, f), i * 160));
    },
  };
}
