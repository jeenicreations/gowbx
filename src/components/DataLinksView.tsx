import React, { useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Trophy,
  CheckCircle2,
  ClipboardPaste,
  X,
  Cake,
  Send,
  ScanFace,
} from 'lucide-react';
import { AppState, StaffMember, StaffMessage } from '../types';
import {
  addDaysToDateKey,
  formatDateDisplay,
  formatINR,
  getMonthPrefix,
  isBirthdayToday,
  parseBusinessListingsText,
  ParsedListingDraft,
} from '../utils/format';

interface DataLinksViewProps {
  state: AppState;
  selectedDate: string;
  onCopyText: (text: string, label: string) => void;
  onSubmitEditorListings: (
    editorStaffId: string,
    date: string,
    defaultCity: string,
    defaultCategory: string,
    rawText: string,
    drafts: ParsedListingDraft[]
  ) => void;
  onAddEditorWork: (staffId: string, date: string, quantity: number, note: string) => void;
  onSendMessage: (
    staffId: string,
    category: StaffMessage['category'],
    text: string
  ) => void;
}

export const DataLinksView: React.FC<DataLinksViewProps> = ({
  state,
  selectedDate,
  onCopyText,
  onSubmitEditorListings,
  onAddEditorWork,
  onSendMessage,
}) => {
  const [openedStaff, setOpenedStaff] = useState<StaffMember | null>(null);
  const [faceVerified, setFaceVerified] = useState(false);

  // Editor lead paste & video count
  const [pasteText, setPasteText] = useState('');
  const [defaultCity, setDefaultCity] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [videoNote, setVideoNote] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgCategory, setMsgCategory] = useState<StaffMessage['category']>('General');

  const yesterdayKey = addDaysToDateKey(selectedDate, -1);
  const weekStartKey = addDaysToDateKey(selectedDate, -6);
  const monthPrefix = getMonthPrefix(selectedDate);

  const activeStaff = state.staff.filter((s) => s.active);

  // Yesterday's Top Performer (clean English)
  const getYesterdayTopTelecaller = (dept: 'IT' | 'Non-IT') => {
    const tcs = state.staff.filter(
      (s) => s.active && s.department === dept && s.role === 'Telecaller'
    );
    let best: { staff: StaffMember; amount: number } | null = null;
    for (const t of tcs) {
      const sum = state.payments
        .filter((p) => !p.deletedAt && p.date === yesterdayKey && p.staffId === t.id)
        .reduce((a, p) => a + p.amountPaise, 0);
      if (sum > 0 && (!best || sum > best.amount)) {
        best = { staff: t, amount: sum };
      }
    }
    return best;
  };

  const yesterdayTopEditor = useMemo(() => {
    const eds = state.staff.filter((s) => s.active && s.role === 'Video Editor');
    let best: { staff: StaffMember; count: number } | null = null;
    for (const e of eds) {
      const sum = state.editorWork
        .filter((w) => !w.deletedAt && w.date === yesterdayKey && w.staffId === e.id)
        .reduce((a, w) => a + w.quantity, 0);
      if (sum > 0 && (!best || sum > best.count)) {
        best = { staff: e, count: sum };
      }
    }
    return best;
  }, [state.staff, state.editorWork, yesterdayKey]);

  const handleOpenLink = (s: StaffMember) => {
    setOpenedStaff(s);
    setFaceVerified(false);
    setSubmittedNotice(false);
    setPasteText('');
    setVideoNote('');
    // Simulate auto face-scan gate unlock
    window.setTimeout(() => {
      setFaceVerified(true);
    }, 900);
  };

  return (
    <div className="stack">
      <div className="card card-tight">
        <div style={{ fontSize: 15, fontWeight: 800 }}>Personal Data Links (Face-Scan Gated)</div>
        <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
          Separate from Attendance. Telecallers view read-only Daily/Weekly/Monthly collections.
          Editors paste Google Data leads &amp; log daily video counts.
        </div>
      </div>

      <div className="stack-sm">
        {activeStaff.map((s) => {
          const dataUrl = `${window.location.origin}/?dataToken=${s.dataLinkToken || s.id}`;
          return (
            <div key={s.id} className="staff-row">
              <div className="staff-row-main">
                <img src={s.portraitUrl} alt={s.fullName} className="avatar avatar-sm" />
                <div>
                  <div className="staff-name">
                    {s.fullName} <span className="badge badge-neutral">{s.id}</span>
                  </div>
                  <div className="staff-meta">
                    <span className={`badge ${s.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                      {s.department}
                    </span>
                    <span>{s.role}</span>
                  </div>
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onCopyText(dataUrl, 'Data Link')}
                >
                  <Copy size={12} /> Copy Link
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => handleOpenLink(s)}
                >
                  <ExternalLink size={12} /> Open
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Face-Scan-Gated Personal Data Modal */}
      {openedStaff && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet modal-sheet-lg stack">
            <div className="row-between">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  {openedStaff.fullName} ({openedStaff.id}) — Personal Data
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  {openedStaff.department} · {openedStaff.role}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setOpenedStaff(null)}
              >
                <X size={14} />
              </button>
            </div>

            {!faceVerified ? (
              <div className="card" style={{ textAlign: 'center', padding: 28 }}>
                <ScanFace size={36} color="var(--accent-text)" />
                <div style={{ fontWeight: 800, marginTop: 8 }}>Verifying Face Scan…</div>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  Auto-unlocking your personal workspace
                </div>
              </div>
            ) : (
              <>
                <div className="badge badge-green" style={{ width: 'fit-content' }}>
                  <CheckCircle2 size={12} /> Face Verified — Scoped to {openedStaff.id}
                </div>

                {isBirthdayToday(openedStaff.dob, selectedDate) && (
                  <div
                    className="notice"
                    style={{
                      background: 'linear-gradient(90deg, rgba(124,58,237,0.12), rgba(212,175,55,0.16))',
                      borderColor: 'rgba(124,58,237,0.35)',
                      color: 'var(--text)',
                    }}
                  >
                    <Cake size={15} color="#7c3aed" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Wish you a Happy Birthday, <strong>{openedStaff.fullName}</strong>! From World
                    Building — Wishing you a wonderful day ahead!
                  </div>
                )}

                {/* TELECALLER READ-ONLY VIEW */}
                {openedStaff.role === 'Telecaller' && (() => {
                  const cycleStart = openedStaff.salaryCycleStartDate || `${monthPrefix}-01`;
                  const mine = state.payments.filter(
                    (p) => !p.deletedAt && p.staffId === openedStaff.id && p.date >= cycleStart
                  );
                  const dailyPaise = mine
                    .filter((p) => p.date === selectedDate)
                    .reduce((a, p) => a + p.amountPaise, 0);
                  const weeklyPaise = mine
                    .filter((p) => p.date >= weekStartKey && p.date <= selectedDate)
                    .reduce((a, p) => a + p.amountPaise, 0);
                  const monthlyPaise = mine
                    .filter((p) => p.date.startsWith(monthPrefix))
                    .reduce((a, p) => a + p.amountPaise, 0);
                  const top = getYesterdayTopTelecaller(openedStaff.department);

                  return (
                    <div className="stack-sm">
                      {top && (
                        <div className="trophy-card">
                          <span className="badge badge-gold">
                            <Trophy size={12} /> Yesterday&apos;s Top Performer ({openedStaff.department})
                          </span>
                          <div style={{ fontSize: 13, marginTop: 5 }}>
                            <strong>{top.staff.fullName}</strong> led yesterday with{' '}
                            <strong className="tabular">{formatINR(top.amount)}</strong>. Keep pushing!
                          </div>
                        </div>
                      )}

                      <div className="kpi-grid">
                        <div className="kpi-card">
                          <div className="kpi-label">Daily</div>
                          <div className="kpi-value tabular" style={{ color: 'var(--accent-text)' }}>
                            {formatINR(dailyPaise)}
                          </div>
                        </div>
                        <div className="kpi-card">
                          <div className="kpi-label">Weekly</div>
                          <div className="kpi-value tabular">{formatINR(weeklyPaise)}</div>
                        </div>
                        <div className="kpi-card">
                          <div className="kpi-label">Monthly</div>
                          <div className="kpi-value tabular">{formatINR(monthlyPaise)}</div>
                        </div>
                      </div>
                      <div className="notice">
                        Read-only view · Active cycle starts{' '}
                        <strong>{formatDateDisplay(cycleStart)}</strong>. Contact owner for corrections.
                      </div>
                    </div>
                  );
                })()}

                {/* VIDEO EDITOR VIEW */}
                {openedStaff.role === 'Video Editor' && (
                  <div className="stack-sm">
                    {yesterdayTopEditor && (
                      <div className="trophy-card">
                        <span className="badge badge-gold">
                          <Trophy size={12} /> Yesterday&apos;s Top Editor
                        </span>
                        <div style={{ fontSize: 13, marginTop: 5 }}>
                          <strong>{yesterdayTopEditor.staff.fullName}</strong> completed{' '}
                          <strong>{yesterdayTopEditor.count} videos</strong> yesterday!
                        </div>
                      </div>
                    )}

                    {/* 1. Google Data Paste Box (auto-submits & hides from editor afterward) */}
                    <div className="card stack-sm">
                      <div className="row" style={{ gap: 6 }}>
                        <ClipboardPaste size={15} color="var(--accent-text)" />
                        <strong style={{ fontSize: 13 }}>Google Data Paste Box</strong>
                      </div>
                      <div className="form-grid form-grid-2">
                        <input
                          className="input"
                          placeholder="Default City (optional)"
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
                        placeholder="Paste Google business listings here — submitted data goes directly to Owner Editor Data and is hidden from view afterward."
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ width: 'fit-content' }}
                        onClick={() => {
                          if (!pasteText.trim()) return;
                          const drafts = parseBusinessListingsText(
                            pasteText,
                            defaultCity,
                            defaultCategory
                          );
                          onSubmitEditorListings(
                            openedStaff.id,
                            selectedDate,
                            defaultCity,
                            defaultCategory,
                            pasteText,
                            drafts
                          );
                          setPasteText('');
                          setSubmittedNotice(true);
                        }}
                      >
                        Submit Data to Owner
                      </button>
                      {submittedNotice && (
                        <div className="notice notice-green">
                          Submitted securely to Owner Editor Data. Content cleared from editor view.
                        </div>
                      )}
                    </div>

                    {/* 2. Daily Video Count Self-Entry */}
                    <div className="card stack-sm">
                      <strong style={{ fontSize: 13 }}>Daily Video Count Self-Entry</strong>
                      <input
                        className="input"
                        placeholder="Note (e.g. Wedding film, Memorial tribute, Extra revisions)"
                        value={videoNote}
                        onChange={(e) => setVideoNote(e.target.value)}
                      />
                      <div className="row-wrap" style={{ gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => {
                              onAddEditorWork(openedStaff.id, selectedDate, n, videoNote.trim());
                              setVideoNote('');
                            }}
                          >
                            +{n} Video{n > 1 ? 's' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Private Message Box */}
                <div className="surface-alt stack-sm">
                  <strong style={{ fontSize: 12 }}>Send Private Message to Owner</strong>
                  <div className="form-grid form-grid-2">
                    <select
                      className="select"
                      value={msgCategory}
                      onChange={(e) => setMsgCategory(e.target.value as StaffMessage['category'])}
                    >
                      <option value="General">General</option>
                      <option value="Absence">Absence Reason</option>
                      <option value="Personal Issue">Personal Issue</option>
                      <option value="Harassment / Report">Harassment / Coworker Report</option>
                    </select>
                    <div className="row">
                      <input
                        className="input telugu"
                        placeholder="Message…"
                        value={msgText}
                        onChange={(e) => setMsgText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (!msgText.trim()) return;
                          onSendMessage(openedStaff.id, msgCategory, msgText.trim());
                          setMsgText('');
                        }}
                      >
                        <Send size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
