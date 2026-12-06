// Little sounds, made with a Web Audio oscillator — no audio files, no
// network. The game stays silent until the first click or keypress, and M
// mutes it. If the browser has no audio device, everything here quietly
// does nothing and the game plays on.
let audio = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** One short tone: `freq` Hz, `seconds` long, starting `when` seconds late. */
function tone(freq, seconds, type = 'sine', when = 0) {
  if (muted) return;
  try {
    if (audio === null) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      audio = new Ctor();
    }
    if (audio.state === 'suspended') void audio.resume();
    const start = audio.currentTime + when;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds);
  } catch {
    // No audio device, or the browser said no: play on silently.
  }
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle'); },
  coin() {
    tone(880, 0.09, 'sine');
    tone(1318, 0.14, 'sine', 0.08);
  },
  error() { tone(160, 0.18, 'sawtooth'); },
  win() {
    tone(523, 0.12, 'sine');
    tone(659, 0.12, 'sine', 0.1);
    tone(784, 0.2, 'sine', 0.2);
  },
};
