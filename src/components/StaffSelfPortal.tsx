import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  LogOut,
  MapPin,
  Trophy,
  Video,
  Wallet,
} from 'lucide-react';
import { doc, onSnapshot, query, where, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  AttendanceRecord,
  EditorWorkEntry,
  OfficeBranch,
  PaymentEntry,
  StaffMember,
} from '../types';
import {
  ATTENDANCE_START_DATE,
  addDaysToDateKey,
  checkGeofence,
  formatINR,
  formatTimeIST,
  getActiveAttendanceDate,
  getBranchShiftInfo,
  getMonthPrefix,
  getYearPrefix,
  isCheckInLate,
} from '../utils/format';
import { syncAttendanceToCloud } from '../lib/firebaseSync';
import { playAttendanceSuccessChime } from '../lib/sound';
import { verifyBiometric } from '../lib/biometric';

interface YesterdayLeaderboard {
  date?: string;
  topTelecallerName?: string;
  topTelecallerPaise?: number;
  topEditorName?: string;
  topEditorVideos?: number;
}

interface StaffSelfPortalProps {
  staff: StaffMember;
  branches: OfficeBranch[];
  onSignOut: () => void;
  signingOut?: boolean;
  testMode?: boolean;
  onSwitchTestRole?: () => void;
}

export const StaffSelfPortal: React.FC<StaffSelfPortalProps> = ({
  staff,
  branches,
  onSignOut,
  signingOut,
  testMode = false,
  onSwitchTestRole,
}) => {
  const today = getActiveAttendanceDate();
  const weekStart = addDaysToDateKey(today, -6);
  const currentMonth = getMonthPrefix(today);
  const currentYear = getYearPrefix(today);

  const [tab, setTab] = useState<'stats' | 'attendance'>('stats');
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [editorWork, setEditorWork] = useState<EditorWorkEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<YesterdayLeaderboard | null>(null);
  const [punchBusy, setPunchBusy] = useState(false);
  const [punchMsg, setPunchMsg] = useState<string | null>(null);
  const [punchOk, setPunchOk] = useState(false);

  // Strictly isolated listeners scoped ONLY to this employee's staffId + public yesterday leaderboard
  useEffect(() => {
    if (!db) return;
    if (testMode) {
      // Load demo stats strictly in local memory (never writes to live staff/payroll)
      setPayments([
        {
          id: 'demo-p1',
          date: today,
          staffId: staff.id,
          departmentAtCollection: 'Non-IT',
          amountPaise: 1250000,
          note: 'Demo Today',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
          idempotencyKey: 'demo-1',
        },
        {
          id: 'demo-p2',
          date: addDaysToDateKey(today, -2),
          staffId: staff.id,
          departmentAtCollection: 'Non-IT',
          amountPaise: 2800000,
          note: 'Demo Week',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
          idempotencyKey: 'demo-2',
        },
      ]);
      setEditorWork([
        {
          id: 'demo-w1',
          date: today,
          staffId: staff.id,
          quantity: 4,
          note: 'Visual',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
        {
          id: 'demo-w2',
          date: addDaysToDateKey(today, -1),
          staffId: staff.id,
          quantity: 6,
          note: 'Strong',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
        {
          id: 'demo-w3',
          date: addDaysToDateKey(today, -3),
          staffId: staff.id,
          quantity: 5,
          note: 'Model+Visual',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
      ]);
      const unsubLb = onSnapshot(
        doc(db, 'leaderboard', 'yesterday'),
        (snap) => {
          if (snap.exists()) setLeaderboard(snap.data() as YesterdayLeaderboard);
        },
        () => {}
      );
      return () => unsubLb();
    }
    const unsubs = [
      onSnapshot(
        query(collection(db, 'payments'), where('staffId', '==', staff.id)),
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as PaymentEntry);
          setPayments(rows.filter((p) => !p.deletedAt));
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'workLogs'), where('staffId', '==', staff.id)),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as object) }) as EditorWorkEntry & { kind?: string })
            .filter((w) => !w.deletedAt && w.kind !== 'developer');
          setEditorWork(rows);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'attendance'), where('staffId', '==', staff.id)),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as object) }) as AttendanceRecord)
            .filter((a) => !a.deletedAt && (a.date || '') >= ATTENDANCE_START_DATE);
          setAttendance(rows);
        },
        () => {}
      ),
      onSnapshot(
        doc(db, 'leaderboard', 'yesterday'),
        (snap) => {
          if (snap.exists()) setLeaderboard(snap.data() as YesterdayLeaderboard);
        },
        () => {}
      ),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, [staff.id, testMode, today]);

  // Telecaller earnings breakdowns (ONLY own records)
  const tcStats = useMemo(() => {
    const daily = payments.filter((p) => p.date === today).reduce((s, p) => s + p.amountPaise, 0);
    const weekly = payments
      .filter((p) => p.date >= weekStart && p.date <= today)
      .reduce((s, p) => s + p.amountPaise, 0);
    const yearly = payments
      .filter((p) => p.date.startsWith(currentYear))
      .reduce((s, p) => s + p.amountPaise, 0);

    const byMonthMap = new Map<string, number>();
    for (const p of payments) {
      const mk = getMonthPrefix(p.date);
      byMonthMap.set(mk, (byMonthMap.get(mk) || 0) + p.amountPaise);
    }
    const monthlyHistory = Array.from(byMonthMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    const thisMonth = byMonthMap.get(currentMonth) || 0;

    return { daily, weekly, thisMonth, yearly, monthlyHistory };
  }, [payments, today, weekStart, currentMonth, currentYear]);

  // Editor video counts breakdowns (ONLY own records — NO payment totals)
  const edStats = useMemo(() => {
    const sum = (arr: EditorWorkEntry[]) => arr.reduce((s, w) => s + w.quantity, 0);
    const sumTag = (arr: EditorWorkEntry[], tag: string) =>
      arr
        .filter((w) => (w.note || '').toLowerCase().includes(tag))
        .reduce((s, w) => s + w.quantity, 0);

    const dailyList = editorWork.filter((w) => w.date === today);
    const weeklyList = editorWork.filter((w) => w.date >= weekStart && w.date <= today);
    const monthlyList = editorWork.filter((w) => w.date.startsWith(currentMonth));
    const yearlyList = editorWork.filter((w) => w.date.startsWith(currentYear));

    return {
      daily: sum(dailyList),
      weekly: sum(weeklyList),
      monthly: sum(monthlyList),
      yearly: sum(yearlyList),
      visual: sumTag(monthlyList, 'visual'),
      strong: sumTag(monthlyList, 'strong'),
      modelVisual: sumTag(monthlyList, 'model'),
    };
  }, [editorWork, today, weekStart, currentMonth, currentYear]);

  const todayRec = attendance.find((a) => a.date === today);
  const fullDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Full day').length;
  const halfDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Half day').length;
  const assignedBranch =
    branches.find((b) => b.id === todayRec?.checkInBranchId) || branches[0];
  const shiftInfo = getBranchShiftInfo(assignedBranch);

  const handlePunch = async (action: 'in' | 'out', useBiometric = false) => {
    if (punchBusy) return;
    setPunchBusy(true);
    setPunchOk(false);

    if (testMode) {
      const nowIso = new Date().toISOString();
      const demoBranch = branches[0];
      if (action === 'in') {
        const rec: AttendanceRecord = {
          id: `demo_${today}`,
          date: today,
          staffId: staff.id,
          checkInUtc: nowIso,
          checkInBranchId: demoBranch?.id || 'ongole-branch-1',
          status: 'Half day',
          isLate: false,
          verifiedBiometric: useBiometric,
          method: useBiometric ? 'biometric' : 'face',
          revision: 1,
        };
        setAttendance([rec]);
        setPunchOk(true);
        setPunchMsg('Attendance is Done! (Test Mode Check-In — not saved to real payroll)');
      } else {
        const updated: AttendanceRecord = {
          ...(todayRec || {
            id: `demo_${today}`,
            date: today,
            staffId: staff.id,
            verifiedBiometric: useBiometric,
            revision: 1,
          }),
          checkOutUtc: nowIso,
          status: 'Full day',
        };
        setAttendance([updated]);
        setPunchOk(true);
        setPunchMsg('Attendance is Done! (Test Mode Full Day — not saved to real payroll)');
      }
      playAttendanceSuccessChime();
      setPunchBusy(false);
      return;
    }

    setPunchMsg('Checking Ongole Branch GPS (100m radius)…');

    if (!navigator.geolocation) {
      setPunchMsg('GPS is not supported on this device.');
      setPunchBusy(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = Math.round(pos.coords.accuracy);
          const geo = checkGeofence(lat, lng, branches);
          if (!geo || !geo.inside) {
            const dist = geo ? Math.round(geo.distanceMeters) : 0;
            const nearestName = geo?.nearest.name || 'office branch';
            setPunchMsg(
              `Outside office radius (${dist} m from ${nearestName}). Move within 100 m of Ongole Branch 1 or Branch 2.`
            );
            setPunchBusy(false);
            return;
          }

          if (useBiometric) {
            setPunchMsg('GPS verified! Confirming Fingerprint / Face…');
            const verified = await verifyBiometric();
            if (!verified) {
              setPunchMsg('Biometric verification cancelled.');
              setPunchBusy(false);
              return;
            }
          }

          const nowIso = new Date().toISOString();
          if (action === 'in') {
            const late = isCheckInLate(nowIso, geo.nearest);
            const rec: AttendanceRecord = {
              id: `${staff.id}_${today}`,
              date: today,
              staffId: staff.id,
              checkInUtc: nowIso,
              checkInBranchId: geo.nearest.id,
              checkInLat: lat,
              checkInLng: lng,
              checkInAccuracyM: acc,
              status: 'Half day',
              isLate: late,
              verifiedBiometric: useBiometric,
              method: useBiometric ? 'biometric' : 'face',
              revision: (todayRec?.revision || 0) + 1,
            };
            await syncAttendanceToCloud(rec);
            setPunchOk(true);
            setPunchMsg(
              `Attendance is Done! Check-In recorded at ${geo.nearest.name}${late ? ' (Late)' : ''}. Complete Evening Check-Out for Full Day.`
            );
            playAttendanceSuccessChime();
          } else {
            if (!todayRec?.checkInUtc) {
              setPunchMsg('Please complete Morning Check-In first.');
              setPunchBusy(false);
              return;
            }
            const durationMin = Math.max(
              1,
              Math.round((new Date(nowIso).getTime() - new Date(todayRec.checkInUtc).getTime()) / 60000)
            );
            const updated: AttendanceRecord = {
              ...todayRec,
              id: `${staff.id}_${today}`,
              checkOutUtc: nowIso,
              checkOutBranchId: geo.nearest.id,
              checkOutLat: lat,
              checkOutLng: lng,
              checkOutAccuracyM: acc,
              durationMinutes: durationMin,
              status: 'Full day',
              method: useBiometric ? 'biometric' : todayRec.method || 'face',
              revision: (todayRec.revision || 1) + 1,
            };
            await syncAttendanceToCloud(updated);
            setPunchOk(true);
            setPunchMsg(`Attendance is Done! Full Day Present recorded (${geo.nearest.name}).`);
            playAttendanceSuccessChime();
          }
        } catch (err) {
          setPunchMsg(err instanceof Error ? err.message : 'Attendance failed. Please try again.');
        } finally {
          setPunchBusy(false);
        }
      },
      (err) => {
        setPunchMsg(`GPS required (${err.message}). Enable location access.`);
        setPunchBusy(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const isEditor = staff.role === 'Video Editor';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="row" style={{ gap: 8 }}>
            <img
              src="/wb-logo.png?v=2"
              alt="WB"
              style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
            />
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.1em' }}>
                ID: {staff.id}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{staff.fullName}</div>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {testMode && onSwitchTestRole && (
              <button
                type="button"
                className="btn-topbar"
                onClick={onSwitchTestRole}
                style={{ fontSize: 10, padding: '5px 8px' }}
                title="Switch between Telecaller and Editor views"
              >
                {isEditor ? 'Switch to Telecaller' : 'Switch to Editor'}
              </button>
            )}
            <button
              type="button"
              className="btn-topbar"
              disabled={signingOut}
              onClick={onSignOut}
              title="Sign Out"
            >
              <LogOut size={14} /> {signingOut ? '…' : 'Logout'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content stack">
        {/* Public Yesterday's Top Performers Banner (Winners ONLY) */}
        <div
          className="card stack-sm"
          style={{
            background: 'linear-gradient(135deg, #0F172A, #1E293B)',
            color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <div className="row" style={{ gap: 6, fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: '#FCD34D' }}>
            <Trophy size={14} /> YESTERDAY&apos;S TOP PERFORMERS
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.55 }}>
            <div>
              <strong>Top Telecaller Yesterday:</strong>{' '}
              {leaderboard?.topTelecallerName
                ? `${leaderboard.topTelecallerName} — ${formatINR(leaderboard.topTelecallerPaise || 0)}`
                : 'No winner recorded yet'}
            </div>
            <div>
              <strong>Top Editor Yesterday:</strong>{' '}
              {leaderboard?.topEditorName
                ? `${leaderboard.topEditorName} — ${leaderboard.topEditorVideos || 0} Videos`
                : 'No winner recorded yet'}
            </div>
          </div>
        </div>

        {/* Employee Identity Card */}
        <div className="card row-between" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 12 }}>
            <img src={staff.portraitUrl} alt={staff.fullName} className="avatar avatar-lg" />
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>
                ID: {staff.id}
              </div>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{staff.fullName}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {staff.role} · {staff.department}
              </div>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="seg-group" style={{ width: 'fit-content' }}>
          <button
            type="button"
            className={`seg-btn ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            {isEditor ? <Video size={13} /> : <Wallet size={13} />}{' '}
            {isEditor ? 'My Videos' : 'My Earnings'}
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'attendance' ? 'active' : ''}`}
            onClick={() => setTab('attendance')}
          >
            <MapPin size={13} /> My Attendance
          </button>
        </div>

        {/* PRIVATE STATS (STRICTLY OWN DATA ONLY) */}
        {tab === 'stats' && !isEditor && (
          <div className="stack">
            <div className="form-grid form-grid-2">
              <div className="kpi-card">
                <div className="kpi-label">Daily (Today)</div>
                <div className="kpi-value tabular">{formatINR(tcStats.daily)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Weekly (This Week)</div>
                <div className="kpi-value tabular">{formatINR(tcStats.weekly)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly ({currentMonth})</div>
                <div className="kpi-value tabular">{formatINR(tcStats.thisMonth)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Yearly ({currentYear})</div>
                <div className="kpi-value tabular">{formatINR(tcStats.yearly)}</div>
              </div>
            </div>

            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Month-by-Month History</strong>
              {tcStats.monthlyHistory.length === 0 ? (
                <div className="notice">No payments recorded yet.</div>
              ) : (
                tcStats.monthlyHistory.map(([mk, amt]) => (
                  <div key={mk} className="row-between surface-alt">
                    <strong>{mk}</strong>
                    <span className="tabular" style={{ fontWeight: 700 }}>{formatINR(amt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'stats' && isEditor && (
          <div className="stack">
            <div className="form-grid form-grid-2">
              <div className="kpi-card">
                <div className="kpi-label">Daily (Today)</div>
                <div className="kpi-value tabular">{edStats.daily}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Weekly (This Week)</div>
                <div className="kpi-value tabular">{edStats.weekly}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly ({currentMonth})</div>
                <div className="kpi-value tabular">{edStats.monthly}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Yearly ({currentYear})</div>
                <div className="kpi-value tabular">{edStats.yearly}</div>
              </div>
            </div>
            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Monthly Breakdown</strong>
              <div className="row-between surface-alt"><span>Visual</span><strong>{edStats.visual}</strong></div>
              <div className="row-between surface-alt"><span>Strong</span><strong>{edStats.strong}</strong></div>
              <div className="row-between surface-alt"><span>Model + Visual</span><strong>{edStats.modelVisual}</strong></div>
            </div>
          </div>
        )}

        {/* MY ATTENDANCE (Check-In / Check-Out + PhonePe-style chime) */}
        {tab === 'attendance' && (
          <div className="card stack">
            <div>
              <strong style={{ fontSize: 15 }}>My Attendance — {today}</strong>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Shift: <strong>{shiftInfo.shiftLabel}</strong> · Check in by {shiftInfo.checkInDisplay}
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="surface-alt">
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Check-In</div>
                <strong>{todayRec?.checkInUtc ? formatTimeIST(todayRec.checkInUtc) : 'Pending'}</strong>
                {todayRec?.isLate && (
                  <span style={{ marginLeft: 6, fontSize: 10, color: '#DC2626', fontWeight: 800 }}>
                    LATE
                  </span>
                )}
              </div>
              <div className="surface-alt">
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Check-Out</div>
                <strong>{todayRec?.checkOutUtc ? formatTimeIST(todayRec.checkOutUtc) : 'Pending'}</strong>
              </div>
            </div>

            {punchMsg && (
              <div
                className={`notice ${punchOk ? '' : 'notice-danger'}`}
                style={{
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {punchOk && <CheckCircle2 size={18} color="#047857" />}
                <span>{punchMsg}</span>
              </div>
            )}

            <div className="row-wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={punchBusy || Boolean(todayRec?.checkInUtc)}
                onClick={() => handlePunch('in', false)}
              >
                <MapPin size={14} /> Check-In (GPS)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={punchBusy || !todayRec?.checkInUtc || Boolean(todayRec?.checkOutUtc)}
                onClick={() => handlePunch('out', false)}
              >
                <MapPin size={14} /> Check-Out (GPS)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={punchBusy || Boolean(todayRec?.checkOutUtc)}
                onClick={() => handlePunch(todayRec?.checkInUtc ? 'out' : 'in', true)}
              >
                <Fingerprint size={14} /> Biometric {todayRec?.checkInUtc ? 'Check-Out' : 'Check-In'}
              </button>
            </div>

            <div className="row-between surface-alt" style={{ fontSize: 12 }}>
              <span>Full Days (2027): <strong>{fullDays}</strong></span>
              <span>Half Days / Pending: <strong>{halfDays}</strong></span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
