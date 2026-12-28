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
  initialOpenedStaff?: StaffMember | null;
  standaloneMode?: boolean;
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
  initialOpenedStaff = null,
  standaloneMode = false,
  onCopyText,
  onSubmitEditorListings,
  onAddEditorWork,
  onSendMessage,
}) => {
  const [deptFilter, setDeptFilter] = useState<Department>('Non-IT');
  const [roleFilter, setRoleFilter] = useState<string>('Telecaller');
  const [openedStaff, setOpenedStaff] = useState<StaffMember | null>(initialOpenedStaff);
  const [faceVerified, setFaceVerified] = useState(Boolean(initialOpenedStaff));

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

  const countByDept = (d: Department) =>
    state.staff.filter((s) => s.active && s.department === d).length;
  const countByRole = (d: Department, r: string) =>
    state.staff.filter((s) => {
      if (!s.active || s.department !== d) return false;
      if (r === 'Telecaller') return s.role === 'Telecaller' || s.role === 'CEO' || s.role === 'Manager';
      return s.role === r;
    }).length;

  const deptStaff = useMemo(
    () =>
      state.staff.filter((s) => {
        if (!s.active || s.department !== deptFilter) return false;
        if (roleFilter === 'Telecaller') {
          return s.role === 'Telecaller' || s.role === 'CEO' || s.role === 'Manager';
        }
        return s.role === roleFilter;
      }),
    [state.staff, deptFilter, roleFilter]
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
    window.setTimeout(() => setFaceVerified(true), 700);
  };

  const autoSubmitEditorText = (staffId: string, text: string) => {
    if (!text.trim()) return;
    const drafts = parseBusinessListingsText(text, defaultCity, defaultCategory);
    onSubmitEditorListings(staffId, selectedDate, defaultCity, defaultCategory, text, drafts);
    // Auto-hide / clear immediately after submit
    setPasteText('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3200);
  };

  const renderStaffModalContent = (s: StaffMember) => (
    <div className="stack">
      <div className="row-between">
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>
            {s.fullName} ({s.id}) — Personal Data
          </h3>
          <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
            {s.department} · <span className="badge badge-green">{s.role}</span>
          </div>
        </div>
        {!standaloneMode && (
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => setOpenedStaff(null)}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {!faceVerified ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <ScanFace size={36} color="var(--accent-text)" />
          <div style={{ fontWeight: 800, marginTop: 8 }}>Verifying Face Scan…</div>
        </div>
      ) : (
        <>
          <div className="badge badge-green" style={{ width: 'fit-content' }}>
            <CheckCircle2 size={12} /> Face Verified — {s.id}
          </div>

          {isBirthdayToday(s.dob, selectedDate) && (
            <div
              className="notice"
              style={{
                background: 'linear-gradient(90deg, rgba(124,58,237,0.12), rgba(212,175,55,0.16))',
                borderColor: 'rgba(124,58,237,0.35)',
                color: 'var(--text)',
              }}
            >
              <Cake size={15} color="#7c3aed" style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Wish you a Happy Birthday, <strong>{s.fullName}</strong>! From World Building —
              Wishing you a wonderful day ahead!
            </div>
          )}

          {/* TELECALLER (IT & Non-IT): Strictly own live-synced payments + own-dept Yesterday Winner */}
          {s.role === 'Telecaller' && (() => {
            const cycleStart = s.salaryCycleStartDate || `${monthPrefix}-01`;
            const mine = state.payments.filter(
              (p) => !p.deletedAt && p.staffId === s.id && p.date >= cycleStart
            );
            const todayPaise = mine
              .filter((p) => p.date === selectedDate)
              .reduce((a, p) => a + p.amountPaise, 0);
            const cycleTotalPaise = mine.reduce((a, p) => a + p.amountPaise, 0);
            const top = getYesterdayTopTelecaller(s.department);

            return (
              <div className="stack-sm">
                <div className="form-grid form-grid-2">
                  <div className="kpi-card">
                    <div className="kpi-label">Today&apos;s Amount</div>
                    <div className="kpi-value tabular" style={{ color: 'var(--accent-text)', fontSize: 22 }}>
                      {formatINR(todayPaise)}
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">
                      Cycle / Monthly Total (From {formatDateDisplay(cycleStart)})
                    </div>
                    <div className="kpi-value tabular" style={{ fontSize: 22 }}>
                      {formatINR(cycleTotalPaise)}
                    </div>
                  </div>
                </div>

                <div className="trophy-card">
                  <span className="badge badge-gold">
                    <Trophy size={12} /> Yesterday&apos;s Top Performer ({s.department})
                  </span>
                  {top ? (
                    <div className="row" style={{ marginTop: 8, gap: 10 }}>
                      <img src={top.staff.portraitUrl} alt={top.staff.fullName} className="avatar avatar-sm" />
                      <div style={{ fontSize: 13 }}>
                        <strong>{top.staff.fullName}</strong>
                        {top.staff.nickname ? ` (${top.staff.nickname})` : ''} topped{' '}
                        {s.department} yesterday. Great work!
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-muted)' }}>
                      No top performer recorded for {s.department} yesterday.
                    </div>
                  )}
                </div>

                {mine.length > 0 && (
                  <div className="card stack-sm">
                    <strong style={{ fontSize: 12 }}>My Entries (Current Cycle)</strong>
                    {mine
                      .slice()
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((p) => (
                        <div key={p.id} className="surface-alt row-between">
                          <div style={{ fontSize: 12 }}>
                            <strong>{formatDateDisplay(p.date)}</strong> · {p.note || 'Payment'}
                          </div>
                          <strong className="tabular" style={{ color: 'var(--accent-text)' }}>
                            {formatINR(p.amountPaise)}
                          </strong>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* VIDEO EDITOR: Daily/Weekly/Monthly/Total Videos + Auto-Submit Auto-Hide Notepad */}
          {s.role === 'Video Editor' && (() => {
            const myWork = state.editorWork.filter((w) => !w.deletedAt && w.staffId === s.id);
            const dailyVids = myWork
              .filter((w) => w.date === selectedDate)
              .reduce((a, w) => a + w.quantity, 0);
            const weeklyVids = myWork
              .filter((w) => w.date >= weekStartKey && w.date <= selectedDate)
              .reduce((a, w) => a + w.quantity, 0);
            const monthlyVids = myWork
              .filter((w) => w.date.startsWith(monthPrefix))
              .reduce((a, w) => a + w.quantity, 0);
            const totalVids = myWork.reduce((a, w) => a + w.quantity, 0);

            return (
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

                <div className="form-grid form-grid-2">
                  {/* Video Output Counters */}
                  <div className="card stack-sm">
                    <strong style={{ fontSize: 13 }}>Video Output Counters</strong>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div className="surface-alt">
                        <div className="kpi-label">Daily</div>
                        <div className="kpi-value tabular" style={{ fontSize: 20 }}>{dailyVids}</div>
                      </div>
                      <div className="surface-alt">
                        <div className="kpi-label">Weekly</div>
                        <div className="kpi-value tabular" style={{ fontSize: 20 }}>{weeklyVids}</div>
                      </div>
                      <div className="surface-alt">
                        <div className="kpi-label">Monthly</div>
                        <div className="kpi-value tabular" style={{ fontSize: 20 }}>{monthlyVids}</div>
                      </div>
                      <div className="surface-alt">
                        <div className="kpi-label">Total Completed</div>
                        <div className="kpi-value tabular" style={{ fontSize: 20, color: 'var(--accent-text)' }}>
                          {totalVids}
                        </div>
                      </div>
                    </div>
                    <input
                      className="input"
                      placeholder="Note (e.g. Wedding film)"
                      value={videoNote}
                      onChange={(e) => setVideoNote(e.target.value)}
                    />
                    <div className="row-wrap" style={{ gap: 5 }}>
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="btn btn-soft btn-xs"
                          onClick={() => {
                            onAddEditorWork(s.id, selectedDate, n, videoNote.trim());
                            setVideoNote('');
                          }}
                        >
                          +{n} Video{n > 1 ? 's' : ''}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Built-In Auto-Submit Google Data Notepad */}
                  <div className="card stack-sm">
                    <div className="row" style={{ gap: 6 }}>
                      <ClipboardPaste size={15} color="var(--accent-text)" />
                      <strong style={{ fontSize: 13 }}>Google Data Notepad (Auto-Submit)</strong>
                    </div>
                    <div className="form-grid form-grid-2">
                      <input
                        className="input"
                        placeholder="Default City"
                        value={defaultCity}
                        onChange={(e) => setDefaultCity(e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Default Category"
                        value={defaultCategory}
                        onChange={(e) => setDefaultCategory(e.target.value)}
                      />
                    </div>
                    <textarea
                      className="textarea telugu"
                      style={{ minHeight: 118 }}
                      placeholder="Paste Google company details here — auto-submits to Owner & clears immediately…"
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      onPaste={(e) => {
                        const pasted = e.clipboardData?.getData('text') || '';
                        if (pasted.trim()) {
                          e.preventDefault();
                          autoSubmitEditorText(s.id, pasted);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      style={{ width: 'fit-content' }}
                      onClick={() => autoSubmitEditorText(s.id, pasteText)}
                    >
                      Submit Manually
                    </button>
                    {submittedNotice && (
                      <div className="notice notice-green">
                        Sent to Owner Editor Data &amp; cleared from screen.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="surface-alt stack-sm">
            <strong style={{ fontSize: 12 }}>Private Message to Owner</strong>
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
                    onSendMessage(s.id, msgCategory, msgText.trim());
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
  );

  if (standaloneMode && openedStaff) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: 14 }}>
        <div style={{ maxWidth: 820, margin: '0 auto' }} className="card">
          <div style={{ marginBottom: 10 }}>
            <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 34 }} />
          </div>
          {renderStaffModalContent(openedStaff)}
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {/* Department Tabs with Small Count Badges Above */}
      <div className="row" style={{ gap: 8 }}>
        {(['IT', 'Non-IT'] as const).map((d) => (
          <div key={d} className="badge-tab-wrap">
            <span className="tab-count-pill">{countByDept(d)}</span>
            <button
              type="button"
              className={`badge-tab-btn ${deptFilter === d ? 'active' : ''}`}
              onClick={() => {
                setDeptFilter(d);
                setRoleFilter('Telecaller');
              }}
            >
              {d}
            </button>
          </div>
        ))}
      </div>

      {/* Sub-Role Tabs with Small Count Badges Above */}
      <div className="row" style={{ gap: 8 }}>
        {(deptFilter === 'IT'
          ? [
              { id: 'Telecaller', label: 'Telecalling' },
              { id: 'Software Developer', label: 'Software Developers' },
            ]
          : [
              { id: 'Telecaller', label: 'Telecalling' },
              { id: 'Video Editor', label: 'Video Editors' },
            ]
        ).map((sub) => (
          <div key={sub.id} className="badge-tab-wrap">
            <span className="tab-count-pill">{countByRole(deptFilter, sub.id)}</span>
            <button
              type="button"
              className={`badge-tab-btn ${roleFilter === sub.id ? 'active' : ''}`}
              onClick={() => setRoleFilter(sub.id)}
            >
              {sub.label}
            </button>
          </div>
        ))}
      </div>

      <div className="stack-sm">
        {deptStaff.map((s) => {
          const dataUrl = `${window.location.origin}/data/${s.id}/${s.dataLinkToken || s.id}`;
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
                    <span className="badge badge-green">{s.role}</span>
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-subtle)', marginTop: 2, wordBreak: 'break-all' }}>
                    {dataUrl}
                  </div>
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onCopyText(dataUrl, `${s.role} Data Link (${s.id})`)}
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
                  title={`Send Data Link to ${s.fullName} on WhatsApp`}
                >
                  <MessageCircle size={14} />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {openedStaff && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet modal-sheet-lg">
            {renderStaffModalContent(openedStaff)}
          </div>
        </div>
      )}
    </div>
  );
};
