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
} from 'lucide-react';
import { AppState, MoreSection, OfficeBranch, ThemeMode } from '../types';
import {
  csvSafeCell,
  formatDateDisplay,
  formatDateTimeIST,
  formatINR,
  getMonthPrefix,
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
  onResetPreviewData,
  onOpenStaffProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [resignIdInput, setResignIdInput] = useState('');
  const [branchDrafts, setBranchDrafts] = useState<OfficeBranch[]>(state.settings.branches);
  const [minHoursDraft, setMinHoursDraft] = useState(String(state.settings.minFullDayHours));

  const liveListings = useMemo(
    () => state.businessListings.filter((l) => !l.deletedAt),
    [state.businessListings]
  );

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
    const headers = ['Date', 'EditorID', 'Category', 'BusinessName', 'Address', 'City', 'Website', 'Phone', 'WhatsApp', 'Email'];
    const lines = [
      headers.map(csvSafeCell).join(','),
      ...filteredListings.map((l) =>
        [l.date, l.editorStaffId, l.category, l.businessName, l.address, l.city, l.website, l.phone, l.whatsapp, l.email]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wall-building-editor-data.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (section === 'menu') {
    const menuItems: { id: MoreSection; title: string; sub: string; icon: React.ReactNode; badge?: string }[] = [
      {
        id: 'editor-data',
        title: 'Non-IT Editor data',
        sub: 'Google business listings, Vijayawada search & safe CSV export',
        icon: <Database size={18} color="var(--accent-text)" />,
        badge: `${liveListings.length}`,
      },
      {
        id: 'salary-slips',
        title: 'Salary Slips & UPI',
        sub: 'Monthly payslips PDF, staff UPI IDs & incentive preview',
        icon: <CreditCard size={18} color="var(--info)" />,
      },
      {
        id: 'resign',
        title: 'Resign staff',
        sub: 'Confirm exact WBxxx ID, revoke token & stop GPS access',
        icon: <UserMinus size={18} color="var(--danger)" />,
      },
      {
        id: 'trash',
        title: 'Recently deleted',
        sub: 'Restore or permanently purge with owner deletion password',
        icon: <Trash2 size={18} color="var(--warn)" />,
        badge: state.trash.length ? `${state.trash.length}` : undefined,
      },
      {
        id: 'audit',
        title: 'Audit log',
        sub: 'Important changes without private documents or secrets',
        icon: <Shield size={18} color="var(--accent-text)" />,
      },
      {
        id: 'owner',
        title: 'Owner details',
        sub: 'Company overview, executive contact & emergency desk',
        icon: <Crown size={18} color="var(--gold)" />,
      },
      {
        id: 'settings',
        title: 'Settings',
        sub: 'Ongole 1 & 2 radius, min hours, theme (Light / CRED Dark)',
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
                ? 'Wall Building (Deep Green & White)'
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
              {item.badge ? <span className="badge badge-green">{item.badge}</span> : null}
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

  // Non-IT Editor Data
  if (section === 'editor-data') {
    const batches = state.leadBatches.filter((b) => !b.deletedAt);
    return (
      <div className="stack">
        <BackHeader title="Non-IT Editor data" />

        <div className="card stack-sm">
          <div className="row-wrap" style={{ gap: 6 }}>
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
              className="btn btn-secondary btn-sm"
              onClick={() => setSearchDialogOpen(true)}
            >
              Results dialog ({filteredListings.length})
            </button>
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
          <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
            CSV export escapes leading formula characters (= + - @). Telugu text preserved intact.
          </div>
        </div>

        {/* Grouped by Batch (Date & Editor) */}
        {batches.length === 0 ? (
          <div className="notice">No editor batches submitted yet.</div>
        ) : (
          batches.map((b) => {
            const editor = state.staff.find((s) => s.id === b.editorStaffId);
            const rows = filteredListings.filter((l) => l.batchId === b.id);
            const distinctPhones = new Set(
              rows.map((r) => normalizeIndianPhone(r.phone)).filter(Boolean)
            ).size;
            return (
              <div key={b.id} className="card stack-sm">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>
                      {formatDateDisplay(b.date)} · {editor?.fullName || b.editorStaffId} ({b.editorStaffId})
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                      {rows.length} businesses · {distinctPhones} distinct phones
                    </div>
                  </div>
                  <div className="row" style={{ gap: 5 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() =>
                        onCopyText(rows.map(formatListingRowText).join('\n'), `${b.defaultCity || 'Batch'} results`)
                      }
                    >
                      <Copy size={12} /> Copy city/batch
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => onRequestDeleteBatch(b.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Business</th>
                        <th>City</th>
                        <th>Category</th>
                        <th>Phone / WA</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((l) => (
                        <tr key={l.id}>
                          <td className="telugu">
                            <div style={{ fontWeight: 700 }}>{l.businessName}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{l.address}</div>
                          </td>
                          <td>{l.city}</td>
                          <td>{l.category}</td>
                          <td className="tabular">
                            <div>{l.phone}</div>
                            {l.email && <div style={{ fontSize: 11 }}>{l.email}</div>}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => onCopyText(formatListingRowText(l), l.businessName)}
                            >
                              <Copy size={11} /> Copy
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}

        {searchDialogOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-sheet modal-sheet-lg stack-sm">
              <div className="row-between">
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  Search results: {searchQuery || 'All'} ({filteredListings.length})
                </h3>
                <button className="btn btn-secondary btn-xs" onClick={() => setSearchDialogOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              <div className="stack-sm">
                {filteredListings.map((l) => (
                  <div key={l.id} className="surface-alt row-between">
                    <div className="telugu">
                      <div style={{ fontWeight: 700 }}>{l.businessName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {l.city} · {l.category} · {l.phone}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => onCopyText(formatListingRowText(l), l.businessName)}
                    >
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Salary Slips & UPI
  if (section === 'salary-slips') {
    const active = state.staff.filter((s) => s.active);
    const monthPrefix = getMonthPrefix(formatDateDisplay(state.payments[0]?.date || '2026-12-01'));
    return (
      <div className="stack">
        <BackHeader title="Salary Slips & UPI" />
        <div className="notice">
          Tap any staff member to view and print their individual monthly Salary Slip (PDF).
          Salaries are strictly excluded from daily collections revenue.
        </div>
        <div className="stack-sm">
          {active.map((s) => (
            <div key={s.id} className="staff-row" style={{ cursor: 'pointer' }} onClick={() => onOpenStaffProfile(s.id)}>
              <div className="staff-row-main">
                <img src={s.portraitUrl} alt={s.fullName} className="avatar avatar-sm" />
                <div>
                  <div className="staff-name">
                    {s.fullName} <span className="badge badge-neutral">{s.id}</span>
                  </div>
                  <div className="staff-meta">
                    <span>UPI: {s.upiId || 'Not set'}</span>
                    <span>· Basic: {formatINR(s.monthlyBasicPaise)}</span>
                  </div>
                </div>
              </div>
              <span className="badge badge-green">
                <FileSpreadsheet size={11} /> Slip
              </span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>Active cycle: {monthPrefix}</div>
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
        <BackHeader title="Resign staff" />
        <div className="card stack-sm">
          <div className="notice notice-danger">
            Enter the exact <strong>WBxxx</strong> staff ID to resign an employee from IT or Non-IT.
            Resignation immediately invalidates their personal link, stops GPS access, and moves them
            to Recently deleted while preserving historical revenue. IDs are never reissued.
          </div>
          <div className="field">
            <label>Exact Staff ID (e.g. WB005)</label>
            <input
              className="input"
              placeholder="WB005"
              value={resignIdInput}
              onChange={(e) => setResignIdInput(e.target.value.toUpperCase())}
            />
          </div>

          {matched ? (
            <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="row">
                <img src={matched.portraitUrl} alt={matched.fullName} className="avatar" />
                <div>
                  <div style={{ fontWeight: 800 }}>
                    {matched.fullName} ({matched.id})
                  </div>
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
                Confirm resignation…
              </button>
            </div>
          ) : resignIdInput.trim() ? (
            <div className="notice">No active employee matches ID &ldquo;{resignIdInput}&rdquo;.</div>
          ) : null}
        </div>
      </div>
    );
  }

  // Recently deleted
  if (section === 'trash') {
    return (
      <div className="stack">
        <BackHeader title="Recently deleted" />
        {state.trash.length === 0 ? (
          <div className="notice">Trash is empty.</div>
        ) : (
          <div className="stack-sm">
            {state.trash.map((tr) => (
              <div key={tr.id} className="card row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 800 }}>
                    <span className="badge badge-neutral">{tr.entityType}</span> {tr.label}
                  </div>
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

  // Audit log
  if (section === 'audit') {
    return (
      <div className="stack">
        <BackHeader title="Audit log" />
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

  // Owner details
  if (section === 'owner') {
    return (
      <div className="stack">
        <BackHeader title="Owner details" />
        <div className="card stack-sm">
          <div style={{ fontSize: 17, fontWeight: 800 }}>{state.settings.companyName}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Owner: <strong>{state.settings.ownerName}</strong>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Phone: {state.settings.ownerPhone}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Email: {state.settings.ownerEmail}
          </div>
          <div className="notice notice-green">
            Next sequential ID ready: <strong>WB{String(state.nextStaffNumber).padStart(3, '0')}</strong>
          </div>
        </div>
      </div>
    );
  }

  // Settings
  return (
    <div className="stack">
      <BackHeader title="Settings" />

      <div className="card stack-sm">
        <div style={{ fontWeight: 800 }}>Theme</div>
        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${state.settings.theme === 'wb-light' ? 'active' : ''}`}
            onClick={() => onUpdateTheme('wb-light')}
          >
            Wall Building (Light Green)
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
        <div style={{ fontWeight: 800 }}>Office centres &amp; geofence radius (metres)</div>
        {branchDrafts.map((b, idx) => (
          <div key={b.id} className="surface-alt form-grid form-grid-3">
            <div className="field">
              <label>Branch name</label>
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
        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onUpdateBranches(branchDrafts)}
          >
            Save office centres
          </button>
        </div>
      </div>

      <div className="card stack-sm">
        <div style={{ fontWeight: 800 }}>Minimum hours for Full day (starts at 0)</div>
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
          <div style={{ fontWeight: 800 }}>Preview Dataset</div>
          <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
            Reset local fictional records back to WB001–WB006 seed state.
          </div>
        </div>
        <button type="button" className="btn btn-danger-soft btn-sm" onClick={onResetPreviewData}>
          Reset data
        </button>
      </div>
    </div>
  );
};
