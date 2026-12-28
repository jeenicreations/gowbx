import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Printer, X, Cpu } from 'lucide-react';
import { AppState, StaffMember } from '../types';
import {
  addDaysToDateKey,
  formatDateDisplay,
  formatDuration,
  formatINR,
  formatTimeIST,
  getMonthPrefix,
} from '../utils/format';

interface SteveAssistantProps {
  state: AppState;
  selectedDate: string;
  externalCommand?: { type: 'weekly-read' | 'weekly-pdf' } | null;
  onClearExternalCommand?: () => void;
}

type SteveStage = 'idle' | 'listening' | 'scanning' | 'comparing' | 'generating' | 'ready';

/** Synthesize crisp sci-fi glitch / radar beep / data-stream tick sounds via Web Audio API. */
function playCyberSfx(kind: 'wake' | 'tick' | 'done', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    if (kind === 'wake') {
      // "Geeju-geeju" sci-fi frequency sweep glitch
      [0, 0.09].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(i === 0 ? 520 : 880, now + offset);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? 1240 : 420, now + offset + 0.075);
        g.gain.setValueAtTime(0.08, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.085);
      });
    } else if (kind === 'tick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400 + Math.random() * 500, now);
      g.gain.setValueAtTime(0.03, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else {
      // Crisp double radar confirmation beep
      [0, 0.12].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now + offset);
        g.gain.setValueAtTime(0.09, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.11);
      });
    }
  } catch {
    // ignore autoplay restriction
  }
}

function speakText(text: string, muted: boolean) {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.pitch = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // optional voice output
  }
}

export const SteveAssistant: React.FC<SteveAssistantProps> = ({
  state,
  selectedDate,
  externalCommand,
  onClearExternalCommand,
}) => {
  const [hudOpen, setHudOpen] = useState(false);
  const [stage, setStage] = useState<SteveStage>('idle');
  const [muted, setMuted] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [manualQuery, setManualQuery] = useState('');
  const [reportStaff, setReportStaff] = useState<StaffMember | null>(null);
  const [statusLine, setStatusLine] = useState('Awaiting command, Captain…');
  const [weeklyMode, setWeeklyMode] = useState(false);
  const recognitionRef = useRef<unknown>(null);

  const runReportSequence = (target: StaffMember) => {
    setHudOpen(true);
    setWeeklyMode(false);
    setReportStaff(target);
    setStage('scanning');
    setStatusLine('SCANNING WB DATABASE...');
    playCyberSfx('wake', muted);

    window.setTimeout(() => {
      setStage('comparing');
      setStatusLine('COMPARING PERFORMANCE...');
      playCyberSfx('tick', muted);
    }, 850);

    window.setTimeout(() => {
      setStage('generating');
      setStatusLine('GENERATING PDF REPORT...');
      playCyberSfx('tick', muted);
    }, 1650);

    window.setTimeout(() => {
      setStage('ready');
      setStatusLine(`REPORT READY — ${target.fullName} (${target.id})`);
      playCyberSfx('done', muted);
      speakText(
        `Yes Captain. Data for ${target.fullName} is ready. Opening comparison report now.`,
        muted
      );
    }, 2350);
  };

  const matchStaffFromText = (text: string): StaffMember | null => {
    const q = text.toLowerCase();
    const active = state.staff.filter((s) => s.active);
    if (!active.length) return null;

    // 1. Exact WBxxx ID match
    const idMatch = q.match(/\b(wb\d{1,4})\b/i);
    if (idMatch) {
      const hit = active.find((s) => s.id.toLowerCase() === idMatch[1].toLowerCase());
      if (hit) return hit;
    }
    // 2. Match nickname or full name tokens
    for (const s of active) {
      const full = s.fullName.toLowerCase();
      const nick = (s.nickname || '').toLowerCase();
      if ((nick && nick.length >= 3 && q.includes(nick)) || q.includes(full)) {
        return s;
      }
      const tokens = full.split(/\s+/).filter((t) => t.length >= 4);
      if (tokens.some((tok) => q.includes(tok))) return s;
    }
    return active[0];
  };

  const handleVoiceCommand = (rawText: string) => {
    setTranscript(rawText);
    const lower = rawText.toLowerCase();
    const woke =
      lower.includes('steve') ||
      lower.includes('rogers') ||
      lower.includes('captain') ||
      rawText.includes('స్టీవ్') ||
      rawText.includes('రోజర్స్');

    if (woke || hudOpen) {
      if (lower.includes('week') || lower.includes('weekly')) {
        setHudOpen(true);
        setWeeklyMode(true);
        setStage('ready');
        setStatusLine('WEEKLY BRIEFING READY — CAPTAIN ROGERS');
        playCyberSfx('done', muted);
        speakText('Yes Captain. Weekly performance briefing is ready.', muted);
        return;
      }
      const found = matchStaffFromText(rawText);
      if (found) runReportSequence(found);
      else {
        setHudOpen(true);
        setStage('listening');
        setStatusLine('No matching staff record found. Say a name or WB ID.');
      }
    }
  };

  // Handle external trigger from WeeklySteveCard
  useEffect(() => {
    if (!externalCommand) return;
    setHudOpen(true);
    setWeeklyMode(true);
    setReportStaff(null);
    setStage('scanning');
    setStatusLine('COMPILING WEEKLY REPORT...');
    playCyberSfx('wake', muted);
    window.setTimeout(() => {
      setStage('ready');
      setStatusLine('WEEKLY BRIEFING READY — CAPTAIN ROGERS');
      playCyberSfx('done', muted);
      if (externalCommand.type === 'weekly-read') {
        speakText(
          `Yes Captain. Weekly summary is ready across ${state.staff.filter((s) => s.active).length} active employees. Check the Needs Attention section for lowest output members.`,
          muted
        );
      } else {
        window.setTimeout(() => window.print(), 300);
      }
    }, 1100);
    onClearExternalCommand?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCommand]);

  // Web Speech API continuous listening when handsFree is enabled
  useEffect(() => {
    if (!handsFree) {
      if (recognitionRef.current) {
        try {
          (recognitionRef.current as { stop: () => void }).stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setStatusLine('Speech recognition unavailable in this browser — use text input below.');
      return;
    }

    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-IN';
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1]?.[0]?.transcript || '';
      if (last) handleVoiceCommand(last);
    };
    rec.onerror = () => {};
    try {
      rec.start();
    } catch {
      // already started
    }
    recognitionRef.current = rec;

    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree, state.staff]);

  // Compute Peer Comparison Metrics for selected employee
  const buildComparison = (target: StaffMember) => {
    const monthPrefix = getMonthPrefix(selectedDate);
    const weekStart = addDaysToDateKey(selectedDate, -6);
    const peers = state.staff.filter(
      (s) => s.active && s.department === target.department && s.role === target.role
    );
    const scoreOf = (s: StaffMember) => {
      if (s.role === 'Video Editor') {
        return state.editorWork
          .filter((w) => !w.deletedAt && w.staffId === s.id && w.date.startsWith(monthPrefix))
          .reduce((a, w) => a + w.quantity, 0);
      }
      if (s.role === 'Software Developer') {
        return state.devProjects.filter(
          (p) => !p.deletedAt && p.staffId === s.id && p.date.startsWith(monthPrefix)
        ).length;
      }
      return state.payments
        .filter((p) => !p.deletedAt && p.staffId === s.id && p.date.startsWith(monthPrefix))
        .reduce((a, p) => a + p.amountPaise, 0);
    };

    const ranked = peers
      .map((s) => ({ staff: s, score: scoreOf(s) }))
      .sort((a, b) => b.score - a.score);
    const myRank = Math.max(1, ranked.findIndex((r) => r.staff.id === target.id) + 1);
    const myScore = scoreOf(target);
    const avgScore =
      ranked.length > 0 ? ranked.reduce((a, r) => a + r.score, 0) / ranked.length : 0;
    const topScore = ranked[0]?.score || 0;
    const pctVsAvg =
      avgScore > 0 ? Math.round(((myScore - avgScore) / avgScore) * 100) : 0;

    const myAtt = state.attendance.filter(
      (a) => !a.deletedAt && a.staffId === target.id && a.date.startsWith(monthPrefix)
    );
    const totalHoursMin = myAtt.reduce((a, r) => a + (r.durationMinutes || 0), 0);
    const weekScore =
      target.role === 'Video Editor'
        ? state.editorWork
            .filter((w) => !w.deletedAt && w.staffId === target.id && w.date >= weekStart)
            .reduce((a, w) => a + w.quantity, 0)
        : state.payments
            .filter((p) => !p.deletedAt && p.staffId === target.id && p.date >= weekStart)
            .reduce((a, p) => a + p.amountPaise, 0);

    return {
      ranked,
      myRank,
      peerCount: Math.max(1, ranked.length),
      myScore,
      avgScore,
      topScore,
      weekScore,
      pctVsAvg,
      myAtt,
      totalHoursMin,
    };
  };

  return (
    <>
      {/* Sleek Floating Steve / Captain Rogers Orb */}
      <button
        type="button"
        onClick={() => {
          setHudOpen(true);
          setStage('listening');
          setStatusLine('Hey Captain! Say a name or WB ID for their PDF report.');
          playCyberSfx('wake', muted);
        }}
        title="Ask Steve / Captain Rogers (Voice AI)"
        aria-label="Open Steve Voice AI Assistant"
        className="no-print"
        style={{
          position: 'fixed',
          right: 16,
          bottom: 84,
          zIndex: 60,
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: handsFree ? '2px solid #00FF66' : '1px solid rgba(15,23,42,0.14)',
          background: handsFree ? '#041E0C' : '#0F172A',
          color: handsFree ? '#00FF66' : '#FFFFFF',
          boxShadow: handsFree
            ? '0 0 18px rgba(0,255,102,0.55)'
            : '0 8px 24px rgba(15,23,42,0.22)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Mic size={20} />
      </button>

      {/* Cyber-Green "Hacking Mode" HUD Overlay */}
      {hudOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Steve Captain Rogers Cyber HUD"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 140,
            background: 'rgba(3, 12, 6, 0.94)',
            backdropFilter: 'blur(12px)',
            color: '#00FF66',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            overflowY: 'auto',
            padding: 16,
          }}
        >
          <style>{`
            @keyframes wbMatrixPulse {
              0%, 100% { opacity: 0.25; }
              50% { opacity: 0.9; }
            }
            .wb-cyber-tube {
              height: 4px;
              border-radius: 999px;
              background: linear-gradient(90deg, rgba(0,255,102,0.1), #00FF66, rgba(0,255,102,0.1));
              box-shadow: 0 0 12px rgba(0,255,102,0.7);
              animation: wbMatrixPulse 1.6s ease-in-out infinite;
            }
          `}</style>

          <div style={{ maxWidth: 680, margin: '0 auto' }} className="stack">
            {/* Top HUD Bar */}
            <div className="row-between no-print">
              <div className="row" style={{ gap: 8 }}>
                <Cpu size={18} color="#00FF66" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.12em' }}>
                    STEVE // CAPTAIN ROGERS
                  </div>
                  <div style={{ fontSize: 10, color: '#6EE7B7' }}>+ - 01 10 01 WB-AI-CORE + -</div>
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setHandsFree((v) => !v)}
                  style={{
                    background: handsFree ? '#00FF66' : 'rgba(0,255,102,0.12)',
                    color: handsFree ? '#031206' : '#00FF66',
                    border: '1px solid #00FF66',
                    borderRadius: 999,
                    padding: '5px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {handsFree ? <Mic size={12} /> : <MicOff size={12} />}
                  {handsFree ? 'Listening' : 'Wake Mic'}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  style={{
                    background: 'rgba(0,255,102,0.12)',
                    color: '#00FF66',
                    border: '1px solid rgba(0,255,102,0.45)',
                    borderRadius: 999,
                    padding: '5px 8px',
                  }}
                  aria-label="Toggle Sound"
                >
                  {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHudOpen(false);
                    setStage('idle');
                    setWeeklyMode(false);
                  }}
                  style={{
                    background: 'rgba(0,255,102,0.12)',
                    color: '#00FF66',
                    border: '1px solid rgba(0,255,102,0.45)',
                    borderRadius: 999,
                    padding: '5px 8px',
                  }}
                  aria-label="Close Steve HUD"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="wb-cyber-tube no-print" />

            {/* Status & Quick Voice / Text Trigger */}
            <div
              className="no-print"
              style={{
                background: 'rgba(10, 46, 20, 0.55)',
                border: '1px solid rgba(0,255,102,0.45)',
                borderRadius: 14,
                padding: 12,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.06em' }}>
                [{stage.toUpperCase()}] {statusLine}
              </div>
              {transcript && (
                <div style={{ fontSize: 11, color: '#A7F3D0', marginTop: 4 }}>
                  Heard: &ldquo;{transcript}&rdquo;
                </div>
              )}
              <div className="row" style={{ marginTop: 10, gap: 6 }}>
                <input
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Type name or WB ID (e.g. WB001 or Poojitha)…"
                  style={{
                    flex: 1,
                    background: '#031206',
                    color: '#00FF66',
                    border: '1px solid rgba(0,255,102,0.5)',
                    borderRadius: 999,
                    padding: '8px 14px',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!manualQuery.trim()) return;
                    handleVoiceCommand(`Hey Captain Rogers, data for ${manualQuery}`);
                    setManualQuery('');
                  }}
                  style={{
                    background: '#00FF66',
                    color: '#031206',
                    border: 'none',
                    borderRadius: 999,
                    padding: '8px 14px',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  Run Scan
                </button>
              </div>
            </div>

            {/* Generated Employee Peer-Comparison PDF Report */}
            {stage === 'ready' && reportStaff && !weeklyMode && (() => {
              const cmp = buildComparison(reportStaff);
              const isMoney = reportStaff.role === 'Telecaller';
              const fmtVal = (v: number) =>
                isMoney ? formatINR(v) : `${Math.round(v)} ${reportStaff.role === 'Video Editor' ? 'videos' : 'projects'}`;

              return (
                <div
                  style={{
                    background: '#FFFFFF',
                    color: '#0F172A',
                    borderRadius: 16,
                    padding: 16,
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}
                  className="stack-sm"
                >
                  <div className="row-between no-print">
                    <span className="badge badge-green">PDF Ready</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => window.print()}
                    >
                      <Printer size={13} /> Download / Print PDF
                    </button>
                  </div>

                  <div className="row-between" style={{ borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 900, fontSize: 15 }}>WORLD BUILDING</div>
                      <div style={{ fontSize: 10, color: '#475569' }}>
                        GST: {state.settings.gstNumber} · {state.settings.companyEmail}
                      </div>
                      <div style={{ fontSize: 10, color: '#64748B' }}>
                        Report Date: {formatDateDisplay(selectedDate)}
                      </div>
                    </div>
                    <img
                      src={reportStaff.portraitUrl}
                      alt={reportStaff.fullName}
                      style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover' }}
                    />
                  </div>

                  <div style={{ fontSize: 13 }}>
                    <strong>{reportStaff.nickname || reportStaff.fullName}</strong> ({reportStaff.fullName}) ·{' '}
                    <strong>{reportStaff.id}</strong> · {reportStaff.department} · {reportStaff.role}
                  </div>

                  <div className="kpi-grid">
                    <div className="kpi-card">
                      <div className="kpi-label">Team Rank</div>
                      <div className="kpi-value tabular">#{cmp.myRank}/{cmp.peerCount}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">This Month</div>
                      <div className="kpi-value tabular">{fmtVal(cmp.myScore)}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Vs Avg</div>
                      <div className="kpi-value tabular">
                        {cmp.pctVsAvg >= 0 ? `+${cmp.pctVsAvg}%` : `${cmp.pctVsAvg}%`}
                      </div>
                    </div>
                  </div>

                  {/* Visual Peer Comparison Bar Chart */}
                  <div className="surface-alt stack-sm" style={{ fontSize: 12 }}>
                    <strong>Peer Comparison ({reportStaff.department} · {reportStaff.role})</strong>
                    {[
                      { label: 'This Employee', val: cmp.myScore, color: '#0F172A' },
                      { label: 'Dept Average', val: cmp.avgScore, color: '#64748B' },
                      { label: '#1 Top Performer', val: cmp.topScore, color: '#047857' },
                    ].map((bar) => {
                      const pct = cmp.topScore > 0 ? Math.min(100, (bar.val / cmp.topScore) * 100) : 0;
                      return (
                        <div key={bar.label}>
                          <div className="row-between" style={{ fontSize: 11 }}>
                            <span>{bar.label}</span>
                            <strong className="tabular">{fmtVal(bar.val)}</strong>
                          </div>
                          <div style={{ height: 7, background: '#E2E8F0', borderRadius: 999, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: bar.color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: 11, color: '#475569' }}>
                    <strong>Attendance Hours (This Month):</strong> {formatDuration(cmp.totalHoursMin)} ·{' '}
                    Records: {cmp.myAtt.length}
                    {cmp.myAtt.slice(0, 3).map((a) => (
                      <div key={a.id}>
                        {formatDateDisplay(a.date)} — In: {formatTimeIST(a.checkInUtc)} | Out:{' '}
                        {formatTimeIST(a.checkOutUtc)} ({formatDuration(a.durationMinutes)})
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Weekly Briefing Report Ready */}
            {stage === 'ready' && weeklyMode && (
              <div
                style={{
                  background: '#FFFFFF',
                  color: '#0F172A',
                  borderRadius: 16,
                  padding: 16,
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                }}
                className="stack-sm"
              >
                <div className="row-between no-print">
                  <span className="badge badge-green">Weekly Report Ready</span>
                  <button type="button" className="btn btn-primary btn-xs" onClick={() => window.print()}>
                    <Printer size={13} /> Print Weekly PDF
                  </button>
                </div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  WORLD BUILDING — Weekly Performance Briefing
                </div>
                <div style={{ fontSize: 12, color: '#475569' }}>
                  Active Staff: {state.staff.filter((s) => s.active).length} · GST: {state.settings.gstNumber} ·{' '}
                  Generated: {formatDateDisplay(selectedDate)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
