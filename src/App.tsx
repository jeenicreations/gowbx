import React, { useEffect, useState } from 'react';
import {
  Home,
  Users,
  ScanFace,
  MapPin,
  MoreHorizontal,
  Moon,
  Sun,
} from 'lucide-react';
import {
  ActiveTab,
  AppState,
  Department,
  MoreSection,
  OfficeBranch,
  PaymentEntry,
  StaffMember,
  ThemeMode,
} from './types';
import { createSeedState } from './data/seed';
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
import { LiveGpsView } from './components/LiveGpsView';
import { MoreView } from './components/MoreView';
import { PaymentModal } from './components/PaymentModal';
import { StaffFormModal } from './components/StaffFormModal';
import { PasswordModal } from './components/PasswordModal';

const STORAGE_KEY = 'wall-building-wb-state-v1';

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
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalMode, setPaymentModalMode] = useState<'add' | 'edit'>('add');
  const [paymentDefaultStaffId, setPaymentDefaultStaffId] = useState<string | undefined>();
  const [editingPayment, setEditingPayment] = useState<PaymentEntry | null>(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'create' | 'edit'>('create');
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingDestructiveAction | null>(null);

  // Persist to localStorage & apply theme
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
      3000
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

  // Payments CRUD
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
        const nextPayments = prev.payments.map((p) =>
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
        );
        return {
          ...prev,
          payments: nextPayments,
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
      const newEntry: PaymentEntry = {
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
      return {
        ...prev,
        payments: [...prev.payments, newEntry],
        auditLog: appendAudit(
          prev,
          'PAYMENT_ADD',
          'payment',
          id,
          `Added ${formatINR(payload.amountPaise)} for ${payload.staffId} (${payload.departmentAtCollection}) on ${payload.date}.`
        ),
      };
    });
    showToast(payload.id ? 'Payment updated' : `Saved ${formatINR(payload.amountPaise)}`);
  };

  const requestDeletePayment = (entry: PaymentEntry) => {
    setPendingAction({
      title: 'Move payment to Trash',
      scopeDescription: `Payment for ${entry.staffId} on ${entry.date} (${entry.note || 'no note'}).`,
      impactNote: `Affected total: -${formatINR(entry.amountPaise)} from employee, ${entry.departmentAtCollection}, day, month & year.`,
      confirmLabel: 'Move to Trash',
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
          auditLog: appendAudit(
            prev,
            'PAYMENT_TRASH',
            'payment',
            entry.id,
            `Moved ${formatINR(entry.amountPaise)} payment (${entry.staffId}) to Trash.`
          ),
        }));
        showToast('Payment moved to Recently deleted');
      },
    });
  };

  // Staff Create / Edit (strict WB001 sequence — never computed from row count)
  const handleSaveStaff = (
    data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt' | 'revision' | 'active' | 'gpsConsentActive'>,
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
          auditLog: appendAudit(
            prev,
            'STAFF_EDIT',
            'staff',
            existingId,
            `Updated profile for ${data.fullName} (${existingId}).`
          ),
        };
      }
      const assignedId = formatStaffId(prev.nextStaffNumber);
      const created: StaffMember = {
        ...data,
        id: assignedId,
        active: true,
        gpsConsentActive: false,
        personalLinkToken: generateSecureToken(),
        revision: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      return {
        ...prev,
        nextStaffNumber: prev.nextStaffNumber + 1,
        staff: [...prev.staff, created],
        auditLog: appendAudit(
          prev,
          'STAFF_CREATE',
          'staff',
          assignedId,
          `Created ${created.fullName} (${assignedId}) in ${created.department} as ${created.role}.`
        ),
      };
    });
    showToast(existingId ? 'Staff profile updated' : `Registered ${formatStaffId(state.nextStaffNumber)}`);
  };

  // Editor Work & Developer Projects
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
      scopeDescription: `Remove editor work entry "${label}"?`,
      confirmLabel: 'Move to Trash',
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
        showToast('Entry moved to Trash');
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
    showToast('Completed project saved');
  };

  const handleRequestDeleteDevProject = (id: string, label: string) => {
    setPendingAction({
      title: 'Delete project entry',
      scopeDescription: `Remove completed project "${label}"?`,
      confirmLabel: 'Move to Trash',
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
        showToast('Project moved to Trash');
      },
    });
  };

  // Attendance Punch
  const handleRecordPunch = (
    staffId: string,
    date: string,
    branchId: string,
    lat: number,
    lng: number,
    accuracyM: number
  ): { ok: boolean; message: string } => {
    const existing = state.attendance.find(
      (a) => !a.deletedAt && a.staffId === staffId && a.date === date
    );
    const nowIso = new Date().toISOString();

    if (existing?.checkInUtc && existing?.checkOutUtc) {
      return { ok: false, message: 'Duplicate punch blocked: shift already completed today.' };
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
            status: 'Checked in',
            verifiedBiometric: true,
            revision: 1,
          },
        ],
        auditLog: appendAudit(prev, 'CHECK_IN', 'attendance', staffId, `Check-in recorded at ${branchId}.`),
      }));
      showToast('Check-in recorded');
      return { ok: true, message: 'Check-in confirmed inside office radius.' };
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
              durationMinutes: durationMin,
              status,
              revision: a.revision + 1,
            }
          : a
      ),
      liveLocations: prev.liveLocations.map((l) =>
        l.staffId === staffId ? { ...l, sharingEnabled: false } : l
      ),
      auditLog: appendAudit(prev, 'CHECK_OUT', 'attendance', staffId, `Check-out recorded (${status}).`),
    }));
    showToast(`Check-out recorded (${status})`);
    return { ok: true, message: `Check-out confirmed (${status}).` };
  };

  // Resign staff (exact ID + deletion password + invalidate link + stop GPS)
  const handleRequestResignStaff = (staffId: string) => {
    const person = state.staff.find((s) => s.id === staffId);
    if (!person) return;
    const revPaise = state.payments
      .filter((p) => !p.deletedAt && p.staffId === staffId)
      .reduce((acc, p) => acc + p.amountPaise, 0);
    setPendingAction({
      title: `Resign ${person.fullName} (${person.id})`,
      scopeDescription: `This will invalidate ${person.id}'s personal link, stop Live GPS tracking, and move the staff record to Recently deleted.`,
      impactNote: `Historical revenue preserved: ${formatINR(revPaise)}. ID ${person.id} will NEVER be reissued.`,
      confirmLabel: 'Confirm resignation',
      execute: () => {
        const nowIso = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((s) =>
            s.id === staffId
              ? {
                  ...s,
                  active: false,
                  resignedAt: nowIso,
                  personalLinkToken: undefined,
                  linkRevokedAt: nowIso,
                  gpsConsentActive: false,
                }
              : s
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
              reason: 'Resigned by owner',
              snapshot: person,
            },
            ...prev.trash,
          ],
          auditLog: appendAudit(
            prev,
            'STAFF_RESIGN',
            'staff',
            staffId,
            `Resigned ${person.fullName} (${staffId}). Personal link invalidated and GPS stopped.`
          ),
        }));
        showToast(`${person.id} resigned & moved to Recently deleted`);
      },
    });
  };

  // Restore Trash (NEVER re-enable old personal link on restored staff!)
  const handleRestoreTrash = (trashId: string) => {
    const tr = state.trash.find((t) => t.id === trashId);
    if (!tr) return;
    setState((prev) => {
      let nextStaff = prev.staff;
      let nextPayments = prev.payments;
      let nextEditor = prev.editorWork;
      let nextDev = prev.devProjects;
      let nextBatches = prev.leadBatches;
      let nextListings = prev.businessListings;

      if (tr.entityType === 'staff') {
        nextStaff = prev.staff.map((s) =>
          s.id === tr.entityId
            ? { ...s, active: true, resignedAt: undefined, personalLinkToken: undefined }
            : s
        );
      } else if (tr.entityType === 'payment') {
        nextPayments = prev.payments.map((p) =>
          p.id === tr.entityId ? { ...p, deletedAt: undefined, deletedBy: undefined } : p
        );
      } else if (tr.entityType === 'editor_work') {
        nextEditor = prev.editorWork.map((e) =>
          e.id === tr.entityId ? { ...e, deletedAt: undefined } : e
        );
      } else if (tr.entityType === 'dev_project') {
        nextDev = prev.devProjects.map((e) =>
          e.id === tr.entityId ? { ...e, deletedAt: undefined } : e
        );
      } else if (tr.entityType === 'lead_batch') {
        nextBatches = prev.leadBatches.map((b) =>
          b.id === tr.entityId ? { ...b, deletedAt: undefined } : b
        );
        nextListings = prev.businessListings.map((l) =>
          l.batchId === tr.entityId ? { ...l, deletedAt: undefined } : l
        );
      }

      return {
        ...prev,
        staff: nextStaff,
        payments: nextPayments,
        editorWork: nextEditor,
        devProjects: nextDev,
        leadBatches: nextBatches,
        businessListings: nextListings,
        trash: prev.trash.filter((t) => t.id !== trashId),
        auditLog: appendAudit(prev, 'TRASH_RESTORE', tr.entityType, tr.entityId, `Restored ${tr.label}.`),
      };
    });
    showToast(
      tr.entityType === 'staff'
        ? 'Staff restored (old personal link remains revoked)'
        : 'Record restored'
    );
  };

  const handleRequestPurgeTrash = (trashId: string) => {
    const tr = state.trash.find((t) => t.id === trashId);
    if (!tr) return;
    setPendingAction({
      title: 'Permanently purge record',
      scopeDescription: `Permanently delete ${tr.label}? This cannot be undone.`,
      impactNote: tr.impactPaise
        ? `Permanent financial impact: ${formatINR(tr.impactPaise)}.`
        : 'WB ID sequence remains unchanged.',
      confirmLabel: 'Permanently purge',
      execute: () => {
        setState((prev) => ({
          ...prev,
          payments:
            tr.entityType === 'payment'
              ? prev.payments.filter((p) => p.id !== tr.entityId)
              : prev.payments,
          editorWork:
            tr.entityType === 'editor_work'
              ? prev.editorWork.filter((e) => e.id !== tr.entityId)
              : prev.editorWork,
          devProjects:
            tr.entityType === 'dev_project'
              ? prev.devProjects.filter((e) => e.id !== tr.entityId)
              : prev.devProjects,
          leadBatches:
            tr.entityType === 'lead_batch'
              ? prev.leadBatches.filter((b) => b.id !== tr.entityId)
              : prev.leadBatches,
          businessListings:
            tr.entityType === 'lead_batch'
              ? prev.businessListings.filter((l) => l.batchId !== tr.entityId)
              : prev.businessListings,
          trash: prev.trash.filter((t) => t.id !== trashId),
          auditLog: appendAudit(prev, 'TRASH_PURGE', tr.entityType, tr.entityId, `Permanently purged ${tr.label}.`),
        }));
        showToast('Permanently purged');
      },
    });
  };

  const handleCopyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(`Copied ${label}`);
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={18} /> },
    { id: 'staff', label: 'Staff', icon: <Users size={18} /> },
    { id: 'attendance', label: 'Attendance', icon: <ScanFace size={18} /> },
    { id: 'gps', label: 'Live GPS', icon: <MapPin size={18} /> },
    { id: 'more', label: 'More', icon: <MoreHorizontal size={18} /> },
  ];

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark">
            <div className="brand-logo">WB</div>
            <div>
              <div className="brand-title">{state.settings.companyName}</div>
              <div className="brand-sub">Staff · Attendance · Collections</div>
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
            title="Switch Light / CRED Dark Theme"
            aria-label="Switch theme"
          >
            {state.settings.theme === 'wb-light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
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
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            state={state}
            selectedDate={selectedDate}
            onCopyText={handleCopyText}
            onRevokeLink={(staffId) => {
              setState((prev) => ({
                ...prev,
                staff: prev.staff.map((s) =>
                  s.id === staffId
                    ? { ...s, personalLinkToken: undefined, linkRevokedAt: new Date().toISOString() }
                    : s
                ),
                liveLocations: prev.liveLocations.map((l) =>
                  l.staffId === staffId ? { ...l, sharingEnabled: false } : l
                ),
                auditLog: appendAudit(prev, 'LINK_REVOKE', 'staff', staffId, `Revoked personal link for ${staffId}.`),
              }));
              showToast('Personal link revoked & GPS stopped');
            }}
            onRegenerateLink={(staffId) => {
              setState((prev) => ({
                ...prev,
                staff: prev.staff.map((s) =>
                  s.id === staffId
                    ? { ...s, personalLinkToken: generateSecureToken(), linkRevokedAt: undefined }
                    : s
                ),
              }));
              showToast('Generated new personal link');
            }}
            onRecordPunch={handleRecordPunch}
            onSubmitExceptionReason={(staffId, date, reason) => {
              setState((prev) => {
                const ex = prev.attendance.find(
                  (a) => !a.deletedAt && a.staffId === staffId && a.date === date
                );
                if (ex) {
                  return {
                    ...prev,
                    attendance: prev.attendance.map((a) =>
                      a.id === ex.id ? { ...a, exceptionReason: reason, exceptionStatus: 'Pending' } : a
                    ),
                  };
                }
                return {
                  ...prev,
                  attendance: [
                    ...prev.attendance,
                    {
                      id: generateId('att'),
                      date,
                      staffId,
                      status: 'Absent',
                      exceptionReason: reason,
                      exceptionStatus: 'Pending',
                      verifiedBiometric: false,
                      revision: 1,
                    },
                  ],
                };
              });
              showToast('Exception reason sent for owner review');
            }}
            onOwnerOverrideAttendance={(recordId, status) => {
              setState((prev) => ({
                ...prev,
                attendance: prev.attendance.map((a) =>
                  a.id === recordId
                    ? { ...a, ownerOverrideStatus: status, exceptionStatus: 'Approved', revision: a.revision + 1 }
                    : a
                ),
                auditLog: appendAudit(prev, 'ATTENDANCE_OVERRIDE', 'attendance', recordId, `Owner marked ${status}.`),
              }));
              showToast(`Attendance marked ${status}`);
            }}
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
                  `${editorStaffId} submitted ${drafts.length} business listings.`
                ),
              }));
              showToast(`Submitted ${drafts.length} business listings`);
            }}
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
              showToast('Updated location sharing consent');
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
                scopeDescription: 'Move this business listing batch to Recently deleted?',
                confirmLabel: 'Move to Trash',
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
                              reason: 'Deleted lead batch',
                              snapshot: batch,
                            },
                            ...prev.trash,
                          ]
                        : prev.trash,
                    };
                  });
                  showToast('Batch moved to Trash');
                },
              });
            }}
            onUpdateBranches={(branches: OfficeBranch[]) => {
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, branches },
              }));
              showToast('Office centres updated');
            }}
            onUpdateMinHours={(minFullDayHours: number) => {
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, minFullDayHours },
              }));
              showToast(`Min full-day hours set to ${minFullDayHours}h`);
            }}
            onUpdateTheme={(theme: ThemeMode) => {
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, theme },
              }));
            }}
            onResetPreviewData={() => {
              localStorage.removeItem(STORAGE_KEY);
              setState(createSeedState());
              showToast('Preview data reset to WB001–WB006');
            }}
            onOpenStaffProfile={(id) => {
              setSelectedStaffId(id);
              setActiveTab('staff');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (thumb reach) */}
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
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Payment Modal */}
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

      {/* Staff Add / Edit Modal */}
      <StaffFormModal
        open={staffModalOpen}
        mode={staffModalMode}
        nextStaffNumber={state.nextStaffNumber}
        editingStaff={editingStaff}
        onSave={handleSaveStaff}
        onClose={() => setStaffModalOpen(false)}
      />

      {/* Owner Deletion Password Guard */}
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
            const lockedUntil =
              attempts >= 5 ? new Date(Date.now() + 60 * 1000).toISOString() : undefined;
            return {
              ...prev,
              settings: {
                ...prev.settings,
                failedPasswordAttempts: attempts,
                passwordLockedUntilUtc: lockedUntil,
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
