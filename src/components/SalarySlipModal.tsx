import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  Camera,
  ArrowRight,
  Check,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { AppSettings, SalarySlipRecord, StaffMember } from '../types';
import {
  formatDateDisplay,
  formatINR,
  getTodayIST,
} from '../utils/format';

interface SalarySlipModalProps {
  open: boolean;
  staff: StaffMember;
  settings: AppSettings;
  autoIncentivePaise: number;
  autoEmergencyPaise: number;
  latestSlip?: SalarySlipRecord;
  onFinalizeSlip: (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => void;
  onRestoreCycle: (staffId: string) => void;
  onClose: () => void;
}

type PayoutScreen = 'summary' | 'printing' | 'torn' | 'finalized';

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({
  open,
  staff,
  settings,
  autoIncentivePaise,
  autoEmergencyPaise,
  latestSlip,
  onFinalizeSlip,
  onRestoreCycle,
  onClose,
}) => {
  const today = getTodayIST();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [screen, setScreen] = useState<PayoutScreen>('summary');
  const [salaryRs, setSalaryRs] = useState<string>(
    String(Math.round((staff.monthlyBasicPaise || 0) / 100))
  );
  const [proofUrl, setProofUrl] = useState<string>('');
  const [proofError, setProofError] = useState('');

  // Slide-to-pay state
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [slidePx, setSlidePx] = useState(0);
  const [sliding, setSliding] = useState(false);
  const [slideComplete, setSlideComplete] = useState(false);

  // Screen 2 printing progress
  const [printProgress, setPrintProgress] = useState(0);
  const [printDone, setPrintDone] = useState(false);

  // Screen 3 tear-off drag
  const [tearDragY, setTearDragY] = useState(0);
  const tearStartYRef = useRef<number | null>(null);

  // Screen 4 finalization & Day 1 reset
  const [dayStartsDate, setDayStartsDate] = useState(tomorrow);
  const [noteText, setNoteText] = useState(`Paid till ${today} — Day starts ${tomorrow}`);
  const [finalizeError, setFinalizeError] = useState('');
  const [cycleSaved, setCycleSaved] = useState(false);

  const slipNoRef = useRef<string>(String(Math.floor(100 + Math.random() * 899)).padStart(4, '0'));

  useEffect(() => {
    if (!open) return;
    setScreen('summary');
    setSalaryRs(String(Math.round((staff.monthlyBasicPaise || 0) / 100)));
    setProofUrl('');
    setProofError('');
    setSlidePx(0);
    setSliding(false);
    setSlideComplete(false);
    setPrintProgress(0);
    setPrintDone(false);
    setTearDragY(0);
    setDayStartsDate(tomorrow);
    setNoteText(`Paid till ${today} — Day starts ${tomorrow}`);
    setFinalizeError('');
    setCycleSaved(false);
    slipNoRef.current = String(Math.floor(100 + Math.random() * 899)).padStart(4, '0');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, staff.id]);

  // Animate thermal receipt printing step-by-step on Screen 2
  useEffect(() => {
    if (screen !== 'printing') return;
    setPrintProgress(0);
    setPrintDone(false);
    let current = 0;
    const interval = window.setInterval(() => {
      // Slight thermal jitter increments
      const step = current < 80 ? 6 + Math.random() * 6 : 8;
      current = Math.min(100, current + step);
      setPrintProgress(current);
      if (current >= 100) {
        window.clearInterval(interval);
        window.setTimeout(() => setPrintDone(true), 180);
      }
    }, 115);
    return () => window.clearInterval(interval);
  }, [screen]);

  if (!open) return null;

  const salaryPaise = Math.max(0, Math.round((Number(salaryRs) || 0) * 100));
  const netPayablePaise = Math.max(0, salaryPaise + autoIncentivePaise - autoEmergencyPaise);
  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const handleProofUpload = (file?: File) => {
    if (!file) return;
    setProofError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProofUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Slide-to-pay pointer handlers
  const getMaxSlide = () => {
    const w = trackRef.current?.clientWidth || 300;
    return Math.max(120, w - 58);
  };

  const handleSlideStart = (e: React.PointerEvent) => {
    if (slideComplete) return;
    setSliding(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleSlideMove = (e: React.PointerEvent) => {
    if (!sliding || slideComplete || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(getMaxSlide(), e.clientX - rect.left - 26));
    setSlidePx(x);
  };

  const handleSlideEnd = () => {
    if (!sliding || slideComplete) return;
    setSliding(false);
    const max = getMaxSlide();
    if (slidePx >= max * 0.78) {
      setSlidePx(max);
      setSlideComplete(true);
      if (navigator.vibrate) navigator.vibrate(25);
      window.setTimeout(() => setScreen('printing'), 420);
    } else {
      setSlidePx(0);
    }
  };

  const triggerTearOff = () => {
    if (!printDone) return;
    if (navigator.vibrate) navigator.vibrate([15, 25, 15]);
    setScreen('torn');
    window.setTimeout(() => setScreen('finalized'), 520);
  };

  const handleTearPointerDown = (e: React.PointerEvent) => {
    if (!printDone) return;
    tearStartYRef.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleTearPointerMove = (e: React.PointerEvent) => {
    if (tearStartYRef.current === null || !printDone) return;
    const dy = Math.max(0, Math.min(130, e.clientY - tearStartYRef.current));
    setTearDragY(dy);
  };

  const handleTearPointerUp = () => {
    if (tearStartYRef.current === null) return;
    tearStartYRef.current = null;
    if (tearDragY >= 46) {
      triggerTearOff();
    } else {
      setTearDragY(0);
    }
  };

  const handleDoneReset = () => {
    if (!proofUrl) {
      setFinalizeError('Upload payment screenshot (Gallery or Camera) first.');
      return;
    }
    if (!noteText.trim()) {
      setFinalizeError('Enter a Note / Day Starts confirmation.');
      return;
    }
    setFinalizeError('');
    onFinalizeSlip({
      staffId: staff.id,
      monthLabel,
      paidDate: today,
      dayStartsDate,
      keyNote: noteText.trim(),
      salaryPaise,
      incentivePaise: autoIncentivePaise,
      emergencyPaise: autoEmergencyPaise,
      netPayablePaise,
    });
    setCycleSaved(true);
  };

  const isDarkScreen = screen === 'printing' || screen === 'torn' || screen === 'finalized';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 130,
        background: 'rgba(0,0,0,0.82)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
      role="dialog"
      aria-modal="true"
    >
      <style>{`
        .wbp-frame {
          position: relative;
          width: 100%;
          max-width: 390px;
          height: min(760px, 94vh);
          border-radius: 30px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 24px 64px rgba(0,0,0,0.65);
          transition: background 0.36s ease, color 0.36s ease;
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Plus Jakarta Sans', sans-serif;
        }
        .wbp-light {
          background: #FFFFFF;
          color: #111111;
        }
        .wbp-dark {
          background: #000000;
          color: #FFFFFF;
        }
        .wbp-receipt {
          width: 300px;
          background: #FFFFFF;
          color: #111111;
          font-family: ui-monospace, 'SF Mono', 'Courier New', monospace;
          padding: 16px 16px 24px;
          margin: 0 auto;
          box-shadow: 0 18px 36px rgba(0,0,0,0.5);
          position: relative;
          clip-path: polygon(
            0 0, 100% 0, 100% 96%,
            96% 100%, 92% 96%, 88% 100%, 84% 96%, 80% 100%, 76% 96%, 72% 100%,
            68% 96%, 64% 100%, 60% 96%, 56% 100%, 52% 96%, 48% 100%, 44% 96%,
            40% 100%, 36% 96%, 32% 100%, 28% 96%, 24% 100%, 20% 96%, 16% 100%,
            12% 96%, 8% 100%, 4% 96%, 0 100%
          );
          transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
          user-select: none;
        }
        .wbp-receipt-torn {
          clip-path: polygon(
            0 3%, 4% 0, 9% 3%, 14% 0, 20% 4%, 26% 0, 32% 3%, 39% 0, 45% 4%, 51% 0,
            57% 3%, 63% 0, 70% 4%, 76% 0, 82% 3%, 88% 0, 94% 3%, 100% 0,
            100% 96%, 96% 100%, 92% 96%, 88% 100%, 84% 96%, 80% 100%, 76% 96%, 72% 100%,
            68% 96%, 64% 100%, 60% 96%, 56% 100%, 52% 96%, 48% 100%, 44% 96%,
            40% 100%, 36% 96%, 32% 100%, 28% 96%, 24% 100%, 20% 96%, 16% 100%,
            12% 96%, 8% 100%, 4% 96%, 0 100%
          );
        }
        .wbp-stamp {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 2px solid #DC2626;
          color: #DC2626;
          font-size: 8px;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          line-height: 1.05;
          transform: rotate(-12deg);
        }
        @keyframes wbpSheetUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>

      <div className={`wbp-frame ${isDarkScreen ? 'wbp-dark' : 'wbp-light'}`}>
        {/* ==================== SCREEN 1: SALARY SUMMARY & SLIDE TO PAY ==================== */}
        {screen === 'summary' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '16px 18px 20px', overflowY: 'auto' }}>
            {/* Top Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <button
                type="button"
                onClick={onClose}
                style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid #E5E7EB', background: '#F9FAFB', color: '#111111', display: 'grid', placeItems: 'center' }}
                aria-label="Close"
              >
                <X size={16} />
              </button>
              <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.1em' }}>WORLD BUILDING</div>
              <div style={{ width: 34 }} />
            </div>

            {/* Employee Photo Card with Department Pill Top-Right */}
            <div
              style={{
                position: 'relative',
                borderRadius: 20,
                overflow: 'hidden',
                background: '#111111',
                height: 168,
                marginBottom: 16,
                flexShrink: 0,
              }}
            >
              <img
                src={staff.portraitUrl}
                alt={staff.fullName}
                style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.92 }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  background: '#FFFFFF',
                  color: '#111111',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 999,
                }}
              >
                {staff.department}
              </span>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  padding: '18px 14px 12px',
                  background: 'linear-gradient(to top, rgba(0,0,0,0.82), transparent)',
                  color: '#FFFFFF',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 800 }}>{staff.fullName}</div>
                <div style={{ fontSize: 11, opacity: 0.85 }}>{staff.id} · {staff.role}</div>
              </div>
            </div>

            {/* Breakdown List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Base Salary</div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>Monthly Pay</div>
                </div>
                <input
                  type="number"
                  min={0}
                  value={salaryRs}
                  onChange={(e) => setSalaryRs(e.target.value)}
                  style={{
                    width: 110,
                    textAlign: 'right',
                    fontSize: 15,
                    fontWeight: 700,
                    border: '1px solid #E5E7EB',
                    borderRadius: 10,
                    padding: '5px 8px',
                    background: '#F9FAFB',
                    color: '#111111',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Incentives</div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>Auto-synced ({staff.id})</div>
                </div>
                <div className="tabular" style={{ fontSize: 15, fontWeight: 700 }}>
                  +{formatINR(autoIncentivePaise)}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Emergency</div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>Advance / Deduction</div>
                </div>
                <div className="tabular" style={{ fontSize: 15, fontWeight: 700, color: autoEmergencyPaise > 0 ? '#DC2626' : '#111111' }}>
                  −{formatINR(autoEmergencyPaise)}
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: 12, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Net Payable / UPI or Bank</div>
              <div className="tabular" style={{ fontSize: 22, fontWeight: 900 }}>{formatINR(netPayablePaise)}</div>
            </div>

            {/* Payment Proof Upload: Gallery + Camera side-by-side */}
            <div style={{ marginTop: 'auto', marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Payment Proof Screenshot
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '9px 10px',
                    borderRadius: 12,
                    border: '1px solid #D1D5DB',
                    background: '#F9FAFB',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <ImageIcon size={15} /> Gallery
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleProofUpload(e.target.files?.[0])} />
                </label>
                <label
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '9px 10px',
                    borderRadius: 12,
                    border: '1px solid #D1D5DB',
                    background: '#F9FAFB',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Camera size={15} /> Camera
                  <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => handleProofUpload(e.target.files?.[0])} />
                </label>
                {proofUrl && (
                  <img
                    src={proofUrl}
                    alt="Payment proof"
                    style={{ width: 38, height: 38, borderRadius: 9, objectFit: 'cover', border: '1.5px solid #111111' }}
                  />
                )}
              </div>
            </div>

            {/* Slide to Pay Pill */}
            <div
              ref={trackRef}
              style={{
                position: 'relative',
                height: 54,
                borderRadius: 999,
                background: '#111111',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                touchAction: 'none',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 700,
                  opacity: slideComplete ? 0 : Math.max(0.25, 1 - slidePx / 160),
                  transition: 'opacity 0.15s ease',
                  pointerEvents: 'none',
                }}
              >
                Slide to pay
              </span>
              <div
                onPointerDown={handleSlideStart}
                onPointerMove={handleSlideMove}
                onPointerUp={handleSlideEnd}
                onPointerCancel={handleSlideEnd}
                style={{
                  position: 'absolute',
                  left: 4,
                  top: 4,
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  background: '#FFFFFF',
                  color: '#111111',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'grab',
                  transform: `translateX(${slidePx}px)`,
                  transition: sliding ? 'none' : 'transform 0.3s cubic-bezier(0.34, 1.4, 0.64, 1)',
                  boxShadow: '0 3px 10px rgba(0,0,0,0.35)',
                }}
              >
                {slideComplete ? <Check size={20} strokeWidth={3} /> : <ArrowRight size={20} />}
              </div>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 2 & 3: PRINTING & TEAR-OFF ==================== */}
        {(screen === 'printing' || screen === 'torn') && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '20px 18px 22px', alignItems: 'center' }}>
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <button
                type="button"
                onClick={onClose}
                style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #262626', background: '#111111', color: '#FFFFFF', display: 'grid', placeItems: 'center' }}
              >
                <X size={15} />
              </button>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#FFFFFF' }}>Payment approved</div>
              <div style={{ width: 32 }} />
            </div>

            {/* Thermal Printer Slot */}
            <div
              style={{
                width: 324,
                height: 12,
                borderRadius: 999,
                background: '#171717',
                border: '1px solid #2E2E2E',
                boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.9)',
                zIndex: 5,
                flexShrink: 0,
              }}
            />

            {/* Receipt Viewport */}
            <div
              style={{
                width: '100%',
                flex: 1,
                overflow: 'hidden',
                marginTop: -4,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
              }}
            >
              <div
                onPointerDown={handleTearPointerDown}
                onPointerMove={handleTearPointerMove}
                onPointerUp={handleTearPointerUp}
                onPointerCancel={handleTearPointerUp}
                className={`wbp-receipt ${screen === 'torn' || tearDragY > 18 ? 'wbp-receipt-torn' : ''}`}
                style={{
                  transform:
                    screen === 'torn'
                      ? 'translateY(48px) rotate(-3deg) scale(0.95)'
                      : `translateY(${-(100 - printProgress) * 1.05}% ) translateY(${tearDragY}px) rotate(${
                          tearDragY * -0.04
                        }deg)`,
                  cursor: printDone ? 'grab' : 'default',
                  touchAction: 'none',
                }}
              >
                {/* 1. Header */}
                <div style={{ textAlign: 'center', borderBottom: '1px dashed #9CA3AF', paddingBottom: 8, marginBottom: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 800 }}>WORLD BUILDING</div>
                  <div style={{ fontSize: 9 }}>GST: {settings.gstNumber}</div>
                  <div style={{ fontSize: 9, color: '#6B7280' }}>{formatDateDisplay(today)} · {staff.fullName} ({staff.id})</div>
                  <div style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.05, marginTop: 4, textDecoration: 'underline' }}>
                    {slipNoRef.current}
                  </div>
                </div>

                {/* 2. Proof indicator */}
                {proofUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 9, color: '#374151' }}>
                    <img src={proofUrl} alt="Proof" style={{ width: 22, height: 22, borderRadius: 4, objectFit: 'cover' }} />
                    <span>Payment proof attached ✓</span>
                  </div>
                )}

                {/* 3. Net Total & Breakdown */}
                <div style={{ fontSize: 11, borderBottom: '1px dashed #9CA3AF', paddingBottom: 8, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Base Salary</span>
                    <span>{formatINR(salaryPaise)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Incentives</span>
                    <span>+{formatINR(autoIncentivePaise)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Emergency</span>
                    <span>−{formatINR(autoEmergencyPaise)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 14, marginTop: 5 }}>
                    <span>NET TOTAL</span>
                    <span>{formatINR(netPayablePaise)}</span>
                  </div>
                </div>

                {/* 4. Paid / Tear to finalize + 2 red circular stamps */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div className="wbp-stamp">PAID<br />WB</div>
                  <div style={{ textAlign: 'center', fontSize: 9, fontWeight: 700, color: '#DC2626' }}>
                    Paid / Tear<br />to finalize
                  </div>
                  <div className="wbp-stamp" style={{ transform: 'rotate(10deg)' }}>PROP<br />SIGN</div>
                </div>

                {/* 5. Barcode */}
                <div
                  style={{
                    height: 30,
                    background:
                      'repeating-linear-gradient(90deg, #111 0px, #111 2px, #fff 2px, #fff 4px, #111 4px, #111 5px, #fff 5px, #fff 8px, #111 8px, #111 11px, #fff 11px, #fff 13px)',
                    marginBottom: 4,
                  }}
                />
                <div style={{ textAlign: 'center', fontSize: 8, color: '#6B7280' }}>
                  WB-{staff.id}-{slipNoRef.current}
                </div>
              </div>
            </div>

            {/* Bottom Action */}
            <div style={{ width: '100%', textAlign: 'center', marginTop: 10 }}>
              {printDone && (
                <div style={{ fontSize: 11, color: '#9CA3AF', marginBottom: 6 }}>
                  {tearDragY > 20 ? 'Release to complete tear' : 'or pull the receipt down'}
                </div>
              )}
              <button
                type="button"
                disabled={!printDone}
                onClick={triggerTearOff}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 50,
                  borderRadius: 999,
                  border: 'none',
                  overflow: 'hidden',
                  background: printDone ? '#FFFFFF' : '#262626',
                  color: printDone ? '#000000' : '#9CA3AF',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: printDone ? 'pointer' : 'default',
                }}
              >
                {!printDone && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${printProgress}%`,
                      background: 'rgba(255,255,255,0.14)',
                      transition: 'width 0.1s linear',
                    }}
                  />
                )}
                <span style={{ position: 'relative' }}>
                  {!printDone
                    ? 'Printing payslip'
                    : tearDragY > 20
                    ? 'Let go to finalize'
                    : 'Tear off'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 4: CYCLE FINALIZATION & DAY 1 RESET ==================== */}
        {screen === 'finalized' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative', justifyContent: 'space-between' }}>
            <div style={{ padding: '18px 18px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={onClose}
                style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #262626', background: '#111111', color: '#FFFFFF', display: 'grid', placeItems: 'center' }}
              >
                <X size={15} />
              </button>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#FFFFFF' }}>
                Cycle Started • {formatDateDisplay(dayStartsDate)}
              </div>
              <div style={{ width: 32 }} />
            </div>

            {/* Torn payslip softly behind top */}
            <div style={{ opacity: 0.4, transform: 'scale(0.68) translateY(-28px)', pointerEvents: 'none' }}>
              <div className="wbp-receipt wbp-receipt-torn" style={{ paddingBottom: 14 }}>
                <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 12 }}>WORLD BUILDING · {slipNoRef.current}</div>
                <div style={{ textAlign: 'center', fontSize: 18, fontWeight: 900, marginTop: 4 }}>{formatINR(netPayablePaise)}</div>
              </div>
            </div>

            {/* White Rounded Bottom Sheet */}
            <div
              style={{
                background: '#FFFFFF',
                color: '#111111',
                borderRadius: '26px 26px 0 0',
                padding: '20px 20px 24px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                animation: 'wbpSheetUp 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Payment Status</span>
                <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 800, letterSpacing: '0.06em' }}>PAID</span>
              </div>

              <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: '-0.02em' }}>
                Day 1 starts now
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#4B5563' }}>Day Starts Date</label>
                <input
                  type="date"
                  value={dayStartsDate}
                  onChange={(e) => {
                    setDayStartsDate(e.target.value);
                    setNoteText(`Paid till ${today} — Day starts ${e.target.value}`);
                  }}
                  style={{ border: '1px solid #D1D5DB', borderRadius: 9, padding: '5px 8px', fontSize: 12 }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Note / Day Starts *</label>
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Paid till 23rd — Day starts 24th"
                  style={{ border: '1px solid #D1D5DB', borderRadius: 10, padding: '9px 11px', fontSize: 13 }}
                />
              </div>

              {/* Proof badge or quick upload */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                {proofUrl ? (
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#111111', background: '#F3F4F6', padding: '5px 10px', borderRadius: 999 }}>
                    Screenshot Attached ✓
                  </span>
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, border: '1px solid #D1D5DB', padding: '5px 9px', borderRadius: 8, cursor: 'pointer' }}>
                      Gallery <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleProofUpload(e.target.files?.[0])} />
                    </label>
                    <label style={{ fontSize: 11, fontWeight: 700, border: '1px solid #D1D5DB', padding: '5px 9px', borderRadius: 8, cursor: 'pointer' }}>
                      Camera <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => handleProofUpload(e.target.files?.[0])} />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{ fontSize: 12, fontWeight: 700, background: 'transparent', border: '1px solid #D1D5DB', borderRadius: 8, padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Printer size={13} /> PDF
                </button>
              </div>

              {finalizeError && (
                <div style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>{finalizeError}</div>
              )}
              {proofError && (
                <div style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>{proofError}</div>
              )}

              {cycleSaved ? (
                <button
                  type="button"
                  onClick={onClose}
                  style={{ width: '100%', height: 48, borderRadius: 999, border: 'none', background: '#111111', color: '#FFFFFF', fontSize: 14, fontWeight: 800 }}
                >
                  Reset Complete — Close
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDoneReset}
                  style={{ width: '100%', height: 48, borderRadius: 999, border: 'none', background: '#111111', color: '#FFFFFF', fontSize: 14, fontWeight: 800 }}
                >
                  Done
                </button>
              )}

              {(cycleSaved || staff.salaryCycleStartDate || latestSlip) && (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreCycle(staff.id);
                    setCycleSaved(false);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#6B7280',
                    fontSize: 12,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: 2,
                  }}
                >
                  <RotateCcw size={12} /> Restore previous cycle
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
