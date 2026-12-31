import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Fingerprint,
  LogOut,
  MapPin,
  Plus,
  Trophy,
  Users,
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
import { verifyFaceMatch } from '../lib/faceMatch';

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

const DEMO_TELECALLERS = [
  { id: 'WB003', fullName: 'GUMMA ASHMITHA', nickname: 'OJASWINI TEACHER', department: 'Non-IT' as const },
  { id: 'WB004', fullName: 'SHAIK NOWRIN', nickname: 'VISION CRAFT AI', department: 'Non-IT' as const },
  { id: 'WB005', fullName: 'PEEKA.MEENA', nickname: 'ONE TWO MAX', department: 'Non-IT' as const },
];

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

  const [tab, setTab] = useState<'stats' | 'editors' | 'attendance'>('stats');
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [editorWork, setEditorWork] = useState<EditorWorkEntry[]>([]);
  const [deptEditorLogs, setDeptEditorLogs] = useState<EditorWorkEntry[]>([]);
  const [deptTelecallers, setDeptTelecallers] = useState<
    Array<{ id: string; fullName: string; nickname: string; department: string }>
  >([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<YesterdayLeaderboard | null>(null);

  // Editor self-logging state
  const [logTcId, setLogTcId] = useState<string>('');
  const [logVideoType, setLogVideoType] = useState<'Visual' | 'Strong' | 'Model+Visual'>('Visual');
  const [logQty, setLogQty] = useState<string>('1');
  const [logMsg, setLogMsg] = useState<string>('');

  // Attendance & camera state
  const [punchBusy, setPunchBusy] = useState(false);
  const [punchMsg, setPunchMsg] = useState<string | null>(null);
  const [punchOk, setPunchOk] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraAction, setCameraAction] = useState<'in' | 'out'>('in');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => () => stopCamera(), []);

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
          note: 'Demo Today',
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
          note: 'Demo Yesterday',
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
          note: 'Demo Week',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
          idempotencyKey: 'demo-2',
        },
      ]);
      const demoLogs: EditorWorkEntry[] = [
        {
          id: 'demo-w1',
          date: today,
          staffId: staff.id,
          department: staff.department,
          telecallerStaffId: 'WB003',
          telecallerNickname: 'OJASWINI TEACHER',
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
          department: staff.department,
          telecallerStaffId: 'WB004',
          telecallerNickname: 'VISION CRAFT AI',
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
          department: staff.department,
          telecallerStaffId: 'WB003',
          telecallerNickname: 'OJASWINI TEACHER',
          videoType: 'Model+Visual',
          quantity: 5,
          note: 'Model+Visual',
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
      ];
      setEditorWork(demoLogs);
      setDeptEditorLogs(demoLogs);
      setDeptTelecallers(DEMO_TELECALLERS);
      setLogTcId(DEMO_TELECALLERS[0].id);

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
        collection(db, 'workLogs'),
        (snap) => {
          // Strict department isolation: IT sees ONLY IT editor logs; Non-IT sees ONLY Non-IT editor logs
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as object) }) as EditorWorkEntry & { kind?: string })
            .filter(
              (w) =>
                !w.deletedAt &&
                w.kind !== 'developer' &&
                (!w.department || w.department === staff.department)
            );
          setDeptEditorLogs(rows);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'staff'), where('department', '==', staff.department)),
        (snap) => {
          const tcs = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as object) }) as StaffMember)
            .filter((s) => s.active !== false && s.role === 'Telecaller')
            .map((s) => ({
              id: s.id,
              fullName: s.fullName,
              nickname: s.nickname || s.fullName,
              department: s.department,
            }));
          setDeptTelecallers(tcs);
          if (tcs.length > 0 && !logTcId) setLogTcId(tcs[0].id);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.id, staff.department, testMode, today]);

  // Telecaller earnings breakdowns (ONLY own records + Yesterday card)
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

    const byMonthMap = new Map<string, number>();
    for (const p of payments) {
      const mk = getMonthPrefix(p.date);
      byMonthMap.set(mk, (byMonthMap.get(mk) || 0) + p.amountPaise);
    }
    const monthlyHistory = Array.from(byMonthMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    const thisMonth = byMonthMap.get(currentMonth) || 0;

    return { daily, yesterdayTotal, weekly, thisMonth, yearly, monthlyHistory };
  }, [payments, today, yesterday, weekStart, currentMonth, currentYear]);

  // Editor video counts breakdowns
  const edStats = useMemo(() => {
    const sum = (arr: EditorWorkEntry[]) => arr.reduce((s, w) => s + w.quantity, 0);
    const sumTag = (arr: EditorWorkEntry[], tag: string) =>
      arr
        .filter((w) => (w.videoType || w.note || '').toLowerCase().includes(tag))
        .reduce((s, w) => s + w.quantity, 0);

    const dailyList = editorWork.filter((w) => w.date === today);
    const weeklyList = editorWork.filter((w) => w.date >= weekStart && w.date <= today);
    const monthlyList = editorWork.filter((w) => w.date.startsWith(currentMonth));
    const yearlyList = editorWork.filter((w) => w.date.startsWith(currentYear));

    // Today grouped by Telecaller Nickname / Company
    const todayByTc = new Map<string, number>();
    for (const w of dailyList) {
      const key = w.telecallerNickname || w.telecallerStaffId || 'Unassigned';
      todayByTc.set(key, (todayByTc.get(key) || 0) + w.quantity);
    }

    return {
      daily: sum(dailyList),
      weekly: sum(weeklyList),
      monthly: sum(monthlyList),
      yearly: sum(yearlyList),
      visual: sumTag(monthlyList, 'visual'),
      strong: sumTag(monthlyList, 'strong'),
      modelVisual: sumTag(monthlyList, 'model'),
      todayByTc: Array.from(todayByTc.entries()),
    };
  }, [editorWork, today, weekStart, currentMonth, currentYear]);

  // Telecaller's "Editors" cross-check tab (strictly matching department + nickname/company)
  const myCompanyEditorLogs = useMemo(() => {
    const myNick = (staff.nickname || '').trim().toLowerCase();
    return deptEditorLogs
      .filter((w) => {
        if (testMode) return true;
        if (w.telecallerStaffId && w.telecallerStaffId === staff.id) return true;
        if (myNick && (w.telecallerNickname || '').trim().toLowerCase() === myNick) return true;
        return false;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [deptEditorLogs, staff.id, staff.nickname, testMode]);

  const handleLogEditorVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogMsg('');
    const qty = Math.max(1, parseInt(logQty, 10) || 1);
    const tc = deptTelecallers.find((t) => t.id === logTcId) || deptTelecallers[0];
    if (!tc) {
      setLogMsg('Please select a Telecaller Nickname / Company first.');
      return;
    }

    const entry: EditorWorkEntry = {
      id: generateId('ew'),
      date: today,
      staffId: staff.id,
      department: staff.department,
      telecallerStaffId: tc.id,
      telecallerNickname: tc.nickname || tc.fullName,
      videoType: logVideoType,
      quantity: qty,
      note: `${logVideoType} · ${tc.nickname || tc.fullName}`,
      serverTimestamp: new Date().toISOString(),
      revision: 1,
    };

    setEditorWork((prev) => [entry, ...prev]);
    setDeptEditorLogs((prev) => [entry, ...prev]);

    if (!testMode) {
      try {
        await syncWorkLogToCloud({ ...entry, kind: 'editor' });
        setLogMsg(`Saved & synced +${qty} ${logVideoType} video(s) for ${tc.nickname || tc.fullName}!`);
      } catch (err) {
        setLogMsg(err instanceof Error ? err.message : 'Failed to sync video log.');
      }
    } else {
      setLogMsg(`Demo: Logged +${qty} ${logVideoType} video(s) for ${tc.nickname || tc.fullName} (Test Mode).`);
    }
    setLogQty('1');
  };

  const todayRec = attendance.find((a) => a.date === today);
  const fullDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Full day').length;
  const halfDays = attendance.filter((a) => (a.ownerOverrideStatus || a.status) === 'Half day').length;
  const assignedBranch =
    branches.find((b) => b.id === todayRec?.checkInBranchId) || branches[0];
  const shiftInfo = getBranchShiftInfo(assignedBranch);

  const openFaceCamera = async (action: 'in' | 'out') => {
    setPunchMsg(null);
    setPunchOk(false);

    if (!testMode && !hasUploadedFacePhoto(staff.portraitUrl)) {
      setPunchMsg('Face photo not uploaded. Please upload staff face photo in Staff Details first.');
      return;
    }

    setCameraAction(action);
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      setPunchMsg('Camera access denied. Allow camera permission for strict face verification.');
      stopCamera();
    }
  };

  const completeFaceScanPunch = async () => {
    if (punchBusy) return;
    setPunchBusy(true);
    setPunchOk(false);

    if (testMode) {
      stopCamera();
      await finalizePunch(cameraAction, false, 15.513118, 80.03592, 10, branches[0]);
      return;
    }

    let snapshot = '';
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = 480;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, 480, 480);
        snapshot = c.toDataURL('image/jpeg', 0.85);
      }
    }
    stopCamera();

    if (!snapshot) {
      setPunchMsg('Could not capture live camera image. Please try again.');
      setPunchBusy(false);
      return;
    }

    setPunchMsg('Verifying face match against your registered photo…');
    const matchRes = await verifyFaceMatch(staff.portraitUrl, snapshot);
    if (!matchRes.matched) {
      setPunchMsg(matchRes.message);
      setPunchBusy(false);
      return;
    }

    await runGpsThenPunch(cameraAction, false, snapshot);
  };

  const runGpsThenPunch = async (action: 'in' | 'out', useBiometric: boolean, snapshot?: string) => {
    setPunchMsg('Checking Ongole Branch GPS (100m radius)…');
    if (!navigator.geolocation) {
      setPunchMsg('GPS is not supported on this device.');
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
            `Outside office radius (${dist} m from ${nearestName}). Move within 100 m of Ongole Branch 1 or Branch 2.`
          );
          setPunchBusy(false);
          return;
        }
        if (useBiometric) {
          setPunchMsg('GPS verified! Confirming Fingerprint / Face…');
          try {
            const verified = await verifyBiometric();
            if (!verified) {
              setPunchMsg('Biometric verification cancelled.');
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
        setPunchMsg(`GPS required (${err.message}). Enable location access.`);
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
          setPunchMsg('Attendance is Done! (Test Mode Check-In — not saved to real payroll)');
        } else {
          await syncAttendanceToCloud(rec);
          setPunchMsg(
            `Attendance is Done! Check-In verified at ${branch?.name}${late ? ' (Late)' : ''}. Complete Evening Check-Out for Full Day.`
          );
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
          setPunchMsg('Attendance is Done! (Test Mode Full Day — not saved to real payroll)');
        } else {
          await syncAttendanceToCloud(updated);
          setPunchMsg(`Attendance is Done! Full Day Present verified (${branch?.name}).`);
        }
      }
      setPunchOk(true);
      playAttendanceSuccessChime();
    } catch (err) {
      setPunchMsg(err instanceof Error ? err.message : 'Attendance failed.');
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

        {/* Employee Identity Card */}
        <div className="card row" style={{ gap: 12 }}>
          <img src={staff.portraitUrl} alt={staff.fullName} className="avatar avatar-lg" />
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>
              ID: {staff.id}
            </div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{staff.fullName}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {staff.role} · {staff.department}
              {staff.nickname ? ` · ${staff.nickname}` : ''}
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="seg-group" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`seg-btn ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            {isEditor ? <Video size={13} /> : <Wallet size={13} />}{' '}
            {isEditor ? 'My Videos' : 'My Earnings'}
          </button>
          {!isEditor && (
            <button
              type="button"
              className={`seg-btn ${tab === 'editors' ? 'active' : ''}`}
              onClick={() => setTab('editors')}
            >
              <Users size={13} /> Editors
            </button>
          )}
          <button
            type="button"
            className={`seg-btn ${tab === 'attendance' ? 'active' : ''}`}
            onClick={() => setTab('attendance')}
          >
            <MapPin size={13} /> My Attendance
          </button>
        </div>

        {/* TELECALLER: PRIVATE EARNINGS (WITH YESTERDAY CARD) */}
        {tab === 'stats' && !isEditor && (
          <div className="stack">
            <div className="form-grid form-grid-2">
              <div className="kpi-card">
                <div className="kpi-label">Daily (Today)</div>
                <div className="kpi-value tabular">{formatINR(tcStats.daily)}</div>
              </div>
              <div className="kpi-card" style={{ borderColor: 'rgba(16,185,129,0.4)' }}>
                <div className="kpi-label">Yesterday</div>
                <div className="kpi-value tabular">{formatINR(tcStats.yesterdayTotal)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Weekly (This Week)</div>
                <div className="kpi-value tabular">{formatINR(tcStats.weekly)}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Monthly ({currentMonth})</div>
                <div className="kpi-value tabular">{formatINR(tcStats.thisMonth)}</div>
              </div>
              <div className="kpi-card" style={{ gridColumn: '1 / -1' }}>
                <div className="kpi-label">Yearly ({currentYear})</div>
                <div className="kpi-value tabular">{formatINR(tcStats.yearly)}</div>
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
          </div>
        )}

        {/* TELECALLER: EDITORS CROSS-CHECK TAB (DEPARTMENT ISOLATED) */}
        {tab === 'editors' && !isEditor && (
          <div className="card stack-sm">
            <strong style={{ fontSize: 15 }}>Editors Video Count ({staff.department} Only)</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Day-by-day videos logged by Editors for your company/nickname ({staff.nickname || staff.fullName}).
            </div>
            {myCompanyEditorLogs.length === 0 ? (
              <div className="notice">No editor video logs submitted for your company yet.</div>
            ) : (
              myCompanyEditorLogs.map((w) => (
                <div key={w.id} className="row-between surface-alt" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <div>
                    <strong>{w.date}</strong> · {w.videoType || 'Video'}
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Editor ID: {w.staffId} · {w.telecallerNickname || staff.nickname}
                    </div>
                  </div>
                  <span className="badge badge-success tabular">{w.quantity} video(s)</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* EDITOR: VIDEO COUNTS + SELF VIDEO LOGGING */}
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

            {/* Today's breakdown per Telecaller Nickname */}
            {edStats.todayByTc.length > 0 && (
              <div className="card stack-sm">
                <strong style={{ fontSize: 14 }}>Today&apos;s Summary</strong>
                {edStats.todayByTc.map(([nick, count]) => (
                  <div key={nick} className="surface-alt" style={{ fontSize: 13, fontWeight: 600 }}>
                    Today you completed <strong>{count}</strong> videos for <strong>{nick}</strong>
                  </div>
                ))}
              </div>
            )}

            {/* Self Video Logging Form */}
            <form onSubmit={handleLogEditorVideo} className="card stack-sm">
              <strong style={{ fontSize: 14 }}>Log Completed Videos ({staff.department})</strong>
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Telecaller Nickname / Company</label>
                  <select
                    className="select"
                    value={logTcId}
                    onChange={(e) => setLogTcId(e.target.value)}
                  >
                    {deptTelecallers.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.nickname} ({tc.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Video Type</label>
                  <select
                    className="select"
                    value={logVideoType}
                    onChange={(e) =>
                      setLogVideoType(e.target.value as 'Visual' | 'Strong' | 'Model+Visual')
                    }
                  >
                    <option value="Visual">Visual</option>
                    <option value="Strong">Strong</option>
                    <option value="Model+Visual">Model+Visual</option>
                  </select>
                </div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="number"
                  min={1}
                  className="input tabular"
                  style={{ width: 90 }}
                  value={logQty}
                  onChange={(e) => setLogQty(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Submit Video Log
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

        {/* MY ATTENDANCE (STRICT REAL FACE-MATCH + GPS + PHONEPE CHIME) */}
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

            {cameraOpen && (
              <div className="stack-sm" style={{ alignItems: 'center' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: '100%',
                    maxWidth: 280,
                    borderRadius: 16,
                    border: '2px solid #0F172A',
                  }}
                />
                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={punchBusy}
                    onClick={completeFaceScanPunch}
                  >
                    <Camera size={14} /> Verify My Face ({cameraAction === 'in' ? 'Check-In' : 'Check-Out'})
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={stopCamera}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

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
