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

    // 1. Sub-bass impact thump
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

    // 2. Fiery noise blast (bandpass-filtered white noise)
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
    // Browser blocked autoplay silently — safe fallback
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
    // Trigger on first collision beat (~1.5s) and also unlock on first user interaction
    const timer = window.setTimeout(triggerOnce, 1480);
    window.addEventListener('pointerdown', triggerOnce, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', triggerOnce);
    };
  }, []);

  return (
    <div
      className="wb-fire-stage"
      aria-label="Dual Rotating Earths Collision with Fire Blast and 3D Falling Astronaut"
      onClick={() => playCollisionFireSound()}
      title="Tap to replay impact sound"
    >
      {/* Left Globe: Glowing Red Earth */}
      <div className="wb-f-globe wb-f-red">
        <svg viewBox="0 0 36 36" width="28" height="28" className="wb-f-spin">
          <defs>
            <radialGradient id="fireRedEarth" cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#FECACA" />
              <stop offset="35%" stopColor="#EF4444" />
              <stop offset="72%" stopColor="#991B1B" />
              <stop offset="100%" stopColor="#2A0404" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="16" fill="url(#fireRedEarth)" />
          <path
            d="M10 13 C14 9, 20 11, 19 17 C18 22, 12 24, 9 20 Z M22 11 C26 12, 28 17, 25 22 C22 21, 21 15, 22 11 Z"
            fill="rgba(255,225,225,0.34)"
          />
        </svg>
      </div>

      {/* Right Globe: Glowing Green Earth */}
      <div className="wb-f-globe wb-f-green">
        <svg
          viewBox="0 0 36 36"
          width="28"
          height="28"
          className="wb-f-spin"
          style={{ animationDirection: 'reverse' }}
        >
          <defs>
            <radialGradient id="fireGreenEarth" cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#D1FAE5" />
              <stop offset="35%" stopColor="#10B981" />
              <stop offset="72%" stopColor="#047857" />
              <stop offset="100%" stopColor="#022C22" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="16" fill="url(#fireGreenEarth)" />
          <path
            d="M11 12 C15 9, 21 13, 20 19 C18 24, 12 24, 10 19 Z M22 12 C27 14, 27 20, 22 23 C20 21, 21 15, 22 12 Z"
            fill="rgba(220,252,231,0.38)"
          />
        </svg>
      </div>

      {/* Fire Blast Explosion + Ember Sparks */}
      <div className="wb-fire-blast" />
      <div className="wb-fire-smoke" />
      <span className="wb-ember wb-ember-1" />
      <span className="wb-ember wb-ember-2" />
      <span className="wb-ember wb-ember-3" />
      <span className="wb-ember wb-ember-4" />

      {/* 3D Falling Stylized Astronaut / Human Figure */}
      <div className="wb-falling-astronaut" aria-hidden="true">
        <svg viewBox="0 0 40 48" width="26" height="31">
          {/* Oxygen pack */}
          <rect x="11" y="16" width="18" height="16" rx="4" fill="#94A3B8" />
          {/* Helmet */}
          <circle cx="20" cy="11" r="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {/* Visor */}
          <ellipse cx="20" cy="11" rx="5.5" ry="4" fill="#0F172A" />
          <ellipse cx="18.5" cy="9.8" rx="2.2" ry="1.2" fill="rgba(251,146,60,0.65)" />
          {/* Torso */}
          <rect x="13" y="18" width="14" height="14" rx="5" fill="#F1F5F9" />
          <rect x="16" y="21" width="8" height="4" rx="1" fill="#EF4444" />
          {/* Arms reaching up */}
          <path d="M13 21 L5 13" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M27 21 L35 15" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" />
          {/* Legs tumbling */}
          <path d="M16 31 L11 43" stroke="#E2E8F0" strokeWidth="4.4" strokeLinecap="round" />
          <path d="M24 31 L30 41" stroke="#E2E8F0" strokeWidth="4.4" strokeLinecap="round" />
          {/* Orange fire trail dot */}
          <circle cx="20" cy="5" r="2.2" fill="#FB923C" opacity="0.85" />
        </svg>
      </div>
    </div>
  );
};
