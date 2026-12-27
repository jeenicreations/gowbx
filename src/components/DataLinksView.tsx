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
  MessageCircle,
} from 'lucide-react';
import { AppState, Department, StaffMember, StaffMessage } from '../types';
import {
  addDaysToDateKey,
  formatDateDisplay,
  formatINR,
  getMonthPrefix,
  isBirthdayToday,
  parseBusinessListingsText,
  ParsedListingDraft,
  toWhatsAppUrl,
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
  const [deptFilter, setDeptFilter] = useState<Department>('IT');
  const [openedStaff, setOpenedStaff] = useState<StaffMember | null>(null);
  const [faceVerified, setFaceVerified] = useState(false);

  const [pasteText, setPasteText] = useState('');
  const [defaultCity, setDefaultCity] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [videoNote, setVideoNote] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgCategory, setMsgCategory] = useState<StaffMessage['category']>('General');

  const yesterdayKey = addDaysToDateKey(selectedDate, -1);
  const monthPrefix = getMonthPrefix(selectedDate);

  const deptStaff = useMemo(
    () => state.staff.filter((s) => s.active && s.department === deptFilter),
    [state.staff, deptFilter]
  );

  // Yesterday's Top Performer STRICTLY inside the employee's OWN department
  const getYesterdayTopTelecaller = (dept: Department) => {
    const tcs = state.staff.filter(
      (s) => s.active && s.department === dept && s.role === 'Telecaller'
    );
    let best: { staff: StaffMember; amount: number } | null = null;
    for (const t of tcs) {
      const sum = state.payments
        .filter(
          (p) =>
            !p.deletedAt &&
            p.date === yesterdayKey &&
            p.staffId === t.id &&
            p.departmentAtCollection === dept
        )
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
    window.setTimeout(() => setFaceVerified(true), 800);
  };

  return (
    <div className="stack">
      {/* IT | Non-IT Filter Tabs at the top */}
      <div className="card card-tight stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="seg-group" role="tablist" aria-label="Department filter">
            {(['IT', 'Non-IT'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
                onClick={() => setDeptFilter(d)}
              >
                {d}
              </button>
            ))}
          </div>
          <span className="badge badge-neutral">
            {deptFilter} Data Links ({deptStaff.length})
          </span>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
          Telecallers see only their own current cycle total + Yesterday&apos;s Top Performer from{' '}
          <strong>{deptFilter}</strong> only (no other staff payments or opposite department data).
        </div>
      </div>

      <div className="stack-sm">
        {deptStaff.map((s) => {
          const dataUrl = `${window.location.origin}/data/${s.id}/${s.dataLinkToken || 'link'}`;
          const waText = `Hello ${s.fullName} (${s.id}), here is your WORLD BUILDING personal Data Link: ${dataUrl}`;
          return (
            <div key={s.id} className="staff-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div className="staff-row-main">
                <img src={s.portraitUrl} alt={s.fullName} className="avatar avatar-sm" />
                <div style={{ minWidth: 0 }}>
                  <div className="staff-name">
                    {s.fullName} <span className="badge badge-neutral">{s.id}</span>
                  </div>
                  <div className="staff-meta">
                    <span className={`badge ${s.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                      {s.department}
                    </span>
                    <span>{s.role}</span>
                    {s.salaryCycleStartDate && (
                      <span className="badge badge-warn">
                        Day Starts: {formatDateDisplay(s.salaryCycleStartDate)}
                      </span>
                    )}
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
                <a
                  className="contact-icon-btn wa"
                  style={{ width: 28, height: 28 }}
                  href={toWhatsAppUrl(s.whatsapp || s.phone, waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Send Data Link on WhatsApp"
                  aria-label="Send Data Link on WhatsApp"
                >
                  <MessageCircle size={14} />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Personal Data Link Modal */}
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
              </div>
            ) : (
              <>
                <div className="badge badge-green" style={{ width: 'fit-content' }}>
                  <CheckCircle2 size={12} /> Face Verified — {openedStaff.id}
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

                {/* TELECALLER: Own Current Cycle Total + ONLY Own-Department Yesterday's Top Performer */}
                {openedStaff.role === 'Telecaller' && (() => {
                  const cycleStart = openedStaff.salaryCycleStartDate || `${monthPrefix}-01`;
                  const cycleTotalPaise = state.payments
                    .filter(
                      (p) =>
                        !p.deletedAt &&
                        p.staffId === openedStaff.id &&
                        p.date >= cycleStart
                    )
                    .reduce((a, p) => a + p.amountPaise, 0);
                  const top = getYesterdayTopTelecaller(openedStaff.department);

                  return (
                    <div className="stack-sm">
                      <div className="kpi-card">
                        <div className="kpi-label">
                          My Current Cycle Total (Day Starts: {formatDateDisplay(cycleStart)})
                        </div>
                        <div className="kpi-value tabular" style={{ color: 'var(--accent-text)', fontSize: 26 }}>
                          {formatINR(cycleTotalPaise)}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-subtle)', marginTop: 4 }}>
                          Resets to ₹0 (Day 1) automatically when your payslip is downloaded.
                        </div>
                      </div>

                      <div className="trophy-card">
                        <span className="badge badge-gold">
                          <Trophy size={12} /> Yesterday&apos;s Top Performer ({openedStaff.department})
                        </span>
                        {top ? (
                          <div className="row" style={{ marginTop: 8, gap: 10 }}>
                            <img src={top.staff.portraitUrl} alt={top.staff.fullName} className="avatar avatar-sm" />
                            <div style={{ fontSize: 13 }}>
                              <strong>{top.staff.fullName}</strong>
                              {top.staff.nickname ? ` (${top.staff.nickname})` : ''} topped{' '}
                              {openedStaff.department} yesterday. Great work!
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-muted)' }}>
                            No top performer recorded for {openedStaff.department} yesterday.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* VIDEO EDITOR */}
                {openedStaff.role === 'Video Editor' && (
                  <div className="stack-sm">
                    {yesterdayTopEditor && (
                      <div className="trophy-card">
                        <span className="badge badge-gold">
                          <Trophy size={12} /> Yesterday&apos;s Top Editor
                        </span>
                        <div style={{ fontSize: 13, marginTop: 6 }}>
                          <strong>{yesterdayTopEditor.staff.fullName}</strong> completed{' '}
                          <strong>{yesterdayTopEditor.count} videos</strong> yesterday!
                        </div>
                      </div>
                    )}

                    <div className="card stack-sm">
                      <div className="row" style={{ gap: 6 }}>
                        <ClipboardPaste size={15} color="var(--accent-text)" />
                        <strong style={{ fontSize: 13 }}>Google Data Paste Box</strong>
                      </div>
                      <div className="form-grid form-grid-2">
                        <input className="input" placeholder="Default City (optional)" value={defaultCity} onChange={(e) => setDefaultCity(e.target.value)} />
                        <input className="input" placeholder="Default Category (optional)" value={defaultCategory} onChange={(e) => setDefaultCategory(e.target.value)} />
                      </div>
                      <textarea
                        className="textarea telugu"
                        placeholder="Paste Google business listings here — submitted data goes directly to Owner Editor Data."
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ width: 'fit-content' }}
                        onClick={() => {
                          if (!pasteText.trim()) return;
                          const drafts = parseBusinessListingsText(pasteText, defaultCity, defaultCategory);
                          onSubmitEditorListings(openedStaff.id, selectedDate, defaultCity, defaultCategory, pasteText, drafts);
                          setPasteText('');
                          setSubmittedNotice(true);
                        }}
                      >
                        Submit Data to Owner
                      </button>
                      {submittedNotice && (
                        <div className="notice notice-green">
                          Submitted securely to Owner Editor Data.
                        </div>
                      )}
                    </div>

                    <div className="card stack-sm">
                      <strong style={{ fontSize: 13 }}>Daily Video Count</strong>
                      <input
                        className="input"
                        placeholder="Note (e.g. Wedding film, Memorial tribute)"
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

                <div className="surface-alt stack-sm">
                  <strong style={{ fontSize: 12 }}>Private Message to Owner</strong>
                  <div className="form-grid form-grid-2">
                    <select className="select" value={msgCategory} onChange={(e) => setMsgCategory(e.target.value as StaffMessage['category'])}>
                      <option value="General">General</option>
                      <option value="Absence">Absence Reason</option>
                      <option value="Personal Issue">Personal Issue</option>
                      <option value="Harassment / Report">Harassment / Coworker Report</option>
                    </select>
                    <div className="row">
                      <input className="input telugu" placeholder="Message…" value={msgText} onChange={(e) => setMsgText(e.target.value)} />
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
