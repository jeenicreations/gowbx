import React, { useEffect, useState } from 'react';
import {
  Home,
  Users,
  ScanFace,
  MoreHorizontal,
  Bell,
  Settings,
} from 'lucide-react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import {
  ActiveTab,
  AppSettings,
  AppState,
  AttendanceRecord,
  BusinessListing,
  Department,
  DevProjectEntry,
  EditorWorkEntry,
  EmergencyEntry,
  LeadBatch,
  LeadershipMember,
  LeaveRequest,
  LiveLocationPing,
  MoreSection,
  OfficeBranch,
  PaymentEntry,
  SalarySlipRecord,
  StaffMember,
  StaffMessage,
  ThemeMode,
  TrashRecord,
} from './types';
import { createEmptyState, createSeedState, avatarDataUrl } from './data/seed';
import {
  formatINR,
  formatStaffId,
  generateId,
  generateSecureToken,
  getActiveAttendanceDate,
  getTodayIST,
  addDaysToDateKey,
  isCheckInLate,
  normalizeIndianPhone,
  ParsedListingDraft,
  ATTENDANCE_START_DATE,
} from './utils/format';
import { HomeView } from './components/HomeView';
import { StaffView } from './components/StaffView';
import { AttendanceView } from './components/AttendanceView';
import { DataLinksView } from './components/DataLinksView';
import { DirectAttendancePage } from './components/DirectAttendancePage';
import { OfferLettersView } from './components/OfferLettersView';
import { LiveGpsView } from './components/LiveGpsView';
import { SteveAssistant } from './components/SteveAssistant';
import { isFirebaseConfigured, auth, db } from './lib/firebase';
import {
  ACCESS_DENIED_MESSAGE,
  STAFF_NOT_FOUND_MESSAGE,
  OtpLoginScreen,
  isAuthorizedPhone,
  isTestAccountPhone,
  normalizeToIndianE164,
} from './components/OtpLoginScreen';
import { StaffSelfPortal } from './components/StaffSelfPortal';
import { playAttendanceSuccessChime } from './lib/sound';
import { BiometricUnlockScreen } from './components/BiometricUnlockScreen';
import { fetchCloudBiometricPref, getLocalBiometricPref } from './lib/biometric';
import {
  COLLECTIONS,
  deleteCloudDoc,
  subscribeCollection,
  subscribeDocument,
  syncAttendanceToCloud,
  syncEditorLeadBatchToCloud,
  syncEmergencyToCloud,
  syncLeadershipToCloud,
  syncLeaveRequestToCloud,
  syncLiveLocationToCloud,
  syncLocationsToCloud,
  syncMessageToCloud,
  syncPaymentToCloud,
  syncSalarySlipToCloud,
  syncSettingsToCloud,
  syncStaffToCloud,
  syncTrashToCloud,
  syncWorkLogToCloud,
  updateCloudDoc,
} from './lib/firebaseSync';
import { MoreView } from './components/MoreView';
import { PaymentModal } from './components/PaymentModal';
import { StaffFormModal } from './components/StaffFormModal';
import { PasswordModal } from './components/PasswordModal';

type WorkLogDoc =
  | (EditorWorkEntry & { kind?: 'editor' })
  | (DevProjectEntry & { kind: 'developer' });

type EditorLeadDoc = LeadBatch & {
  parsedBusinesses?: BusinessListing[];
};

function computeNextStaffNumber(staff: StaffMember[], storedNext?: number): number {
  let maxNum = 0;
  for (const s of staff) {
    const m = String(s.id || '').match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return Math.max(maxNum + 1, storedNext || 1);
}

interface PendingDestructiveAction {
  title: string;
  scopeDescription: string;
  impactNote?: string;
  confirmLabel: string;
  execute: () => void;
}

export function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(Boolean(auth));
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(false);
  const [biometricCredentialId, setBiometricCredentialId] = useState<string | null>(null);
  const [biometricLocked, setBiometricLocked] = useState<boolean>(false);
  const [staffSession, setStaffSession] = useState<StaffMember | null>(null);
  const [isTestSession, setIsTestSession] = useState<boolean>(false);
  const [testRoleChoice, setTestRoleChoice] = useState<'Telecaller' | 'Video Editor' | null>('Telecaller');
  const requestedStaffId = (() => {
    try {
      const qs = new URLSearchParams(window.location.search).get('staffId');
      if (qs) return qs.trim().toUpperCase();
      const m = window.location.pathname.match(/^\/staff\/([^/]+)\/?$/i);
      if (m) return decodeURIComponent(m[1]).trim().toUpperCase();
    } catch {
      // ignore
    }
    return null;
  })();

  const [state, setState] = useState<AppState>(() => createEmptyState());
  const [syncStatus, setSyncStatus] = useState<'connecting' | 'synced' | 'error'>(
    isFirebaseConfigured ? 'connecting' : 'error'
  );
  const [syncError, setSyncError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Firebase is not configured. Add VITE_FIREBASE_* variables to .env.local and Vercel to enable cross-device sync.'
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');
  const [selectedDate, setSelectedDate] = useState<string>(getActiveAttendanceDate());
  const [deptFilter, setDeptFilter] = useState<'BOTH' | Department>('BOTH');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalMode, setPaymentModalMode] = useState<'add' | 'edit'>('add');
  const [paymentDefaultStaffId, setPaymentDefaultStaffId] = useState<string | undefined>();
  const [editingPayment, setEditingPayment] = useState<PaymentEntry | null>(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'create' | 'edit'>('create');
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingDestructiveAction | null>(null);
  const [steveCmd, setSteveCmd] = useState<{ type: 'weekly-read' | 'weekly-pdf' } | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    const a = document.createElement('a');
    a.href = '/worldbuilding-latest.apk?v=latest';
    a.download = 'WorldBuilding-Latest.apk';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Downloading WorldBuilding-Latest.apk…');
  };

  // Verify Firebase Auth session: 7 Admin numbers => Admin Dashboard; registered personalPhone => StaffSelfPortal
  useEffect(() => {
    if (!auth) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;
      if (user) {
        const userE164 = normalizeToIndianE164(user.phoneNumber || '');
        if (isAuthorizedPhone(user.phoneNumber)) {
          try {
            const token = await user.getIdToken(true);
            const idResult = await user.getIdTokenResult();
            console.info('[Auth] Verified Admin:', {
              uid: user.uid,
              phoneNumber: user.phoneNumber,
              tokenPhoneClaim: idResult.claims.phone_number,
              hasToken: Boolean(token),
            });
          } catch (err) {
            console.warn('[Auth] getIdToken refresh warning:', err);
          }
          if (!cancelled) {
            const localBio = getLocalBiometricPref(user.phoneNumber);
            setBiometricEnabled(localBio.biometricEnabled);
            setBiometricCredentialId(localBio.credentialId);
            if (localBio.biometricEnabled) {
              setBiometricLocked(true);
            }
            setStaffSession(null);
            setIsTestSession(false);
            setTestRoleChoice(null);
            setAuthUser(user);
            setAuthError(null);
            if (user.phoneNumber) {
              fetchCloudBiometricPref(user.phoneNumber).then((cloudBio) => {
                if (cancelled) return;
                setBiometricEnabled(cloudBio.biometricEnabled);
                setBiometricCredentialId(cloudBio.credentialId);
              });
            }
          }
        } else if (isTestAccountPhone(user.phoneNumber)) {
          if (!cancelled) {
            setIsTestSession(true);
            setStaffSession(null);
            setAuthUser(user);
            setAuthError(null);
          }
        } else if (db && userE164) {
          // Check ONLY official `personalPhone` or `phone` field in Firestore `staff`
          try {
            await user.getIdToken();
            const snap = await getDocs(collection(db, 'staff'));
            const match = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as object) }) as StaffMember & { personalPhone?: string })
              .find((s) => {
                if (s.active === false) return false;
                if (requestedStaffId && s.id.toUpperCase() !== requestedStaffId) return false;
                const p1 = s.personalPhone ? normalizeToIndianE164(s.personalPhone) : '';
                const p2 = s.phone ? normalizeToIndianE164(s.phone) : '';
                return p1 === userE164 || p2 === userE164;
              });
            if (match && !cancelled) {
              setStaffSession(match);
              setAuthUser(user);
              setAuthError(null);
            } else {
              console.warn('[Auth] Unregistered/mismatched staff phone blocked:', user.phoneNumber, requestedStaffId);
              signOut(auth!).catch(() => {});
              if (!cancelled) {
                setStaffSession(null);
                setAuthUser(null);
                setAuthError(
                  requestedStaffId
                    ? 'Unauthorized phone number for this staff link.'
                    : STAFF_NOT_FOUND_MESSAGE
                );
              }
            }
          } catch (err) {
            console.warn('[Auth] Staff lookup failed:', err);
            signOut(auth!).catch(() => {});
            if (!cancelled) {
              setStaffSession(null);
              setAuthUser(null);
              setAuthError(STAFF_NOT_FOUND_MESSAGE);
            }
          }
        } else {
          console.warn('[Auth] Unauthorized phoneNumber blocked:', user.phoneNumber);
          signOut(auth!).catch(() => {});
          if (!cancelled) {
            setStaffSession(null);
            setAuthUser(null);
            setAuthError(ACCESS_DENIED_MESSAGE);
          }
        }
      } else {
        setStaffSession(null);
        setIsTestSession(false);
        setTestRoleChoice(null);
        setAuthUser(null);
      }
      if (!cancelled) setAuthChecking(false);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  // Keep public `leaderboard/yesterday` summary synced (Admin writes ONLY winner name + score)
  useEffect(() => {
    if (!db || !authUser || staffSession || !isAuthorizedPhone(authUser.phoneNumber)) return;
    if (state.staff.length === 0) return;

    const yesterday = addDaysToDateKey(selectedDate, -1);
    let topTcName = '';
    let topTcPaise = 0;
    let topEdName = '';
    let topEdVideos = 0;

    for (const s of state.staff) {
      if (!s.active) continue;
      if (s.role === 'Telecaller') {
        const total = state.payments
          .filter((p) => !p.deletedAt && p.staffId === s.id && p.date === yesterday)
          .reduce((sum, p) => sum + p.amountPaise, 0);
        if (total > topTcPaise) {
          topTcPaise = total;
          topTcName = s.fullName;
        }
      }
      if (s.role === 'Video Editor') {
        const vids = state.editorWork
          .filter((w) => !w.deletedAt && w.staffId === s.id && w.date === yesterday)
          .reduce((sum, w) => sum + w.quantity, 0);
        if (vids > topEdVideos) {
          topEdVideos = vids;
          topEdName = s.fullName;
        }
      }
    }

    setDoc(
      doc(db, 'leaderboard', 'yesterday'),
      {
        date: yesterday,
        topTelecallerName: topTcName,
        topTelecallerPaise: topTcPaise,
        topEditorName: topEdName,
        topEditorVideos: topEdVideos,
      },
      { merge: true }
    ).catch(() => {});
  }, [state.payments, state.editorWork, state.staff, selectedDate, authUser, staffSession]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
  }, [state.settings.theme]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout((window as unknown as { __wbToast?: number }).__wbToast);
    (window as unknown as { __wbToast?: number }).__wbToast = window.setTimeout(
      () => setToast(null),
      3600
    );
  };

  const handleCloudWriteError = (label: string, err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Unknown Firestore error';
    console.error(`[Firestore write failed: ${label}]`, err);
    setSyncStatus('error');
    setSyncError(`Failed to sync ${label}: ${msg}`);
    showToast(`Sync failed (${label}): ${msg}`);
  };

  // Real-time Firebase Firestore onSnapshot listeners — strictly inside onAuthStateChanged after getIdToken()
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setSyncStatus('error');
      setSyncError(
        'Firebase is not configured. Add VITE_FIREBASE_* variables in .env.local or Vercel Environment Variables.'
      );
      return;
    }

    let activeUnsubs: Array<() => void> = [];
    let cancelled = false;

    const cleanupListeners = () => {
      activeUnsubs.forEach((fn) => fn());
      activeUnsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      cleanupListeners();
      if (cancelled || !user || !isAuthorizedPhone(user.phoneNumber)) {
        return;
      }

      setSyncStatus('connecting');
      setSyncError(null);

      try {
        await user.getIdToken();
      } catch (err) {
        if (!cancelled) {
          setSyncStatus('error');
          setSyncError(
            `Auth token error: ${err instanceof Error ? err.message : 'Could not verify ID token.'}`
          );
        }
        return;
      }

      if (cancelled) return;

      let firstStaffSnapshot = false;
      const onSubError = (err: Error) => {
        setSyncStatus('error');
        setSyncError(
          `Cloud sync error: ${err.message}. Check your internet connection and Firestore security rules.`
        );
      };

      activeUnsubs = [
      subscribeCollection<StaffMember>(
        COLLECTIONS.staff,
        (rows) => {
          firstStaffSnapshot = true;
          const normalized = rows.map((r) => ({
            ...r,
            active: typeof r.active === 'boolean' ? r.active : true,
            nicknamePhones: Array.isArray(r.nicknamePhones) ? r.nicknamePhones : [],
            extraEmails: Array.isArray(r.extraEmails) ? r.extraEmails : [],
          }));
          setState((prev) => ({
            ...prev,
            staff: normalized,
            nextStaffNumber: computeNextStaffNumber(normalized, prev.nextStaffNumber),
          }));
          setSyncStatus('synced');
          setSyncError(null);
        },
        onSubError
      ),
      subscribeCollection<PaymentEntry>(
        COLLECTIONS.payments,
        (rows) => {
          const normalized = rows.map((p) => {
            const raw = p as PaymentEntry & { amount?: number; department?: Department };
            return {
              ...p,
              amountPaise:
                typeof raw.amountPaise === 'number'
                  ? raw.amountPaise
                  : typeof raw.amount === 'number'
                  ? raw.amount
                  : 0,
              departmentAtCollection: raw.departmentAtCollection || raw.department || 'Non-IT',
              note: raw.note || '',
              deletedAt: raw.deletedAt || undefined,
              deletedBy: raw.deletedBy || undefined,
            };
          });
          setState((prev) => ({ ...prev, payments: normalized }));
        },
        onSubError
      ),
      subscribeCollection<AttendanceRecord>(
        COLLECTIONS.attendance,
        (rows) => {
          // Attendance calendar starts fresh on Day 1 = January 2, 2027 (no 2026 records shown)
          const valid2027 = rows.filter((a) => (a.date || '') >= ATTENDANCE_START_DATE);
          setState((prev) => ({ ...prev, attendance: valid2027 }));
        },
        onSubError
      ),
      subscribeCollection<WorkLogDoc>(
        COLLECTIONS.workLogs,
        (rows) => {
          const editorWork: EditorWorkEntry[] = [];
          const devProjects: DevProjectEntry[] = [];
          for (const row of rows) {
            if (row.kind === 'developer') {
              devProjects.push({
                ...row,
                deletedAt: row.deletedAt || undefined,
              });
            } else {
              editorWork.push({
                ...(row as EditorWorkEntry),
                deletedAt: row.deletedAt || undefined,
              });
            }
          }
          setState((prev) => ({ ...prev, editorWork, devProjects }));
        },
        onSubError
      ),
      subscribeCollection<EditorLeadDoc>(
        COLLECTIONS.editorLeads,
        (rows) => {
          const leadBatches: LeadBatch[] = [];
          const businessListings: BusinessListing[] = [];
          for (const b of rows) {
            const { parsedBusinesses, ...batchOnly } = b;
            leadBatches.push({
              ...batchOnly,
              editorStaffId:
                batchOnly.editorStaffId ||
                (b as unknown as { editorId?: string }).editorId ||
                '',
              deletedAt: batchOnly.deletedAt || undefined,
            });
            if (Array.isArray(parsedBusinesses)) {
              for (const item of parsedBusinesses) {
                businessListings.push({
                  ...item,
                  deletedAt: item.deletedAt || batchOnly.deletedAt || undefined,
                });
              }
            }
          }
          setState((prev) => ({ ...prev, leadBatches, businessListings }));
        },
        onSubError
      ),
      subscribeCollection<SalarySlipRecord>(
        COLLECTIONS.salarySlips,
        (rows) => {
          setState((prev) => ({ ...prev, salarySlips: rows }));
        },
        onSubError
      ),
      subscribeCollection<StaffMessage>(
        COLLECTIONS.messages,
        (rows) => {
          const normalized = rows.map((m) => {
            const raw = m as StaffMessage & {
              messageText?: string;
              type?: StaffMessage['category'];
              isRead?: boolean;
            };
            return {
              ...m,
              text: raw.text ?? raw.messageText ?? '',
              category: raw.category ?? raw.type ?? 'Issue',
              readByOwner:
                typeof raw.readByOwner === 'boolean'
                  ? raw.readByOwner
                  : Boolean(raw.isRead),
            };
          });
          setState((prev) => ({ ...prev, messages: normalized }));
        },
        onSubError
      ),
      subscribeCollection<EmergencyEntry>(
        COLLECTIONS.emergencyEntries,
        (rows) => {
          setState((prev) => ({ ...prev, emergencyEntries: rows }));
        },
        onSubError
      ),
      subscribeCollection<LeaveRequest>(
        COLLECTIONS.leaveRequests,
        (rows) => {
          setState((prev) => ({ ...prev, leaveRequests: rows }));
        },
        onSubError
      ),
      subscribeCollection<LeadershipMember>(
        COLLECTIONS.leadership,
        (rows) => {
          setState((prev) => ({ ...prev, leadership: rows }));
        },
        onSubError
      ),
      subscribeCollection<LiveLocationPing>(
        COLLECTIONS.liveLocations,
        (rows) => {
          setState((prev) => ({
            ...prev,
            liveLocations: rows.map((r) => ({
              ...r,
              staffId: r.staffId || (r as unknown as { id?: string }).id || '',
            })),
          }));
        },
        onSubError
      ),
      subscribeCollection<TrashRecord>(
        COLLECTIONS.trash,
        (rows) => {
          setState((prev) => ({ ...prev, trash: rows }));
        },
        onSubError
      ),
      subscribeDocument<{ branches?: OfficeBranch[] }>(
        COLLECTIONS.settings,
        'locations',
        (locData) => {
          if (locData?.branches && Array.isArray(locData.branches) && locData.branches.length > 0) {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, branches: locData.branches! },
            }));
          }
        },
        onSubError
      ),
      subscribeDocument<AppSettings & { nextStaffNumber?: number }>(
        COLLECTIONS.settings,
        'company',
        (docData) => {
          if (!docData) {
            if (firstStaffSnapshot) setSyncStatus('synced');
            return;
          }
          const { nextStaffNumber, ...settingsPatch } = docData;
          setState((prev) => ({
            ...prev,
            nextStaffNumber: computeNextStaffNumber(prev.staff, nextStaffNumber),
            settings: {
              ...prev.settings,
              ...settingsPatch,
              branches:
                Array.isArray(settingsPatch.branches) && settingsPatch.branches.length > 0
                  ? settingsPatch.branches
                  : prev.settings.branches,
            },
          }));
        },
        onSubError
      ),
    ];
    });

    return () => {
      cancelled = true;
      cleanupListeners();
      unsubAuth();
    };
  }, []);

  const appendAudit = (
    prev: AppState,
    action: string,
    targetType: string,
    targetId: string,
    summary: string
  ) => [
    ...prev.auditLog,
    {
      id: generateId('aud'),
      timestampUtc: new Date().toISOString(),
      actor: 'Owner',
      action,
      targetType,
      targetId,
      summary,
    },
  ];

  const handleSavePayment = (payload: {
    id?: string;
    date: string;
    staffId: string;
    departmentAtCollection: Department;
    amountPaise: number;
    note: string;
  }) => {
    const nowIso = new Date().toISOString();
    if (payload.id) {
      const existing = state.payments.find((p) => p.id === payload.id);
      if (!existing) return;
      const updated: PaymentEntry = {
        ...existing,
        date: payload.date,
        staffId: payload.staffId,
        departmentAtCollection: payload.departmentAtCollection,
        amountPaise: payload.amountPaise,
        note: payload.note,
        revision: existing.revision + 1,
        serverTimestamp: nowIso,
      };
      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === payload.id ? updated : p)),
        auditLog: appendAudit(
          prev,
          'PAYMENT_EDIT',
          'payment',
          payload.id!,
          `Updated payment for ${payload.staffId} to ${formatINR(payload.amountPaise)} on ${payload.date}.`
        ),
      }));
      syncPaymentToCloud(updated)
        .then(() => showToast('Payment synced to cloud'))
        .catch((err) => handleCloudWriteError('payment update', err));
      return;
    }

    const id = generateId('pay');
    const created: PaymentEntry = {
      id,
      date: payload.date,
      staffId: payload.staffId,
      departmentAtCollection: payload.departmentAtCollection,
      amountPaise: payload.amountPaise,
      note: payload.note,
      serverTimestamp: nowIso,
      revision: 1,
      idempotencyKey: generateId('idem'),
    };
    setState((prev) => ({
      ...prev,
      payments: [...prev.payments, created],
      auditLog: appendAudit(
        prev,
        'PAYMENT_ADD',
        'payment',
        id,
        `Added ${formatINR(payload.amountPaise)} for ${payload.staffId} on ${payload.date}.`
      ),
    }));
    syncPaymentToCloud(created)
      .then(() => showToast(`Saved & synced ${formatINR(payload.amountPaise)}`))
      .catch((err) => handleCloudWriteError('payment save', err));
  };

  const requestDeletePayment = (entry: PaymentEntry) => {
    setPendingAction({
      title: 'Move payment to Recycle Bin',
      scopeDescription: `Payment for ${entry.staffId} on ${entry.date} (${entry.note || 'no note'}).`,
      impactNote: `Affected total: -${formatINR(entry.amountPaise)}.`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        const updatedPayment: PaymentEntry = { ...entry, deletedAt: nowIso, deletedBy: 'Owner' };
        const trashItem: TrashRecord = {
          id: generateId('tr'),
          entityType: 'payment',
          entityId: entry.id,
          label: `${entry.staffId} · ${formatINR(entry.amountPaise)} (${entry.date})`,
          department: entry.departmentAtCollection,
          impactPaise: entry.amountPaise,
          deletedAt: nowIso,
          reason: 'Owner deleted payment',
          snapshot: entry,
        };
        setState((prev) => ({
          ...prev,
          payments: prev.payments.map((p) => (p.id === entry.id ? updatedPayment : p)),
          trash: [trashItem, ...prev.trash],
          auditLog: appendAudit(prev, 'PAYMENT_TRASH', 'payment', entry.id, `Deleted payment ${entry.id}.`),
        }));
        Promise.all([syncPaymentToCloud(updatedPayment), syncTrashToCloud(trashItem)])
          .then(() => showToast('Moved to Recycle Bin'))
          .catch((err) => handleCloudWriteError('payment delete', err));
      },
    });
  };

  const handleSaveStaff = (
    data: Omit<
      StaffMember,
      'id' | 'createdAt' | 'updatedAt' | 'revision' | 'active' | 'gpsConsentActive'
    >,
    existingId?: string
  ) => {
    const nowIso = new Date().toISOString();
    if (existingId) {
      const prevStaff = state.staff.find((s) => s.id === existingId);
      if (!prevStaff) return;
      const updated: StaffMember = {
        ...prevStaff,
        ...data,
        revision: prevStaff.revision + 1,
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === existingId ? updated : s)),
        auditLog: appendAudit(prev, 'STAFF_EDIT', 'staff', existingId, `Updated ${data.fullName} (${existingId}).`),
      }));
      syncStaffToCloud(updated)
        .then(() => showToast('Profile saved & synced to cloud'))
        .catch((err) => handleCloudWriteError('staff profile', err));
      return;
    }

    const assignedNum = computeNextStaffNumber(state.staff, state.nextStaffNumber);
    const assignedId = formatStaffId(assignedNum);
    const nextNum = assignedNum + 1;
    const created: StaffMember = {
      ...data,
      id: assignedId,
      active: true,
      gpsConsentActive: false,
      personalLinkToken: generateSecureToken(),
      dataLinkToken: generateSecureToken(),
      revision: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setState((prev) => ({
      ...prev,
      nextStaffNumber: nextNum,
      staff: [...prev.staff, created],
      auditLog: appendAudit(prev, 'STAFF_CREATE', 'staff', assignedId, `Registered ${created.fullName} (${assignedId}).`),
    }));
    Promise.all([
      syncStaffToCloud(created),
      syncSettingsToCloud(state.settings, nextNum),
    ])
      .then(() => showToast(`Registered & synced ${assignedId}`))
      .catch((err) => handleCloudWriteError('staff registration', err));
  };

  const handleQuickAddTelecaller = (payload: {
    customId?: string;
    fullName: string;
    nickname: string;
    nicknamePhones: string[];
    department: Department;
  }) => {
    const nowIso = new Date().toISOString();
    const assignedNum = computeNextStaffNumber(state.staff, state.nextStaffNumber);
    const id = payload.customId || formatStaffId(assignedNum);
    const usedAuto = !payload.customId;
    const nextNum = usedAuto ? assignedNum + 1 : state.nextStaffNumber;
    const created: StaffMember = {
      id,
      fullName: payload.fullName,
      nickname: payload.nickname,
      nicknamePhones: payload.nicknamePhones,
      department: payload.department,
      role: 'Telecaller',
      joiningDate: getTodayIST(),
      dob: '2000-01-01',
      portraitUrl: avatarDataUrl((payload.fullName || 'TC').slice(0, 2).toUpperCase(), '#581C87'),
      phone: payload.nicknamePhones[0] || '',
      secondPhone: payload.nicknamePhones[1] || '',
      whatsapp: payload.nicknamePhones[0] || '',
      workEmail: '',
      extraEmails: [],
      bloodGroup: 'O+',
      currentAddress: '',
      aadhaarAddress: '',
      maritalStatus: 'Unmarried',
      husbandName: '',
      husbandPhone: '',
      fatherName: '',
      fatherPhone: '',
      otherRelationship: '',
      otherPhone: '',
      aadhaarConsentGiven: true,
      aadhaarFrontUploaded: false,
      aadhaarBackUploaded: false,
      phoneBrand: 'Samsung',
      phoneBrandCustom: '',
      phoneSeries: '',
      phoneModel: '',
      qualificationLevel: 'Degree',
      degreeStream: '',
      specialisation: '',
      graduationYear: '',
      upiId: '',
      bankName: '',
      bankAccountNo: '',
      bankIfsc: '',
      bankBranch: '',
      panNumber: '',
      monthlyBasicPaise: 1800000,
      trainingDays: 10,
      trainingPaid: true,
      active: true,
      personalLinkToken: generateSecureToken(),
      dataLinkToken: generateSecureToken(),
      gpsConsentActive: false,
      revision: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setState((prev) => ({
      ...prev,
      nextStaffNumber: nextNum,
      staff: [...prev.staff, created],
      auditLog: appendAudit(prev, 'TELECALLER_QUICK_ADD', 'staff', id, `Quick-added telecaller ${created.fullName} (${id}).`),
    }));
    Promise.all([
      syncStaffToCloud(created),
      ...(usedAuto ? [syncSettingsToCloud(state.settings, nextNum)] : []),
    ])
      .then(() => showToast(`Added & synced ${payload.nickname || payload.fullName}`))
      .catch((err) => handleCloudWriteError('quick add telecaller', err));
  };

  const handleAddEditorWork = (staffId: string, date: string, quantity: number, note: string) => {
    const entry: EditorWorkEntry = {
      id: generateId('ew'),
      date,
      staffId,
      quantity,
      note,
      serverTimestamp: new Date().toISOString(),
      revision: 1,
    };
    setState((prev) => ({ ...prev, editorWork: [...prev.editorWork, entry] }));
    syncWorkLogToCloud({ ...entry, kind: 'editor' })
      .then(() => showToast(`Added & synced +${quantity} video count`))
      .catch((err) => handleCloudWriteError('editor work', err));
  };

  const handleRequestDeleteEditorWork = (id: string, label: string) => {
    setPendingAction({
      title: 'Delete video work entry',
      scopeDescription: `Move "${label}" to Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        const item = state.editorWork.find((e) => e.id === id);
        if (!item) return;
        const updated: EditorWorkEntry = { ...item, deletedAt: nowIso };
        const trashItem: TrashRecord = {
          id: generateId('tr'),
          entityType: 'editor_work',
          entityId: id,
          label,
          deletedAt: nowIso,
          reason: 'Deleted editor work',
          snapshot: item,
        };
        setState((prev) => ({
          ...prev,
          editorWork: prev.editorWork.map((e) => (e.id === id ? updated : e)),
          trash: [trashItem, ...prev.trash],
        }));
        Promise.all([
          syncWorkLogToCloud({ ...updated, kind: 'editor' }),
          syncTrashToCloud(trashItem),
        ])
          .then(() => showToast('Moved to Recycle Bin'))
          .catch((err) => handleCloudWriteError('editor work delete', err));
      },
    });
  };

  const handleAddDevProject = (
    staffId: string,
    date: string,
    projectName: string,
    deploymentUrl: string
  ) => {
    const entry: DevProjectEntry = {
      id: generateId('dp'),
      date,
      staffId,
      projectName,
      deploymentUrl,
      serverTimestamp: new Date().toISOString(),
      revision: 1,
    };
    setState((prev) => ({ ...prev, devProjects: [...prev.devProjects, entry] }));
    syncWorkLogToCloud({ ...entry, kind: 'developer' })
      .then(() => showToast('Project saved & synced'))
      .catch((err) => handleCloudWriteError('dev project', err));
  };

  const handleRequestDeleteDevProject = (id: string, label: string) => {
    setPendingAction({
      title: 'Delete project entry',
      scopeDescription: `Move "${label}" to Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        const item = state.devProjects.find((e) => e.id === id);
        if (!item) return;
        const updated: DevProjectEntry = { ...item, deletedAt: nowIso };
        const trashItem: TrashRecord = {
          id: generateId('tr'),
          entityType: 'dev_project',
          entityId: id,
          label,
          deletedAt: nowIso,
          reason: 'Deleted dev project',
          snapshot: item,
        };
        setState((prev) => ({
          ...prev,
          devProjects: prev.devProjects.map((e) => (e.id === id ? updated : e)),
          trash: [trashItem, ...prev.trash],
        }));
        Promise.all([
          syncWorkLogToCloud({ ...updated, kind: 'developer' }),
          syncTrashToCloud(trashItem),
        ])
          .then(() => showToast('Moved to Recycle Bin'))
          .catch((err) => handleCloudWriteError('dev project delete', err));
      },
    });
  };

  const handleRecordPunch = (
    staffId: string,
    date: string,
    branchId: string,
    lat: number,
    lng: number,
    accuracyM: number,
    capturedPhotoUrl?: string,
    method: 'face' | 'biometric' = 'face'
  ): { ok: boolean; message: string } => {
    const existing = state.attendance.find(
      (a) => !a.deletedAt && a.staffId === staffId && a.date === date
    );
    const nowIso = new Date().toISOString();

    if (existing?.checkInUtc && existing?.checkOutUtc) {
      return { ok: false, message: 'Shift already completed today.' };
    }

    if (!existing) {
      const branch = state.settings.branches.find((b) => b.id === branchId);
      const late = isCheckInLate(nowIso, branch);
      const rec: AttendanceRecord = {
        id: `${staffId}_${date}`,
        date,
        staffId,
        checkInUtc: nowIso,
        checkInBranchId: branchId,
        checkInLat: lat,
        checkInLng: lng,
        checkInAccuracyM: Math.round(accuracyM),
        capturedPhotoUrl,
        // Require BOTH Morning Check-In & Evening Check-Out to count as Full Day Present
        status: 'Half day',
        isLate: late,
        verifiedBiometric: true,
        method,
        revision: 1,
      };
      setState((prev) => ({
        ...prev,
        attendance: [...prev.attendance, rec],
        auditLog: appendAudit(
          prev,
          'CHECK_IN',
          'attendance',
          staffId,
          `Check-in at ${branchId}${late ? ' (Late)' : ''} — Pending Check-Out.`
        ),
      }));
      syncAttendanceToCloud(rec)
        .then(() => {
          playAttendanceSuccessChime();
          showToast(
            late
              ? 'Attendance is Done! (Late — Half Day / Pending Check-Out)'
              : 'Attendance is Done! (Half Day / Pending Check-Out)'
          );
        })
        .catch((err) => handleCloudWriteError('check-in', err));
      return { ok: true, message: late ? 'Checked in (Late) — Pending Check-Out' : 'Attendance is Done' };
    }

    const durationMin = Math.max(
      1,
      Math.round((new Date(nowIso).getTime() - new Date(existing.checkInUtc!).getTime()) / 60000)
    );
    // Both Morning Check-In & Evening Check-Out completed => Full Day Present
    const status = 'Full day';

    const updated: AttendanceRecord = {
      ...existing,
      id: `${staffId}_${date}`,
      checkOutUtc: nowIso,
      checkOutBranchId: branchId,
      checkOutLat: lat,
      checkOutLng: lng,
      checkOutAccuracyM: Math.round(accuracyM),
      capturedPhotoUrl: capturedPhotoUrl || existing.capturedPhotoUrl,
      durationMinutes: durationMin,
      status,
      isLate: existing.isLate,
      method,
      revision: existing.revision + 1,
    };

    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) => (a.id === existing.id ? updated : a)),
      liveLocations: prev.liveLocations.map((l) =>
        l.staffId === staffId ? { ...l, sharingEnabled: false } : l
      ),
      auditLog: appendAudit(prev, 'CHECK_OUT', 'attendance', staffId, `Check-out (${status}).`),
    }));
    const loc = state.liveLocations.find((l) => l.staffId === staffId);
    Promise.all([
      syncAttendanceToCloud(updated),
      ...(loc ? [syncLiveLocationToCloud({ ...loc, sharingEnabled: false })] : []),
    ])
      .then(() => {
        playAttendanceSuccessChime();
        showToast(`Attendance is Done! (${status})`);
      })
      .catch((err) => handleCloudWriteError('check-out', err));
    return { ok: true, message: 'Attendance is Done' };
  };

  const handleFinalizeSalarySlip = (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => {
    const id = generateId('slip');
    const nowIso = new Date().toISOString();
    const record: SalarySlipRecord = { ...slip, id, finalizedAtUtc: nowIso };
    setState((prev) => ({
      ...prev,
      salarySlips: [...prev.salarySlips, record],
      staff: prev.staff.map((s) =>
        s.id === slip.staffId
          ? { ...s, salaryCycleStartDate: slip.dayStartsDate, lastPaidSlipId: id }
          : s
      ),
      auditLog: appendAudit(
        prev,
        'SALARY_FINALIZED',
        'salary_slip',
        slip.staffId,
        `Finalized ${slip.monthLabel} payslip (${formatINR(slip.netPayablePaise)}). Day Starts: ${slip.dayStartsDate}.`
      ),
    }));
    syncSalarySlipToCloud(record)
      .then(() => showToast(`Payslip synced — Day Starts ${slip.dayStartsDate}`))
      .catch((err) => handleCloudWriteError('salary slip', err));
  };

  const handleRestoreSalaryCycle = (staffId: string) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) =>
        s.id === staffId ? { ...s, salaryCycleStartDate: undefined } : s
      ),
      auditLog: appendAudit(
        prev,
        'SALARY_CYCLE_RESTORED',
        'staff',
        staffId,
        `Reverted ${staffId} back to Unpaid / Active Cycle.`
      ),
    }));
    updateCloudDoc(COLLECTIONS.staff, staffId, {
      salaryCycleStartDate: null,
      currentCycleStartDate: null,
    })
      .then(() => showToast('Restored to active unpaid cycle'))
      .catch((err) => handleCloudWriteError('restore cycle', err));
  };

  const handleSendMessage = (
    staffId: string,
    category: StaffMessage['category'],
    text: string
  ) => {
    const msg: StaffMessage = {
      id: generateId('msg'),
      staffId,
      category,
      text,
      createdAtUtc: new Date().toISOString(),
      readByOwner: false,
    };
    setState((prev) => ({ ...prev, messages: [...prev.messages, msg] }));
    syncMessageToCloud(msg)
      .then(() => showToast(`Message sent to Owner (${category})`))
      .catch((err) => handleCloudWriteError('message', err));
  };

  const handleSubmitEditorListings = (
    editorStaffId: string,
    date: string,
    defaultCity: string,
    defaultCategory: string,
    rawText: string,
    drafts: ParsedListingDraft[]
  ) => {
    const batchId = generateId('batch');
    const nowIso = new Date().toISOString();
    const distinctPhones = new Set(
      drafts.map((d) => normalizeIndianPhone(d.phone)).filter(Boolean)
    ).size;
    const batch: LeadBatch = {
      id: batchId,
      date,
      editorStaffId,
      defaultCity,
      defaultCategory,
      rawText,
      listingCount: drafts.length,
      distinctPhoneCount: distinctPhones,
      idempotencyKey: generateId('idem'),
      serverTimestamp: nowIso,
    };
    const listings: BusinessListing[] = drafts.map((d) => ({
      id: generateId('bl'),
      batchId,
      date,
      editorStaffId,
      ...d,
      serverTimestamp: nowIso,
    }));
    setState((prev) => ({
      ...prev,
      leadBatches: [batch, ...prev.leadBatches],
      businessListings: [...listings, ...prev.businessListings],
      auditLog: appendAudit(
        prev,
        'EDITOR_BATCH_SUBMIT',
        'lead_batch',
        batchId,
        `${editorStaffId} submitted ${drafts.length} listings.`
      ),
    }));
    syncEditorLeadBatchToCloud(batch, listings)
      .then(() => showToast(`Submitted & synced ${drafts.length} listings`))
      .catch((err) => handleCloudWriteError('editor leads', err));
  };

  const handleRequestResignStaff = (staffId: string) => {
    const person = state.staff.find((s) => s.id === staffId);
    if (!person) return;
    setPendingAction({
      title: `Resign ${person.fullName} (${person.id})`,
      scopeDescription: `Remove ${person.id} from active lists and move to Recycle Bin (restorable anytime).`,
      confirmLabel: 'Confirm Resignation',
      execute: () => {
        const nowIso = new Date().toISOString();
        const updated: StaffMember = {
          ...person,
          active: false,
          resignedAt: nowIso,
          gpsConsentActive: false,
          updatedAt: nowIso,
        };
        const trashItem: TrashRecord = {
          id: generateId('tr'),
          entityType: 'staff',
          entityId: staffId,
          label: `${person.fullName} (${person.id})`,
          department: person.department,
          deletedAt: nowIso,
          reason: 'Resigned',
          snapshot: person,
        };
        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((s) => (s.id === staffId ? updated : s)),
          liveLocations: prev.liveLocations.map((l) =>
            l.staffId === staffId ? { ...l, sharingEnabled: false } : l
          ),
          trash: [trashItem, ...prev.trash],
          auditLog: appendAudit(prev, 'STAFF_RESIGN', 'staff', staffId, `Resigned ${person.id}.`),
        }));
        Promise.all([syncStaffToCloud(updated), syncTrashToCloud(trashItem)])
          .then(() => showToast(`${person.id} moved to Resigned / Recycle Bin`))
          .catch((err) => handleCloudWriteError('resign staff', err));
      },
    });
  };

  const handleRestoreTrash = (trashId: string) => {
    const tr = state.trash.find((t) => t.id === trashId);
    if (!tr) return;
    const ops: Promise<unknown>[] = [deleteCloudDoc(COLLECTIONS.trash, trashId)];

    if (tr.entityType === 'staff') {
      ops.push(updateCloudDoc(COLLECTIONS.staff, tr.entityId, { active: true, status: 'Active', resignedAt: null }));
    } else if (tr.entityType === 'payment') {
      ops.push(updateCloudDoc(COLLECTIONS.payments, tr.entityId, { deletedAt: null, deletedBy: null }));
    } else if (tr.entityType === 'editor_work' || tr.entityType === 'dev_project') {
      ops.push(updateCloudDoc(COLLECTIONS.workLogs, tr.entityId, { deletedAt: null }));
    } else if (tr.entityType === 'lead_batch') {
      ops.push(updateCloudDoc(COLLECTIONS.editorLeads, tr.entityId, { deletedAt: null }));
    }

    setState((prev) => ({
      ...prev,
      staff:
        tr.entityType === 'staff'
          ? prev.staff.map((s) => (s.id === tr.entityId ? { ...s, active: true, resignedAt: undefined } : s))
          : prev.staff,
      payments:
        tr.entityType === 'payment'
          ? prev.payments.map((p) => (p.id === tr.entityId ? { ...p, deletedAt: undefined } : p))
          : prev.payments,
      editorWork:
        tr.entityType === 'editor_work'
          ? prev.editorWork.map((e) => (e.id === tr.entityId ? { ...e, deletedAt: undefined } : e))
          : prev.editorWork,
      devProjects:
        tr.entityType === 'dev_project'
          ? prev.devProjects.map((e) => (e.id === tr.entityId ? { ...e, deletedAt: undefined } : e))
          : prev.devProjects,
      leadBatches:
        tr.entityType === 'lead_batch'
          ? prev.leadBatches.map((b) => (b.id === tr.entityId ? { ...b, deletedAt: undefined } : b))
          : prev.leadBatches,
      businessListings:
        tr.entityType === 'lead_batch'
          ? prev.businessListings.map((l) => (l.batchId === tr.entityId ? { ...l, deletedAt: undefined } : l))
          : prev.businessListings,
      trash: prev.trash.filter((t) => t.id !== trashId),
    }));

    Promise.all(ops)
      .then(() => showToast('Record restored & synced'))
      .catch((err) => handleCloudWriteError('restore record', err));
  };

  const handleRequestPurgeTrash = (trashId: string) => {
    const tr = state.trash.find((t) => t.id === trashId);
    if (!tr) return;
    setPendingAction({
      title: 'Permanently purge record',
      scopeDescription: `Permanently delete ${tr.label}? This cannot be undone.`,
      impactNote: tr.impactPaise ? `Financial impact: ${formatINR(tr.impactPaise)}.` : undefined,
      confirmLabel: 'Purge Forever',
      execute: () => {
        const ops: Promise<unknown>[] = [deleteCloudDoc(COLLECTIONS.trash, trashId)];
        if (tr.entityType === 'payment') {
          ops.push(deleteCloudDoc(COLLECTIONS.payments, tr.entityId));
        } else if (tr.entityType === 'editor_work' || tr.entityType === 'dev_project') {
          ops.push(deleteCloudDoc(COLLECTIONS.workLogs, tr.entityId));
        } else if (tr.entityType === 'lead_batch') {
          ops.push(deleteCloudDoc(COLLECTIONS.editorLeads, tr.entityId));
        } else if (tr.entityType === 'staff') {
          ops.push(deleteCloudDoc(COLLECTIONS.staff, tr.entityId));
        }

        setState((prev) => ({
          ...prev,
          staff: tr.entityType === 'staff' ? prev.staff.filter((s) => s.id !== tr.entityId) : prev.staff,
          payments: tr.entityType === 'payment' ? prev.payments.filter((p) => p.id !== tr.entityId) : prev.payments,
          editorWork: tr.entityType === 'editor_work' ? prev.editorWork.filter((e) => e.id !== tr.entityId) : prev.editorWork,
          devProjects: tr.entityType === 'dev_project' ? prev.devProjects.filter((e) => e.id !== tr.entityId) : prev.devProjects,
          leadBatches: tr.entityType === 'lead_batch' ? prev.leadBatches.filter((b) => b.id !== tr.entityId) : prev.leadBatches,
          businessListings: tr.entityType === 'lead_batch' ? prev.businessListings.filter((l) => l.batchId !== tr.entityId) : prev.businessListings,
          trash: prev.trash.filter((t) => t.id !== trashId),
        }));

        Promise.all(ops)
          .then(() => showToast('Permanently purged from cloud'))
          .catch((err) => handleCloudWriteError('purge record', err));
      },
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>, toastMsg?: string) => {
    const nextSettings: AppSettings = { ...state.settings, ...patch };
    setState((prev) => ({ ...prev, settings: nextSettings }));
    syncSettingsToCloud(nextSettings, state.nextStaffNumber)
      .then(() => {
        if (toastMsg) showToast(toastMsg);
      })
      .catch((err) => handleCloudWriteError('settings', err));
  };

  const handleCopyText = (text: string, label: string) => {
    if (!text) return;
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    showToast(`Copied ${label}`);
  };

  const unreadMessagesCount = state.messages.filter((m) => !m.readByOwner).length;

  // Direct route support for /attendance/<staff-id>/<token>
  const routeMatch = window.location.pathname.match(/^\/attendance\/([^/]+)\/?([^/]*)$/);
  if (routeMatch) {
    const routeStaffId = decodeURIComponent(routeMatch[1]).toUpperCase();
    const matchedStaff =
      state.staff.find((s) => s.active && s.id.toUpperCase() === routeStaffId) ||
      state.staff[0];
    if (syncStatus === 'connecting' && !matchedStaff) {
      return (
        <div className="app-shell" style={{ padding: 24, textAlign: 'center' }}>
          Loading staff profile from cloud...
        </div>
      );
    }
    if (matchedStaff) {
      return (
        <DirectAttendancePage
          staff={matchedStaff}
          state={state}
          today={selectedDate}
          onRecordPunch={handleRecordPunch}
        />
      );
    }
  }

  // Direct route support for /data/<staff-id>/<token>
  const dataRouteMatch = window.location.pathname.match(/^\/data\/([^/]+)\/?([^/]*)$/);
  if (dataRouteMatch) {
    const routeStaffId = decodeURIComponent(dataRouteMatch[1]).toUpperCase();
    const matchedStaff =
      state.staff.find((s) => s.active && s.id.toUpperCase() === routeStaffId) ||
      state.staff[0];
    if (syncStatus === 'connecting' && !matchedStaff) {
      return (
        <div className="app-shell" style={{ padding: 24, textAlign: 'center' }}>
          Loading staff data from cloud...
        </div>
      );
    }
    if (matchedStaff) {
      return (
        <DataLinksView
          state={state}
          selectedDate={selectedDate}
          initialOpenedStaff={matchedStaff}
          standaloneMode
          onCopyText={handleCopyText}
          onSubmitEditorListings={handleSubmitEditorListings}
          onAddEditorWork={handleAddEditorWork}
          onSendMessage={handleSendMessage}
        />
      );
    }
  }

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (auth) {
        await Promise.race([
          signOut(auth),
          new Promise((_, reject) =>
            window.setTimeout(() => reject(new Error('DB_TIMEOUT')), 2500)
          ),
        ]);
      }
    } catch (err) {
      console.warn('[Auth] Sign out warning (forcing local clear):', err);
    } finally {
      try {
        localStorage.clear();
      } catch {
        // ignore storage errors
      }
      try {
        sessionStorage.clear();
      } catch {
        // ignore storage errors
      }
      setAuthUser(null);
      setAuthError(null);
      setSyncError(null);
      setSigningOut(false);
    }
  };

  // Strict auth gate for Owner Dashboard (direct employee /attendance & /data links stay accessible)
  if (authChecking) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          background: '#000000',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          fontFamily: 'Plus Jakarta Sans, -apple-system, sans-serif',
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: '0.18em' }}>
          WORLDBUILDING
        </div>
        <div style={{ fontSize: 12, color: '#9CA3AF' }}>Verifying authorized session…</div>
      </div>
    );
  }

  if (authUser && isTestSession) {
    if (!testRoleChoice) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            width: '100%',
            background: '#131316',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            boxSizing: 'border-box',
            fontFamily: 'Plus Jakarta Sans, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 360,
              background: '#1A1A1D',
              borderRadius: 28,
              padding: '32px 24px',
              textAlign: 'center',
              boxShadow: '10px 10px 24px rgba(0,0,0,0.75), -5px -5px 16px rgba(255,255,255,0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <img
              src="/wb-logo.png?v=2"
              alt="WB"
              style={{ width: 64, height: 64, borderRadius: '50%', margin: '0 auto', objectFit: 'cover' }}
            />
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Select Test View:</h2>
            <p style={{ margin: '-6px 0 8px', fontSize: 12, color: '#9CA3AF' }}>
              Test Mode · +91 99891 73897 (demo data only)
            </p>
            <button
              type="button"
              onClick={() => setTestRoleChoice('Telecaller')}
              style={{
                width: '100%',
                padding: '14px 16px',
                borderRadius: 14,
                border: 'none',
                background: '#FFFFFF',
                color: '#0A0A0A',
                fontSize: 15,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Telecaller
            </button>
            <button
              type="button"
              onClick={() => setTestRoleChoice('Video Editor')}
              style={{
                width: '100%',
                padding: '14px 16px',
                borderRadius: 14,
                border: '1px solid #3F3F46',
                background: '#27272A',
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: 'none',
                border: 'none',
                color: '#9CA3AF',
                fontSize: 12,
                textDecoration: 'underline',
                cursor: 'pointer',
                marginTop: 4,
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      );
    }

    const demoStaff: StaffMember = {
      id: 'WB-TEST',
      fullName: `Test ${testRoleChoice}`,
      nickname: 'DEMO MODE',
      nicknamePhones: [],
      department: 'Non-IT',
      role: testRoleChoice,
      joiningDate: '2027-01-02',
      dob: '2000-01-01',
      portraitUrl: '/wb-logo.png?v=2',
      phone: '9989173897',
      secondPhone: '',
      whatsapp: '9989173897',
      workEmail: '',
      extraEmails: [],
      bloodGroup: 'O+',
      currentAddress: 'Ongole',
      aadhaarAddress: '',
      maritalStatus: 'Unmarried',
      husbandName: '',
      husbandPhone: '',
      fatherName: '',
      fatherPhone: '',
      otherRelationship: '',
      otherPhone: '',
      aadhaarConsentGiven: false,
      aadhaarFrontUploaded: false,
      aadhaarBackUploaded: false,
      phoneBrand: 'Other',
      phoneBrandCustom: '',
      phoneSeries: '',
      phoneModel: '',
      qualificationLevel: 'Other',
      degreeStream: '',
      specialisation: '',
      graduationYear: '',
      upiId: '',
      bankName: '',
      bankAccountNo: '',
      bankIfsc: '',
      bankBranch: '',
      panNumber: '',
      monthlyBasicPaise: 0,
      trainingDays: 10,
      trainingPaid: true,
      active: true,
      gpsConsentActive: false,
      revision: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return (
      <StaffSelfPortal
        staff={demoStaff}
        branches={state.settings.branches}
        testMode
        onSwitchTestRole={() =>
          setTestRoleChoice((prev) => (prev === 'Telecaller' ? 'Video Editor' : 'Telecaller'))
        }
        onSignOut={handleLogout}
        signingOut={signingOut}
      />
    );
  }

  if (authUser && staffSession) {
    return (
      <StaffSelfPortal
        staff={staffSession}
        branches={state.settings.branches}
        onSignOut={handleLogout}
        signingOut={signingOut}
      />
    );
  }

  if (!authUser || !isAuthorizedPhone(authUser.phoneNumber)) {
    return (
      <OtpLoginScreen
        externalError={authError}
        onClearExternalError={() => setAuthError(null)}
      />
    );
  }

  if (biometricEnabled && biometricLocked) {
    return (
      <BiometricUnlockScreen
        credentialId={biometricCredentialId}
        phoneNumber={authUser.phoneNumber}
        onUnlocked={() => setBiometricLocked(false)}
        onFallbackOtp={handleLogout}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={18} /> },
    { id: 'staff', label: 'Staff', icon: <Users size={18} /> },
    { id: 'attendance', label: 'Attend', icon: <ScanFace size={18} /> },
    { id: 'more', label: 'More', icon: <MoreHorizontal size={18} /> },
  ];

  return (
    <div className="app-shell" data-section={activeTab}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <img
              src="/wb-logo.png?v=2"
              alt="WB Logo"
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '1px solid rgba(15, 23, 42, 0.14)',
                background: '#1C1C1C',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 'clamp(14px, 3.8vw, 18px)',
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: 'var(--text)',
                whiteSpace: 'nowrap',
                lineHeight: 1,
                userSelect: 'none',
              }}
            >
              WORLDBUILDING
            </span>
          </div>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={activeTab === item.id ? 'active' : ''}
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'staff') setSelectedStaffId(null);
                  if (item.id === 'more') setMoreSection('menu');
                }}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </nav>

          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn-topbar"
              style={{ position: 'relative' }}
              onClick={() => {
                setActiveTab('more');
                setMoreSection('messages');
              }}
              aria-label="Owner Notifications"
              title="Staff Messages & Alerts"
            >
              <Bell size={14} />
              {unreadMessagesCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    background: '#ef4444',
                    color: '#fff',
                    fontSize: 9,
                    fontWeight: 800,
                    borderRadius: 999,
                    padding: '1px 5px',
                  }}
                >
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.theme !== 'wb-light'}
              className={`toggle-switch ${state.settings.theme !== 'wb-light' ? 'on' : ''}`}
              onClick={() =>
                handleUpdateSettings({
                  theme: state.settings.theme === 'wb-light' ? 'cred-dark' : 'wb-light',
                })
              }
              title="Toggle Soft Light / Deep Charcoal Dark Mode"
              aria-label="Toggle Light and Dark Mode"
            >
              <span className="toggle-thumb" />
            </button>
            <button
              type="button"
              className="btn-topbar"
              onClick={() => {
                setActiveTab('more');
                setMoreSection('settings');
              }}
              aria-label="Settings"
              title="Settings, Install App & Sign Out"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {syncStatus === 'connecting' && (
          <div className="notice" style={{ marginBottom: 10, fontSize: 12 }}>
            Connecting to Firebase Firestore for live cloud sync…
          </div>
        )}
        {syncStatus === 'error' && syncError && (
          <div className="notice notice-danger" style={{ marginBottom: 10, fontSize: 12 }}>
            {syncError}
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            state={state}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            deptFilter={deptFilter}
            onChangeDeptFilter={setDeptFilter}
            onOpenAddStaff={() => {
              setStaffModalMode('create');
              setEditingStaff(null);
              setStaffModalOpen(true);
            }}
            onQuickAddTelecaller={handleQuickAddTelecaller}
            onOpenAddPayment={(staffId) => {
              setPaymentModalMode('add');
              setPaymentDefaultStaffId(staffId);
              setEditingPayment(null);
              setPaymentModalOpen(true);
            }}
            onOpenEditPayment={(entry) => {
              setPaymentModalMode('edit');
              setEditingPayment(entry);
              setPaymentModalOpen(true);
            }}
            onRequestDeletePayment={requestDeletePayment}
            onOpenStaffProfile={(id) => {
              setSelectedStaffId(id);
              setActiveTab('staff');
            }}
            onAddEditorWork={handleAddEditorWork}
            onRequestDeleteEditorWork={handleRequestDeleteEditorWork}
            onAddDevProject={handleAddDevProject}
            onRequestDeleteDevProject={handleRequestDeleteDevProject}
            onOpenEditorData={() => {
              setMoreSection('editor-data');
              setActiveTab('more');
            }}
            onTriggerSteveWeekly={(type) => setSteveCmd({ type })}
          />
        )}

        {activeTab === 'staff' && (
          <StaffView
            state={state}
            selectedDate={selectedDate}
            selectedStaffId={selectedStaffId}
            onSelectStaff={setSelectedStaffId}
            onOpenAddStaff={() => {
              setStaffModalMode('create');
              setEditingStaff(null);
              setStaffModalOpen(true);
            }}
            onOpenEditStaff={(staff) => {
              setStaffModalMode('edit');
              setEditingStaff(staff);
              setStaffModalOpen(true);
            }}
            onFinalizeSalarySlip={handleFinalizeSalarySlip}
            onRestoreSalaryCycle={handleRestoreSalaryCycle}
            onAddEmergency={(staffId, date, amountPaise, note) => {
              const entry: EmergencyEntry = {
                id: generateId('em'),
                staffId,
                date,
                amountPaise,
                note,
                createdAtUtc: new Date().toISOString(),
              };
              setState((prev) => ({
                ...prev,
                emergencyEntries: [...(prev.emergencyEntries || []), entry],
              }));
              syncEmergencyToCloud(entry)
                .then(() => showToast(`Emergency ${formatINR(amountPaise)} synced`))
                .catch((err) => handleCloudWriteError('emergency entry', err));
            }}
            onDeleteEmergency={(id) => {
              setState((prev) => ({
                ...prev,
                emergencyEntries: (prev.emergencyEntries || []).filter((e) => e.id !== id),
              }));
              deleteCloudDoc(COLLECTIONS.emergencyEntries, id)
                .then(() => showToast('Emergency entry removed'))
                .catch((err) => handleCloudWriteError('emergency delete', err));
            }}
          />
        )}

        {activeTab === 'offers' && <OfferLettersView state={state} />}

        {activeTab === 'attendance' && (
          <AttendanceView
            state={state}
            selectedDate={selectedDate}
            onCopyText={handleCopyText}
            onRecordPunch={handleRecordPunch}
            onSubmitExceptionReason={() => {}}
            onOwnerOverrideAttendance={(recordId, status) => {
              const target = state.attendance.find((a) => a.id === recordId);
              if (!target) return;
              const updated: AttendanceRecord = {
                ...target,
                ownerOverrideStatus: status,
                exceptionStatus: 'Approved',
                revision: target.revision + 1,
              };
              setState((prev) => ({
                ...prev,
                attendance: prev.attendance.map((a) => (a.id === recordId ? updated : a)),
              }));
              syncAttendanceToCloud(updated)
                .then(() => showToast(`Attendance marked ${status}`))
                .catch((err) => handleCloudWriteError('attendance override', err));
            }}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'data' && (
          <DataLinksView
            state={state}
            selectedDate={selectedDate}
            onCopyText={handleCopyText}
            onSubmitEditorListings={handleSubmitEditorListings}
            onAddEditorWork={handleAddEditorWork}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'gps' && (
          <LiveGpsView
            state={state}
            onToggleConsent={(staffId) => {
              const existing = state.liveLocations.find((l) => l.staffId === staffId);
              if (!existing) return;
              const updated: LiveLocationPing = {
                ...existing,
                sharingEnabled: !existing.sharingEnabled,
                updatedAtUtc: new Date().toISOString(),
              };
              setState((prev) => ({
                ...prev,
                liveLocations: prev.liveLocations.map((l) =>
                  l.staffId === staffId ? updated : l
                ),
              }));
              syncLiveLocationToCloud(updated)
                .then(() => showToast('Updated GPS sharing consent'))
                .catch((err) => handleCloudWriteError('GPS consent', err));
            }}
          />
        )}

        {activeTab === 'more' && (
          <MoreView
            state={state}
            section={moreSection}
            onChangeSection={setMoreSection}
            onCopyText={handleCopyText}
            onRequestResignStaff={handleRequestResignStaff}
            onRestoreTrash={handleRestoreTrash}
            onRequestPurgeTrash={handleRequestPurgeTrash}
            onRequestDeleteBatch={(batchId) => {
              setPendingAction({
                title: 'Delete editor lead batch',
                scopeDescription: 'Move this batch to Recycle Bin?',
                confirmLabel: 'Move to Recycle Bin',
                execute: () => {
                  const nowIso = new Date().toISOString();
                  const batch = state.leadBatches.find((b) => b.id === batchId);
                  if (!batch) return;
                  const trashItem: TrashRecord = {
                    id: generateId('tr'),
                    entityType: 'lead_batch',
                    entityId: batchId,
                    label: `Editor batch ${batch.defaultCity || batch.date} (${batch.listingCount})`,
                    deletedAt: nowIso,
                    reason: 'Deleted batch',
                    snapshot: batch,
                  };
                  setState((prev) => ({
                    ...prev,
                    leadBatches: prev.leadBatches.map((b) =>
                      b.id === batchId ? { ...b, deletedAt: nowIso } : b
                    ),
                    businessListings: prev.businessListings.map((l) =>
                      l.batchId === batchId ? { ...l, deletedAt: nowIso } : l
                    ),
                    trash: [trashItem, ...prev.trash],
                  }));
                  Promise.all([
                    updateCloudDoc(COLLECTIONS.editorLeads, batchId, { deletedAt: nowIso }),
                    syncTrashToCloud(trashItem),
                  ])
                    .then(() => showToast('Moved to Recycle Bin'))
                    .catch((err) => handleCloudWriteError('lead batch delete', err));
                },
              });
            }}
            onUpdateBranches={(branches: OfficeBranch[]) => {
              const nextSettings: AppSettings = { ...state.settings, branches };
              setState((prev) => ({ ...prev, settings: nextSettings }));
              Promise.all([
                syncLocationsToCloud(branches),
                syncSettingsToCloud(nextSettings, state.nextStaffNumber),
              ])
                .then(() => showToast('Ongole Branch 1 & 2 GPS saved to Firestore (settings/locations)'))
                .catch((err) => handleCloudWriteError('branch locations', err));
            }}
            onUpdateMinHours={(minFullDayHours: number) =>
              handleUpdateSettings({ minFullDayHours }, `Min full-day hours: ${minFullDayHours}h`)
            }
            onUpdateTheme={(theme: ThemeMode) => handleUpdateSettings({ theme })}
            onUpdateFounderName={(founderName: string) =>
              handleUpdateSettings({ founderName }, 'Founder name synced')
            }
            onAddLeadership={(member: LeadershipMember) => {
              setState((prev) => ({ ...prev, leadership: [...prev.leadership, member] }));
              syncLeadershipToCloud(member)
                .then(() => showToast(`Added & synced ${member.roleTitle}`))
                .catch((err) => handleCloudWriteError('leadership add', err));
            }}
            onRemoveLeadership={(id: string) => {
              setState((prev) => ({
                ...prev,
                leadership: prev.leadership.filter((l) => l.id !== id),
              }));
              deleteCloudDoc(COLLECTIONS.leadership, id)
                .then(() => showToast('Leader removed'))
                .catch((err) => handleCloudWriteError('leadership remove', err));
            }}
            onMarkMessageRead={(id: string) => {
              setState((prev) => ({
                ...prev,
                messages: prev.messages.map((m) => (m.id === id ? { ...m, readByOwner: true } : m)),
              }));
              updateCloudDoc(COLLECTIONS.messages, id, {
                readByOwner: true,
                isRead: true,
              }).catch((err) => handleCloudWriteError('mark message read', err));
            }}
            onResetPreviewData={() => {
              const seeded = createSeedState();
              setState(seeded);
              Promise.all([
                ...seeded.staff.map((m) => syncStaffToCloud(m)),
                syncSettingsToCloud(seeded.settings, seeded.nextStaffNumber),
              ])
                .then(() => showToast('Seeded Non-IT staff to Firestore'))
                .catch((err) => handleCloudWriteError('seed staff', err));
            }}
            onOpenStaffProfile={(id) => {
              setSelectedStaffId(id);
              setActiveTab('staff');
            }}
            onOpenLiveGps={() => setActiveTab('gps')}
            onInstallApp={handleInstallApp}
            onSignOut={handleLogout}
            signingOut={signingOut}
            loggedInPhone={authUser.phoneNumber}
            biometricEnabled={biometricEnabled}
            biometricCredentialId={biometricCredentialId}
            onChangeBiometric={(enabled, credId) => {
              setBiometricEnabled(enabled);
              setBiometricCredentialId(credId);
              if (!enabled) setBiometricLocked(false);
            }}
            selectedDate={selectedDate}
            onAddAdvance={(staffId, date, amountPaise, note) => {
              const entry: EmergencyEntry = {
                id: generateId('em'),
                staffId,
                date,
                amountPaise,
                note,
                createdAtUtc: new Date().toISOString(),
              };
              setState((prev) => ({
                ...prev,
                emergencyEntries: [...(prev.emergencyEntries || []), entry],
              }));
              syncEmergencyToCloud(entry)
                .then(() => showToast(`Advance ${formatINR(amountPaise)} synced to Firestore`))
                .catch((err) => handleCloudWriteError('salary advance', err));
            }}
            onSubmitLeave={(staffId, date, type, reason) => {
              const req: LeaveRequest = {
                id: generateId('lv'),
                staffId,
                date,
                type,
                reason,
                status: 'Pending',
                createdAtUtc: new Date().toISOString(),
              };
              setState((prev) => ({
                ...prev,
                leaveRequests: [req, ...(prev.leaveRequests || [])],
              }));
              syncLeaveRequestToCloud(req)
                .then(() => showToast('Leave request submitted & synced'))
                .catch((err) => handleCloudWriteError('leave request', err));
            }}
            onReviewLeave={(req, status) => {
              const updated: LeaveRequest = {
                ...req,
                status,
                reviewedAtUtc: new Date().toISOString(),
              };
              setState((prev) => ({
                ...prev,
                leaveRequests: (prev.leaveRequests || []).map((l) =>
                  l.id === req.id ? updated : l
                ),
              }));
              const ops: Promise<unknown>[] = [syncLeaveRequestToCloud(updated)];
              if (status === 'Approved') {
                const attRec: AttendanceRecord = {
                  id: `${req.staffId}_${req.date}`,
                  date: req.date,
                  staffId: req.staffId,
                  status: req.type === 'Half Day' ? 'Half day' : 'Leave',
                  ownerOverrideStatus: req.type === 'Half Day' ? 'Half day' : 'Leave',
                  verifiedBiometric: false,
                  revision: 1,
                };
                setState((prev) => ({
                  ...prev,
                  attendance: [
                    ...prev.attendance.filter((a) => a.id !== attRec.id),
                    attRec,
                  ],
                }));
                ops.push(syncAttendanceToCloud(attRec));
              }
              Promise.all(ops)
                .then(() => showToast(`Leave request ${status}`))
                .catch((err) => handleCloudWriteError('review leave', err));
            }}
            onToast={showToast}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Bottom navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            data-tab={item.id}
            className={activeTab === item.id ? 'active' : ''}
            onClick={() => {
              setActiveTab(item.id);
              if (item.id === 'staff') setSelectedStaffId(null);
              if (item.id === 'more') setMoreSection('menu');
            }}
          >
            {item.icon}
            <span style={{ fontSize: 10 }}>{item.label}</span>
          </button>
        ))}
      </nav>

      <PaymentModal
        open={paymentModalOpen}
        mode={paymentModalMode}
        defaultDate={selectedDate}
        defaultStaffId={paymentDefaultStaffId}
        editingEntry={editingPayment}
        staff={state.staff}
        onSave={handleSavePayment}
        onRequestDelete={requestDeletePayment}
        onClose={() => setPaymentModalOpen(false)}
      />

      <StaffFormModal
        open={staffModalOpen}
        mode={staffModalMode}
        nextStaffNumber={state.nextStaffNumber}
        editingStaff={editingStaff}
        onSave={handleSaveStaff}
        onClose={() => setStaffModalOpen(false)}
      />

      <PasswordModal
        open={Boolean(pendingAction)}
        title={pendingAction?.title || ''}
        scopeDescription={pendingAction?.scopeDescription || ''}
        impactNote={pendingAction?.impactNote}
        confirmLabel={pendingAction?.confirmLabel}
        settings={state.settings}
        onUpdatePasswordConfig={(salt, hash) => {
          handleUpdateSettings({
            deletionPasswordSalt: salt,
            deletionPasswordHash: hash,
            deletionPasswordUpdatedAt: new Date().toISOString(),
            failedPasswordAttempts: 0,
            passwordLockedUntilUtc: undefined,
          });
        }}
        onRecordFailedAttempt={() => {
          const attempts = state.settings.failedPasswordAttempts + 1;
          handleUpdateSettings({
            failedPasswordAttempts: attempts,
            passwordLockedUntilUtc:
              attempts >= 5 ? new Date(Date.now() + 60 * 1000).toISOString() : undefined,
          });
        }}
        onResetFailedAttempts={() => {
          handleUpdateSettings({
            failedPasswordAttempts: 0,
            passwordLockedUntilUtc: undefined,
          });
        }}
        onConfirm={() => {
          const fn = pendingAction?.execute;
          setPendingAction(null);
          fn?.();
        }}
        onClose={() => setPendingAction(null)}
      />

      {toast && <div className="toast" role="status">{toast}</div>}

      <SteveAssistant
        state={state}
        selectedDate={selectedDate}
        externalCommand={steveCmd}
        onClearExternalCommand={() => setSteveCmd(null)}
      />
    </div>
  );
}

export default App;
