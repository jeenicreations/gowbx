import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Copy,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  X,
  ScanFace,
  Cake,
  Send,
  MessageCircle,
  Fingerprint,
} from 'lucide-react';
import { verifyBiometric } from '../lib/biometric';
import { auth } from '../lib/firebase';
import { verifyFaceMatch } from '../lib/faceMatch';
import { playAttendanceSuccessChime } from '../lib/sound';
import { AppState, Department, StaffMember, StaffMessage } from '../types';
import {
  checkGeofence,
  formatDateDisplay,
  formatDuration,
  formatTimeIST,
  hasUploadedFacePhoto,
  isBirthdayToday,
  toWhatsAppUrl,
} from '../utils/format';

interface AttendanceViewProps {
  state: AppState;
  selectedDate: string;
  onCopyText: (text: string, label: string) => void;
  onRecordPunch: (
    staffId: string,
    date: string,
    branchId: string,
    lat: number,
    lng: number,
    accuracyM: number,
    capturedPhotoUrl?: string,
    method?: 'face' | 'biometric'
  ) => { ok: boolean; message: string };
  onSubmitExceptionReason: (staffId: string, date: string, reason: string) => void;
  onOwnerOverrideAttendance: (
    recordId: string,
    status: 'Full day' | 'Half day' | 'Absent' | 'Half day' | 'Leave'
  ) => void;
  onSendMessage: (
    staffId: string,
    category: StaffMessage['category'],
    text: string
  ) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  state,
  selectedDate,
  onCopyText,
  onRecordPunch,
  onOwnerOverrideAttendance,
  onSendMessage,
}) => {
  const [mode, setMode] = useState<'links' | 'vb-kiosk'>('links');
  const [deptFilter, setDeptFilter] = useState<Department>('IT');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [personalStaff, setPersonalStaff] = useState<StaffMember | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [kioskStaffId, setKioskStaffId] = useState(state.staff[0]?.id || 'WB001');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [scanDone, setScanDone] = useState(false);
  const [scanStatusMsg, setScanStatusMsg] = useState('');
  const [bioChecking, setBioChecking] = useState(false);

  const handleBiometricCheckIn = async (targetStaff: StaffMember) => {
    if (bioChecking) return;
    if (!auth?.currentUser?.phoneNumber) {
      setScanDone(false);
      setScanStatusMsg(
        'Please log in with your authorized Mobile Number + OTP first before using Biometric Check-In.'
      );
      return;
    }
    setBioChecking(true);
    setScanDone(false);
    setScanStatusMsg('Checking Ongole Branch GPS radius…');

    if (!navigator.geolocation) {
      setScanStatusMsg('GPS is not supported on this device.');
      setBioChecking(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyM = pos.coords.accuracy;
        const geo = checkGeofence(lat, lng, state.settings.branches);
        if (!geo || !geo.inside) {
          const dist = geo ? Math.round(geo.distanceMeters) : 0;
          const nearestName = geo?.nearest.name || 'office branch';
          setScanStatusMsg(
            `Outside office geofence (${dist} m from ${nearestName}). Move inside Ongole Branch 1 or Branch 2 radius.`
          );
          setBioChecking(false);
          return;
        }

        setScanStatusMsg('GPS verified! Confirming Fingerprint / Face…');
        try {
          const verified = await verifyBiometric();
          if (!verified) {
            setScanStatusMsg('Biometric verification failed. Attendance not marked.');
            return;
          }
          const res = onRecordPunch(
            targetStaff.id,
            selectedDate,
            geo.nearest.id,
            lat,
            lng,
            accuracyM,
            undefined,
            'biometric'
          );
          setScanDone(res.ok);
          setScanStatusMsg(
            res.ok ? `Biometric Check-In Done (${geo.nearest.name})` : res.message
          );
        } catch (err) {
          setScanStatusMsg(
            err instanceof Error
              ? err.message
              : 'Biometric sensor not available on this device — use OTP login instead.'
          );
        } finally {
          setBioChecking(false);
        }
      },
      (err) => {
        setScanStatusMsg(
          `GPS required (${err.message}). Enable location inside Ongole Branch 1 or Branch 2.`
        );
        setBioChecking(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };
  const [gpsPreviewBranchId, setGpsPreviewBranchId] = useState(
    state.settings.branches[0]?.id || 'ongole-branch-1'
  );
  const [msgCategory, setMsgCategory] = useState<StaffMessage['category']>('Absence');
  const [msgText, setMsgText] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const performAutoCaptureAndSubmit = async (targetStaff: StaffMember, isKiosk: boolean) => {
    if (!hasUploadedFacePhoto(targetStaff.portraitUrl)) {
      setScanDone(false);
      setScanStatusMsg(
        'Face photo not uploaded. Please upload staff face photo in Staff Details first.'
      );
      return;
    }

    let snapshot: string | undefined;
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, 480, 480);
        snapshot = canvas.toDataURL('image/jpeg', 0.85);
      }
    }
    if (!snapshot) {
      setScanDone(false);
      setScanStatusMsg('Live camera frame required for strict face verification.');
      return;
    }
    setCapturedPhoto(snapshot);
    setScanDone(false);
    setScanStatusMsg('Verifying face match against registered staff photo…');

    const matchRes = await verifyFaceMatch(targetStaff.portraitUrl, snapshot);
    if (!matchRes.matched) {
      setScanDone(false);
      setScanStatusMsg(matchRes.message);
      return;
    }

    const submitWithCoords = (lat: number, lng: number, accuracyM: number) => {
      const geo = checkGeofence(lat, lng, state.settings.branches);
      if (!geo || !geo.inside) {
        const dist = geo ? Math.round(geo.distanceMeters) : 0;
        const nearestName = geo?.nearest.name || 'office branch';
        setScanDone(false);
        setScanStatusMsg(
          `Outside office geofence (${dist} m from ${nearestName}). Move inside Ongole Branch 1 or Branch 2 radius to check in.`
        );
        return;
      }
      const res = onRecordPunch(
        targetStaff.id,
        selectedDate,
        geo.nearest.id,
        lat,
        lng,
        accuracyM,
        snapshot
      );
      setScanDone(res.ok);
      if (res.ok) {
        playAttendanceSuccessChime();
        setScanStatusMsg('Attendance is Done!');
      } else {
        setScanStatusMsg(res.message);
      }

      if (isKiosk && res.ok) {
        window.setTimeout(() => {
          setCapturedPhoto(null);
          setScanDone(false);
          setScanStatusMsg('Ready for next employee…');
        }, 1900);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => submitWithCoords(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        (err) => {
          setScanDone(false);
          setScanStatusMsg(
            `GPS required (${err.message}). Enable location inside Ongole Branch 1 or Branch 2.`
          );
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    } else {
      setScanDone(false);
      setScanStatusMsg('GPS is not supported on this device.');
    }
  };

  useEffect(() => {
    const active = scannerOpen || mode === 'vb-kiosk';
    if (!active) {
      stopCamera();
      return;
    }
    let cancelled = false;
    setCapturedPhoto(null);
    setScanDone(false);
    setScanStatusMsg('Detecting face & GPS… Auto-capturing');

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode }, audio: false })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          stopCamera();
          streamRef.current = stream;
          if (videoRef.current) videoRef.current.srcObject = stream;
          // Auto-capture automatically after face lock (only in personal link mode)
          if (scannerOpen && personalStaff) {
            autoTimerRef.current = window.setTimeout(() => {
              performAutoCaptureAndSubmit(personalStaff, false);
            }, 1600);
          }
        })
        .catch(() => {
          if (!cancelled && scannerOpen && personalStaff) {
            autoTimerRef.current = window.setTimeout(() => {
              performAutoCaptureAndSubmit(personalStaff, false);
            }, 1200);
          }
        });
    } else if (scannerOpen && personalStaff) {
      autoTimerRef.current = window.setTimeout(() => {
        performAutoCaptureAndSubmit(personalStaff, false);
      }, 1200);
    }

    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannerOpen, mode, facingMode, personalStaff?.id]);

  const deptStaff = useMemo(
    () =>
      state.staff.filter((s) => {
        if (!s.active || s.department !== deptFilter) return false;
        if (roleFilter !== 'All' && s.role !== roleFilter) return false;
        return true;
      }),
    [state.staff, deptFilter, roleFilter]
  );

  const availableRoles =
    deptFilter === 'IT'
      ? ['All', 'Telecaller', 'Software Developer']
      : ['All', 'Telecaller', 'Video Editor'];

  const personalAtt = personalStaff
    ? state.attendance.find(
        (a) => !a.deletedAt && a.staffId === personalStaff.id && a.date === selectedDate
      )
    : undefined;

  const attendedTodayIds = new Set(
    state.attendance
      .filter((a) => !a.deletedAt && a.date === selectedDate && Boolean(a.checkInUtc))
      .map((a) => a.staffId)
  );
  const itAttendedCount = state.staff.filter(
    (s) => s.active && s.department === 'IT' && attendedTodayIds.has(s.id)
  ).length;
  const nonItAttendedCount = state.staff.filter(
    (s) => s.active && s.department === 'Non-IT' && attendedTodayIds.has(s.id)
  ).length;
  const bothAttendedCount = itAttendedCount + nonItAttendedCount;

  return (
    <div className="stack">
      {/* Live Owner Attendance Counter Summary Bar */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">IT Attended</div>
          <div className="kpi-value tabular" style={{ color: 'var(--badge-it-text)' }}>
            {itAttendedCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Non-IT Attended</div>
          <div className="kpi-value tabular" style={{ color: 'var(--badge-nonit-text)' }}>
            {nonItAttendedCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">BOTH (Combined)</div>
          <div className="kpi-value tabular" style={{ color: 'var(--accent-text)' }}>
            {bothAttendedCount}
          </div>
        </div>
      </div>

      {/* Top Switcher: Personal Attendance Links | Owner / WB Attendance Kiosk */}
      <div className="card card-tight row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${mode === 'links' ? 'active' : ''}`}
            onClick={() => setMode('links')}
          >
            Staff Links
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'vb-kiosk' ? 'active' : ''}`}
            onClick={() => setMode('vb-kiosk')}
          >
            <ScanFace size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            WB Attendance
          </button>
        </div>

        <select
          className="select"
          style={{ width: 'auto', fontSize: 12, padding: '6px 9px' }}
          value={gpsPreviewBranchId}
          onChange={(e) => setGpsPreviewBranchId(e.target.value)}
        >
          {state.settings.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.radiusMeters}m)
            </option>
          ))}
        </select>
      </div>

      {/* Continuous Kiosk Scanner Mode (VB Attendance) */}
      {mode === 'vb-kiosk' && (
        <div className="card stack">
          <div className="row-between">
            <div>
              <strong style={{ fontSize: 15 }}>WB Attendance — Continuous Kiosk</strong>
              <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                Staff walk up one by one, scan face, log Check-In/Out automatically, and reset for the next employee.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
            >
              <RefreshCw size={12} /> {facingMode === 'user' ? 'Front' : 'Rear'}
            </button>
          </div>

          <div className="scanner-viewport" style={{ maxHeight: 320, margin: '0 auto' }}>
            {capturedPhoto ? (
              <img src={capturedPhoto} alt="Captured face" className="scanner-video" />
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="scanner-video" />
            )}
            <div className={`scanner-frame ${scanDone ? 'verified' : ''}`}>
              <div className="corner corner-tl" />
              <div className="corner corner-tr" />
              <div className="corner corner-bl" />
              <div className="corner corner-br" />
            </div>
          </div>

          <div
            style={{
              textAlign: 'center',
              fontSize: 14,
              fontWeight: 800,
              color: scanDone ? 'var(--accent-text)' : 'var(--text-muted)',
            }}
          >
            {scanDone && <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 5 }} />}
            {scanStatusMsg || 'Select employee & step into the frame'}
          </div>

          <div className="row-wrap" style={{ justifyContent: 'center', gap: 8 }}>
            <select
              className="select"
              style={{ maxWidth: 260 }}
              value={kioskStaffId}
              onChange={(e) => setKioskStaffId(e.target.value)}
            >
              {state.staff
                .filter((s) => s.active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.id}) · {s.role}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const target = state.staff.find((s) => s.id === kioskStaffId);
                if (target) performAutoCaptureAndSubmit(target, true);
              }}
            >
              <Camera size={15} /> Scan Next Employee
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={bioChecking}
              onClick={() => {
                const target = state.staff.find((s) => s.id === kioskStaffId);
                if (target) handleBiometricCheckIn(target);
              }}
            >
              <Fingerprint size={15} /> {bioChecking ? 'Verifying…' : 'Biometric Check-In'}
            </button>
          </div>
        </div>
      )}

      {/* Owner Staff Attendance Link List (NO Revoke button per Master Update Brief) */}
      {mode === 'links' && (
        <>
          <div className="card card-tight stack-sm">
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div className="seg-group">
                {(['IT', 'Non-IT'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
                    onClick={() => {
                      setDeptFilter(d);
                      setRoleFilter('All');
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="seg-group" style={{ overflowX: 'auto' }}>
                {availableRoles.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`seg-btn ${roleFilter === r ? 'active' : ''}`}
                    onClick={() => setRoleFilter(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              {formatDateDisplay(selectedDate)} · Min full-day hours:{' '}
              <strong>{state.settings.minFullDayHours}h</strong>
            </div>
          </div>

          <div className="stack-sm">
            {deptStaff.map((s) => {
              const rec = state.attendance.find(
                (a) => !a.deletedAt && a.staffId === s.id && a.date === selectedDate
              );
              const effStatus = rec ? rec.ownerOverrideStatus || rec.status : 'Absent';
              const branch = rec?.checkInBranchId
                ? state.settings.branches.find((b) => b.id === rec.checkInBranchId)?.name
                : undefined;
              const personalUrl = `${window.location.origin}/attendance/${s.id}/${s.personalLinkToken || 'link'}`;
              const waMessage = `Hello ${s.fullName} (${s.id}),\nPlease open your WORLD BUILDING personal self-attendance link on your phone to check in / out:\n${personalUrl}`;

              return (
                <div key={s.id} className="card stack-sm">
                  <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <div className="staff-row-main">
                      <img src={s.portraitUrl} alt={s.fullName} className="avatar" />
                      <div style={{ minWidth: 0 }}>
                        <div className="staff-name">
                          {s.fullName} <span className="badge badge-neutral">{s.id}</span>
                        </div>
                        <div className="staff-meta">
                          <span>{s.role}</span>
                          <span>· In: {formatTimeIST(rec?.checkInUtc)}</span>
                          <span>· Out: {formatTimeIST(rec?.checkOutUtc)}</span>
                          <span>· {formatDuration(rec?.durationMinutes)}</span>
                          {branch && <span className="badge badge-neutral">{branch}</span>}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`badge ${
                        effStatus === 'Full day'
                          ? 'badge-green'
                          : effStatus === 'Checked in'
                          ? 'badge-it'
                          : effStatus === 'Half day'
                          ? 'badge-warn'
                          : 'badge-danger'
                      }`}
                    >
                      {effStatus}
                    </span>
                  </div>

                  {rec?.exceptionReason && (
                    <div className="notice notice-warn row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                      <span>
                        <strong>Reason:</strong> {rec.exceptionReason}
                      </span>
                      <div className="row" style={{ gap: 4 }}>
                        {(['Full day', 'Half day', 'Absent'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-xs ${effStatus === st ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => onOwnerOverrideAttendance(rec.id, st)}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ fontSize: 11, color: 'var(--text-subtle)', wordBreak: 'break-all' }}>
                    {personalUrl}
                  </div>
                  {/* 3 inline actions: Copy Link | Open | WhatsApp (NO Revoke button) */}
                  <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => onCopyText(personalUrl, 'Attendance Link')}
                    >
                      <Copy size={12} /> Copy Link
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => setPersonalStaff(s)}
                    >
                      <ExternalLink size={12} /> Open
                    </button>
                    <a
                      className="contact-icon-btn wa"
                      style={{ width: 28, height: 28 }}
                      href={toWhatsAppUrl(s.whatsapp || s.phone, waMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Send Attendance Link to ${s.fullName} on WhatsApp`}
                      aria-label="Share on WhatsApp"
                    >
                      <MessageCircle size={14} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Personal Attendance Link Modal */}
      {personalStaff && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet modal-sheet-lg stack">
            <div className="row-between">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  Attendance · {personalStaff.fullName} ({personalStaff.id})
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  Auto-capture Face Scan · {personalStaff.department} · {personalStaff.role}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setPersonalStaff(null)}
              >
                <X size={14} />
              </button>
            </div>

            {isBirthdayToday(personalStaff.dob, selectedDate) && (
              <div
                className="notice"
                style={{
                  background: 'linear-gradient(90deg, rgba(124,58,237,0.12), rgba(212,175,55,0.16))',
                  borderColor: 'rgba(124,58,237,0.35)',
                  color: 'var(--text)',
                }}
              >
                <Cake size={15} color="#7c3aed" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Wish you a Happy Birthday, <strong>{personalStaff.fullName}</strong>! From World
                Building — Wishing you a wonderful day ahead!
              </div>
            )}

            <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  {formatDateDisplay(selectedDate)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  In: {formatTimeIST(personalAtt?.checkInUtc)} · Out:{' '}
                  {formatTimeIST(personalAtt?.checkOutUtc)} ·{' '}
                  <strong>
                    {personalAtt ? personalAtt.ownerOverrideStatus || personalAtt.status : 'Not punched'}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setScannerOpen(true)}
              >
                <Camera size={14} /> Open Auto-Capture Scanner
              </button>
            </div>

            {/* Private Staff Issue / Absence Message Box */}
            <div className="surface-alt stack-sm">
              <strong style={{ fontSize: 12 }}>Private Message to Owner (Absence / Issue / Report)</strong>
              <div className="form-grid form-grid-2">
                <select
                  className="select"
                  value={msgCategory}
                  onChange={(e) => setMsgCategory(e.target.value as StaffMessage['category'])}
                >
                  <option value="Absence">Absence Reason</option>
                  <option value="Personal Issue">Personal Issue</option>
                  <option value="Harassment / Report">Harassment / Coworker Report</option>
                  <option value="General">General</option>
                </select>
                <div className="row">
                  <input
                    className="input telugu"
                    placeholder="Write message in English or Telugu…"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      if (!msgText.trim()) return;
                      onSendMessage(personalStaff.id, msgCategory, msgText.trim());
                      setMsgText('');
                    }}
                  >
                    <Send size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Official Leadership Team Cards on staff links */}
            <div className="stack-sm">
              <strong style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                WORLD BUILDING Leadership Team
              </strong>
              <div className="form-grid form-grid-2">
                {state.leadership.map((ld) => (
                  <div key={ld.id} className="surface-alt row" style={{ gap: 10 }}>
                    <img src={ld.photoUrl} alt={ld.name} className="avatar avatar-sm" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 800 }}>{ld.roleTitle}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ld.name}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Auto-Capture Face Scanner (NO 1-5 steps, NO Submit button) */}
      {scannerOpen && personalStaff && (
        <div className="scanner-overlay" role="dialog" aria-modal="true">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>
                {personalStaff.fullName} ({personalStaff.id})
              </div>
              <div style={{ fontSize: 11, color: '#c4b5fd' }}>
                Look into the camera — auto-captures &amp; submits automatically
              </div>
            </div>
            <button type="button" className="btn btn-topbar" onClick={() => setScannerOpen(false)}>
              <X size={16} /> Close
            </button>
          </div>

          <div className="scanner-viewport">
            {capturedPhoto ? (
              <img src={capturedPhoto} alt="Captured Attendance" className="scanner-video" />
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="scanner-video" />
            )}
            <div className={`scanner-frame ${scanDone ? 'verified' : ''}`}>
              <div className="corner corner-tl" />
              <div className="corner corner-tr" />
              <div className="corner corner-bl" />
              <div className="corner corner-br" />
            </div>
          </div>

          <div className="stack-sm" style={{ maxWidth: 420, margin: '0 auto', width: '100%', textAlign: 'center' }}>
            {scanDone && (
              <div style={{ fontSize: 15, fontWeight: 800, color: '#ffffff' }}>
                {personalStaff.fullName}
              </div>
            )}
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: scanDone ? '#4ade80' : '#f9fafb',
              }}
            >
              {scanDone && <CheckCircle2 size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />}
              {scanDone ? "Your attendance is done. Let's do work." : scanStatusMsg}
            </div>
            {scanDone && (
              <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                <a
                  href={`/data/${personalStaff.id}/${personalStaff.dataLinkToken || personalStaff.id}`}
                  className="btn btn-primary"
                  style={{ textDecoration: 'none' }}
                >
                  Check Your Data
                </a>
                <button type="button" className="btn btn-topbar" onClick={() => setScannerOpen(false)}>
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
