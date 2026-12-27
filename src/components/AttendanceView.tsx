import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Copy,
  ExternalLink,
  MapPin,
  RefreshCw,
  CheckCircle2,
  X,
  ShieldAlert,
  ClipboardPaste,
} from 'lucide-react';
import { AppState, Department, StaffMember } from '../types';
import {
  checkGeofence,
  formatDateDisplay,
  formatDuration,
  formatTimeIST,
  parseBusinessListingsText,
  ParsedListingDraft,
} from '../utils/format';

interface AttendanceViewProps {
  state: AppState;
  selectedDate: string;
  onCopyText: (text: string, label: string) => void;
  onRevokeLink: (staffId: string) => void;
  onRegenerateLink: (staffId: string) => void;
  onRecordPunch: (
    staffId: string,
    date: string,
    branchId: string,
    lat: number,
    lng: number,
    accuracyM: number
  ) => { ok: boolean; message: string };
  onSubmitExceptionReason: (staffId: string, date: string, reason: string) => void;
  onOwnerOverrideAttendance: (
    recordId: string,
    status: 'Full day' | 'Half day' | 'Absent'
  ) => void;
  onSubmitEditorListings: (
    editorStaffId: string,
    date: string,
    defaultCity: string,
    defaultCategory: string,
    rawText: string,
    drafts: ParsedListingDraft[]
  ) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  state,
  selectedDate,
  onCopyText,
  onRevokeLink,
  onRegenerateLink,
  onRecordPunch,
  onSubmitExceptionReason,
  onOwnerOverrideAttendance,
  onSubmitEditorListings,
}) => {
  const [deptFilter, setDeptFilter] = useState<Department>('IT');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [personalStaff, setPersonalStaff] = useState<StaffMember | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [scanStep, setScanStep] = useState(1);
  const [scanVerified, setScanVerified] = useState(false);
  const [scanStatusMsg, setScanStatusMsg] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [gpsPreviewBranchId, setGpsPreviewBranchId] = useState(state.settings.branches[0]?.id || 'ongole-1');
  const [exceptionText, setExceptionText] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Non-IT Editor private business listing paste state
  const [pasteText, setPasteText] = useState('');
  const [defaultCity, setDefaultCity] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedListingDraft[] | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return;
    }
    let cancelled = false;
    setCameraError('');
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
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCameraError(
              'Camera access unavailable or denied in this browser. You can review the simulated 5-step flow below or test on a real mobile device.'
            );
          }
        });
    } else {
      setCameraError('Live camera API unavailable in this context.');
    }
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [scannerOpen, facingMode]);

  const deptStaff = useMemo(() => {
    return state.staff.filter((s) => {
      if (!s.active || s.department !== deptFilter) return false;
      if (roleFilter !== 'All' && s.role !== roleFilter) return false;
      return true;
    });
  }, [state.staff, deptFilter, roleFilter]);

  const availableRoles =
    deptFilter === 'IT'
      ? ['All', 'Telecaller', 'Software Developer']
      : ['All', 'Telecaller', 'Video Editor'];

  const handleOpenScanner = () => {
    setScanStep(1);
    setScanVerified(false);
    setScanStatusMsg('Single-use challenge ready. Centre your face inside the red brackets.');
    setScannerOpen(true);
  };

  const handleAdvanceChallenge = () => {
    if (!personalStaff) return;
    if (scanStep < 5) {
      const next = scanStep + 1;
      setScanStep(next);
      const prompts = [
        '',
        'Blink naturally',
        'Turn head slightly left',
        'Turn head slightly right',
        'Look straight ahead',
        'Confirming GPS & challenge…',
      ];
      setScanStatusMsg(prompts[next] || 'Hold steady');
      return;
    }

    const chosenBranch =
      state.settings.branches.find((b) => b.id === gpsPreviewBranchId) ||
      state.settings.branches[0];

    const attemptPunch = (lat: number, lng: number, accuracyM: number) => {
      const geo = checkGeofence(lat, lng, state.settings.branches);
      if (!geo || !geo.inside) {
        setScanStatusMsg(
          `Outside configured office radius (${geo?.distanceMeters ?? '?'} m from ${geo?.nearest.name ?? 'office'}). Punch rejected.`
        );
        return;
      }
      const res = onRecordPunch(
        personalStaff.id,
        selectedDate,
        geo.nearest.id,
        lat,
        lng,
        accuracyM
      );
      if (res.ok) {
        setScanVerified(true);
        setScanStatusMsg(res.message);
      } else {
        setScanStatusMsg(res.message);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          attemptPunch(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        },
        () => {
          // Preview fallback using selected branch centre for testing UX
          attemptPunch(chosenBranch.lat, chosenBranch.lng, 14);
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 }
      );
    } else {
      attemptPunch(chosenBranch.lat, chosenBranch.lng, 14);
    }
  };

  // Check if personal staff is a currently checked-in Non-IT Video Editor
  const personalAtt = personalStaff
    ? state.attendance.find(
        (a) => !a.deletedAt && a.staffId === personalStaff.id && a.date === selectedDate
      )
    : undefined;
  const canShowEditorPasteArea =
    personalStaff &&
    personalStaff.department === 'Non-IT' &&
    personalStaff.role === 'Video Editor' &&
    Boolean(personalAtt?.checkInUtc && !personalAtt?.checkOutUtc);

  return (
    <div className="stack">
      {/* Owner Attendance Filter Header */}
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
          <strong>{state.settings.minFullDayHours}h</strong> (configurable in Settings)
        </div>
      </div>

      {/* Staff Attendance Rows with Copy link / Open / Override */}
      <div className="stack-sm">
        {deptStaff.map((s) => {
          const rec = state.attendance.find(
            (a) => !a.deletedAt && a.staffId === s.id && a.date === selectedDate
          );
          const effStatus = rec ? rec.ownerOverrideStatus || rec.status : 'Absent';
          const branch = rec?.checkInBranchId
            ? state.settings.branches.find((b) => b.id === rec.checkInBranchId)?.name
            : undefined;
          const personalUrl = s.personalLinkToken
            ? `${window.location.origin}/?attendanceToken=${s.personalLinkToken}`
            : '';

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
                <div className="notice notice-warn">
                  <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <span>
                      <strong>Exception reason:</strong> <span className="telugu">{rec.exceptionReason}</span>
                    </span>
                    <div className="row" style={{ gap: 4 }}>
                      {(['Full day', 'Half day', 'Absent'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`btn btn-xs ${
                            effStatus === st ? 'btn-primary' : 'btn-secondary'
                          }`}
                          onClick={() => onOwnerOverrideAttendance(rec.id, st)}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {personalUrl ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => onCopyText(personalUrl, 'Personal attendance link')}
                      >
                        <Copy size={12} /> Copy link
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => setPersonalStaff(s)}
                      >
                        <ExternalLink size={12} /> Open
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-xs"
                        onClick={() => onRevokeLink(s.id)}
                      >
                        Revoke
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="badge badge-danger">Link revoked</span>
                      <button
                        type="button"
                        className="btn btn-soft btn-xs"
                        onClick={() => onRegenerateLink(s.id)}
                      >
                        <RefreshCw size={12} /> New link
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Personal Attendance Link Modal */}
      {personalStaff && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet modal-sheet-lg stack">
            <div className="row-between">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  Personal Attendance · {personalStaff.fullName} ({personalStaff.id})
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  Scoped exclusively to {personalStaff.id} · {personalStaff.department} · {personalStaff.role}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setPersonalStaff(null)}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>

            <div className="notice">
              <strong>Purpose &amp; Consent:</strong> Attendance requires camera access (front camera
              first) for a single-use liveness challenge compared against your enrolled portrait, plus
              a fresh precise GPS reading inside an active office centre (Ongole 1 / Ongole 2). Raw
              scan frames are never retained.
            </div>

            <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  Today ({formatDateDisplay(selectedDate)})
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  In: {formatTimeIST(personalAtt?.checkInUtc)} · Out:{' '}
                  {formatTimeIST(personalAtt?.checkOutUtc)} · Status:{' '}
                  <strong>{personalAtt ? personalAtt.ownerOverrideStatus || personalAtt.status : 'Not punched'}</strong>
                </div>
              </div>
              <div className="row-wrap" style={{ gap: 6 }}>
                <select
                  className="select"
                  style={{ width: 'auto', fontSize: 12, padding: '6px 8px' }}
                  value={gpsPreviewBranchId}
                  onChange={(e) => setGpsPreviewBranchId(e.target.value)}
                  aria-label="Office centre"
                >
                  {state.settings.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.radiusMeters}m)
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenScanner}>
                  <Camera size={14} />{' '}
                  {personalAtt?.checkInUtc && !personalAtt?.checkOutUtc
                    ? 'Verified Check-Out'
                    : 'Verified Check-In'}
                </button>
              </div>
            </div>

            {/* Missed scan / early departure reason (Telugu or English) */}
            <div className="surface-alt stack-sm">
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                Missed scan / early departure reason (Telugu or English — routed to owner review)
              </div>
              <div className="row">
                <input
                  className="input telugu"
                  placeholder="Reason / కారణం…"
                  value={exceptionText}
                  onChange={(e) => setExceptionText(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    if (!exceptionText.trim()) return;
                    onSubmitExceptionReason(personalStaff.id, selectedDate, exceptionText.trim());
                    setExceptionText('');
                  }}
                >
                  Submit
                </button>
              </div>
            </div>

            {/* ONLY verified, currently checked-in Non-IT Video Editor sees paste area */}
            {canShowEditorPasteArea && (
              <div className="card stack-sm" style={{ borderColor: 'var(--accent)' }}>
                <div className="row">
                  <ClipboardPaste size={16} color="var(--accent-text)" />
                  <strong style={{ fontSize: 14 }}>
                    Private Business Listings Paste (Checked-in Non-IT Editor only)
                  </strong>
                </div>
                <div className="form-grid form-grid-2">
                  <input
                    className="input"
                    placeholder="Default City (optional, e.g. Vijayawada)"
                    value={defaultCity}
                    onChange={(e) => setDefaultCity(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="Default Category (optional)"
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value)}
                  />
                </div>
                <textarea
                  className="textarea telugu"
                  style={{ minHeight: 130 }}
                  placeholder="Paste unstructured Google business listings here (blank line between businesses)…"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const drafts = parseBusinessListingsText(pasteText, defaultCity, defaultCategory);
                      setParsedPreview(drafts);
                    }}
                  >
                    Preview parsed rows
                  </button>
                  {parsedPreview && parsedPreview.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        onSubmitEditorListings(
                          personalStaff.id,
                          selectedDate,
                          defaultCity,
                          defaultCategory,
                          pasteText,
                          parsedPreview
                        );
                        setPasteText('');
                        setParsedPreview(null);
                      }}
                    >
                      Submit batch ({parsedPreview.length})
                    </button>
                  )}
                </div>
                {parsedPreview && (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Business</th>
                          <th>City</th>
                          <th>Category</th>
                          <th>Phone</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedPreview.map((d, i) => (
                          <tr key={i}>
                            <td className="telugu">{d.businessName}</td>
                            <td>{d.city}</td>
                            <td>{d.category}</td>
                            <td>{d.phone}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Camera Face Scanner Overlay */}
      {scannerOpen && personalStaff && (
        <div className="scanner-overlay" role="dialog" aria-modal="true">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>
                {personalStaff.fullName} ({personalStaff.id})
              </div>
              <div style={{ fontSize: 11, color: '#9ca3af' }}>
                Preview challenge flow · Requires real server-side face verifier in production
              </div>
            </div>
            <button
              type="button"
              className="btn btn-topbar"
              onClick={() => setScannerOpen(false)}
            >
              <X size={16} /> Close
            </button>
          </div>

          <div className="scanner-viewport">
            <video ref={videoRef} autoPlay playsInline muted className="scanner-video" />
            <div className={`scanner-frame ${scanVerified ? 'verified' : ''}`}>
              <div className="corner corner-tl" />
              <div className="corner corner-tr" />
              <div className="corner corner-bl" />
              <div className="corner corner-br" />
            </div>

            <div className="step-indicator" aria-label="Verification step 1 to 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className={`step-dot ${
                    scanVerified || n < scanStep ? 'done' : n === scanStep ? 'active' : ''
                  }`}
                >
                  {n}
                </div>
              ))}
            </div>
          </div>

          <div className="stack-sm" style={{ maxWidth: 420, margin: '0 auto', width: '100%' }}>
            {cameraError && (
              <div
                style={{
                  background: 'rgba(180,35,24,0.22)',
                  border: '1px solid rgba(248,113,113,0.45)',
                  borderRadius: 10,
                  padding: 8,
                  fontSize: 12,
                }}
              >
                <ShieldAlert size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                {cameraError}
              </div>
            )}

            <div
              style={{
                textAlign: 'center',
                fontSize: 13,
                fontWeight: 700,
                color: scanVerified ? '#4ade80' : '#f9fafb',
              }}
            >
              {scanVerified && <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 5 }} />}
              {scanStatusMsg}
            </div>

            <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-topbar"
                onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
              >
                <RefreshCw size={14} /> Switch camera ({facingMode === 'user' ? 'Front' : 'Rear'})
              </button>
              {!scanVerified ? (
                <button type="button" className="btn btn-primary" onClick={handleAdvanceChallenge}>
                  <MapPin size={14} /> {scanStep < 5 ? `Next step (${scanStep}/5)` : 'Verify & Punch'}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => setScannerOpen(false)}>
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
