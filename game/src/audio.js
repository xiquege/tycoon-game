// Synthesised sound: no audio files, just WebAudio oscillators.
// Every call is a no-op until the player has interacted (browsers block
// audio before a gesture) or when muted.

export function createSound() {
  return { ctx: null, muted: false };
}

function ensureCtx(sound) {
  if (sound.muted) return null;
  try {
    if (!sound.ctx) {
      sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (sound.ctx.state === 'suspended') void sound.ctx.resume();
    return sound.ctx;
  } catch {
    return null;
  }
}

function tone(sound, freq, dur, type, vol, delay = 0) {
  const ctx = ensureCtx(sound);
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(vol || 0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function arpeggio(sound, notes, dur, type, vol, gap) {
  notes.forEach((freq, i) => tone(sound, freq, dur, type, vol, i * gap));
}

export function createSoundApi(sound) {
  return {
    click() { tone(sound, 660, 0.06, 'square', 0.05); },
    coin() {
      tone(sound, 988, 0.09, 'sine', 0.1);
      tone(sound, 1319, 0.12, 'sine', 0.08, 0.05);
    },
    build() {
      tone(sound, 180, 0.18, 'triangle', 0.16);
      tone(sound, 90, 0.22, 'sine', 0.14, 0.05);
    },
    error() { tone(sound, 160, 0.15, 'sawtooth', 0.07); },
    hire() {
      tone(sound, 523, 0.1, 'sine', 0.1);
      tone(sound, 784, 0.14, 'sine', 0.1, 0.08);
    },
    dayEnd(good) {
      if (good) {
        tone(sound, 523, 0.12, 'sine', 0.1);
        tone(sound, 659, 0.12, 'sine', 0.1, 0.1);
        tone(sound, 784, 0.2, 'sine', 0.1, 0.2);
      } else {
        tone(sound, 330, 0.15, 'triangle', 0.1);
        tone(sound, 262, 0.25, 'triangle', 0.1, 0.12);
      }
    },
    fanfare(won) {
      const notes = won ? [523, 659, 784, 1047] : [392, 330, 262];
      arpeggio(sound, notes, 0.22, 'triangle', 0.12, 0.13);
    },
  };
}
