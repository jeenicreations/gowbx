import React, { useEffect, useRef } from 'react';

/** Synthesize a crisp, short bass impact + fire blast sound using Web Audio API. */
function playCollisionFireSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    oscGain.gain.setValueAtTime(0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);

    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.52);
    filter.Q.value = 0.85;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // Browser blocked autoplay silently
  }
}

export const DualEarthCollision: React.FC = () => {
  const playedRef = useRef(false);

  useEffect(() => {
    const triggerOnce = () => {
      if (playedRef.current) return;
      playedRef.current = true;
      playCollisionFireSound();
    };
    const timer = window.setTimeout(triggerOnce, 1400);
    window.addEventListener('pointerdown', triggerOnce, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', triggerOnce);
    };
  }, []);

  return (
    <div
      onClick={() => playCollisionFireSound()}
      title="Tap to replay impact sound"
      aria-label="Real Colliding Red and Green Earths with Fire Blast"
      style={{
        position: 'relative',
        width: 108,
        height: 78,
        flexShrink: 0,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        overflow: 'hidden',
        background: '#050507',
      }}
    >
      <img
        src="/wb-real-collision.png"
        alt="Real colliding Red and Green Earths"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          mixBlendMode: 'screen',
        }}
      />
    </div>
  );
};
