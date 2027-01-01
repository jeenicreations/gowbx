import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import { compareVideoFrameToDescriptor, extractFaceDescriptor } from '../lib/faceMatch';
import { hasUploadedFacePhoto } from '../utils/format';

interface FullScreenFaceScannerProps {
  open: boolean;
  action: 'in' | 'out';
  staffName: string;
  staffId: string;
  registeredFaceUrl: string;
  testMode?: boolean;
  busy?: boolean;
  onSubmit: (snapshotDataUrl: string) => void;
  onClose: () => void;
}

export const FullScreenFaceScanner: React.FC<FullScreenFaceScannerProps> = ({
  open,
  action,
  staffName,
  staffId,
  registeredFaceUrl,
  testMode = false,
  busy = false,
  onSubmit,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const refDescRef = useRef<Float32Array | null>(null);
  const inFlightRef = useRef(false);
  const intervalRef = useRef<number | null>(null);

  const stopStreamAndTimer = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    inFlightRef.current = false;
  };

  const [matched, setMatched] = useState(false);
  const [statusText, setStatusText] = useState('Initializing camera & face models…');
  const [modelReady, setModelReady] = useState(false);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setMatched(false);
    setModelReady(false);
    setStatusText('Opening camera…');

    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', aspectRatio: { ideal: 9 / 16 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) {
          setStatusText('Camera access denied. Allow camera permission to verify face.');
        }
        return;
      }

      if (testMode) {
        if (!cancelled) {
          setModelReady(true);
          setMatched(true);
          setStatusText('Face Matched! Tap Submit (Test Mode)');
        }
        return;
      }

      if (!hasUploadedFacePhoto(registeredFaceUrl)) {
        if (!cancelled) {
          setStatusText('Error: No registered face photo uploaded for this employee.');
        }
        return;
      }

      setStatusText('Loading face recognition models…');
      try {
        const desc = await extractFaceDescriptor(registeredFaceUrl);
        if (cancelled) return;
        if (!desc) {
          setStatusText('No clear face found in registered photo. Re-upload in Staff Details.');
          return;
        }
        refDescRef.current = desc;
        setModelReady(true);
        setStatusText('Face Not Matched — Attendance Not Ready');

        // Throttled detection: run once every 1100ms to prevent phone heating & lag
        intervalRef.current = window.setInterval(async () => {
          if (cancelled || inFlightRef.current) return;
          const v = videoRef.current;
          if (!v || v.readyState < 2 || !refDescRef.current) return;
          inFlightRef.current = true;
          try {
            const res = await compareVideoFrameToDescriptor(v, refDescRef.current);
            if (!cancelled) {
              setMatched(res.matched);
              setStatusText(
                res.matched
                  ? 'Face Matched! Tap Submit'
                  : 'Face Not Matched — Attendance Not Ready'
              );
            }
          } catch {
            if (!cancelled) {
              setMatched(false);
              setStatusText('Face Not Matched — Attendance Not Ready');
            }
          } finally {
            inFlightRef.current = false;
          }
        }, 1100);
      } catch (err) {
        if (!cancelled) {
          setStatusText(
            err instanceof Error ? err.message : 'Failed to load face recognition models.'
          );
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      stopStreamAndTimer();
      refDescRef.current = null;
    };
  }, [open, registeredFaceUrl, testMode]);

  if (!open) return null;

  const handleManualSubmit = () => {
    if (!matched || busy) return;
    let snapshot = '';
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = 480;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, 480, 480);
        snapshot = c.toDataURL('image/jpeg', 0.8);
      }
    }
    stopStreamAndTimer();
    onSubmit(snapshot);
  };

  const frameColor = matched ? '#10B981' : '#EF4444';
  const frameGlow = matched
    ? '0 0 0 4px rgba(16, 185, 129, 0.35), 0 0 28px rgba(16, 185, 129, 0.55)'
    : '0 0 0 4px rgba(239, 68, 68, 0.3), 0 0 24px rgba(239, 68, 68, 0.45)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full-Screen Face Attendance Scanner"
      className="fixed inset-0 w-screen h-[100dvh] z-50"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 9999,
        background: '#000000',
        overflow: 'hidden',
      }}
    >
      {/* Full-screen 9:16 live camera video */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          transform: 'scaleX(-1)',
          background: '#000000',
        }}
      />

      {/* Top Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: 'calc(env(safe-area-inset-top, 12px) + 12px) 16px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 3,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.7), transparent)',
          color: '#FFFFFF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src={registeredFaceUrl}
            alt={staffName}
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              objectFit: 'cover',
              border: `2px solid ${frameColor}`,
            }}
          />
          <div>
            <div style={{ fontSize: 13, fontWeight: 800 }}>
              {staffId} · {action === 'in' ? 'Morning Check-In' : 'Evening Check-Out'}
            </div>
            <div style={{ fontSize: 11, color: '#E5E7EB' }}>{staffName}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.28)',
            background: 'rgba(0,0,0,0.55)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={20} />
        </button>
      </div>

      {/* Centered Face Guide Box (RED = Not Matched, GREEN = Matched) with Dark Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 2,
          gap: 18,
        }}
      >
        <div
          style={{
            width: 'min(82vw, 320px)',
            aspectRatio: '1 / 1',
            borderRadius: 28,
            border: `4px solid ${frameColor}`,
            boxShadow: `${frameGlow}, 0 0 0 9999px rgba(0, 0, 0, 0.46)`,
            transition: 'border-color 220ms ease, box-shadow 220ms ease',
          }}
        />

        {/* Status Pill Directly Below the Frame */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '9px 16px',
            borderRadius: 999,
            background: matched ? 'rgba(16, 185, 129, 0.92)' : 'rgba(239, 68, 68, 0.92)',
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 800,
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            maxWidth: '88vw',
            textAlign: 'center',
          }}
        >
          {!modelReady && !testMode ? (
            <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} />
          ) : matched ? (
            <CheckCircle2 size={16} />
          ) : (
            <ShieldAlert size={16} />
          )}
          <span>{statusText}</span>
        </div>
      </div>

      {/* Bottom Anchored Submit Attendance Button */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: '18px 20px calc(env(safe-area-inset-bottom, 16px) + 18px)',
          background: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
          zIndex: 3,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <button
          type="button"
          disabled={!matched || busy}
          onClick={handleManualSubmit}
          style={{
            width: '100%',
            maxWidth: 360,
            padding: '15px 20px',
            borderRadius: 999,
            border: 'none',
            background: matched ? '#10B981' : '#3F3F46',
            color: matched ? '#FFFFFF' : '#A1A1AA',
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: '0.02em',
            cursor: matched && !busy ? 'pointer' : 'not-allowed',
            opacity: matched && !busy ? 1 : 0.72,
            boxShadow: matched ? '0 10px 28px rgba(16,185,129,0.4)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {busy ? (
            <>
              <Loader2 size={18} style={{ animation: 'spin 0.8s linear infinite' }} />
              Submitting…
            </>
          ) : matched ? (
            <>
              <CheckCircle2 size={18} />
              Submit Attendance
            </>
          ) : (
            'Submit Attendance (Face Required)'
          )}
        </button>
      </div>
    </div>
  );
};
