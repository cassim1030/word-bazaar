// Tiny sounds, made with the Web Audio oscillator — no audio files, no
// network. Silent until the first click or keypress, and muteable with M.
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, seconds, type = 'sine', when = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds);
  } catch {
    // No audio device, or the browser said no: the game plays on silently.
  }
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle'); },
  coin() { tone(880, 0.09, 'sine'); tone(1318, 0.14, 'sine', 0.08); },
  error() { tone(160, 0.18, 'sawtooth'); },
  win() { tone(523, 0.12, 'sine'); tone(659, 0.12, 'sine', 0.1); tone(784, 0.2, 'sine', 0.2); },
};
