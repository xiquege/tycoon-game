// Mango Bay Tycoon — sounds. Every effect is a few oscillators with a
// gain envelope, built fresh on each play: no audio files, no network,
// nothing to load. The context is created lazily on the first sound so
// browsers do not complain before the player has interacted, and every
// play is wrapped so a missing audio device can never break the game.

/** A fresh sound state: the context arrives on first use. */
export function createSound() {
  return { ctx: null, muted: false };
}

/** The shared AudioContext, built once and resumed if it was paused. */
function audioCtx(state) {
  if (!state.ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    state.ctx = new Ctor();
  }
  if (state.ctx.state === 'suspended') {
    state.ctx.resume().catch(() => {});
  }
  return state.ctx;
}

/**
 * One short note: an oscillator that slides between two pitches while
 * its gain fades out. `when` delays the note so melodies can chain.
 */
function note(state, from, to, when, length, kind, loud) {
  const ctx = audioCtx(state);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = kind;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + length);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(loud, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

/** True while the player has muted the game, from either mute flag. */
function isMuted(state) {
  if (state.muted) return true;
  if (typeof window !== 'undefined' && window.__game && window.__game.muted) return true;
  return false;
}

/**
 * The sound board the game talks to. Each method is a no-op while
 * muted, and every call is safe before any user gesture: the context
 * simply wakes up on the first audible note.
 */
export function createSoundApi(state) {
  const play = (fn) => {
    if (isMuted(state)) return;
    try {
      fn();
    } catch (e) {
      // A silent game beats a crashed one; audio never blocks play.
      void e;
    }
  };
  return {
    /** Flip this board's own mute flag (the game has a second one). */
    setMuted(value) { state.muted = !!value; },
    /** A soft tick for buttons, tabs and price nudges. */
    click() {
      play(() => note(state, 660, 660, 0, 0.06, 'triangle', 0.1));
    },
    /** Two bright pings, a fifth apart, for a sale landing. */
    coin() {
      play(() => {
        note(state, 988, 988, 0, 0.09, 'sine', 0.16);
        note(state, 1319, 1319, 0.07, 0.14, 'sine', 0.16);
      });
    },
    /** A low thud under a rising chirp for something built. */
    build() {
      play(() => {
        note(state, 180, 90, 0, 0.14, 'triangle', 0.2);
        note(state, 523, 784, 0.05, 0.16, 'triangle', 0.14);
      });
    },
    /** A bright three-note chime for a milestone unlocking. */
    jingle() {
      play(() => {
        note(state, 784, 784, 0, 0.1, 'sine', 0.15);
        note(state, 988, 988, 0.09, 0.1, 'sine', 0.15);
        note(state, 1175, 1175, 0.18, 0.18, 'sine', 0.15);
      });
    },
    /** A warm two-note welcome for a new hire. */
    hire() {
      play(() => {
        note(state, 440, 440, 0, 0.1, 'triangle', 0.14);
        note(state, 659, 659, 0.09, 0.14, 'triangle', 0.14);
      });
    },
    /** A dull low buzz for "you cannot do that". */
    error() {
      play(() => note(state, 170, 120, 0, 0.18, 'sawtooth', 0.08));
    },
    /** Day-end: a rising triad for a profitable day, a falling pair for a loss. */
    dayEnd(good) {
      play(() => {
        if (good) {
          note(state, 523, 523, 0, 0.12, 'triangle', 0.14);
          note(state, 659, 659, 0.1, 0.12, 'triangle', 0.14);
          note(state, 784, 784, 0.2, 0.2, 'triangle', 0.14);
        } else {
          note(state, 392, 392, 0, 0.14, 'triangle', 0.12);
          note(state, 311, 311, 0.12, 0.22, 'triangle', 0.12);
        }
      });
    },
    /** Season-end fanfare: a rising arpeggio for a win, a short phrase otherwise. */
    fanfare(won) {
      play(() => {
        const line = won ? [523, 659, 784, 1047] : [392, 330, 262];
        line.forEach((freq, i) => note(state, freq, freq, i * 0.13, 0.24, 'triangle', 0.15));
      });
    },
  };
}
