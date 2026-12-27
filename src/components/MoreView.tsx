import React, { useMemo, useState } from 'react';
import {
  Database,
  UserMinus,
  Trash2,
  Settings,
  ArrowLeft,
  Copy,
  Download,
  RotateCcw,
  FileSpreadsheet,
  CreditCard,
  Shield,
  Crown,
  Search,
  Moon,
  Sun,
  X,
  Bell,
  Upload,
  Plus,
} from 'lucide-react';
import {
  AppState,
  LeadershipMember,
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
}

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
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editorInfoId, setEditorInfoId] = useState<string | null>(null);
  const [resignIdInput, setResignIdInput] = useState('');
  const [branchDrafts, setBranchDrafts] = useState<OfficeBranch[]>(state.settings.branches);
  const [minHoursDraft, setMinHoursDraft] = useState(String(state.settings.minFullDayHours));
  const [founderDraft, setFounderDraft] = useState(state.settings.founderName);

  // Leadership form state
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

  if (section === 'menu') {
    const menuItems: {
      id: MoreSection;
      title: string;
      sub: string;
      icon: React.ReactNode;
      badge?: string;
    }[] = [
      {
        id: 'messages',
        title: 'Staff Messages & Alerts',
        sub: 'Absence reasons, personal issues & confidential reports',
        icon: <Bell size={18} color="var(--danger)" />,
        badge: unreadMessages > 0 ? `${unreadMessages} new` : undefined,
      },
      {
        id: 'editor-data',
        title: 'Non-IT Editor Data',
        sub: 'Google business listings, Search / Info & safe CSV export',
        icon: <Database size={18} color="var(--accent-text)" />,
        badge: `${liveListings.length}`,
      },
      {
        id: 'salary-slips',
        title: 'Salary Slips & UPI',
        sub: 'Monthly payslips PDF, Advance/Loan & Day Starts cycle reset',
        icon: <CreditCard size={18} color="var(--info)" />,
      },
      {
        id: 'owner',
        title: 'Owner Details & Leadership',
        sub: 'Founder, CEO, Branch 1 & 2 Managers, GST & company email',
        icon: <Crown size={18} color="var(--gold)" />,
      },
      {
        id: 'resign',
        title: 'Resign Staff',
        sub: 'Move staff out by ID, keep revenue & allow Restore anytime',
        icon: <UserMinus size={18} color="var(--danger)" />,
      },
      {
        id: 'trash',
        title: 'Recently Deleted (Recycle Bin)',
        sub: 'Restore or permanently purge with owner password',
        icon: <Trash2 size={18} color="var(--warn)" />,
        badge: state.trash.length ? `${state.trash.length}` : undefined,
      },
      {
        id: 'audit',
        title: 'Audit Log',
        sub: 'Important changes without private documents or secrets',
        icon: <Shield size={18} color="var(--accent-text)" />,
      },
      {
        id: 'settings',
        title: 'Settings',
        sub: 'Ongole Branch 1 & 2 radius, min hours & theme',
        icon: <Settings size={18} color="var(--text-muted)" />,
      },
    ];

    return (
      <div className="stack">
        <div className="card row-between">
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Theme Mode</div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              {state.settings.theme === 'wb-light'
                ? 'World Building (Light Green & White)'
                : 'CRED Dark Luxury (Matte Black & Gold)'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onUpdateTheme(state.settings.theme === 'wb-light' ? 'cred-dark' : 'wb-light')
            }
          >
            {state.settings.theme === 'wb-light' ? <Moon size={14} /> : <Sun size={14} />}
            Switch
          </button>
        </div>

        <div className="stack-sm">
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="staff-row"
              style={{ width: '100%', textAlign: 'left', border: '1px solid var(--border)' }}
              onClick={() => onChangeSection(item.id)}
            >
              <div className="row" style={{ gap: 12 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: 'var(--surface-alt)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>{item.sub}</div>
                </div>
              </div>
              {item.badge ? <span className="badge badge-danger">{item.badge}</span> : null}
            </button>
          ))}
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

  // Staff Messages & Alerts
  if (section === 'messages') {
    return (
      <div className="stack">
        <BackHeader title="Staff Messages & Alerts" />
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
                      borderColor: m.readByOwner ? 'var(--border)' : 'var(--danger)',
                    }}
                  >
                    <div className="row-between">
                      <div>
                        <span className="badge badge-danger">{m.category}</span>{' '}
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

  // Non-IT Editor Data with per-editor Search / Information button
  if (section === 'editor-data') {
    const batches = state.leadBatches.filter((b) => !b.deletedAt);
    const editors = state.staff.filter((s) => s.active && s.role === 'Video Editor');
    const infoEditor = editorInfoId ? state.staff.find((s) => s.id === editorInfoId) : null;

    return (
      <div className="stack">
        <BackHeader title="Non-IT Editor Data" />

        {/* Editor Search / Information cards */}
        <div className="stack-sm">
          {editors.map((ed) => {
            const leads = liveListings.filter((l) => l.editorStaffId === ed.id);
            const distinctPhones = new Set(
              leads.map((r) => normalizeIndianPhone(r.phone)).filter(Boolean)
            ).size;
            const videos = state.editorWork
              .filter((w) => !w.deletedAt && w.staffId === ed.id)
              .reduce((a, w) => a + w.quantity, 0);
            return (
              <div key={ed.id} className="staff-row">
                <div className="staff-row-main">
                  <img src={ed.portraitUrl} alt={ed.fullName} className="avatar avatar-sm" />
                  <div>
                    <div className="staff-name">
                      {ed.fullName} <span className="badge badge-neutral">{ed.id}</span>
                    </div>
                    <div className="staff-meta">
                      <span>{leads.length} leads</span>
                      <span>· {distinctPhones} distinct phones</span>
                      <span>· {videos} videos</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => setEditorInfoId(ed.id)}
                >
                  <Search size={12} /> Search / Information
                </button>
              </div>
            );
          })}
        </div>

        <div className="card row-wrap" style={{ gap: 6 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 190 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text-subtle)' }} />
            <input
              className="input telugu"
              style={{ paddingLeft: 32 }}
              placeholder="Search city (e.g. Vijayawada), phone, category, business…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-soft btn-sm"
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
                    {formatDateDisplay(b.date)} · {editor?.fullName || b.editorStaffId} ({b.editorStaffId})
                  </strong>
                  <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                    {rows.length} businesses shown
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
                    {infoEditor.fullName} ({infoEditor.id}) — Editor Summary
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
                    <div className="kpi-label">Video Count</div>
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

  // Salary Slips & UPI
  if (section === 'salary-slips') {
    const active = state.staff.filter((s) => s.active);
    return (
      <div className="stack">
        <BackHeader title="Salary Slips & UPI" />
        <div className="notice">
          Open any staff member and click <strong>Salary Slip</strong> to enter salary, incentives,
          and Advance/Loan manually before downloading the official PDF.
        </div>
        <div className="stack-sm">
          {active.map((s) => (
            <div
              key={s.id}
              className="staff-row"
              style={{ cursor: 'pointer' }}
              onClick={() => onOpenStaffProfile(s.id)}
            >
              <div className="staff-row-main">
                <img src={s.portraitUrl} alt={s.fullName} className="avatar avatar-sm" />
                <div>
                  <div className="staff-name">
                    {s.fullName} <span className="badge badge-neutral">{s.id}</span>
                  </div>
                  <div className="staff-meta">
                    <span>UPI: {s.upiId || 'Not set'}</span>
                    <span>· {s.bankName || 'No bank'}</span>
                    {s.salaryCycleStartDate && (
                      <span className="badge badge-warn">
                        Day Starts {formatDateDisplay(s.salaryCycleStartDate)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span className="badge badge-green">
                <FileSpreadsheet size={11} /> Slip
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Owner Details & Leadership Team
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
        <BackHeader title="Owner Details & Leadership" />

        <div className="card stack-sm" style={{ background: '#1E1038', color: '#FFFFFF' }}>
          <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 44, alignSelf: 'flex-start' }} />
          <div style={{ fontSize: 12, opacity: 0.9 }}>
            <div><strong>GST Number:</strong> {state.settings.gstNumber}</div>
            <div><strong>Official Email:</strong> {state.settings.companyEmail}</div>
            <div><strong>Address:</strong> {state.settings.registeredAddress}</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input
              className="input"
              style={{ background: '#FFFFFF', color: '#111827', maxWidth: 260 }}
              value={founderDraft}
              onChange={(e) => setFounderDraft(e.target.value)}
              placeholder="Founder Name"
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onUpdateFounderName(founderDraft.trim() || state.settings.founderName)}
            >
              Save Founder Name
            </button>
          </div>
        </div>

        <div className="stack-sm">
          <strong style={{ fontSize: 14 }}>Official Leadership Team (Visible on all staff links)</strong>
          {state.leadership.map((ld) => (
            <div key={ld.id} className="staff-row">
              <div className="staff-row-main">
                <img src={ld.photoUrl} alt={ld.name} className="avatar" />
                <div>
                  <div className="staff-name">
                    {ld.name}{' '}
                    {ld.linkedStaffId && <span className="badge badge-neutral">{ld.linkedStaffId}</span>}
                  </div>
                  <div className="staff-meta">
                    <span className="badge badge-gold">{ld.roleTitle}</span>
                    {ld.phone && <span>{ld.phone}</span>}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger-soft btn-xs"
                onClick={() => onRemoveLeadership(ld.id)}
              >
                <Trash2 size={12} />
              </button>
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
              placeholder="Optional Staff ID (e.g. WB001 auto-loads photo)"
              value={leadStaffId}
              onChange={(e) => setLeadStaffId(e.target.value.toUpperCase())}
            />
            <input
              className="input"
              placeholder="Name"
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
            />
            <input
              className="input"
              placeholder="Phone"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
            />
            <input
              className="input"
              placeholder="Email"
              value={leadEmail}
              onChange={(e) => setLeadEmail(e.target.value)}
            />
            <label className="btn btn-secondary btn-sm">
              <Upload size={14} /> {leadPhoto ? 'Photo Ready' : 'Upload / Camera Photo'}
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
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: 'fit-content' }}
            onClick={handleAddLead}
          >
            <Plus size={14} /> Add Leader
          </button>
        </div>
      </div>
    );
  }

  // Resign staff
  if (section === 'resign') {
    const matched = state.staff.find(
      (s) => s.active && s.id.toUpperCase() === resignIdInput.trim().toUpperCase()
    );
    return (
      <div className="stack">
        <BackHeader title="Resign Staff" />
        <div className="card stack-sm">
          <div className="notice notice-danger">
            Enter exact <strong>WBxxx</strong> staff ID. Resigned staff are removed from active lists
            and moved to Recently Deleted where you can <strong>Restore</strong> them anytime.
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

  // Recycle Bin
  if (section === 'trash') {
    return (
      <div className="stack">
        <BackHeader title="Recently Deleted (Recycle Bin)" />
        {state.trash.length === 0 ? (
          <div className="notice">Recycle Bin is empty.</div>
        ) : (
          <div className="stack-sm">
            {state.trash.map((tr) => (
              <div key={tr.id} className="card row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>
                    <span className="badge badge-neutral">{tr.entityType}</span> {tr.label}
                  </strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Deleted {formatDateTimeIST(tr.deletedAt)}
                    {tr.impactPaise ? ` · Impact: ${formatINR(tr.impactPaise)}` : ''}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-soft btn-xs"
                    onClick={() => onRestoreTrash(tr.id)}
                  >
                    <RotateCcw size={12} /> Restore
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => onRequestPurgeTrash(tr.id)}
                  >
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

  // Audit Log
  if (section === 'audit') {
    return (
      <div className="stack">
        <BackHeader title="Audit Log" />
        <div className="stack-sm">
          {state.auditLog
            .slice()
            .reverse()
            .map((a) => (
              <div key={a.id} className="card card-tight">
                <div className="row-between">
                  <span className="badge badge-neutral">{a.action}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                    {formatDateTimeIST(a.timestampUtc)}
                  </span>
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>{a.summary}</div>
              </div>
            ))}
        </div>
      </div>
    );
  }

  // Settings
  return (
    <div className="stack">
      <BackHeader title="Settings" />
      <div className="card stack-sm">
        <strong>Theme</strong>
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${state.settings.theme === 'wb-light' ? 'active' : ''}`}
            onClick={() => onUpdateTheme('wb-light')}
          >
            World Building (Light Green)
          </button>
          <button
            type="button"
            className={`seg-btn ${state.settings.theme === 'cred-dark' ? 'active' : ''}`}
            onClick={() => onUpdateTheme('cred-dark')}
          >
            CRED Dark Luxury
          </button>
        </div>
      </div>

      <div className="card stack-sm">
        <strong>Office Branches &amp; Geofence Radius (metres)</strong>
        {branchDrafts.map((b, idx) => (
          <div key={b.id} className="surface-alt form-grid form-grid-3">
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
          </div>
        ))}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ width: 'fit-content' }}
          onClick={() => onUpdateBranches(branchDrafts)}
        >
          Save Branch Settings
        </button>
      </div>

      <div className="card stack-sm">
        <strong>Minimum Hours for Full Day</strong>
        <div className="row">
          <input
            type="number"
            min={0}
            max={16}
            className="input tabular"
            style={{ maxWidth: 120 }}
            value={minHoursDraft}
            onChange={(e) => setMinHoursDraft(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onUpdateMinHours(Math.max(0, Number(minHoursDraft) || 0))}
          >
            Update
          </button>
        </div>
      </div>

      <div className="card row-between">
        <div>
          <strong>Reset Preview Dataset</strong>
          <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
            Reload fictional WB001–WB006 preview state.
          </div>
        </div>
        <button type="button" className="btn btn-danger-soft btn-sm" onClick={onResetPreviewData}>
          Reset Data
        </button>
      </div>
    </div>
  );
};
