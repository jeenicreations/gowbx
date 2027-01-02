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
  Search,
  Cake,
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
  formatStaffId,
  formatTimeIST,
  getMonthPrefix,
  getYearPrefix,
  isBirthdayToday,
  isValidHttpsUrl,
} from '../utils/format';
import { WeeklySteveCard } from './WeeklySteveCard';
import { MintdayHeroCards } from './MintdayHeroCards';

interface HomeViewProps {
  state: AppState;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  deptFilter: 'BOTH' | Department;
  onChangeDeptFilter: (dept: 'BOTH' | Department) => void;
  onOpenAddStaff: () => void;
  onQuickAddTelecaller: (payload: {
    customId?: string;
    fullName: string;
    nickname: string;
    nicknamePhones: string[];
    department: Department;
  }) => void;
  onOpenAddPayment: (staffId?: string) => void;
  onOpenEditPayment: (entry: PaymentEntry) => void;
  onRequestDeletePayment: (entry: PaymentEntry) => void;
  onOpenStaffProfile: (staffId: string) => void;
  onAddEditorWork: (staffId: string, date: string, quantity: number, note: string) => void;
  onRequestDeleteEditorWork: (id: string, label: string) => void;
  onAddDevProject: (staffId: string, date: string, projectName: string, url: string) => void;
  onRequestDeleteDevProject: (id: string, label: string) => void;
  onOpenEditorData: () => void;
  onTriggerSteveWeekly?: (type: 'weekly-read' | 'weekly-pdf') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  selectedDate,
  onChangeDate,
  deptFilter,
  onChangeDeptFilter,
  onOpenAddStaff,
  onQuickAddTelecaller,
  onOpenAddPayment,
  onOpenEditPayment,
  onRequestDeletePayment,
  onOpenStaffProfile,
  onAddEditorWork,
  onRequestDeleteEditorWork,
  onAddDevProject,
  onRequestDeleteDevProject,
  onOpenEditorData,
  onTriggerSteveWeekly,
}) => {
  const [roleView, setRoleView] = useState<'Telecallers' | 'Developers' | 'Editors'>('Telecallers');
  const [ringIndex, setRingIndex] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');
  const [detailStaffId, setDetailStaffId] = useState<string | null>(null);

  // Quick Add Telecaller modal state
  const [tcModalOpen, setTcModalOpen] = useState(false);
  const [tcId, setTcId] = useState('');
  const [tcName, setTcName] = useState('');
  const [tcNickname, setTcNickname] = useState('');
  const [tcPhones, setTcPhones] = useState<string[]>(['']);
  const [tcDept, setTcDept] = useState<Department>('IT');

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

  const monthPrefix = getMonthPrefix(selectedDate);
  const yearPrefix = getYearPrefix(selectedDate);

  // Global top search results (Phone, Nickname Phone, Device Brand/Series/Model, ID, Name)
  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const altIdQuery = q.startsWith('vb') ? 'wb' + q.slice(2) : q;
    return state.staff.filter((s) => {
      if (!s.active) return false;
      const device = `${s.phoneBrand} ${s.phoneBrandCustom} ${s.phoneSeries} ${s.phoneModel}`.toLowerCase();
      const phones = [s.phone, s.secondPhone, s.whatsapp, ...(s.nicknamePhones || [])]
        .join(' ')
        .toLowerCase();
      return (
        s.id.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(altIdQuery) ||
        s.fullName.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q) ||
        phones.includes(q) ||
        device.includes(q)
      );
    });
  }, [state.staff, globalSearch]);

  // Birthday staff today
  const birthdayStaff = useMemo(
    () => state.staff.filter((s) => s.active && isBirthdayToday(s.dob, selectedDate)),
    [state.staff, selectedDate]
  );

  // Live per-department daily totals & attendance headcount for 4-column kinetic strip
  const itDayPaise = useMemo(
    () =>
      livePayments
        .filter((p) => p.date === selectedDate && p.departmentAtCollection === 'IT')
        .reduce((a, p) => a + p.amountPaise, 0),
    [livePayments, selectedDate]
  );
  const nonItDayPaise = useMemo(
    () =>
      livePayments
        .filter((p) => p.date === selectedDate && p.departmentAtCollection === 'Non-IT')
        .reduce((a, p) => a + p.amountPaise, 0),
    [livePayments, selectedDate]
  );
  const totalITStaff = useMemo(
    () => state.staff.filter((s) => s.active && s.department === 'IT').length,
    [state.staff]
  );
  const totalNonITStaff = useMemo(
    () => state.staff.filter((s) => s.active && s.department === 'Non-IT').length,
    [state.staff]
  );
  const attendedSet = useMemo(
    () =>
      new Set(
        state.attendance
          .filter((a) => !a.deletedAt && a.date === selectedDate && Boolean(a.checkInUtc))
          .map((a) => a.staffId)
      ),
    [state.attendance, selectedDate]
  );
  const presentITCount = useMemo(
    () => state.staff.filter((s) => s.active && s.department === 'IT' && attendedSet.has(s.id)).length,
    [state.staff, attendedSet]
  );
  const presentNonITCount = useMemo(
    () => state.staff.filter((s) => s.active && s.department === 'Non-IT' && attendedSet.has(s.id)).length,
    [state.staff, attendedSet]
  );
  const totalActiveStaff = totalITStaff + totalNonITStaff;
  const presentTodayCount = presentITCount + presentNonITCount;

  // Live IT / Non-IT breakdowns for Day, Month, and Year
  const breakdown = useMemo(() => {
    const sum = (pred: (p: PaymentEntry) => boolean) =>
      livePayments.filter(pred).reduce((a, p) => a + p.amountPaise, 0);
    return {
      dayIT: sum((p) => p.date === selectedDate && p.departmentAtCollection === 'IT'),
      dayNonIT: sum((p) => p.date === selectedDate && p.departmentAtCollection === 'Non-IT'),
      monthIT: sum((p) => p.date.startsWith(monthPrefix) && p.departmentAtCollection === 'IT'),
      monthNonIT: sum((p) => p.date.startsWith(monthPrefix) && p.departmentAtCollection === 'Non-IT'),
      yearIT: sum((p) => p.date.startsWith(yearPrefix) && p.departmentAtCollection === 'IT'),
      yearNonIT: sum((p) => p.date.startsWith(yearPrefix) && p.departmentAtCollection === 'Non-IT'),
    };
  }, [livePayments, selectedDate, monthPrefix, yearPrefix]);

  // Revenue KPIs strictly from real payments using integer paise
  const kpis = useMemo(() => {
    let dayPaise = 0;
    let monthPaise = 0;
    let yearPaise = 0;

    for (const p of livePayments) {
      if (deptFilter !== 'BOTH' && p.departmentAtCollection !== deptFilter) continue;
      if (p.date === selectedDate) dayPaise += p.amountPaise;
      if (p.date.startsWith(monthPrefix)) monthPaise += p.amountPaise;
      if (p.date.startsWith(yearPrefix)) yearPaise += p.amountPaise;
    }
    return { dayPaise, monthPaise, yearPaise };
  }, [livePayments, selectedDate, deptFilter, monthPrefix, yearPrefix]);

  // Yesterday's recognition per department in CLEAN ENGLISH
  const yesterdayKey = addDaysToDateKey(selectedDate, -1);
  const recognition = useMemo(() => {
    const depts: Department[] = deptFilter === 'BOTH' ? ['IT', 'Non-IT'] : [deptFilter];

    return depts.map((dept) => {
      const deptTelecallers = state.staff.filter(
        (s) => s.active && s.department === dept && s.role === 'Telecaller'
      );
      const totals = deptTelecallers.map((t) => {
        const sum = livePayments
          .filter(
            (p) =>
              p.date === yesterdayKey &&
              p.staffId === t.id &&
              p.departmentAtCollection === dept
          )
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

  // Telecallers list with Today's Collection, Multi-Day Cumulative Total, and Monthly Total
  const telecallerRows = useMemo(() => {
    const activeTelecallers = state.staff.filter(
      (s) =>
        s.active &&
        s.role === 'Telecaller' &&
        (deptFilter === 'BOTH' || s.department === deptFilter)
    );
    return activeTelecallers
      .map((t) => {
        const cycleStart = t.salaryCycleStartDate || `${monthPrefix}-01`;
        const dayEntries = livePayments.filter(
          (p) => p.date === selectedDate && p.staffId === t.id
        );
        const dayTotalPaise = dayEntries.reduce((acc, p) => acc + p.amountPaise, 0);

        const monthEntries = livePayments.filter(
          (p) =>
            p.staffId === t.id &&
            p.date.startsWith(monthPrefix) &&
            p.date >= cycleStart
        );
        const monthTotalPaise = monthEntries.reduce((acc, p) => acc + p.amountPaise, 0);

        const distinctDays = new Set(
          monthEntries.filter((p) => p.date <= selectedDate).map((p) => p.date)
        ).size;
        const multiDayTotalPaise = monthEntries
          .filter((p) => p.date <= selectedDate)
          .reduce((acc, p) => acc + p.amountPaise, 0);

        return {
          staff: t,
          entries: dayEntries,
          dayTotalPaise,
          multiDayTotalPaise,
          distinctDays,
          monthTotalPaise,
        };
      })
      .sort((a, b) => {
        if (b.dayTotalPaise !== a.dayTotalPaise) return b.dayTotalPaise - a.dayTotalPaise;
        return a.staff.id.localeCompare(b.staff.id);
      });
  }, [state.staff, livePayments, selectedDate, deptFilter, monthPrefix]);

  const developers = useMemo(
    () =>
      state.staff.filter(
        (s) =>
          s.active &&
          s.role === 'Software Developer' &&
          (deptFilter === 'BOTH' || s.department === deptFilter)
      ),
    [state.staff, deptFilter]
  );

  const editors = useMemo(
    () =>
      state.staff.filter(
        (s) =>
          s.active &&
          s.role === 'Video Editor' &&
          (deptFilter === 'BOTH' || s.department === deptFilter)
      ),
    [state.staff, deptFilter]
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
      <MintdayHeroCards state={state} selectedDate={selectedDate} />
      {/* Swipeable 3-Card Attendance Ring Carousel: IT | Non-IT | BOTH */}
      <div className="card" style={{ padding: '14px 12px' }}>
        <div
          className="ring-carousel"
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
            if (idx !== ringIndex && idx >= 0 && idx <= 2) setRingIndex(idx);
          }}
        >
          {[
            { label: 'IT Employees', present: presentITCount, total: totalITStaff, color: '#1D4ED8' },
            { label: 'Non-IT Employees', present: presentNonITCount, total: totalNonITStaff, color: '#047857' },
            { label: 'BOTH (IT + Non-IT)', present: presentTodayCount, total: totalActiveStaff, color: '#0F172A' },
          ].map((item) => {
            const ratio = item.total > 0 ? Math.min(1, item.present / item.total) : 0;
            return (
              <div key={item.label} className="ring-slide">
                <div className="neu-ring-well" aria-label={item.label}>
                  <svg className="neu-ring-svg" viewBox="0 0 132 132">
                    <circle cx="66" cy="66" r="56" stroke="rgba(15,23,42,0.08)" strokeWidth="5" fill="none" />
                    <circle
                      cx="66"
                      cy="66"
                      r="56"
                      stroke={item.color}
                      strokeWidth="5"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={352}
                      strokeDashoffset={352 * (1 - ratio)}
                      style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                  </svg>
                  <div className="neu-ring-inner">
                    <span className="tabular" style={{ fontSize: 20, fontWeight: 800 }}>
                      {item.present}/{item.total}
                    </span>
                    <span style={{ fontSize: 9, fontWeight: 700, color: '#64748B', letterSpacing: '0.06em' }}>
                      PRESENT
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>{item.label}</div>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ justifyContent: 'center', marginTop: 6 }}>
          <div className="neu-dots" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`neu-dot ${ringIndex === i ? 'active' : ''}`} />
            ))}
          </div>
        </div>
      </div>

      {/* Center Hero Card — Soft Neumorphic COLLECTIONS. (3 Stacked ₹ KPI Rows) */}
      <div className="card stack-sm">
        <div
          className="pixel-title"
          style={{
            fontSize: 'clamp(19px, 5.2vw, 26px)',
            color: 'var(--text)',
            textAlign: 'center',
            marginBottom: 4,
          }}
        >
          COLLECTIONS.
        </div>

        {/* 1. DAILY */}
        <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge badge-green">DAILY</span>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              IT: {formatINR(breakdown.dayIT)} | Non-IT: {formatINR(breakdown.dayNonIT)}
            </div>
          </div>
          <div className="tabular" style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>
            {formatINR(breakdown.dayIT + breakdown.dayNonIT)}
          </div>
        </div>

        {/* 2. MONTHLY */}
        <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge badge-neutral">MONTHLY</span>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              IT: {formatINR(breakdown.monthIT)} | Non-IT: {formatINR(breakdown.monthNonIT)}
            </div>
          </div>
          <div className="tabular" style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>
            {formatINR(breakdown.monthIT + breakdown.monthNonIT)}
          </div>
        </div>

        {/* 3. YEARLY */}
        <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge badge-neutral">YEARLY</span>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              IT: {formatINR(breakdown.yearIT)} | Non-IT: {formatINR(breakdown.yearNonIT)}
            </div>
          </div>
          <div className="tabular" style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>
            {formatINR(breakdown.yearIT + breakdown.yearNonIT)}
          </div>
        </div>
      </div>

      {/* B) 4-Column Vertical Color-Blocked KPI Strip (NO $ — Strictly ₹!) */}
      <div className="wb-kpi-4">
        <button
          type="button"
          className="wb-kpi-block"
          style={{ background: '#FF5E1A', animationDelay: '0s', textAlign: 'left' }}
          onClick={() => onChangeDeptFilter('IT')}
        >
          <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.08em' }}>IT</span>
          <span className="tabular" style={{ fontSize: 22, fontWeight: 900, marginTop: 4 }}>
            {formatINR(itDayPaise)}
          </span>
          <span className="wb-black-pill">Open IT</span>
        </button>

        <button
          type="button"
          className="wb-kpi-block"
          style={{ background: '#FF1E6E', animationDelay: '0.07s', textAlign: 'left' }}
          onClick={() => onChangeDeptFilter('Non-IT')}
        >
          <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.08em' }}>NON-IT</span>
          <span className="tabular" style={{ fontSize: 22, fontWeight: 900, marginTop: 4 }}>
            {formatINR(nonItDayPaise)}
          </span>
          <span className="wb-black-pill">Open Non-IT</span>
        </button>

        <button
          type="button"
          className="wb-kpi-block"
          style={{ background: '#10B981', animationDelay: '0.14s', textAlign: 'left' }}
          onClick={() => onChangeDeptFilter('BOTH')}
        >
          <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.08em' }}>BOTH</span>
          <span className="tabular" style={{ fontSize: 22, fontWeight: 900, marginTop: 4 }}>
            {formatINR(itDayPaise + nonItDayPaise)}
          </span>
          <span className="wb-black-pill">View Both</span>
        </button>

        <div
          className="wb-kpi-block"
          style={{ background: '#F5F2EB', animationDelay: '0.21s', textAlign: 'left' }}
        >
          <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.08em' }}>PRESENT</span>
          <span className="tabular" style={{ fontSize: 24, fontWeight: 900, marginTop: 4 }}>
            {presentTodayCount}/{totalActiveStaff}
          </span>
          <span className="wb-black-pill">Attendance</span>
        </div>
      </div>

      {/* D) Dual Animated Circular Dials — Ongole Branch 1 (IT) & Branch 2 (Non-IT) */}
      <div className="wb-dials-card">
        <div className="wb-dials-line" />
        <div className="row-between" style={{ position: 'relative', zIndex: 2, flexWrap: 'wrap', gap: 12 }}>
          <div className="row" style={{ gap: 10 }}>
            <div className="wb-dial-node" style={{ boxShadow: '0 0 0 5px rgba(255,30,110,0.32)' }}>B1</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900 }}>Ongole Branch 1</div>
              <div style={{ fontSize: 11, color: '#3F3F46' }}>IT Team · 100m geofence</div>
            </div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <div
              className="wb-dial-node"
              style={{ boxShadow: '0 0 0 5px rgba(16,185,129,0.32)', animationDelay: '0.5s' }}
            >
              B2
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 900 }}>Ongole Branch 2</div>
              <div style={{ fontSize: 11, color: '#3F3F46' }}>Non-IT Team · 100m geofence</div>
            </div>
          </div>
        </div>
      </div>

      {/* Steve / Captain Rogers Weekly Performance & Low-Performer Update Card */}
      {onTriggerSteveWeekly && (
        <WeeklySteveCard
          state={state}
          selectedDate={selectedDate}
          onAskSteveRead={() => onTriggerSteveWeekly('weekly-read')}
          onOpenWeeklyPdf={() => onTriggerSteveWeekly('weekly-pdf')}
        />
      )}

      {/* Global Top Search Bar */}
      <div className="card card-tight" style={{ position: 'relative' }}>
        <div className="row" style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 11, color: 'var(--text-subtle)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by Phone, Mobile Model (e.g. Samsung Galaxy M35 5G), or ID (WB001)…"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            aria-label="Global staff search"
          />
          {globalSearch && (
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => setGlobalSearch('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>
        {globalSearch.trim() && (
          <div className="stack-sm" style={{ marginTop: 8 }}>
            {searchMatches.length === 0 ? (
              <div className="notice">No employee matched &ldquo;{globalSearch}&rdquo;.</div>
            ) : (
              searchMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="staff-row"
                  style={{ width: '100%', textAlign: 'left', border: '1px solid var(--border)' }}
                  onClick={() => {
                    setGlobalSearch('');
                    onOpenStaffProfile(m.id);
                  }}
                >
                  <div className="staff-row-main">
                    <img src={m.portraitUrl} alt={m.fullName} className="avatar avatar-sm" />
                    <div>
                      <div className="staff-name">
                        {m.fullName} <span className="badge badge-neutral">{m.id}</span>
                      </div>
                      <div className="staff-meta">
                        <span>{m.phone}</span>
                        <span>· {m.phoneBrand} {m.phoneModel}</span>
                        <span className={`badge ${m.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                          {m.department}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="badge badge-green">Open Profile</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Birthday Wishes Banner */}
      {birthdayStaff.map((b) => (
        <div
          key={b.id}
          className="notice"
          style={{
            background: 'linear-gradient(90deg, rgba(124,58,237,0.12), rgba(212,175,55,0.16))',
            borderColor: 'rgba(124,58,237,0.35)',
            color: 'var(--text)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Cake size={18} color="#7c3aed" />
          <div style={{ fontSize: 13 }}>
            <strong>Wish you a Happy Birthday, {b.fullName}!</strong> From World Building — Wishing
            you a wonderful day ahead!
          </div>
        </div>
      ))}

      {/* Owner Controls Bar: IT | Non-IT | BOTH */}
      <div className="card card-tight">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="seg-group" role="tablist" aria-label="Department filter">
            {(['BOTH', 'IT', 'Non-IT'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
                onClick={() => onChangeDeptFilter(d)}
              >
                {d}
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
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                setTcDept(deptFilter === 'Non-IT' ? 'Non-IT' : 'IT');
                setTcId('');
                setTcName('');
                setTcNickname('');
                setTcPhones(['']);
                setTcModalOpen(true);
              }}
            >
              <Plus size={14} /> Add Telecaller
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAddStaff}>
              <UserPlus size={14} /> Add staff
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenAddPayment()}>
              <Plus size={14} /> Add payment
            </button>
          </div>
        </div>
      </div>

      {/* Revenue KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Day · {formatDateDisplay(selectedDate).slice(0, 6)}</div>
          <div className="kpi-value tabular" style={{ color: 'var(--accent-text)' }}>
            {formatINR(kpis.dayPaise)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Month ({monthPrefix})</div>
          <div className="kpi-value tabular">{formatINR(kpis.monthPaise)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Year ({yearPrefix})</div>
          <div className="kpi-value tabular">{formatINR(kpis.yearPaise)}</div>
        </div>
      </div>

      {/* C) Concentric Ripple Celebration — Yesterday's Top Performer (LOUD Style) */}
      <div className="wb-loud-card">
        {/* Subtle floating geometric confetti triangles */}
        <span className="wb-confetti" style={{ top: 10, right: 20, borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: '11px solid #FF5E1A' }} />
        <span className="wb-confetti" style={{ bottom: 14, right: 56, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: '10px solid #10B981', animationDelay: '0.7s' }} />
        <span className="wb-confetti" style={{ top: 18, right: 90, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: '9px solid #FF1E6E', animationDelay: '1.2s' }} />

        <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: '-0.03em', color: '#0A0A0A', marginBottom: 10, lineHeight: 1 }}>
          T<span className="wb-target-ring" />P
          <span style={{ fontSize: 12, fontWeight: 800, marginLeft: 10, letterSpacing: '0.06em', color: '#52525B' }}>
            YESTERDAY&apos;S PERFORMERS
          </span>
        </div>

        <div className="trophy-grid">
          {recognition.map((rec) => (
            <div key={rec.dept} className="trophy-card" style={{ border: '1.5px solid #0A0A0A' }}>
              <div className="row-between" style={{ marginBottom: 6 }}>
                <span className="badge" style={{ background: rec.dept === 'IT' ? '#FF5E1A' : '#FF1E6E', color: '#FFFFFF' }}>
                  <Trophy size={12} /> {rec.dept} Top
                </span>
                <span style={{ fontSize: 11, color: '#52525B' }}>
                  {formatDateDisplay(yesterdayKey)}
                </span>
              </div>
              {rec.winners.length === 0 ? (
                <div style={{ fontSize: 12, color: '#52525B' }}>
                  No winner — ₹0 recorded for {rec.dept} yesterday.
                </div>
              ) : (
                <div className="stack-sm">
                  {rec.winners.map((w) => {
                    const amtStr = formatINR(w.amountPaise);
                    return (
                      <div key={w.staff.id} className="row">
                        <img src={w.staff.portraitUrl} alt={w.staff.fullName} className="avatar avatar-sm" />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {w.staff.fullName}{' '}
                            <span style={{ color: '#52525B', fontWeight: 600 }}>
                              ({w.staff.nickname || w.staff.id})
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: '#3F3F46' }}>
                            Topped yesterday&apos;s {rec.dept} collections with{' '}
                            <strong className="tabular">{amtStr}</strong>
                            {rec.winners.length > 1 ? ' (Tie)' : ''}.
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Role Tabs */}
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
            Open Editor Data
          </button>
        )}
      </div>

      {/* Telecallers List (Today + Multi-Day + Monthly Totals side-by-side) */}
      {roleView === 'Telecallers' && (
        <div className="stack-sm">
          {telecallerRows.length === 0 && (
            <div className="card stack-sm" style={{ textAlign: 'center', padding: '24px 16px' }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                No staff added yet — Tap + Add Staff to begin
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                First employee ID will start cleanly from <strong>WB001</strong>.
              </div>
              <div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddStaff}>
                  <UserPlus size={14} /> + Add Staff
                </button>
              </div>
            </div>
          )}
          {telecallerRows.map(
            ({ staff: t, entries, dayTotalPaise, multiDayTotalPaise, distinctDays, monthTotalPaise }) => (
              <div key={t.id} className="card card-tight stack-sm">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div
                    className="staff-row-main"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onOpenStaffProfile(t.id)}
                  >
                    <img src={t.portraitUrl} alt={t.fullName} className="avatar" />
                    <div style={{ minWidth: 0 }}>
                      <div className="staff-name">
                        {t.nickname || t.fullName}
                      </div>
                      <div className="staff-meta">
                        <span style={{ fontWeight: 600 }}>{t.fullName}</span>
                        <span className="badge badge-neutral">{t.id}</span>
                        <span className={`badge ${t.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                          {t.department}
                        </span>
                        <span>{entries.length} entry</span>
                      </div>
                    </div>
                  </div>

                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => onOpenAddPayment(t.id)}
                    >
                      <Plus size={13} /> Add
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setDetailStaffId(t.id)}
                      title="View/Edit day entries"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                  </div>
                </div>

                {/* Side-by-side Daily, Multi-Day Cumulative, and Monthly Totals */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                  onClick={() => setDetailStaffId(t.id)}
                >
                  <div className="surface-alt" style={{ padding: '6px 8px' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-subtle)', fontWeight: 700 }}>TODAY</div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: 13,
                        fontWeight: 800,
                        color: dayTotalPaise > 0 ? 'var(--accent-text)' : 'var(--text-subtle)',
                      }}
                    >
                      {formatINR(dayTotalPaise)}
                    </div>
                  </div>
                  <div className="surface-alt" style={{ padding: '6px 8px' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-subtle)', fontWeight: 700 }}>
                      {distinctDays || 0} DAY{distinctDays === 1 ? '' : 'S'} TOTAL
                    </div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 800 }}>
                      {formatINR(multiDayTotalPaise)}
                    </div>
                  </div>
                  <div className="surface-alt" style={{ padding: '6px 8px' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-subtle)', fontWeight: 700 }}>MONTH</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 800 }}>
                      {formatINR(monthTotalPaise)}
                    </div>
                  </div>
                </div>
              </div>
            )
          )}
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
                          setDevError('Enter a valid HTTPS deployment URL.');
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

                <input
                  className="input"
                  placeholder="Short note (e.g. Wedding film, Memorial tribute, Extra revisions)"
                  value={noteText}
                  onChange={(e) => setEditorNote((prev) => ({ ...prev, [ed.id]: e.target.value }))}
                />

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

      {/* Quick + Add Telecaller Modal */}
      {tcModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-sheet stack-sm">
            <div className="row-between">
              <h3 style={{ margin: 0, fontSize: 16 }}>Quick Add Telecaller</h3>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setTcModalOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Department</label>
                <select
                  className="select"
                  value={tcDept}
                  onChange={(e) => setTcDept(e.target.value as Department)}
                >
                  <option value="IT">IT</option>
                  <option value="Non-IT">Non-IT</option>
                </select>
              </div>
              <div className="field">
                <label>Employee ID (optional, auto {formatStaffId(state.nextStaffNumber)})</label>
                <input
                  className="input"
                  placeholder={formatStaffId(state.nextStaffNumber)}
                  value={tcId}
                  onChange={(e) => setTcId(e.target.value.toUpperCase())}
                />
              </div>
              <div className="field">
                <label>Full Name</label>
                <input
                  className="input"
                  placeholder="Enter full name"
                  value={tcName}
                  onChange={(e) => setTcName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Nickname</label>
                <input
                  className="input"
                  placeholder="Short name"
                  value={tcNickname}
                  onChange={(e) => setTcNickname(e.target.value)}
                />
              </div>
            </div>
            <div className="stack-sm">
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                Nickname Phone Number(s)
              </label>
              {tcPhones.map((ph, idx) => (
                <div key={idx} className="row">
                  <input
                    className="input"
                    placeholder={`Phone number #${idx + 1}`}
                    value={ph}
                    onChange={(e) => {
                      const next = [...tcPhones];
                      next[idx] = e.target.value;
                      setTcPhones(next);
                    }}
                  />
                  {tcPhones.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => setTcPhones(tcPhones.filter((_, i) => i !== idx))}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                style={{ width: 'fit-content' }}
                onClick={() => setTcPhones([...tcPhones, ''])}
              >
                <Plus size={12} /> Add another number
              </button>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setTcModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onQuickAddTelecaller({
                    customId: tcId.trim() || undefined,
                    fullName: tcName.trim() || tcNickname.trim() || 'New Telecaller',
                    nickname: tcNickname.trim(),
                    nicknamePhones: tcPhones.map((p) => p.trim()).filter(Boolean),
                    department: tcDept,
                  });
                  setTcModalOpen(false);
                }}
              >
                Save Telecaller
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Day Entries Modal */}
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
