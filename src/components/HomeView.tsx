import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  UserPlus,
  Trophy,
  ExternalLink,
  Trash2,
  X,
  Calendar,
} from 'lucide-react';
import {
  AppState,
  Department,
  PaymentEntry,
  StaffMember,
} from '../types';
import {
  addDaysToDateKey,
  formatDateDisplay,
  formatINR,
  formatTimeIST,
  getMonthPrefix,
  getYearPrefix,
  isValidHttpsUrl,
} from '../utils/format';

interface HomeViewProps {
  state: AppState;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  deptFilter: 'All' | Department;
  onChangeDeptFilter: (dept: 'All' | Department) => void;
  onOpenAddStaff: () => void;
  onOpenAddPayment: (staffId?: string) => void;
  onOpenEditPayment: (entry: PaymentEntry) => void;
  onRequestDeletePayment: (entry: PaymentEntry) => void;
  onOpenStaffProfile: (staffId: string) => void;
  onAddEditorWork: (staffId: string, date: string, quantity: number, note: string) => void;
  onRequestDeleteEditorWork: (id: string, label: string) => void;
  onAddDevProject: (staffId: string, date: string, projectName: string, url: string) => void;
  onRequestDeleteDevProject: (id: string, label: string) => void;
  onOpenEditorData: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  selectedDate,
  onChangeDate,
  deptFilter,
  onChangeDeptFilter,
  onOpenAddStaff,
  onOpenAddPayment,
  onOpenEditPayment,
  onRequestDeletePayment,
  onOpenStaffProfile,
  onAddEditorWork,
  onRequestDeleteEditorWork,
  onAddDevProject,
  onRequestDeleteDevProject,
  onOpenEditorData,
}) => {
  const [roleView, setRoleView] = useState<'Telecallers' | 'Developers' | 'Editors'>('Telecallers');
  const [detailStaffId, setDetailStaffId] = useState<string | null>(null);

  // Quick editor work state
  const [editorCustomQty, setEditorCustomQty] = useState<Record<string, string>>({});
  const [editorNote, setEditorNote] = useState<Record<string, string>>({});

  // Quick developer project state
  const [devProjName, setDevProjName] = useState<Record<string, string>>({});
  const [devProjUrl, setDevProjUrl] = useState<Record<string, string>>({});
  const [devError, setDevError] = useState('');

  const livePayments = useMemo(
    () => state.payments.filter((p) => !p.deletedAt),
    [state.payments]
  );

  // Revenue KPIs strictly from real payments using integer paise
  const kpis = useMemo(() => {
    const monthPrefix = getMonthPrefix(selectedDate);
    const yearPrefix = getYearPrefix(selectedDate);
    let dayPaise = 0;
    let monthPaise = 0;
    let yearPaise = 0;

    for (const p of livePayments) {
      if (deptFilter !== 'All' && p.departmentAtCollection !== deptFilter) continue;
      if (p.date === selectedDate) dayPaise += p.amountPaise;
      if (p.date.startsWith(monthPrefix)) monthPaise += p.amountPaise;
      if (p.date.startsWith(yearPrefix)) yearPaise += p.amountPaise;
    }
    return { dayPaise, monthPaise, yearPaise };
  }, [livePayments, selectedDate, deptFilter]);

  // Yesterday's recognition per department (supports positive ties, no winner for zero)
  const yesterdayKey = addDaysToDateKey(selectedDate, -1);
  const recognition = useMemo(() => {
    const depts: Department[] =
      deptFilter === 'All' ? ['IT', 'Non-IT'] : [deptFilter];

    return depts.map((dept) => {
      const deptTelecallers = state.staff.filter(
        (s) => s.active && s.department === dept && s.role === 'Telecaller'
      );
      const totals = deptTelecallers.map((t) => {
        const sum = livePayments
          .filter((p) => p.date === yesterdayKey && p.staffId === t.id && p.departmentAtCollection === dept)
          .reduce((acc, p) => acc + p.amountPaise, 0);
        return { staff: t, amountPaise: sum };
      });
      const maxVal = totals.reduce((m, row) => Math.max(m, row.amountPaise), 0);
      const winners =
        maxVal > 0
          ? totals
              .filter((r) => r.amountPaise === maxVal)
              .sort((a, b) => a.staff.id.localeCompare(b.staff.id))
          : [];
      return { dept, maxVal, winners };
    });
  }, [state.staff, livePayments, yesterdayKey, deptFilter]);

  // Telecallers vertical list (include zero-collection rows, sort desc by daily amount, tie-break by ID)
  const telecallerRows = useMemo(() => {
    const activeTelecallers = state.staff.filter(
      (s) =>
        s.active &&
        s.role === 'Telecaller' &&
        (deptFilter === 'All' || s.department === deptFilter)
    );
    return activeTelecallers
      .map((t) => {
        const entries = livePayments.filter(
          (p) => p.date === selectedDate && p.staffId === t.id
        );
        const totalPaise = entries.reduce((acc, p) => acc + p.amountPaise, 0);
        return { staff: t, entries, totalPaise };
      })
      .sort((a, b) => {
        if (b.totalPaise !== a.totalPaise) return b.totalPaise - a.totalPaise;
        return a.staff.id.localeCompare(b.staff.id);
      });
  }, [state.staff, livePayments, selectedDate, deptFilter]);

  const developers = useMemo(
    () => state.staff.filter((s) => s.active && s.role === 'Software Developer'),
    [state.staff]
  );

  const editors = useMemo(
    () => state.staff.filter((s) => s.active && s.role === 'Video Editor'),
    [state.staff]
  );

  const detailStaff: StaffMember | undefined = detailStaffId
    ? state.staff.find((s) => s.id === detailStaffId)
    : undefined;
  const detailEntries = detailStaffId
    ? livePayments
        .filter((p) => p.date === selectedDate && p.staffId === detailStaffId)
        .sort((a, b) => b.serverTimestamp.localeCompare(a.serverTimestamp))
    : [];

  return (
    <div className="stack">
      {/* Owner Controls Bar */}
      <div className="card card-tight">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="seg-group" role="tablist" aria-label="Department filter">
            {(['All', 'IT', 'Non-IT'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
                onClick={() => onChangeDeptFilter(d)}
              >
                {d === 'All' ? 'All teams' : d}
              </button>
            ))}
          </div>

          <div className="row-wrap" style={{ gap: 6 }}>
            <div className="row" style={{ gap: 4 }}>
              <Calendar size={14} color="var(--text-subtle)" />
              <input
                type="date"
                className="input"
                style={{ padding: '6px 9px', fontSize: 12, width: 'auto' }}
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                aria-label="Business date (Asia/Kolkata)"
              />
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAddStaff}>
              <UserPlus size={14} /> Add staff
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenAddPayment()}>
              <Plus size={14} /> Add payment
            </button>
          </div>
        </div>
      </div>

      {/* Revenue KPIs (Integer paise, Indian grouping) */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Day · {formatDateDisplay(selectedDate).slice(0, 6)}</div>
          <div className="kpi-value tabular" style={{ color: 'var(--accent-text)' }}>
            {formatINR(kpis.dayPaise)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Month ({getMonthPrefix(selectedDate)})</div>
          <div className="kpi-value tabular">{formatINR(kpis.monthPaise)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Year ({getYearPrefix(selectedDate)})</div>
          <div className="kpi-value tabular">{formatINR(kpis.yearPaise)}</div>
        </div>
      </div>

      {/* Yesterday's Recognition Card */}
      <div className="trophy-grid">
        {recognition.map((rec) => (
          <div key={rec.dept} className="trophy-card">
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="badge badge-gold">
                <Trophy size={12} /> Yesterday&apos;s {rec.dept} Top
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                {formatDateDisplay(yesterdayKey)}
              </span>
            </div>
            {rec.winners.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                No winner — ₹0 recorded for {rec.dept} yesterday.
              </div>
            ) : (
              <div className="stack-sm">
                {rec.winners.map((w) => {
                  const displayName = w.staff.nickname || w.staff.fullName;
                  const amtStr = formatINR(w.amountPaise);
                  return (
                    <div key={w.staff.id} className="stack-sm" style={{ gap: 5 }}>
                      <div className="row">
                        <img src={w.staff.portraitUrl} alt={w.staff.fullName} className="avatar avatar-sm" />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {w.staff.fullName}{' '}
                            <span style={{ color: 'var(--text-subtle)', fontWeight: 600 }}>
                              ({w.staff.nickname || w.staff.id})
                            </span>
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--gold)' }} className="tabular">
                            {amtStr} {rec.winners.length > 1 ? '· Tie' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="telugu" style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--text)' }}>
                        🏆 నిన్న {amtStr}తో {displayName} మన టీమ్‌లో మొదటి స్థానంలో నిలిచారు. ఈరోజు మీరూ ఆ లక్ష్యాన్ని దాటండి!
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Role Tabs: Telecallers | Software Developers | Video Editors */}
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="seg-group" role="tablist" aria-label="Role view">
          <button
            type="button"
            className={`seg-btn ${roleView === 'Telecallers' ? 'active' : ''}`}
            onClick={() => setRoleView('Telecallers')}
          >
            Telecallers ({telecallerRows.length})
          </button>
          <button
            type="button"
            className={`seg-btn ${roleView === 'Developers' ? 'active' : ''}`}
            onClick={() => setRoleView('Developers')}
          >
            Developers ({developers.length})
          </button>
          <button
            type="button"
            className={`seg-btn ${roleView === 'Editors' ? 'active' : ''}`}
            onClick={() => setRoleView('Editors')}
          >
            Video Editors ({editors.length})
          </button>
        </div>

        {roleView === 'Editors' && (
          <button type="button" className="btn btn-soft btn-xs" onClick={onOpenEditorData}>
            Open Editor data
          </button>
        )}
      </div>

      {/* Telecallers List (Zero-collection rows included) */}
      {roleView === 'Telecallers' && (
        <div className="stack-sm">
          {telecallerRows.map(({ staff: t, entries, totalPaise }) => (
            <div key={t.id} className="staff-row">
              <div
                className="staff-row-main"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenStaffProfile(t.id)}
              >
                <img src={t.portraitUrl} alt={t.fullName} className="avatar" />
                <div style={{ minWidth: 0 }}>
                  <div className="staff-name">
                    {t.fullName}
                    {t.nickname ? (
                      <span style={{ color: 'var(--text-subtle)', fontWeight: 600 }}>
                        {' '}
                        · {t.nickname}
                      </span>
                    ) : null}
                  </div>
                  <div className="staff-meta">
                    <span className="badge badge-neutral">{t.id}</span>
                    <span className={`badge ${t.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                      {t.department}
                    </span>
                    <span>{entries.length} entry</span>
                  </div>
                </div>
              </div>

              <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm tabular"
                  style={{
                    fontWeight: 800,
                    color: totalPaise > 0 ? 'var(--accent-text)' : 'var(--text-subtle)',
                  }}
                  title="Tap to view day's entries"
                  onClick={() => setDetailStaffId(t.id)}
                >
                  {formatINR(totalPaise)}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => onOpenAddPayment(t.id)}
                  title={`Add payment for ${t.fullName}`}
                >
                  <Plus size={13} /> Add
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => setDetailStaffId(t.id)}
                  title="View/Edit entries"
                >
                  <Pencil size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Software Developers Daily Completed Projects */}
      {roleView === 'Developers' && (
        <div className="stack">
          {devError && <div className="notice notice-danger">{devError}</div>}
          {developers.map((dev) => {
            const projects = state.devProjects.filter(
              (dp) => !dp.deletedAt && dp.staffId === dev.id && dp.date === selectedDate
            );
            return (
              <div key={dev.id} className="card stack-sm">
                <div className="row-between">
                  <div
                    className="staff-row-main"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onOpenStaffProfile(dev.id)}
                  >
                    <img src={dev.portraitUrl} alt={dev.fullName} className="avatar" />
                    <div>
                      <div className="staff-name">{dev.fullName}</div>
                      <div className="staff-meta">
                        <span className="badge badge-neutral">{dev.id}</span>
                        <span className="badge badge-it">IT · Developer</span>
                        <span className="badge badge-green">
                          {projects.length} project{projects.length === 1 ? '' : 's'} today
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {projects.length > 0 && (
                  <div className="stack-sm">
                    {projects.map((p) => (
                      <div key={p.id} className="surface-alt row-between">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{p.projectName}</div>
                          <a
                            href={p.deploymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            {p.deploymentUrl} <ExternalLink size={11} />
                          </a>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-xs"
                          onClick={() => onRequestDeleteDevProject(p.id, p.projectName)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="form-grid form-grid-2">
                  <input
                    className="input"
                    placeholder="Completed project name"
                    value={devProjName[dev.id] || ''}
                    onChange={(e) =>
                      setDevProjName((prev) => ({ ...prev, [dev.id]: e.target.value }))
                    }
                  />
                  <div className="row">
                    <input
                      className="input"
                      placeholder="https://project.vercel.app"
                      value={devProjUrl[dev.id] || ''}
                      onChange={(e) =>
                        setDevProjUrl((prev) => ({ ...prev, [dev.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const name = (devProjName[dev.id] || '').trim();
                        const url = (devProjUrl[dev.id] || '').trim();
                        if (!name) {
                          setDevError('Project name is required.');
                          return;
                        }
                        if (!isValidHttpsUrl(url)) {
                          setDevError('Enter a valid HTTPS deployment URL (including custom Vercel domains).');
                          return;
                        }
                        setDevError('');
                        onAddDevProject(dev.id, selectedDate, name, url);
                        setDevProjName((prev) => ({ ...prev, [dev.id]: '' }));
                        setDevProjUrl((prev) => ({ ...prev, [dev.id]: '' }));
                      }}
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Editors Daily Count Controls */}
      {roleView === 'Editors' && (
        <div className="stack">
          {editors.map((ed) => {
            const entries = state.editorWork.filter(
              (ew) => !ew.deletedAt && ew.staffId === ed.id && ew.date === selectedDate
            );
            const totalQty = entries.reduce((sum, ew) => sum + ew.quantity, 0);
            const noteText = editorNote[ed.id] || '';
            const customQty = editorCustomQty[ed.id] || '';
            return (
              <div key={ed.id} className="card stack-sm">
                <div className="row-between">
                  <div
                    className="staff-row-main"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onOpenStaffProfile(ed.id)}
                  >
                    <img src={ed.portraitUrl} alt={ed.fullName} className="avatar" />
                    <div>
                      <div className="staff-name">{ed.fullName}</div>
                      <div className="staff-meta">
                        <span className="badge badge-neutral">{ed.id}</span>
                        <span className="badge badge-nonit">Non-IT · Video Editor</span>
                        <span className="badge badge-green">
                          {totalQty} video{totalQty === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {entries.length > 0 && (
                  <div className="stack-sm">
                    {entries.map((ew) => (
                      <div key={ew.id} className="surface-alt row-between">
                        <div>
                          <span className="badge badge-neutral tabular">+{ew.quantity}</span>{' '}
                          <span style={{ fontSize: 13, fontWeight: 600 }}>
                            {ew.note || 'Edited video'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-xs"
                          onClick={() =>
                            onRequestDeleteEditorWork(ew.id, `${ew.quantity} · ${ew.note || 'Video work'}`)
                          }
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="field">
                  <label>Short note (e.g. Wedding film, Memorial tribute, Extra revisions)</label>
                  <input
                    className="input"
                    placeholder="Wedding film, Memorial tribute, Extra revisions…"
                    value={noteText}
                    onChange={(e) => setEditorNote((prev) => ({ ...prev, [ed.id]: e.target.value }))}
                  />
                </div>

                <div className="row-wrap">
                  {[1, 2, 3].map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => {
                        onAddEditorWork(ed.id, selectedDate, q, noteText.trim());
                        setEditorNote((prev) => ({ ...prev, [ed.id]: '' }));
                      }}
                    >
                      +{q}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    className="input"
                    style={{ width: 90, padding: '6px 9px', fontSize: 13 }}
                    placeholder="Custom"
                    value={customQty}
                    onChange={(e) =>
                      setEditorCustomQty((prev) => ({ ...prev, [ed.id]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const n = parseInt(customQty, 10);
                      if (!Number.isFinite(n) || n <= 0) return;
                      onAddEditorWork(ed.id, selectedDate, n, noteText.trim());
                      setEditorCustomQty((prev) => ({ ...prev, [ed.id]: '' }));
                      setEditorNote((prev) => ({ ...prev, [ed.id]: '' }));
                    }}
                  >
                    Add count
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Day Entries Modal when tapping telecaller's daily rupee total */}
      {detailStaff && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet">
            <div className="row-between" style={{ marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  {detailStaff.fullName} · {formatDateDisplay(selectedDate)}
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  {detailStaff.id} · {detailStaff.department}
                </div>
              </div>
              <button
                className="btn btn-secondary btn-xs"
                onClick={() => setDetailStaffId(null)}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>

            {detailEntries.length === 0 ? (
              <div className="notice" style={{ marginBottom: 10 }}>
                No payments recorded on this date.
              </div>
            ) : (
              <div className="stack-sm" style={{ marginBottom: 12 }}>
                {detailEntries.map((p) => (
                  <div key={p.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800 }} className="tabular">
                        {formatINR(p.amountPaise)}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {p.note || 'No note'} · {formatTimeIST(p.serverTimestamp)} · Rev {p.revision}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 5 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => {
                          setDetailStaffId(null);
                          onOpenEditPayment(p);
                        }}
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-xs"
                        onClick={() => {
                          setDetailStaffId(null);
                          onRequestDeletePayment(p);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="row-between">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDetailStaffId(null);
                  onOpenStaffProfile(detailStaff.id);
                }}
              >
                Full profile history
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setDetailStaffId(null);
                  onOpenAddPayment(detailStaff.id);
                }}
              >
                <Plus size={14} /> Add payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
