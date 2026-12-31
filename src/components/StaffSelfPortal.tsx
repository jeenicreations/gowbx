import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Fingerprint,
  LogOut,
  MapPin,
  Plus,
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
  generateId,
  getActiveAttendanceDate,
  getBranchShiftInfo,
  getMonthPrefix,
  getYearPrefix,
  hasUploadedFacePhoto,
  isCheckInLate,
} from '../utils/format';
import { syncAttendanceToCloud, syncWorkLogToCloud } from '../lib/firebaseSync';
import { playAttendanceSuccessChime } from '../lib/sound';
import { verifyBiometric } from '../lib/biometric';
import { FullScreenFaceScanner } from './FullScreenFaceScanner';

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
  const yesterday = addDaysToDateKey(today, -1);
  const weekStart = addDaysToDateKey(today, -6);
  const currentMonth = getMonthPrefix(today);
  const currentYear = getYearPrefix(today);

  const isEditor = staff.role === 'Video Editor';
  const isDeveloper = staff.role === 'Software Developer';
  const registeredFaceUrl =
    (staff as StaffMember & { facePhotoUrl?: string }).facePhotoUrl || staff.portraitUrl;

  const [tab, setTab] = useState<'stats' | 'attendance'>('stats');
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [editorWork, setEditorWork] = useState<EditorWorkEntry[]>([]);
  const [devProjects, setDevProjects] = useState<
    Array<{ id: string; date: string; projectName: string; deploymentUrl: string }>
  >([]);
  const [pendingAddresses, setPendingAddresses] = useState<
    Array<{ id: string; address: string; note?: string; date?: string }>
  >([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<YesterdayLeaderboard | null>(null);

  // Simple Editor video log state (NO telecaller/company cross-tracking)
  const [logVideoType, setLogVideoType] = useState<'Visual' | 'Strong' | 'Model+Visual'>('Visual');
  const [logQty, setLogQty] = useState<string>('1');
  const [logMsg, setLogMsg] = useState<string>('');

  // Attendance & full-screen scanner state
  const [punchBusy, setPunchBusy] = useState(false);
  const [punchMsg, setPunchMsg] = useState<string | null>(null);
  const [punchOk, setPunchOk] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraAction, setCameraAction] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (!db) return;
    if (testMode) {
      setPayments([
        {
          id: 'demo-p1',
          date: today,
          staffId: staff.id,
          departmentAtCollection: staff.department,
          amountPaise: 1250000,
          note: 'Today',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
          idempotencyKey: 'demo-1',
        },
        {
          id: 'demo-p2',
          date: yesterday,
          staffId: staff.id,
          departmentAtCollection: staff.department,
          amountPaise: 1850000,
          note: 'Yesterday',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
          idempotencyKey: 'demo-y',
        },
        {
          id: 'demo-p3',
          date: addDaysToDateKey(today, -3),
          staffId: staff.id,
          departmentAtCollection: staff.department,
          amountPaise: 2400000,
          note: 'This Week',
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
          videoType: 'Visual',
          quantity: 4,
          note: 'Visual',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
        {
          id: 'demo-w2',
          date: yesterday,
          staffId: staff.id,
          videoType: 'Strong',
          quantity: 6,
          note: 'Strong',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
        {
          id: 'demo-w3',
          date: addDaysToDateKey(today, -2),
          staffId: staff.id,
          videoType: 'Model+Visual',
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
          const allDocs = snap.docs.map(
            (d) =>
              ({ id: d.id, ...(d.data() as object) }) as EditorWorkEntry & {
                kind?: string;
                projectName?: string;
                deploymentUrl?: string;
              }
          );
          setEditorWork(allDocs.filter((w) => !w.deletedAt && w.kind !== 'developer'));
          setDevProjects(
            allDocs
              .filter((w) => !w.deletedAt && w.kind === 'developer')
              .map((w) => ({
                id: w.id,
                date: w.date || '',
                projectName: w.projectName || w.note || 'Website Project',
                deploymentUrl: w.deploymentUrl || '',
              }))
          );
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'pendingAddresses'), where('staffId', '==', staff.id)),
        (snap) => {
          setPendingAddresses(
            snap.docs.map(
              (d) =>
                ({
                  id: d.id,
                  ...(d.data() as object),
                }) as { id: string; address: string; note?: string; date?: string }
            )
          );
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
  }, [staff.id, staff.department, testMode, today, yesterday]);

  // Telecaller payments totals (Strictly OWN data only)
  const tcStats = useMemo(() => {
    const daily = payments.filter((p) => p.date === today).reduce((s, p) => s + p.amountPaise, 0);
    const yesterdayTotal = payments
      .filter((p) => p.date === yesterday)
      .reduce((s, p) => s + p.amountPaise, 0);
    const weekly = payments
      .filter((p) => p.date >= weekStart && p.date <= today)
      .reduce((s, p) => s + p.amountPaise, 0);
    const yearly = payments
      .filter((p) => p.date.startsWith(currentYear))
      .reduce((s, p) => s + p.amountPaise, 0);
    const allTotal = payments.reduce((s, p) => s + p.amountPaise, 0);

    const byMonthMap = new Map<string, number>();
    for (const p of payments) {
      const mk = getMonthPrefix(p.date);
      byMonthMap.set(mk, (byMonthMap.get(mk) || 0) + p.amountPaise);
    }
    const monthlyHistory = Array.from(byMonthMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    const thisMonth = byMonthMap.get(currentMonth) || 0;

    return { daily, yesterdayTotal, weekly, thisMonth, yearly, allTotal, monthlyHistory };
  }, [payments, today, yesterday, weekStart, currentMonth, currentYear]);

  // Editor video counts (Strictly OWN counts only — NO telecaller names, NO payment totals)
  const edStats = useMemo(() => {
    const sum = (arr: EditorWorkEntry[]) => arr.reduce((s, w) => s + w.quantity, 0);
    const sumTag = (arr: EditorWorkEntry[], tag: string) =>
      arr
        .filter((w) => (w.videoType || w.note || '').toLowerCase().includes(tag))
        .reduce((s, w) => s + w.quantity, 0);

    const dailyList = editorWork.filter((w) => w.date === today);
    const yesterdayList = editorWork.filter((w) => w.date === yesterday);
    const weeklyList = editorWork.filter((w) => w.date >= weekStart && w.date <= today);
    const monthlyList = editorWork.filter((w) => w.date.startsWith(currentMonth));
    const yearlyList = editorWork.filter((w) => w.date.startsWith(currentYear));

    return {
      daily: sum(dailyList),
      yesterday: sum(yesterdayList),
      weekly: sum(weeklyList),
      monthly: sum(monthlyList),
      yearly: sum(yearlyList),
      total: sum(editorWork),
      visual: sumTag(monthlyList, 'visual'),
      strong: sumTag(monthlyList, 'strong'),
      modelVisual: sumTag(monthlyList, 'model'),
    };
  }, [editorWork, today, yesterday, weekStart, currentMonth, currentYear]);

  const handleLogEditorVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogMsg('');
    const qty = Math.max(1, parseInt(logQty, 10) || 1);

    const entry: EditorWorkEntry = {
      id: generateId('ew'),
      date: today,
      staffId: staff.id,
      department: staff.department,
      videoType: logVideoType,
      quantity: qty,
      note: logVideoType,
      serverTimestamp: new Date().toISOString(),
      revision: 1,
    };

    setEditorWork((prev) => [entry, ...prev]);

    if (!testMode) {
      try {
        await syncWorkLogToCloud({ ...entry, kind: 'editor' });
        setLogMsg(`Saved +${qty} ${logVideoType} video(s)!`);
      } catch (err) {
        setLogMsg(err instanceof Error ? err.message : 'Failed to save video count.');
      }
    } else {
      setLogMsg(`Demo: Added +${qty} ${logVideoType} video(s) (Test Mode).`);
    }
    setLogQty('1');
  };

  const todayRec = attendance.find((a) => a.date === today);
  const fullDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Full day').length;
  const halfDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Half day').length;
  const assignedBranch =
    branches.find((b) => b.id === todayRec?.checkInBranchId) || branches[0];
  const shiftInfo = getBranchShiftInfo(assignedBranch);

  const openFaceCamera = (action: 'in' | 'out') => {
    setPunchMsg(null);
    setPunchOk(false);

    if (!testMode && !hasUploadedFacePhoto(registeredFaceUrl)) {
      setPunchMsg('Error: Attendance Not Done! Face does not match registered staff photo.');
      return;
    }

    setCameraAction(action);
    setCameraOpen(true);
  };

  const handleVerifiedScannerSubmit = async (snapshot: string) => {
    if (punchBusy) return;
    setPunchBusy(true);
    setPunchOk(false);
    setCameraOpen(false);

    if (testMode) {
      await finalizePunch(cameraAction, false, 15.513118, 80.03592, 10, branches[0], snapshot);
      return;
    }

    await runGpsThenPunch(cameraAction, false, snapshot);
  };

  const runGpsThenPunch = async (action: 'in' | 'out', useBiometric: boolean, snapshot?: string) => {
    setPunchMsg('Checking Ongole Branch GPS (100m radius)…');
    if (!navigator.geolocation) {
      setPunchMsg('Error: Attendance Not Done! GPS is not supported on this device.');
      setPunchBusy(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const geo = checkGeofence(pos.coords.latitude, pos.coords.longitude, branches);
        if (!geo || !geo.inside) {
          const dist = geo ? Math.round(geo.distanceMeters) : 0;
          const nearestName = geo?.nearest.name || 'office branch';
          setPunchMsg(
            `Error: Attendance Not Done! Outside office radius (${dist} m from ${nearestName}).`
          );
          setPunchBusy(false);
          return;
        }
        if (useBiometric) {
          setPunchMsg('GPS verified! Confirming Fingerprint / Face…');
          try {
            const verified = await verifyBiometric();
            if (!verified) {
              setPunchMsg('Error: Attendance Not Done! Biometric verification cancelled.');
              setPunchBusy(false);
              return;
            }
          } catch (err) {
            setPunchMsg(err instanceof Error ? err.message : 'Biometric failed.');
            setPunchBusy(false);
            return;
          }
        }
        await finalizePunch(
          action,
          useBiometric,
          pos.coords.latitude,
          pos.coords.longitude,
          Math.round(pos.coords.accuracy),
          geo.nearest,
          snapshot
        );
      },
      (err) => {
        setPunchMsg(`Error: Attendance Not Done! GPS required (${err.message}).`);
        setPunchBusy(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const finalizePunch = async (
    action: 'in' | 'out',
    useBiometric: boolean,
    lat: number,
    lng: number,
    acc: number,
    branch: OfficeBranch | undefined,
    snapshot?: string
  ) => {
    try {
      const nowIso = new Date().toISOString();
      if (action === 'in') {
        const late = testMode ? false : isCheckInLate(nowIso, branch);
        const rec: AttendanceRecord = {
          id: testMode ? `demo_${today}` : `${staff.id}_${today}`,
          date: today,
          staffId: staff.id,
          checkInUtc: nowIso,
          checkInBranchId: branch?.id || 'ongole-branch-1',
          checkInLat: lat,
          checkInLng: lng,
          checkInAccuracyM: acc,
          capturedPhotoUrl: snapshot,
          status: 'Half day',
          isLate: late,
          verifiedBiometric: useBiometric,
          method: useBiometric ? 'biometric' : 'face',
          revision: (todayRec?.revision || 0) + 1,
        };
        if (testMode) {
          setAttendance([rec]);
          setPunchMsg('Attendance Done! (Test Mode Check-In)');
        } else {
          await syncAttendanceToCloud(rec);
          setPunchMsg(`Attendance Done! Check-In recorded at ${branch?.name}${late ? ' (Late)' : ''}.`);
        }
      } else {
        const durationMin = todayRec?.checkInUtc
          ? Math.max(
              1,
              Math.round((new Date(nowIso).getTime() - new Date(todayRec.checkInUtc).getTime()) / 60000)
            )
          : 0;
        const updated: AttendanceRecord = {
          ...(todayRec || {
            id: testMode ? `demo_${today}` : `${staff.id}_${today}`,
            date: today,
            staffId: staff.id,
            verifiedBiometric: useBiometric,
            revision: 1,
          }),
          checkOutUtc: nowIso,
          checkOutBranchId: branch?.id || 'ongole-branch-1',
          checkOutLat: lat,
          checkOutLng: lng,
          checkOutAccuracyM: acc,
          durationMinutes: durationMin,
          status: 'Full day',
          method: useBiometric ? 'biometric' : todayRec?.method || 'face',
          revision: (todayRec?.revision || 1) + 1,
        };
        if (testMode) {
          setAttendance([updated]);
          setPunchMsg('Attendance Done! (Test Mode Full Day)');
        } else {
          await syncAttendanceToCloud(updated);
          setPunchMsg(`Attendance Done! Full Day Present (${branch?.name}).`);
        }
      }
      setPunchOk(true);
      playAttendanceSuccessChime();
    } catch (err) {
      setPunchMsg(err instanceof Error ? err.message : 'Error: Attendance Not Done!');
    } finally {
      setPunchBusy(false);
    }
  };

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
        {/* Public Yesterday's Top Performers Banner */}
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

        {/* Employee Identity Card with Official Registered Face Photo */}
        <div className="card row" style={{ gap: 12 }}>
          <img
            src={registeredFaceUrl}
            alt={staff.fullName}
            className="avatar avatar-lg"
            style={{ objectFit: 'cover', border: '2px solid rgba(15,23,42,0.14)' }}
          />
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

        {/* Clean 2-Tab Navigation */}
        <div className="seg-group" style={{ width: 'fit-content' }}>
          <button
            type="button"
            className={`seg-btn ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            {isEditor ? <Video size={13} /> : <Wallet size={13} />}{' '}
            {isEditor ? 'My Videos' : isDeveloper ? 'My Projects' : 'My Payments'}
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'attendance' ? 'active' : ''}`}
            onClick={() => setTab('attendance')}
          >
            <MapPin size={13} /> My Attendance
          </button>
        </div>

        {/* CLEAN SOFTWARE DEVELOPER DASHBOARD (ASSIGNED WEBSITES / PROJECTS ONLY) */}
        {tab === 'stats' && isDeveloper && (
          <div className="stack">
            <div className="kpi-card">
              <div className="kpi-label">Assigned Websites / Software Projects</div>
              <div className="kpi-value tabular">{devProjects.length}</div>
            </div>
            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>My Projects</strong>
              {devProjects.length === 0 ? (
                <div className="notice">No projects assigned yet.</div>
              ) : (
                devProjects.map((dp) => (
                  <div key={dp.id} className="row-between surface-alt" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <div>
                      <strong>{dp.projectName}</strong>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{dp.date}</div>
                    </div>
                    {dp.deploymentUrl && (
                      <a
                        href={dp.deploymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-xs"
                      >
                        Open Live
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* CLEAN TELECALLER DASHBOARD (PAYMENTS + PENDING ADDRESSES ONLY) */}
        {tab === 'stats' && !isEditor && !isDeveloper && (
          <div className="stack">
            <div className="form-grid form-grid-2">
              <div className="kpi-card">
                <div className="kpi-label">Today (Daily)</div>
                <div className="kpi-value tabular">{formatINR(tcStats.daily)}</div>
              </div>
              <div className="kpi-card" style={{ borderColor: 'rgba(16,185,129,0.4)' }}>
                <div className="kpi-label">Yesterday</div>
                <div className="kpi-value tabular">{formatINR(tcStats.yesterdayTotal)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Weekly</div>
                <div className="kpi-value tabular">{formatINR(tcStats.weekly)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly</div>
                <div className="kpi-value tabular">{formatINR(tcStats.thisMonth)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Yearly</div>
                <div className="kpi-value tabular">{formatINR(tcStats.yearly)}</div>
              </div>
              <div className="kpi-card" style={{ borderColor: 'rgba(15,23,42,0.35)' }}>
                <div className="kpi-label">Total</div>
                <div className="kpi-value tabular">{formatINR(tcStats.allTotal)}</div>
              </div>
            </div>

            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Month-by-Month History (View-Only)</strong>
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

            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Payment Pending Addresses</strong>
              {pendingAddresses.length === 0 ? (
                <div className="notice">No pending payment follow-ups recorded.</div>
              ) : (
                pendingAddresses.map((pa) => (
                  <div key={pa.id} className="surface-alt">
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{pa.address}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {pa.date || ''} {pa.note ? `· ${pa.note}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* CLEAN EDITOR DASHBOARD (VIDEO COUNTS ONLY) */}
        {tab === 'stats' && isEditor && (
          <div className="stack">
            <div className="form-grid form-grid-2">
              <div className="kpi-card">
                <div className="kpi-label">Today (Daily)</div>
                <div className="kpi-value tabular">{edStats.daily}</div>
              </div>
              <div className="kpi-card" style={{ borderColor: 'rgba(16,185,129,0.4)' }}>
                <div className="kpi-label">Yesterday</div>
                <div className="kpi-value tabular">{edStats.yesterday}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Weekly</div>
                <div className="kpi-value tabular">{edStats.weekly}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly</div>
                <div className="kpi-value tabular">{edStats.monthly}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Yearly</div>
                <div className="kpi-value tabular">{edStats.yearly}</div>
              </div>
              <div className="kpi-card" style={{ borderColor: 'rgba(15,23,42,0.35)' }}>
                <div className="kpi-label">Total</div>
                <div className="kpi-value tabular">{edStats.total}</div>
              </div>
            </div>

            <form onSubmit={handleLogEditorVideo} className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Add Completed Videos</strong>
              <div className="row-wrap" style={{ gap: 8 }}>
                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={logVideoType}
                  onChange={(e) =>
                    setLogVideoType(e.target.value as 'Visual' | 'Strong' | 'Model+Visual')
                  }
                >
                  <option value="Visual">Visual</option>
                  <option value="Strong">Strong</option>
                  <option value="Model+Visual">Model+Visual</option>
                </select>
                <input
                  type="number"
                  min={1}
                  className="input tabular"
                  style={{ width: 84 }}
                  value={logQty}
                  onChange={(e) => setLogQty(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add Count
                </button>
              </div>
              {logMsg && <div className="notice" style={{ fontSize: 12 }}>{logMsg}</div>}
            </form>

            <div className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Monthly Breakdown</strong>
              <div className="row-between surface-alt"><span>Visual</span><strong>{edStats.visual}</strong></div>
              <div className="row-between surface-alt"><span>Strong</span><strong>{edStats.strong}</strong></div>
              <div className="row-between surface-alt"><span>Model + Visual</span><strong>{edStats.modelVisual}</strong></div>
            </div>
          </div>
        )}

        {/* MY ATTENDANCE (OWN REGISTERED FACE PHOTO + STRICT FACE MATCH + GPS + CHIME) */}
        {tab === 'attendance' && (
          <div className="card stack">
            <div className="row" style={{ gap: 12, alignItems: 'center' }}>
              <img
                src={registeredFaceUrl}
                alt={`${staff.fullName} registered face`}
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid #0F172A',
                  flexShrink: 0,
                }}
              />
              <div>
                <strong style={{ fontSize: 15 }}>My Attendance — {today}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Shift: <strong>{shiftInfo.shiftLabel}</strong> · Check in by {shiftInfo.checkInDisplay}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                  Live selfie is matched strictly against your registered photo above.
                </div>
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

            <FullScreenFaceScanner
              open={cameraOpen}
              action={cameraAction}
              staffName={staff.fullName}
              staffId={staff.id}
              registeredFaceUrl={registeredFaceUrl}
              testMode={testMode}
              busy={punchBusy}
              onSubmit={handleVerifiedScannerSubmit}
              onClose={() => setCameraOpen(false)}
            />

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
                onClick={() => openFaceCamera('in')}
              >
                <Camera size={14} /> Face Check-In
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={punchBusy || !todayRec?.checkInUtc || Boolean(todayRec?.checkOutUtc)}
                onClick={() => openFaceCamera('out')}
              >
                <Camera size={14} /> Face Check-Out
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={punchBusy || Boolean(todayRec?.checkOutUtc)}
                onClick={async () => {
                  const action = todayRec?.checkInUtc ? 'out' : 'in';
                  setPunchBusy(true);
                  setPunchOk(false);
                  if (testMode) {
                    await finalizePunch(action, true, 15.513118, 80.03592, 10, branches[0]);
                  } else {
                    await runGpsThenPunch(action, true);
                  }
                }}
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
