/**
 * Plays a gentle 2-note crystalline chime via Web Audio API.
 * Uses pure synthesis so the extension stays offline with zero bundled audio binaries.
 */
export async function playWakeChime() {
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtx) return false;
  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const now = ctx.currentTime + 0.02;

    const scheduleTone = (freq, startOffset, duration, peakGain, type = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.03);
    };

    // Soft ascending 2-note reminder bell (G5 -> C6 + subtle harmonic shimmer)
    scheduleTone(783.99, 0, 0.42, 0.11, 'triangle');
    scheduleTone(1046.5, 0.095, 0.62, 0.13, 'sine');
    scheduleTone(2093.0, 0.095, 0.38, 0.028, 'sine');

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
    return true;
  } catch {
    return false;
  }
}
