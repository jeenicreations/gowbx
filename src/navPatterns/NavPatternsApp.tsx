import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { NAV_PATTERNS, DEEP_TEAL, SIP_CREAM, SIP_GREEN } from './data';
import { PatternPhoneContent } from './PatternScreens';
import './navPatterns.css';

// step 0 = Intro, 1..7 = Pattern 01..07, 8 = Final Screen
export const NavPatternsApp: React.FC = () => {
  const [step, setStep] = useState<number>(0);
  const [introSecond, setIntroSecond] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [picked, setPicked] = useState<number>(4); // Default selected: 04 Bottom Sheet

  useEffect(() => {
    if (step !== 0) return;
    const t = window.setTimeout(() => setIntroSecond(true), 2100);
    return () => window.clearTimeout(t);
  }, [step]);

  useEffect(() => {
    if (!autoPlay) return;
    const t = window.setInterval(() => {
      setStep((s) => (s >= 8 ? 1 : s + 1));
    }, 3600);
    return () => window.clearInterval(t);
  }, [autoPlay]);

  const activeMeta = step >= 1 && step <= 7 ? NAV_PATTERNS[step - 1] : null;
  const activeAccent =
    step === 8 ? SIP_GREEN : activeMeta ? activeMeta.accent : DEEP_TEAL;
  const counterText =
    step === 0
      ? 'NAV PATTERNS · 00/07'
      : step === 8
      ? 'NAV PATTERNS · DONE'
      : `NAV PATTERNS · ${activeMeta?.num}/07`;

  return (
    <div className="np-root">
      {/* Global Top Bar */}
      <header className="np-topbar">
        <div style={{ fontWeight: 900, fontSize: 15, letterSpacing: '0.1em', color: '#111111' }}>
          WORLDBUILDING
        </div>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: activeAccent, transition: 'color 0.4s ease' }}>
          {counterText}
        </div>
      </header>

      {/* 7-Segment Smooth Progress Bar */}
      <div className="np-progress-track" aria-label="Pattern progress">
        {NAV_PATTERNS.map((p) => (
          <div key={p.id} className="np-progress-pill">
            <div
              className="np-progress-fill"
              style={{
                backgroundColor: activeAccent,
                transform: step >= p.id ? 'scaleX(1)' : 'scaleX(0)',
              }}
            />
          </div>
        ))}
      </div>

      {/* Main Stage */}
      <main className="np-main">
        {activeMeta && (
          <div className="np-ghost-num" style={{ color: activeMeta.accent }}>
            {activeMeta.num}
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* INTRO SCREEN */}
          {step === 0 && (
            <motion.section
              key="intro"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.32 }}
              style={{ textAlign: 'center', maxWidth: 680, width: '100%' }}
            >
              <span
                style={{
                  display: 'inline-block',
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: '#E5F1F2',
                  color: DEEP_TEAL,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  marginBottom: 14,
                }}
              >
                UI/UX TIPS
              </span>

              <div style={{ minHeight: 96, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AnimatePresence mode="wait">
                  {!introSecond ? (
                    <motion.h1
                      key="h1a"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.28 }}
                      style={{ fontSize: 'clamp(28px, 6vw, 46px)', fontWeight: 900, lineHeight: 1.12, margin: 0 }}
                    >
                      Stop guessing <span style={{ color: DEEP_TEAL }}>your app&apos;s navigation.</span>
                    </motion.h1>
                  ) : (
                    <motion.h1
                      key="h1b"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.28 }}
                      style={{ fontSize: 'clamp(26px, 5.4vw, 42px)', fontWeight: 900, lineHeight: 1.15, margin: 0 }}
                    >
                      7 navigation patterns <span style={{ color: DEEP_TEAL }}>every UX designer should know.</span>
                    </motion.h1>
                  )}
                </AnimatePresence>
              </div>

              {/* 7 Phones fanned in a smooth arc */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', margin: '34px 0 32px', overflowX: 'visible' }}>
                {NAV_PATTERNS.map((p, idx) => {
                  const offset = idx - 3;
                  const rot = offset * 6;
                  const y = Math.abs(offset) * 10 - (idx === 3 ? 12 : 0);
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      onClick={() => setStep(p.id)}
                      initial={{ opacity: 0, y: 36, rotate: 0 }}
                      animate={{ opacity: 1, y, rotate: rot }}
                      transition={{ type: 'spring', stiffness: 260, damping: 26, delay: idx * 0.05 }}
                      whileHover={{ y: y - 14, scale: 1.06 }}
                      className="np-fan-mini"
                      style={{
                        background: p.softBg,
                        color: p.titleColor,
                        marginLeft: idx === 0 ? 0 : -14,
                        zIndex: idx === 3 ? 5 : 4 - Math.abs(offset),
                      }}
                    >
                      <span>{p.num}</span>
                      <span style={{ fontSize: 7, marginTop: 4, letterSpacing: '0.06em', opacity: 0.8 }}>
                        {p.paletteName}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                style={{
                  height: 48,
                  padding: '0 26px',
                  borderRadius: 999,
                  border: 'none',
                  background: DEEP_TEAL,
                  color: '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  boxShadow: '0 10px 24px rgba(11,94,99,0.28)',
                }}
              >
                Start Exploring <ArrowRight size={17} />
              </button>
            </motion.section>
          )}

          {/* PATTERNS 01 - 07 */}
          {activeMeta && (
            <motion.section
              key={`pat-${activeMeta.id}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', position: 'relative', zIndex: 2 }}
            >
              {/* Hero Header above phone */}
              <div style={{ textAlign: 'center', marginBottom: 14 }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '4px 11px',
                    borderRadius: 999,
                    background: activeMeta.softBg,
                    color: activeMeta.accent,
                    border: `1px solid ${activeMeta.accent}33`,
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    marginBottom: 8,
                  }}
                >
                  PATTERN {activeMeta.num} · {activeMeta.paletteName}
                </span>
                <h2 style={{ margin: 0, fontSize: 'clamp(28px, 5vw, 38px)', fontWeight: 900, color: activeMeta.titleColor, lineHeight: 1.08 }}>
                  {activeMeta.title}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 600, color: '#3F3F46' }}>
                  {activeMeta.subtitle}
                </p>
              </div>

              {/* Stable Fixed iPhone Mockup */}
              <div className="np-phone-stage">
                <div className="np-phone">
                  <div className="np-statusbar" style={{ background: activeMeta.id === 6 ? '#2D1E4F' : activeMeta.id === 4 ? '#DCE9E4' : activeMeta.softBg, color: activeMeta.id === 6 ? '#FFFFFF' : '#111111' }}>
                    <span>9:41</span>
                    <div className="np-notch" />
                    <span style={{ fontSize: 10 }}>5G 100%</span>
                  </div>
                  <PatternPhoneContent meta={activeMeta} />
                </div>
              </div>

              {/* Example App Pills */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
                {activeMeta.examples.map((ex) => (
                  <span key={ex} className="np-example-pill">{ex}</span>
                ))}
              </div>
            </motion.section>
          )}

          {/* FINAL SCREEN (SIP THEORY #0A331E / #FEF3D6) */}
          {step === 8 && (() => {
            const pickedMeta = NAV_PATTERNS.find((p) => p.id === picked) || NAV_PATTERNS[3];
            return (
              <motion.section
                key="final"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
                style={{ textAlign: 'center', maxWidth: 680, width: '100%' }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: SIP_CREAM,
                    color: SIP_GREEN,
                    border: `1px solid ${SIP_GREEN}33`,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    marginBottom: 12,
                  }}
                >
                  SAVE THIS
                </span>
                <h2 style={{ fontSize: 'clamp(26px, 5vw, 38px)', fontWeight: 900, color: SIP_GREEN, margin: '0 0 18px', lineHeight: 1.15 }}>
                  That&apos;s all 7. Worth knowing as a UX designer.
                </h2>

                {/* 7 Fanned Phones — Selected one lifts to center */}
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', margin: '28px 0 24px' }}>
                  {NAV_PATTERNS.map((p, idx) => {
                    const isPicked = picked === p.id;
                    const offset = idx - 3;
                    return (
                      <motion.button
                        key={p.id}
                        type="button"
                        onClick={() => setPicked(p.id)}
                        animate={{
                          y: isPicked ? -26 : Math.abs(offset) * 10,
                          scale: isPicked ? 1.14 : 0.94,
                          rotate: isPicked ? 0 : offset * 5,
                        }}
                        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                        className="np-fan-mini"
                        style={{
                          background: isPicked ? p.accent : p.softBg,
                          color: isPicked ? '#FFFFFF' : p.titleColor,
                          marginLeft: idx === 0 ? 0 : -12,
                          zIndex: isPicked ? 10 : 4 - Math.abs(offset),
                        }}
                      >
                        <span>{p.num}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <div style={{ fontSize: 14, fontWeight: 700, color: '#111111', marginBottom: 10 }}>
                  Which one is your app using?
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                  {NAV_PATTERNS.map((p) => {
                    const isPicked = picked === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPicked(p.id)}
                        className="np-jump-pill"
                        style={{
                          background: isPicked ? SIP_GREEN : '#EDE9E0',
                          color: isPicked ? SIP_CREAM : '#111111',
                          borderColor: isPicked ? SIP_GREEN : 'rgba(17,17,17,0.14)',
                        }}
                      >
                        {p.num}
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: 'inline-block',
                    padding: '8px 18px',
                    borderRadius: 999,
                    background: SIP_GREEN,
                    color: SIP_CREAM,
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                  }}
                >
                  MY PICK · {pickedMeta.num} {pickedMeta.title.replace('.', '').toUpperCase()}
                </div>
              </motion.section>
            );
          })()}
        </AnimatePresence>

        {/* Bottom Controls (Always visible on steps 1..8) */}
        {step >= 1 && (
          <div className="np-controls">
            <button
              type="button"
              className="np-ctrl-btn"
              onClick={() => setAutoPlay((a) => !a)}
              style={{
                background: autoPlay ? activeAccent : '#EDE9E0',
                color: autoPlay ? '#FFFFFF' : '#111111',
              }}
            >
              {autoPlay ? <Pause size={14} /> : <Play size={14} />}
              {autoPlay ? 'Pause' : 'Auto-play'}
            </button>
            <button
              type="button"
              className="np-ctrl-btn"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <div style={{ display: 'flex', gap: 4 }}>
              {NAV_PATTERNS.map((p) => {
                const isOn = step === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStep(p.id)}
                    className="np-jump-pill"
                    style={{
                      background: isOn ? p.accent : '#EDE9E0',
                      color: isOn ? '#FFFFFF' : '#111111',
                    }}
                  >
                    {p.num}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="np-ctrl-btn"
              onClick={() => setStep((s) => Math.min(8, s + 1))}
              disabled={step === 8}
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default NavPatternsApp;
