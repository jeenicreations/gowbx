import React, { useEffect, useState } from 'react';
import {
  Home,
  Users,
  ScanFace,
  Database,
  FileText,
  MapPin,
  MoreHorizontal,
  Moon,
  Sun,
  Bell,
} from 'lucide-react';
import {
  ActiveTab,
  AppState,
  Department,
  LeadershipMember,
  MoreSection,
  OfficeBranch,
  PaymentEntry,
  SalarySlipRecord,
  StaffMember,
  StaffMessage,
  ThemeMode,
} from './types';
import { createSeedState, avatarDataUrl } from './data/seed';
import {
  formatINR,
  formatStaffId,
  generateId,
  generateSecureToken,
  getTodayIST,
  normalizeIndianPhone,
  ParsedListingDraft,
} from './utils/format';
import { HomeView } from './components/HomeView';
import { StaffView } from './components/StaffView';
import { AttendanceView } from './components/AttendanceView';
import { DataLinksView } from './components/DataLinksView';
import { DirectAttendancePage } from './components/DirectAttendancePage';
import { OfferLettersView } from './components/OfferLettersView';
import { LiveGpsView } from './components/LiveGpsView';
import { MoreView } from './components/MoreView';
import { PaymentModal } from './components/PaymentModal';
import { StaffFormModal } from './components/StaffFormModal';
import { PasswordModal } from './components/PasswordModal';

const STORAGE_KEY = 'world-building-wb-state-v4';

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.staff) && typeof parsed.nextStaffNumber === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createSeedState();
}

interface PendingDestructiveAction {
  title: string;
  scopeDescription: string;
  impactNote?: string;
  confirmLabel: string;
  execute: () => void;
}

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST());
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage quota fallback
    }
    document.documentElement.setAttribute('data-theme', state.settings.theme);
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout((window as unknown as { __wbToast?: number }).__wbToast);
    (window as unknown as { __wbToast?: number }).__wbToast = window.setTimeout(
      () => setToast(null),
      3200
    );
  };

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
    setState((prev) => {
      if (payload.id) {
        return {
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === payload.id
              ? {
                  ...p,
                  date: payload.date,
                  staffId: payload.staffId,
                  amountPaise: payload.amountPaise,
                  note: payload.note,
                  revision: p.revision + 1,
                  serverTimestamp: nowIso,
                }
              : p
          ),
          auditLog: appendAudit(
            prev,
            'PAYMENT_EDIT',
            'payment',
            payload.id,
            `Updated payment for ${payload.staffId} to ${formatINR(payload.amountPaise)} on ${payload.date}.`
          ),
        };
      }
      const id = generateId('pay');
      return {
        ...prev,
        payments: [
          ...prev.payments,
          {
            id,
            date: payload.date,
            staffId: payload.staffId,
            departmentAtCollection: payload.departmentAtCollection,
            amountPaise: payload.amountPaise,
            note: payload.note,
            serverTimestamp: nowIso,
            revision: 1,
            idempotencyKey: generateId('idem'),
          },
        ],
        auditLog: appendAudit(
          prev,
          'PAYMENT_ADD',
          'payment',
          id,
          `Added ${formatINR(payload.amountPaise)} for ${payload.staffId} on ${payload.date}.`
        ),
      };
    });
    showToast(payload.id ? 'Payment updated' : `Saved ${formatINR(payload.amountPaise)}`);
  };

  const requestDeletePayment = (entry: PaymentEntry) => {
    setPendingAction({
      title: 'Move payment to Recycle Bin',
      scopeDescription: `Payment for ${entry.staffId} on ${entry.date} (${entry.note || 'no note'}).`,
      impactNote: `Affected total: -${formatINR(entry.amountPaise)}.`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === entry.id ? { ...p, deletedAt: nowIso, deletedBy: 'Owner' } : p
          ),
          trash: [
            {
              id: generateId('tr'),
              entityType: 'payment',
              entityId: entry.id,
              label: `${entry.staffId} · ${formatINR(entry.amountPaise)} (${entry.date})`,
              department: entry.departmentAtCollection,
              impactPaise: entry.amountPaise,
              deletedAt: nowIso,
              reason: 'Owner deleted payment',
              snapshot: entry,
            },
            ...prev.trash,
          ],
          auditLog: appendAudit(prev, 'PAYMENT_TRASH', 'payment', entry.id, `Deleted payment ${entry.id}.`),
        }));
        showToast('Moved to Recycle Bin');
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
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          staff: prev.staff.map((s) =>
            s.id === existingId
              ? { ...s, ...data, revision: s.revision + 1, updatedAt: nowIso }
              : s
          ),
          auditLog: appendAudit(prev, 'STAFF_EDIT', 'staff', existingId, `Updated ${data.fullName} (${existingId}).`),
        };
      }
      const assignedId = formatStaffId(prev.nextStaffNumber);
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
      return {
        ...prev,
        nextStaffNumber: prev.nextStaffNumber + 1,
        staff: [...prev.staff, created],
        auditLog: appendAudit(prev, 'STAFF_CREATE', 'staff', assignedId, `Registered ${created.fullName} (${assignedId}).`),
      };
    });
    showToast(existingId ? 'Profile saved' : `Registered ${formatStaffId(state.nextStaffNumber)}`);
  };

  const handleQuickAddTelecaller = (payload: {
    customId?: string;
    fullName: string;
    nickname: string;
    nicknamePhones: string[];
    department: Department;
  }) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const id = payload.customId || formatStaffId(prev.nextStaffNumber);
      const usedAuto = !payload.customId;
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
      return {
        ...prev,
        nextStaffNumber: usedAuto ? prev.nextStaffNumber + 1 : prev.nextStaffNumber,
        staff: [...prev.staff, created],
        auditLog: appendAudit(prev, 'TELECALLER_QUICK_ADD', 'staff', id, `Quick-added telecaller ${created.fullName} (${id}).`),
      };
    });
    showToast(`Added Telecaller ${payload.nickname || payload.fullName}`);
  };

  const handleAddEditorWork = (staffId: string, date: string, quantity: number, note: string) => {
    setState((prev) => ({
      ...prev,
      editorWork: [
        ...prev.editorWork,
        {
          id: generateId('ew'),
          date,
          staffId,
          quantity,
          note,
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
      ],
    }));
    showToast(`Added +${quantity} video count`);
  };

  const handleRequestDeleteEditorWork = (id: string, label: string) => {
    setPendingAction({
      title: 'Delete video work entry',
      scopeDescription: `Move "${label}" to Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        setState((prev) => {
          const item = prev.editorWork.find((e) => e.id === id);
          return {
            ...prev,
            editorWork: prev.editorWork.map((e) => (e.id === id ? { ...e, deletedAt: nowIso } : e)),
            trash: item
              ? [
                  {
                    id: generateId('tr'),
                    entityType: 'editor_work',
                    entityId: id,
                    label,
                    deletedAt: nowIso,
                    reason: 'Deleted editor work',
                    snapshot: item,
                  },
                  ...prev.trash,
                ]
              : prev.trash,
          };
        });
        showToast('Moved to Recycle Bin');
      },
    });
  };

  const handleAddDevProject = (
    staffId: string,
    date: string,
    projectName: string,
    deploymentUrl: string
  ) => {
    setState((prev) => ({
      ...prev,
      devProjects: [
        ...prev.devProjects,
        {
          id: generateId('dp'),
          date,
          staffId,
          projectName,
          deploymentUrl,
          serverTimestamp: new Date().toISOString(),
          revision: 1,
        },
      ],
    }));
    showToast('Project saved');
  };

  const handleRequestDeleteDevProject = (id: string, label: string) => {
    setPendingAction({
      title: 'Delete project entry',
      scopeDescription: `Move "${label}" to Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin',
      execute: () => {
        const nowIso = new Date().toISOString();
        setState((prev) => {
          const item = prev.devProjects.find((e) => e.id === id);
          return {
            ...prev,
            devProjects: prev.devProjects.map((e) => (e.id === id ? { ...e, deletedAt: nowIso } : e)),
            trash: item
              ? [
                  {
                    id: generateId('tr'),
                    entityType: 'dev_project',
                    entityId: id,
                    label,
                    deletedAt: nowIso,
                    reason: 'Deleted dev project',
                    snapshot: item,
                  },
                  ...prev.trash,
                ]
              : prev.trash,
          };
        });
        showToast('Moved to Recycle Bin');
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
    capturedPhotoUrl?: string
  ): { ok: boolean; message: string } => {
    const existing = state.attendance.find(
      (a) => !a.deletedAt && a.staffId === staffId && a.date === date
    );
    const nowIso = new Date().toISOString();

    if (existing?.checkInUtc && existing?.checkOutUtc) {
      return { ok: false, message: 'Shift already completed today.' };
    }

    if (!existing) {
      setState((prev) => ({
        ...prev,
        attendance: [
          ...prev.attendance,
          {
            id: generateId('att'),
            date,
            staffId,
            checkInUtc: nowIso,
            checkInBranchId: branchId,
            checkInLat: lat,
            checkInLng: lng,
            checkInAccuracyM: Math.round(accuracyM),
            capturedPhotoUrl,
            status: 'Checked in',
            verifiedBiometric: true,
            revision: 1,
          },
        ],
        auditLog: appendAudit(prev, 'CHECK_IN', 'attendance', staffId, `Check-in at ${branchId}.`),
      }));
      showToast('Attendance is Done (Check-In)');
      return { ok: true, message: 'Attendance is Done' };
    }

    const durationMin = Math.max(
      1,
      Math.round((new Date(nowIso).getTime() - new Date(existing.checkInUtc!).getTime()) / 60000)
    );
    const minMinutes = state.settings.minFullDayHours * 60;
    const status = minMinutes > 0 && durationMin < minMinutes ? 'Half day' : 'Full day';

    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) =>
        a.id === existing.id
          ? {
              ...a,
              checkOutUtc: nowIso,
              checkOutBranchId: branchId,
              checkOutLat: lat,
              checkOutLng: lng,
              checkOutAccuracyM: Math.round(accuracyM),
              capturedPhotoUrl: capturedPhotoUrl || a.capturedPhotoUrl,
              durationMinutes: durationMin,
              status,
              revision: a.revision + 1,
            }
          : a
      ),
      liveLocations: prev.liveLocations.map((l) =>
        l.staffId === staffId ? { ...l, sharingEnabled: false } : l
      ),
      auditLog: appendAudit(prev, 'CHECK_OUT', 'attendance', staffId, `Check-out (${status}).`),
    }));
    showToast(`Attendance is Done (${status})`);
    return { ok: true, message: 'Attendance is Done' };
  };

  const handleFinalizeSalarySlip = (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => {
    const id = generateId('slip');
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      salarySlips: [...prev.salarySlips, { ...slip, id, finalizedAtUtc: nowIso }],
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
    showToast(`Payslip finalized — Day Starts ${slip.dayStartsDate}`);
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
    showToast('Restored to active unpaid cycle');
  };

  const handleSendMessage = (
    staffId: string,
    category: StaffMessage['category'],
    text: string
  ) => {
    setState((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: generateId('msg'),
          staffId,
          category,
          text,
          createdAtUtc: new Date().toISOString(),
          readByOwner: false,
        },
      ],
    }));
    showToast(`Message sent to Owner (${category})`);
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
        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((s) =>
            s.id === staffId ? { ...s, active: false, resignedAt: nowIso, gpsConsentActive: false } : s
          ),
          liveLocations: prev.liveLocations.map((l) =>
            l.staffId === staffId ? { ...l, sharingEnabled: false } : l
          ),
          trash: [
            {
              id: generateId('tr'),
              entityType: 'staff',
              entityId: staffId,
              label: `${person.fullName} (${person.id})`,
              department: person.department,
              deletedAt: nowIso,
              reason: 'Resigned',
              snapshot: person,
            },
            ...prev.trash,
          ],
          auditLog: appendAudit(prev, 'STAFF_RESIGN', 'staff', staffId, `Resigned ${person.id}.`),
        }));
        showToast(`${person.id} moved to Resigned / Recycle Bin`);
      },
    });
  };

  const handleRestoreTrash = (trashId: string) => {
    const tr = state.trash.find((t) => t.id === trashId);
    if (!tr) return;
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
    showToast('Record restored');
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
        setState((prev) => ({
          ...prev,
          payments: tr.entityType === 'payment' ? prev.payments.filter((p) => p.id !== tr.entityId) : prev.payments,
          editorWork: tr.entityType === 'editor_work' ? prev.editorWork.filter((e) => e.id !== tr.entityId) : prev.editorWork,
          devProjects: tr.entityType === 'dev_project' ? prev.devProjects.filter((e) => e.id !== tr.entityId) : prev.devProjects,
          leadBatches: tr.entityType === 'lead_batch' ? prev.leadBatches.filter((b) => b.id !== tr.entityId) : prev.leadBatches,
          businessListings: tr.entityType === 'lead_batch' ? prev.businessListings.filter((l) => l.batchId !== tr.entityId) : prev.businessListings,
          trash: prev.trash.filter((t) => t.id !== trashId),
        }));
        showToast('Permanently purged');
      },
    });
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

  // Direct route support for /attendance/<staff-id>/<token> (works on Vercel via vercel.json rewrite)
  const routeMatch = window.location.pathname.match(/^\/attendance\/([^/]+)\/?([^/]*)$/);
  if (routeMatch) {
    const routeStaffId = decodeURIComponent(routeMatch[1]).toUpperCase();
    const matchedStaff =
      state.staff.find((s) => s.active && s.id.toUpperCase() === routeStaffId) ||
      state.staff[0];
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
    if (matchedStaff) {
      return (
        <DataLinksView
          state={state}
          selectedDate={selectedDate}
          initialOpenedStaff={matchedStaff}
          standaloneMode
          onCopyText={handleCopyText}
          onSubmitEditorListings={(
            editorStaffId,
            date,
            defaultCity,
            defaultCategory,
            rawText,
            drafts
          ) => {
            const batchId = generateId('batch');
            const nowIso = new Date().toISOString();
            const distinctPhones = new Set(
              drafts.map((d) => normalizeIndianPhone(d.phone)).filter(Boolean)
            ).size;
            setState((prev) => ({
              ...prev,
              leadBatches: [
                {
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
                },
                ...prev.leadBatches,
              ],
              businessListings: [
                ...drafts.map((d) => ({
                  id: generateId('bl'),
                  batchId,
                  date,
                  editorStaffId,
                  ...d,
                  serverTimestamp: nowIso,
                })),
                ...prev.businessListings,
              ],
            }));
          }}
          onAddEditorWork={handleAddEditorWork}
          onSendMessage={handleSendMessage}
        />
      );
    }
  }

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={16} /> },
    { id: 'staff', label: 'Staff', icon: <Users size={16} /> },
    { id: 'attendance', label: 'Attend', icon: <ScanFace size={16} /> },
    { id: 'data', label: 'Data', icon: <Database size={16} /> },
    { id: 'offers', label: 'Offers', icon: <FileText size={16} /> },
    { id: 'gps', label: 'GPS', icon: <MapPin size={16} /> },
    { id: 'more', label: 'More', icon: <MoreHorizontal size={16} /> },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          {/* Left Side: Pop-Art Girl App Icon + Outlined WORLDBUILDING Wordmark */}
          <div className="brand-mark" style={{ gap: 8 }}>
            <img
              src="/wb-app-icon-512.png"
              alt="World Building Icon"
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                border: '1px solid rgba(255,255,255,0.28)',
                objectFit: 'cover',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 'clamp(13px, 3.6vw, 17px)',
                fontWeight: 900,
                letterSpacing: '0.1em',
                color: 'transparent',
                WebkitTextStroke: '1px #FFFFFF',
                whiteSpace: 'nowrap',
                lineHeight: 1,
                userSelect: 'none',
              }}
            >
              WORLDBUILDING
            </span>
          </div>

          {/* Dual Colliding Rotating Earths (Red Earth #FF2A2A + Green Earth #10B981) */}
          <div className="wb-collision-stage" aria-label="Dual Rotating Colliding Earths">
            <div className="wb-globe wb-globe-red">
              <svg viewBox="0 0 32 32" width="24" height="24" className="wb-globe-spin">
                <defs>
                  <radialGradient id="hdrRed" cx="35%" cy="32%" r="70%">
                    <stop offset="0%" stopColor="#FCA5A5" />
                    <stop offset="40%" stopColor="#FF2A2A" />
                    <stop offset="100%" stopColor="#450A0A" />
                  </radialGradient>
                </defs>
                <circle cx="16" cy="16" r="14" fill="url(#hdrRed)" />
                <path d="M9 12 C13 9, 18 11, 17 16 C16 20, 11 21, 9 18 Z M19 10 C23 11, 25 16, 22 20 C19 19, 19 14, 19 10 Z" fill="rgba(255,220,220,0.34)" />
              </svg>
            </div>
            <div className="wb-collision-spark" />
            <div className="wb-globe wb-globe-green">
              <svg viewBox="0 0 32 32" width="24" height="24" className="wb-globe-spin" style={{ animationDirection: 'reverse' }}>
                <defs>
                  <radialGradient id="hdrGreen" cx="35%" cy="32%" r="70%">
                    <stop offset="0%" stopColor="#A7F3D0" />
                    <stop offset="40%" stopColor="#10B981" />
                    <stop offset="100%" stopColor="#064E3B" />
                  </radialGradient>
                </defs>
                <circle cx="16" cy="16" r="14" fill="url(#hdrGreen)" />
                <path d="M10 11 C14 9, 19 12, 18 17 C16 21, 11 21, 9 17 Z M20 11 C24 13, 24 18, 20 21 C18 19, 19 14, 20 11 Z" fill="rgba(209,250,229,0.38)" />
              </svg>
            </div>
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
              className="btn-topbar"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    theme: prev.settings.theme === 'wb-light' ? 'cred-dark' : 'wb-light',
                  },
                }))
              }
              title="Switch Theme"
              aria-label="Switch Theme"
            >
              {state.settings.theme === 'wb-light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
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
              setState((prev) => ({
                ...prev,
                emergencyEntries: [
                  ...(prev.emergencyEntries || []),
                  {
                    id: generateId('em'),
                    staffId,
                    date,
                    amountPaise,
                    note,
                    createdAtUtc: new Date().toISOString(),
                  },
                ],
              }));
              showToast(`Emergency ${formatINR(amountPaise)} synced to Salary Slip`);
            }}
            onDeleteEmergency={(id) => {
              setState((prev) => ({
                ...prev,
                emergencyEntries: (prev.emergencyEntries || []).filter((e) => e.id !== id),
              }));
              showToast('Emergency entry removed');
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
              setState((prev) => ({
                ...prev,
                attendance: prev.attendance.map((a) =>
                  a.id === recordId
                    ? { ...a, ownerOverrideStatus: status, exceptionStatus: 'Approved', revision: a.revision + 1 }
                    : a
                ),
              }));
              showToast(`Attendance marked ${status}`);
            }}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'data' && (
          <DataLinksView
            state={state}
            selectedDate={selectedDate}
            onCopyText={handleCopyText}
            onSubmitEditorListings={(
              editorStaffId,
              date,
              defaultCity,
              defaultCategory,
              rawText,
              drafts: ParsedListingDraft[]
            ) => {
              const batchId = generateId('batch');
              const nowIso = new Date().toISOString();
              const distinctPhones = new Set(
                drafts.map((d) => normalizeIndianPhone(d.phone)).filter(Boolean)
              ).size;
              setState((prev) => ({
                ...prev,
                leadBatches: [
                  {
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
                  },
                  ...prev.leadBatches,
                ],
                businessListings: [
                  ...drafts.map((d) => ({
                    id: generateId('bl'),
                    batchId,
                    date,
                    editorStaffId,
                    ...d,
                    serverTimestamp: nowIso,
                  })),
                  ...prev.businessListings,
                ],
                auditLog: appendAudit(
                  prev,
                  'EDITOR_BATCH_SUBMIT',
                  'lead_batch',
                  batchId,
                  `${editorStaffId} submitted ${drafts.length} listings.`
                ),
              }));
              showToast(`Submitted ${drafts.length} listings to Owner`);
            }}
            onAddEditorWork={handleAddEditorWork}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'gps' && (
          <LiveGpsView
            state={state}
            onToggleConsent={(staffId) => {
              setState((prev) => ({
                ...prev,
                liveLocations: prev.liveLocations.map((l) =>
                  l.staffId === staffId
                    ? { ...l, sharingEnabled: !l.sharingEnabled, updatedAtUtc: new Date().toISOString() }
                    : l
                ),
              }));
              showToast('Updated GPS sharing consent');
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
                  setState((prev) => {
                    const batch = prev.leadBatches.find((b) => b.id === batchId);
                    return {
                      ...prev,
                      leadBatches: prev.leadBatches.map((b) =>
                        b.id === batchId ? { ...b, deletedAt: nowIso } : b
                      ),
                      businessListings: prev.businessListings.map((l) =>
                        l.batchId === batchId ? { ...l, deletedAt: nowIso } : l
                      ),
                      trash: batch
                        ? [
                            {
                              id: generateId('tr'),
                              entityType: 'lead_batch',
                              entityId: batchId,
                              label: `Editor batch ${batch.defaultCity || batch.date} (${batch.listingCount})`,
                              deletedAt: nowIso,
                              reason: 'Deleted batch',
                              snapshot: batch,
                            },
                            ...prev.trash,
                          ]
                        : prev.trash,
                    };
                  });
                  showToast('Moved to Recycle Bin');
                },
              });
            }}
            onUpdateBranches={(branches: OfficeBranch[]) => {
              setState((prev) => ({ ...prev, settings: { ...prev.settings, branches } }));
              showToast('Branch settings saved');
            }}
            onUpdateMinHours={(minFullDayHours: number) => {
              setState((prev) => ({ ...prev, settings: { ...prev.settings, minFullDayHours } }));
              showToast(`Min full-day hours: ${minFullDayHours}h`);
            }}
            onUpdateTheme={(theme: ThemeMode) => {
              setState((prev) => ({ ...prev, settings: { ...prev.settings, theme } }));
            }}
            onUpdateFounderName={(founderName: string) => {
              setState((prev) => ({ ...prev, settings: { ...prev.settings, founderName } }));
              showToast('Founder name updated');
            }}
            onAddLeadership={(member: LeadershipMember) => {
              setState((prev) => ({ ...prev, leadership: [...prev.leadership, member] }));
              showToast(`Added ${member.roleTitle}`);
            }}
            onRemoveLeadership={(id: string) => {
              setState((prev) => ({
                ...prev,
                leadership: prev.leadership.filter((l) => l.id !== id),
              }));
              showToast('Leader removed');
            }}
            onMarkMessageRead={(id: string) => {
              setState((prev) => ({
                ...prev,
                messages: prev.messages.map((m) => (m.id === id ? { ...m, readByOwner: true } : m)),
              }));
            }}
            onResetPreviewData={() => {
              localStorage.removeItem(STORAGE_KEY);
              setState(createSeedState());
              showToast('Preview data reset');
            }}
            onOpenStaffProfile={(id) => {
              setSelectedStaffId(id);
              setActiveTab('staff');
            }}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Bottom navigation">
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
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              deletionPasswordSalt: salt,
              deletionPasswordHash: hash,
              deletionPasswordUpdatedAt: new Date().toISOString(),
              failedPasswordAttempts: 0,
              passwordLockedUntilUtc: undefined,
            },
          }));
        }}
        onRecordFailedAttempt={() => {
          setState((prev) => {
            const attempts = prev.settings.failedPasswordAttempts + 1;
            return {
              ...prev,
              settings: {
                ...prev.settings,
                failedPasswordAttempts: attempts,
                passwordLockedUntilUtc:
                  attempts >= 5 ? new Date(Date.now() + 60 * 1000).toISOString() : undefined,
              },
            };
          });
        }}
        onResetFailedAttempts={() => {
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              failedPasswordAttempts: 0,
              passwordLockedUntilUtc: undefined,
            },
          }));
        }}
        onConfirm={() => {
          const fn = pendingAction?.execute;
          setPendingAction(null);
          fn?.();
        }}
        onClose={() => setPendingAction(null)}
      />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default App;
