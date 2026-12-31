/**
 * Crisp PhonePe-style "Tin-Tin" dual-chime success sound using the Web Audio API.
 * Works 100% offline with zero external audio files.
 */
export function playAttendanceSuccessChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playBell = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // First bright "Tin" (C6 + harmonic overtone)
    playBell(1046.5, 0.0, 0.34, 0.22);
    playBell(2093.0, 0.0, 0.18, 0.07);

    // Second higher "Tin" (F6 + harmonic overtone) — classic PhonePe cadence
    playBell(1396.91, 0.15, 0.48, 0.26);
    playBell(2793.82, 0.15, 0.24, 0.08);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Audio playback blocked or unsupported on device
  }
}
