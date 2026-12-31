import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  UserMinus,
  Trash2,
  Settings,
  ArrowLeft,
  Copy,
  Download,
  RotateCcw,
  CreditCard,
  Shield,
  Crown,
  Search,
  X,
  Bell,
  Upload,
  Plus,
  ChevronRight,
  User,
  Lock,
  Moon,
  Globe,
  Ruler,
  HardDrive,
  HelpCircle,
  LogOut,
  MapPin,
  Video,
  Fingerprint,
} from 'lucide-react';
import {
  isBiometricAvailable,
  registerBiometric,
  saveBiometricPref,
} from '../lib/biometric';
import { CctvMonitorView } from './CctvMonitorView';
import { OperationsHubView } from './OperationsHubView';
import { isAdminFounderPhone } from './OtpLoginScreen';
import {
  AppState,
  LeadershipMember,
  LeaveRequest,
  MoreSection,
  OfficeBranch,
  ThemeMode,
} from '../types';
import {
  csvSafeCell,
  formatDateDisplay,
  formatDateTimeIST,
  formatINR,
  generateId,
  normalizeIndianPhone,
} from '../utils/format';

interface MoreViewProps {
  state: AppState;
  section: MoreSection;
  onChangeSection: (section: MoreSection) => void;
  onCopyText: (text: string, label: string) => void;
  onRequestResignStaff: (staffId: string) => void;
  onRestoreTrash: (trashId: string) => void;
  onRequestPurgeTrash: (trashId: string) => void;
  onRequestDeleteBatch: (batchId: string) => void;
  onUpdateBranches: (branches: OfficeBranch[]) => void;
  onUpdateMinHours: (hours: number) => void;
  onUpdateTheme: (theme: ThemeMode) => void;
  onUpdateFounderName: (name: string) => void;
  onAddLeadership: (member: LeadershipMember) => void;
  onRemoveLeadership: (id: string) => void;
  onMarkMessageRead: (id: string) => void;
  onResetPreviewData: () => void;
  onOpenStaffProfile: (staffId: string) => void;
  onOpenLiveGps?: () => void;
  onInstallApp?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
  loggedInPhone?: string | null;
  biometricEnabled?: boolean;
  biometricCredentialId?: string | null;
  onChangeBiometric?: (enabled: boolean, credentialId: string | null) => void;
  selectedDate?: string;
  onAddAdvance?: (staffId: string, date: string, amountPaise: number, note: string) => void;
  onSubmitLeave?: (staffId: string, date: string, type: LeaveRequest['type'], reason: string) => void;
  onReviewLeave?: (req: LeaveRequest, status: 'Approved' | 'Rejected') => void;
  onToast?: (msg: string) => void;
}

const ToggleSwitch: React.FC<{ on: boolean; onToggle: () => void; label: string }> = ({
  on,
  onToggle,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    className={`toggle-switch ${on ? 'on' : ''}`}
    onClick={onToggle}
  >
    <span className="toggle-thumb" />
  </button>
);

export const MoreView: React.FC<MoreViewProps> = ({
  state,
  section,
  onChangeSection,
  onCopyText,
  onRequestResignStaff,
  onRestoreTrash,
  onRequestPurgeTrash,
  onRequestDeleteBatch,
  onUpdateBranches,
  onUpdateMinHours,
  onUpdateTheme,
  onUpdateFounderName,
  onAddLeadership,
  onRemoveLeadership,
  onMarkMessageRead,
  onResetPreviewData,
  onOpenStaffProfile,
  onOpenLiveGps,
  onInstallApp,
  onSignOut,
  signingOut,
  loggedInPhone,
  biometricEnabled = false,
  biometricCredentialId = null,
  onChangeBiometric,
  selectedDate = '2027-01-02',
  onAddAdvance,
  onSubmitLeave,
  onReviewLeave,
  onToast,
}) => {
  const [bioAvailable, setBioAvailable] = useState<boolean>(true);
  const [bioBusy, setBioBusy] = useState<boolean>(false);
  const [bioStatus, setBioStatus] = useState<string>('');

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable);
  }, []);

  const handleToggleBiometric = async () => {
    if (!bioAvailable || bioBusy) return;
    setBioStatus('');
    if (biometricEnabled) {
      try {
        await saveBiometricPref(loggedInPhone, {
          biometricEnabled: false,
          credentialId: biometricCredentialId,
        });
        onChangeBiometric?.(false, biometricCredentialId);
        setBioStatus('Biometric Unlock disabled.');
      } catch (err) {
        setBioStatus(err instanceof Error ? err.message : 'Failed to disable biometric.');
      }
      return;
    }
    setBioBusy(true);
    try {
      const credId = await registerBiometric(loggedInPhone || 'world-building-owner');
      await saveBiometricPref(loggedInPhone, {
        biometricEnabled: true,
        credentialId: credId,
      });
      onChangeBiometric?.(true, credId);
      setBioStatus('Fingerprint / Face Unlock registered and enabled.');
    } catch (err) {
      setBioStatus(
        err instanceof Error ? err.message : 'Could not enable biometric unlock.'
      );
    } finally {
      setBioBusy(false);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [editorInfoId, setEditorInfoId] = useState<string | null>(null);
  const [resignIdInput, setResignIdInput] = useState('');
  const [branchDrafts, setBranchDrafts] = useState<OfficeBranch[]>(state.settings.branches);
  const [minHoursDraft, setMinHoursDraft] = useState(String(state.settings.minFullDayHours));
  const [founderDraft, setFounderDraft] = useState(state.settings.founderName);
  const [notificationsOn, setNotificationsOn] = useState(true);

  const [leadRole, setLeadRole] = useState<LeadershipMember['roleTitle']>('CEO (Both Branches)');
  const [leadName, setLeadName] = useState('');
  const [leadStaffId, setLeadStaffId] = useState('');
  const [leadPhoto, setLeadPhoto] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');

  const liveListings = useMemo(
    () => state.businessListings.filter((l) => !l.deletedAt),
    [state.businessListings]
  );

  const unreadMessages = state.messages.filter((m) => !m.readByOwner).length;

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return liveListings;
    return liveListings.filter(
      (l) =>
        l.city.toLowerCase().includes(q) ||
        l.businessName.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.phone.includes(q) ||
        l.whatsapp.includes(q)
    );
  }, [liveListings, searchQuery]);

  const formatListingRowText = (l: (typeof liveListings)[number]) =>
    [l.businessName, l.category, l.address, l.city, l.phone, l.whatsapp, l.website, l.email]
      .filter(Boolean)
      .join(' | ');

  const exportCsvSafe = () => {
    const headers = [
      'Date', 'EditorID', 'Category', 'BusinessName', 'Address',
      'City', 'Website', 'Phone', 'WhatsApp', 'Email',
    ];
    const lines = [
      headers.map(csvSafeCell).join(','),
      ...filteredListings.map((l) =>
        [
          l.date, l.editorStaffId, l.category, l.businessName, l.address,
          l.city, l.website, l.phone, l.whatsapp, l.email,
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `world-building-editor-data.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Clean Grouped More Menu (5 UI Rules)
  const handleDownloadApk = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const apkUrl = '/worldbuilding-latest.apk?v=latest';
    try {
      const res = await fetch(apkUrl, { method: 'HEAD', cache: 'no-store' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || contentType.includes('text/html')) {
        onToast?.(
          'APK file not uploaded yet at public/worldbuilding-latest.apk. Add the compiled .apk binary and redeploy.'
        );
        return;
      }
      const a = document.createElement('a');
      a.href = apkUrl;
      a.download = 'WorldBuilding-Mod.apk';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onToast?.('Downloading WorldBuilding-Mod.apk…');
    } catch {
      onToast?.('Could not reach APK file. Please try again later.');
    }
  };

  if (section === 'menu') {
    return (
      <div className="stack">
        <div className="section-label">OPERATIONS</div>
        <div className="list-group">
          {onOpenLiveGps && (
            <button type="button" className="list-row" onClick={onOpenLiveGps}>
              <span className="list-row-left">
                <MapPin size={20} strokeWidth={1.75} />
                <span>Live GPS &amp; Branch Radar</span>
              </span>
              <span className="list-row-right">
                <span>{state.settings.branches.length} branches</span>
                <ChevronRight size={18} />
              </span>
            </button>
          )}
          <button type="button" className="list-row" onClick={() => onChangeSection('operations')}>
            <span className="list-row-left">
              <CreditCard size={20} strokeWidth={1.75} />
              <span>Payroll, Targets &amp; Leaves</span>
            </span>
            <span className="list-row-right">
              <span>PDF &amp; CSV</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('cctv')}>
            <span className="list-row-left">
              <Video size={20} strokeWidth={1.75} />
              <span>Smart CCTV Monitor</span>
            </span>
            <span className="list-row-right">
              <span>2 branches</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('messages')}>
            <span className="list-row-left">
              <Bell size={20} strokeWidth={1.75} />
              <span>Staff Messages &amp; Alerts</span>
            </span>
            <span className="list-row-right">
              <span>{unreadMessages > 0 ? `${unreadMessages} unread` : `${state.messages.length}`}</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('editor-data')}>
            <span className="list-row-left">
              <Database size={20} strokeWidth={1.75} />
              <span>Non-IT Editor Data</span>
            </span>
            <span className="list-row-right">
              <span>{liveListings.length} leads</span>
              <ChevronRight size={18} />
            </span>
          </button>
        </div>

        <div className="section-label">PAYROLL &amp; COMPANY</div>
        <div className="list-group">
          <button type="button" className="list-row" onClick={() => onChangeSection('salary-slips')}>
            <span className="list-row-left">
              <CreditCard size={20} strokeWidth={1.75} />
              <span>Salary Slips &amp; UPI</span>
            </span>
            <span className="list-row-right">
              <span>{state.staff.filter((s) => s.active).length} staff</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('owner')}>
            <span className="list-row-left">
              <Crown size={20} strokeWidth={1.75} />
              <span>Owner Details &amp; Leadership</span>
            </span>
            <span className="list-row-right">
              <span>{state.leadership.length} roles</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('audit')}>
            <span className="list-row-left">
              <Shield size={20} strokeWidth={1.75} />
              <span>Audit Log</span>
            </span>
            <span className="list-row-right">
              <span>{state.auditLog.length}</span>
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row" onClick={() => onChangeSection('settings')}>
            <span className="list-row-left">
              <Settings size={20} strokeWidth={1.75} />
              <span>Settings</span>
            </span>
            <span className="list-row-right">
              <ChevronRight size={18} />
            </span>
          </button>
          <a
            href="/worldbuilding-latest.apk?v=latest"
            download="WorldBuilding-Mod.apk"
            onClick={handleDownloadApk}
            className="list-row"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <span className="list-row-left">
              <Download size={20} strokeWidth={1.75} />
              <span>Mod APK App System</span>
            </span>
            <span className="list-row-right">
              <ChevronRight size={18} />
            </span>
          </a>
        </div>

        <div className="section-label danger" style={{ marginTop: 8 }}>DANGER ZONE</div>
        <div className="list-group">
          <button type="button" className="list-row list-row-danger" onClick={() => onChangeSection('resign')}>
            <span className="list-row-left">
              <UserMinus size={20} strokeWidth={1.75} />
              <span>Resign Staff</span>
            </span>
            <span className="list-row-right">
              <ChevronRight size={18} />
            </span>
          </button>
          <button type="button" className="list-row list-row-danger" onClick={() => onChangeSection('trash')}>
            <span className="list-row-left">
              <Trash2 size={20} strokeWidth={1.75} />
              <span>Recently Deleted</span>
            </span>
            <span className="list-row-right">
              <span>{state.trash.length}</span>
              <ChevronRight size={18} />
            </span>
          </button>
        </div>

        <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-subtle)', paddingTop: 4 }}>
          Version 4.2.1
        </div>
      </div>
    );
  }

  const BackHeader = ({ title }: { title: string }) => (
    <div className="row-between">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChangeSection('menu')}>
        <ArrowLeft size={14} /> More
      </button>
      <strong style={{ fontSize: 15 }}>{title}</strong>
    </div>
  );

  if (section === 'operations') {
    return (
      <OperationsHubView
        state={state}
        selectedDate={selectedDate}
        isAdminFounder={isAdminFounderPhone(loggedInPhone)}
        onBack={() => onChangeSection('menu')}
        onAddAdvance={onAddAdvance || (() => {})}
        onSubmitLeave={onSubmitLeave || (() => {})}
        onReviewLeave={onReviewLeave || (() => {})}
        onToast={onToast || (() => {})}
      />
    );
  }

  if (section === 'cctv') {
    return (
      <CctvMonitorView
        state={state}
        onBack={() => onChangeSection('menu')}
        onToast={(msg) => onCopyText('', msg)}
      />
    );
  }

  if (section === 'messages') {
    return (
      <div className="stack">
        <BackHeader title="Staff Messages" />
        {state.messages.length === 0 ? (
          <div className="notice">No messages from staff yet.</div>
        ) : (
          <div className="stack-sm">
            {state.messages
              .slice()
              .reverse()
              .map((m) => {
                const sender = state.staff.find((s) => s.id === m.staffId);
                return (
                  <div
                    key={m.id}
                    className="card stack-sm"
                    style={{
                      borderColor: m.readByOwner ? 'var(--border)' : 'var(--accent)',
                    }}
                  >
                    <div className="row-between">
                      <div>
                        <span className="badge badge-neutral">{m.category}</span>{' '}
                        <strong>
                          {sender?.fullName || m.staffId} ({m.staffId})
                        </strong>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                        {formatDateTimeIST(m.createdAtUtc)}
                      </span>
                    </div>
                    <div className="telugu" style={{ fontSize: 13 }}>{m.text}</div>
                    {!m.readByOwner && (
                      <button
                        type="button"
                        className="btn btn-soft btn-xs"
                        style={{ width: 'fit-content' }}
                        onClick={() => onMarkMessageRead(m.id)}
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </div>
    );
  }

  if (section === 'editor-data') {
    const batches = state.leadBatches.filter((b) => !b.deletedAt);
    const editors = state.staff.filter((s) => s.active && s.role === 'Video Editor');
    const infoEditor = editorInfoId ? state.staff.find((s) => s.id === editorInfoId) : null;

    return (
      <div className="stack">
        <BackHeader title="Non-IT Editor Data" />

        <div className="section-label">EDITORS</div>
        <div className="list-group">
          {editors.map((ed) => {
            const leads = liveListings.filter((l) => l.editorStaffId === ed.id);
            const distinctPhones = new Set(
              leads.map((r) => normalizeIndianPhone(r.phone)).filter(Boolean)
            ).size;
            const videos = state.editorWork
              .filter((w) => !w.deletedAt && w.staffId === ed.id)
              .reduce((a, w) => a + w.quantity, 0);
            return (
              <button
                key={ed.id}
                type="button"
                className="list-row"
                onClick={() => setEditorInfoId(ed.id)}
              >
                <span className="list-row-left">
                  <img src={ed.portraitUrl} alt={ed.fullName} className="avatar avatar-sm" />
                  <span>{ed.fullName} ({ed.id})</span>
                </span>
                <span className="list-row-right">
                  <span>{leads.length} leads · {distinctPhones} phones · {videos} videos</span>
                  <ChevronRight size={18} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="card row-wrap" style={{ gap: 8 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 190 }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--icon)' }} />
            <input
              className="input telugu"
              style={{ paddingLeft: 34 }}
              placeholder="Search city (e.g. Vijayawada), phone, category, business…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onCopyText(filteredListings.map(formatListingRowText).join('\n'), 'Filtered listings')
            }
          >
            <Copy size={13} /> Copy all
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={exportCsvSafe}>
            <Download size={13} /> CSV
          </button>
        </div>

        {batches.map((b) => {
          const editor = state.staff.find((s) => s.id === b.editorStaffId);
          const rows = filteredListings.filter((l) => l.batchId === b.id);
          return (
            <div key={b.id} className="card stack-sm">
              <div className="row-between">
                <div>
                  <strong>
                    {formatDateDisplay(b.date)} · {editor?.fullName || b.editorStaffId}
                  </strong>
                  <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                    {rows.length} businesses
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-xs"
                  onClick={() => onRequestDeleteBatch(b.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Business</th>
                      <th>City</th>
                      <th>Phone</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => (
                      <tr key={l.id}>
                        <td className="telugu">
                          <strong>{l.businessName}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{l.address}</div>
                        </td>
                        <td>{l.city}</td>
                        <td className="tabular">{l.phone}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => onCopyText(formatListingRowText(l), l.businessName)}
                          >
                            Copy
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {infoEditor && (() => {
          const leads = liveListings.filter((l) => l.editorStaffId === infoEditor.id);
          const distinctPhones = new Set(
            leads.map((r) => normalizeIndianPhone(r.phone)).filter(Boolean)
          ).size;
          const videos = state.editorWork
            .filter((w) => !w.deletedAt && w.staffId === infoEditor.id)
            .reduce((a, w) => a + w.quantity, 0);
          return (
            <div className="modal-backdrop" role="dialog" aria-modal="true">
              <div className="modal-sheet stack-sm">
                <div className="row-between">
                  <h3 style={{ margin: 0, fontSize: 16 }}>
                    {infoEditor.fullName} ({infoEditor.id}) — Summary
                  </h3>
                  <button className="btn btn-secondary btn-xs" onClick={() => setEditorInfoId(null)}>
                    <X size={14} />
                  </button>
                </div>
                <div className="kpi-grid">
                  <div className="kpi-card">
                    <div className="kpi-label">Leads Pasted</div>
                    <div className="kpi-value tabular">{leads.length}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Distinct Phones</div>
                    <div className="kpi-value tabular">{distinctPhones}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Videos</div>
                    <div className="kpi-value tabular">{videos}</div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  if (section === 'salary-slips') {
    const active = state.staff.filter((s) => s.active);
    return (
      <div className="stack">
        <BackHeader title="Salary Slips & UPI" />
        <div className="section-label">EMPLOYEES</div>
        <div className="list-group">
          {active.map((s) => (
            <button
              key={s.id}
              type="button"
              className="list-row"
              onClick={() => onOpenStaffProfile(s.id)}
            >
              <span className="list-row-left">
                <img src={s.portraitUrl} alt={s.fullName} className="avatar avatar-sm" />
                <span>{s.fullName} ({s.id})</span>
              </span>
              <span className="list-row-right">
                <span>{s.upiId || s.bankName || 'Open slip'}</span>
                <ChevronRight size={18} />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'owner') {
    const handleAddLead = () => {
      const linked = leadStaffId.trim()
        ? state.staff.find((s) => s.id.toUpperCase() === leadStaffId.trim().toUpperCase())
        : undefined;
      onAddLeadership({
        id: generateId('lead'),
        roleTitle: leadRole,
        name: leadName.trim() || linked?.fullName || leadRole,
        linkedStaffId: linked?.id,
        photoUrl: leadPhoto || linked?.portraitUrl || '/wb-logo.svg',
        phone: leadPhone.trim() || linked?.phone || '',
        email: leadEmail.trim() || linked?.workEmail || state.settings.companyEmail,
      });
      setLeadName('');
      setLeadStaffId('');
      setLeadPhoto('');
      setLeadPhone('');
      setLeadEmail('');
    };

    return (
      <div className="stack">
        <BackHeader title="Owner Details" />

        <div className="card stack-sm">
          <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 40, alignSelf: 'flex-start' }} />
          <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            <div><strong>GST Number:</strong> {state.settings.gstNumber}</div>
            <div><strong>Email:</strong> {state.settings.companyEmail}</div>
            <div><strong>Address:</strong> {state.settings.registeredAddress}</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input
              className="input"
              style={{ maxWidth: 260 }}
              value={founderDraft}
              onChange={(e) => setFounderDraft(e.target.value)}
              placeholder="Founder Name"
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onUpdateFounderName(founderDraft.trim() || state.settings.founderName)}
            >
              Save
            </button>
          </div>
        </div>

        <div className="section-label">LEADERSHIP TEAM</div>
        <div className="list-group">
          {state.leadership.map((ld) => (
            <div key={ld.id} className="list-row">
              <span className="list-row-left">
                <img src={ld.photoUrl} alt={ld.name} className="avatar avatar-sm" />
                <span>{ld.name}</span>
              </span>
              <span className="list-row-right">
                <span>{ld.roleTitle}</span>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-xs"
                  onClick={() => onRemoveLeadership(ld.id)}
                >
                  <Trash2 size={12} />
                </button>
              </span>
            </div>
          ))}
        </div>

        <div className="card stack-sm">
          <strong style={{ fontSize: 13 }}>Add Leadership Role</strong>
          <div className="form-grid form-grid-2">
            <select
              className="select"
              value={leadRole}
              onChange={(e) => setLeadRole(e.target.value as LeadershipMember['roleTitle'])}
            >
              <option value="CEO (Both Branches)">CEO (Both Branches)</option>
              <option value="Branch 1 Manager">Branch 1 Manager</option>
              <option value="Branch 2 Manager">Branch 2 Manager</option>
              <option value="Founder">Founder</option>
              <option value="Co-Founder">Co-Founder</option>
            </select>
            <input
              className="input"
              placeholder="Optional Staff ID (e.g. WB001)"
              value={leadStaffId}
              onChange={(e) => setLeadStaffId(e.target.value.toUpperCase())}
            />
            <input className="input" placeholder="Name" value={leadName} onChange={(e) => setLeadName(e.target.value)} />
            <input className="input" placeholder="Phone" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} />
            <input className="input" placeholder="Email" value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} />
            <label className="btn btn-secondary btn-sm">
              <Upload size={14} /> {leadPhoto ? 'Photo Ready' : 'Upload Photo'}
              <input
                type="file"
                accept="image/*"
                capture="user"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setLeadPhoto(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>
          <button type="button" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }} onClick={handleAddLead}>
            <Plus size={14} /> Add Leader
          </button>
        </div>
      </div>
    );
  }

  if (section === 'resign') {
    const matched = state.staff.find(
      (s) => s.active && s.id.toUpperCase() === resignIdInput.trim().toUpperCase()
    );
    return (
      <div className="stack">
        <BackHeader title="Resign Staff" />
        <div className="card stack-sm">
          <div className="notice notice-danger">
            Enter exact <strong>WBxxx</strong> staff ID. Resigned staff are moved to Recently Deleted
            and can be restored anytime.
          </div>
          <div className="field">
            <label>Exact Staff ID</label>
            <input
              className="input"
              placeholder="WB005"
              value={resignIdInput}
              onChange={(e) => setResignIdInput(e.target.value.toUpperCase())}
            />
          </div>
          {matched && (
            <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="row">
                <img src={matched.portraitUrl} alt={matched.fullName} className="avatar" />
                <div>
                  <strong>{matched.fullName} ({matched.id})</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {matched.department} · {matched.role}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onRequestResignStaff(matched.id);
                  setResignIdInput('');
                }}
              >
                Confirm Resignation
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'trash') {
    return (
      <div className="stack">
        <BackHeader title="Recently Deleted" />
        {state.trash.length === 0 ? (
          <div className="notice">Recycle Bin is empty.</div>
        ) : (
          <div className="list-group">
            {state.trash.map((tr) => (
              <div key={tr.id} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{tr.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {tr.entityType} · {formatDateTimeIST(tr.deletedAt)}
                    {tr.impactPaise ? ` · ${formatINR(tr.impactPaise)}` : ''}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-soft btn-xs" onClick={() => onRestoreTrash(tr.id)}>
                    <RotateCcw size={12} /> Restore
                  </button>
                  <button type="button" className="btn btn-danger-soft btn-xs" onClick={() => onRequestPurgeTrash(tr.id)}>
                    Purge
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'audit') {
    return (
      <div className="stack">
        <BackHeader title="Audit Log" />
        <div className="list-group">
          {state.auditLog
            .slice()
            .reverse()
            .map((a) => (
              <div key={a.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{a.summary}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.action}</div>
                </div>
                <span className="list-row-right" style={{ fontSize: 11 }}>
                  {formatDateTimeIST(a.timestampUtc)}
                </span>
              </div>
            ))}
        </div>
      </div>
    );
  }

  // Settings Screen (Clean & Calm System exact example structure!)
  const isDark = state.settings.theme !== 'wb-light';

  // Format +91XXXXXXXXXX as "+91 XXXXX XXXXX"
  const formattedPhone = (() => {
    if (!loggedInPhone) return '';
    const d = loggedInPhone.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) {
      return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
    }
    return loggedInPhone;
  })();

  return (
    <div className="stack">
      <BackHeader title="App Settings & Mod APK" />

      {/* App Settings & Mod APK Header Card with WB Logo & Logged-In User Info */}
      <div
        className="card row-between"
        style={{ flexWrap: 'wrap', gap: 12, alignItems: 'center' }}
      >
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <img
            src="/wb-logo.png?v=2"
            alt="WORLD BUILDING"
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '1px solid rgba(15, 23, 42, 0.14)',
              background: '#1C1C1C',
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>App Settings &amp; Mod APK</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {formattedPhone ? `Logged in as: ${formattedPhone}` : 'WORLD BUILDING · v4.2.1'}
            </div>
          </div>
        </div>
        {formattedPhone && (
          <span
            className="badge"
            style={{
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#047857',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              fontWeight: 700,
              fontSize: 11,
            }}
          >
            Authorized
          </span>
        )}
      </div>

      {/* Sign Out Action */}
      {onSignOut && (
        <>
          <div className="section-label">ACCOUNT</div>
          <div className="list-group">
            <button
              type="button"
              className="list-row list-row-danger"
              disabled={signingOut}
              style={{ opacity: signingOut ? 0.65 : 1, cursor: signingOut ? 'wait' : 'pointer' }}
              onClick={onSignOut}
            >
              <span className="list-row-left">
                <LogOut size={20} strokeWidth={1.75} />
                <span style={{ fontWeight: 700 }}>
                  {signingOut ? 'Signing out...' : 'Sign Out / Logout'}
                </span>
              </span>
              <span className="list-row-right">
                {!signingOut && <ChevronRight size={18} />}
              </span>
            </button>
          </div>
        </>
      )}

      <div className="section-label">ACCOUNT</div>
      <div className="list-group">
        <button type="button" className="list-row" onClick={() => onChangeSection('owner')}>
          <span className="list-row-left">
            <User size={20} strokeWidth={1.75} />
            <span>Profile</span>
          </span>
          <span className="list-row-right">
            <span>{state.settings.founderName}</span>
            <ChevronRight size={18} />
          </span>
        </button>
        <button type="button" className="list-row" onClick={() => onChangeSection('audit')}>
          <span className="list-row-left">
            <Lock size={20} strokeWidth={1.75} />
            <span>Password &amp; Security</span>
          </span>
          <span className="list-row-right">
            <ChevronRight size={18} />
          </span>
        </button>
        <div className="list-row">
          <span className="list-row-left">
            <Bell size={20} strokeWidth={1.75} />
            <span>Notifications</span>
          </span>
          <span className="list-row-right">
            <ToggleSwitch
              on={notificationsOn}
              onToggle={() => setNotificationsOn((v) => !v)}
              label="Toggle notifications"
            />
          </span>
        </div>
      </div>

      <div className="section-label">PREFERENCES</div>
      <div className="list-group">
        <div className="list-row">
          <span className="list-row-left">
            <Moon size={20} strokeWidth={1.75} />
            <span>Dark mode</span>
          </span>
          <span className="list-row-right">
            <ToggleSwitch
              on={isDark}
              onToggle={() => onUpdateTheme(isDark ? 'wb-light' : 'cred-dark')}
              label="Toggle dark mode"
            />
          </span>
        </div>
        <div className="list-row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <span className="list-row-left">
            <Fingerprint size={20} strokeWidth={1.75} />
            <span>Biometric Unlock (Fingerprint / Face)</span>
          </span>
          <span className="list-row-right" style={{ opacity: !bioAvailable || bioBusy ? 0.5 : 1 }}>
            <button
              type="button"
              role="switch"
              aria-checked={biometricEnabled}
              aria-label="Toggle Biometric Unlock"
              disabled={!bioAvailable || bioBusy}
              className={`toggle-switch ${biometricEnabled ? 'on' : ''}`}
              onClick={handleToggleBiometric}
            >
              <span className="toggle-thumb" />
            </button>
          </span>
          {!bioAvailable && (
            <div style={{ width: '100%', fontSize: 11, color: '#DC2626', marginTop: 2 }}>
              Biometric sensor not available on this device — use OTP login instead.
            </div>
          )}
          {bioAvailable && bioStatus && (
            <div style={{ width: '100%', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {bioStatus}
            </div>
          )}
        </div>
        <div className="list-row">
          <span className="list-row-left">
            <Globe size={20} strokeWidth={1.75} />
            <span>Language</span>
          </span>
          <span className="list-row-right">
            <span>English</span>
            <ChevronRight size={18} />
          </span>
        </div>
        <div className="list-row">
          <span className="list-row-left">
            <Ruler size={20} strokeWidth={1.75} />
            <span>Units</span>
          </span>
          <span className="list-row-right">
            <span>Metric</span>
            <ChevronRight size={18} />
          </span>
        </div>
        <div className="list-row">
          <span className="list-row-left">
            <HardDrive size={20} strokeWidth={1.75} />
            <span>Storage</span>
          </span>
          <span className="list-row-right">
            <span>2.4 GB</span>
            <ChevronRight size={18} />
          </span>
        </div>
      </div>

      <div className="section-label">BRANCHES</div>
      <div className="card stack-sm">
        {branchDrafts.map((b, idx) => (
          <div key={b.id} className="form-grid form-grid-3">
            <div className="field">
              <label>Branch Name</label>
              <input
                className="input"
                value={b.name}
                onChange={(e) => {
                  const next = [...branchDrafts];
                  next[idx] = { ...b, name: e.target.value };
                  setBranchDrafts(next);
                }}
              />
            </div>
            <div className="field">
              <label>Lat, Lng</label>
              <input
                className="input tabular"
                value={`${b.lat}, ${b.lng}`}
                onChange={(e) => {
                  const [la, lo] = e.target.value.split(',').map((v) => Number(v.trim()));
                  if (Number.isFinite(la) && Number.isFinite(lo)) {
                    const next = [...branchDrafts];
                    next[idx] = { ...b, lat: la, lng: lo };
                    setBranchDrafts(next);
                  }
                }}
              />
            </div>
            <div className="field">
              <label>Radius (m)</label>
              <input
                type="number"
                min={20}
                className="input tabular"
                value={b.radiusMeters}
                onChange={(e) => {
                  const next = [...branchDrafts];
                  next[idx] = { ...b, radiusMeters: Math.max(20, Number(e.target.value) || 100) };
                  setBranchDrafts(next);
                }}
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Official Shift Timing (e.g. 9:30 AM – 6:30 PM)</label>
              <input
                className="input"
                value={b.shiftLabel || (b.id === 'ongole-branch-2' ? '9:00 AM – 6:30 PM' : '9:30 AM – 6:30 PM')}
                onChange={(e) => {
                  const next = [...branchDrafts];
                  next[idx] = { ...b, shiftLabel: e.target.value };
                  setBranchDrafts(next);
                }}
              />
            </div>
          </div>
        ))}
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row">
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Min full-day hours</span>
            <input
              type="number"
              min={0}
              max={16}
              className="input tabular"
              style={{ width: 72, padding: '5px 8px', fontSize: 12 }}
              value={minHoursDraft}
              onChange={(e) => setMinHoursDraft(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onUpdateBranches(branchDrafts);
              onUpdateMinHours(Math.max(0, Number(minHoursDraft) || 0));
            }}
          >
            Save
          </button>
        </div>
      </div>

      <div className="section-label">SUPPORT</div>
      <div className="list-group">
        <button type="button" className="list-row" onClick={() => onChangeSection('messages')}>
          <span className="list-row-left">
            <HelpCircle size={20} strokeWidth={1.75} />
            <span>Help center</span>
          </span>
          <span className="list-row-right">
            <ChevronRight size={18} />
          </span>
        </button>
        <button type="button" className="list-row" onClick={onResetPreviewData}>
          <span className="list-row-left">
            <LogOut size={20} strokeWidth={1.75} />
            <span>Reset preview data</span>
          </span>
          <span className="list-row-right">
            <ChevronRight size={18} />
          </span>
        </button>
      </div>

      <div className="list-group" style={{ marginTop: 10 }}>
        <a
          href="/worldbuilding-latest.apk?v=latest"
          download="WorldBuilding-Mod.apk"
          onClick={handleDownloadApk}
          className="list-row"
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          <span className="list-row-left">
            <Download size={20} strokeWidth={1.75} />
            <span>Mod APK App System</span>
          </span>
          <span className="list-row-right">
            <ChevronRight size={18} />
          </span>
        </a>
      </div>

      <div className="section-label danger" style={{ marginTop: 10 }}>DANGER ZONE</div>
      <div className="list-group">
        <button type="button" className="list-row list-row-danger" onClick={() => onChangeSection('resign')}>
          <span className="list-row-left">
            <Trash2 size={20} strokeWidth={1.75} />
            <span>Delete account / Resign staff</span>
          </span>
          <span className="list-row-right">
            <ChevronRight size={18} />
          </span>
        </button>
      </div>

      <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-subtle)', paddingTop: 6 }}>
        Version 4.2.1
      </div>
    </div>
  );
};
