import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Pencil,
  Printer,
  ArrowLeft,
  Search,
  ExternalLink,
  CreditCard,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppState, Department, SalarySlipRecord, StaffMember } from '../types';
import { ContactIcons } from './ContactIcons';
import { SalarySlipModal } from './SalarySlipModal';
import { ImageViewerModal } from './ImageViewerModal';
import {
  formatDateDisplay,
  formatDuration,
  formatINR,
  formatTimeIST,
  getMonthPrefix,
  getTodayIST,
  parseRupeesToPaise,
} from '../utils/format';

interface StaffViewProps {
  state: AppState;
  selectedDate: string;
  selectedStaffId: string | null;
  onSelectStaff: (id: string | null) => void;
  onOpenAddStaff: () => void;
  onOpenEditStaff: (staff: StaffMember) => void;
  onFinalizeSalarySlip: (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => void;
  onRestoreSalaryCycle: (staffId: string) => void;
  onAddEmergency: (staffId: string, date: string, amountPaise: number, note: string) => void;
  onDeleteEmergency: (id: string) => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  state,
  selectedDate,
  selectedStaffId,
  onSelectStaff,
  onOpenAddStaff,
  onOpenEditStaff,
  onFinalizeSalarySlip,
  onRestoreSalaryCycle,
  onAddEmergency,
  onDeleteEmergency,
}) => {
  const [deptFilter, setDeptFilter] = useState<'IT' | 'Non-IT'>('Non-IT');
  const [roleFilter, setRoleFilter] = useState<string>('Telecaller');
  const [selectedCalDate, setSelectedCalDate] = useState<string>(selectedDate);
  const [search, setSearch] = useState('');
  const [profileTab, setProfileTab] = useState<
    'activity' | 'details' | 'idcard' | 'attendance' | 'emergency'
  >('activity');
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [emAmountRs, setEmAmountRs] = useState('');
  const [emNote, setEmNote] = useState('');
  const [viewer, setViewer] = useState<{ url: string; title: string; fileName?: string } | null>(null);
  const [emDate, setEmDate] = useState(getTodayIST());

  const countByDept = (d: Department) =>
    state.staff.filter((s) => s.active && s.department === d).length;
  const countByRole = (d: Department, r: string) =>
    state.staff.filter((s) => {
      if (!s.active || s.department !== d) return false;
      if (r === 'Telecaller') return s.role === 'Telecaller' || s.role === 'CEO' || s.role === 'Manager';
      return s.role === r;
    }).length;

  const activeStaff = useMemo(
    () =>
      state.staff.filter((s) => {
        if (!s.active || s.department !== deptFilter) return false;
        if (roleFilter === 'Telecaller') {
          if (s.role !== 'Telecaller' && s.role !== 'CEO' && s.role !== 'Manager') return false;
        } else if (s.role !== roleFilter) {
          return false;
        }
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        const alt = q.startsWith('vb') ? 'wb' + q.slice(2) : q;
        const device = `${s.phoneBrand} ${s.phoneSeries} ${s.phoneModel}`.toLowerCase();
        const phones = [s.phone, s.secondPhone, ...(s.nicknamePhones || [])].join(' ').toLowerCase();
        return (
          s.id.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(alt) ||
          s.fullName.toLowerCase().includes(q) ||
          s.nickname.toLowerCase().includes(q) ||
          s.role.toLowerCase().includes(q) ||
          phones.includes(q) ||
          device.includes(q)
        );
      }),
    [state.staff, deptFilter, roleFilter, search]
  );

  const selectedStaff = selectedStaffId
    ? state.staff.find((s) => s.id === selectedStaffId)
    : null;

  if (selectedStaff) {
    const monthPrefix = getMonthPrefix(selectedDate);
    const [yr, mo] = monthPrefix.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(yr, mo - 1, 1)).getUTCDay(); // 0=Sun..6=Sat

    const payments = state.payments
      .filter((p) => !p.deletedAt && p.staffId === selectedStaff.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const editorWork = state.editorWork
      .filter((ew) => !ew.deletedAt && ew.staffId === selectedStaff.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const devProjects = state.devProjects
      .filter((dp) => !dp.deletedAt && dp.staffId === selectedStaff.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const attendance = state.attendance
      .filter((a) => !a.deletedAt && a.staffId === selectedStaff.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const monthAtt = attendance.filter((a) => a.date.startsWith(monthPrefix));
    const countStatus = (s: string) =>
      monthAtt.filter((a) => (a.ownerOverrideStatus || a.status) === s).length;
    const presentCount = countStatus('Full day') + countStatus('Checked in');
    const halfDayCount = countStatus('Half day');
    const absentCount = countStatus('Absent');
    const weekOffCount = countStatus('Week Off');
    const holidayCount = countStatus('Holiday');
    const lateCount = countStatus('Late');
    const earlyExitCount = countStatus('Early Exit');
    const leaveCount = countStatus('Leave');

    const latestSlip = state.salarySlips
      .filter((sl) => sl.staffId === selectedStaff.id)
      .sort((a, b) => b.finalizedAtUtc.localeCompare(a.finalizedAtUtc))[0];

    const cycleStart = selectedStaff.salaryCycleStartDate || `${monthPrefix}-01`;
    const cycleCollectionsPaise = payments
      .filter((p) => p.date >= cycleStart && p.date.startsWith(monthPrefix))
      .reduce((a, p) => a + p.amountPaise, 0);
    const autoIncentivePaise =
      selectedStaff.role === 'Telecaller' ? Math.round(cycleCollectionsPaise * 0.05) : 0;
    const myEmergencies = (state.emergencyEntries || []).filter(
      (e) => e.staffId === selectedStaff.id && e.date >= cycleStart
    );
    const autoEmergencyPaise = myEmergencies.reduce((a, e) => a + e.amountPaise, 0);

    return (
      <div className="stack">
        <div className="row-between no-print">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectStaff(null)}
          >
            <ArrowLeft size={14} /> All Staff
          </button>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setSalaryModalOpen(true)}
            >
              <CreditCard size={14} /> Salary Slip
            </button>
            <span className="badge badge-neutral">{selectedStaff.id}</span>
          </div>
        </div>

        {/* Profile Card */}
        <div className="card no-print">
          <div className="row-wrap" style={{ alignItems: 'center', gap: 14 }}>
            <img
              src={selectedStaff.portraitUrl}
              alt={selectedStaff.fullName}
              className="avatar avatar-lg"
            />
            <div style={{ flex: 1, minWidth: 190 }}>
              <div style={{ fontSize: 19, fontWeight: 800 }}>
                {selectedStaff.fullName}
                {selectedStaff.nickname ? (
                  <span style={{ color: 'var(--text-subtle)', fontWeight: 600 }}>
                    {' '}
                    ({selectedStaff.nickname})
                  </span>
                ) : null}
              </div>
              <div className="staff-meta" style={{ marginTop: 4 }}>
                <span className="badge badge-neutral">{selectedStaff.id}</span>
                <span
                  className={`badge ${
                    selectedStaff.department === 'IT' ? 'badge-it' : 'badge-nonit'
                  }`}
                >
                  {selectedStaff.department}
                </span>
                <span className="badge badge-green">{selectedStaff.role}</span>
              </div>
              <div className="row-wrap" style={{ marginTop: 10, gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenEditStaff(selectedStaff)}
                >
                  <Pencil size={13} /> Edit
                </button>
                <ContactIcons
                  phone={selectedStaff.phone}
                  whatsapp={selectedStaff.whatsapp}
                  email={selectedStaff.workEmail}
                  name={selectedStaff.fullName}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Profile Tabs: Activity | Details | ID Card | Attendance | Emergency */}
        <div className="row-wrap no-print">
          <div className="seg-group" style={{ overflowX: 'auto', maxWidth: '100%' }}>
            {(
              [
                ['activity', 'Activity'],
                ['details', 'Details'],
                ['idcard', 'ID Card'],
                ['attendance', 'Attendance'],
                ['emergency', 'Emergency'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`seg-btn ${profileTab === key ? 'active' : ''}`}
                onClick={() => setProfileTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Activity Tab */}
        {profileTab === 'activity' && (
          <div className="card stack-sm">
            <h4 style={{ margin: 0 }}>Complete History</h4>
            {selectedStaff.role === 'Telecaller' &&
              (payments.length === 0 ? (
                <div className="notice">No collections recorded yet.</div>
              ) : (
                payments.map((p) => (
                  <div key={p.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }}>{formatDateDisplay(p.date)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {p.note || 'Payment'} · {formatTimeIST(p.serverTimestamp)} · Rev {p.revision}
                      </div>
                    </div>
                    <div className="tabular" style={{ fontWeight: 800, color: 'var(--accent-text)' }}>
                      {formatINR(p.amountPaise)}
                    </div>
                  </div>
                ))
              ))}
            {selectedStaff.role === 'Video Editor' &&
              (editorWork.length === 0 ? (
                <div className="notice">No edited video counts recorded yet.</div>
              ) : (
                editorWork.map((ew) => (
                  <div key={ew.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }}>{formatDateDisplay(ew.date)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {ew.note || 'Video work'}
                      </div>
                    </div>
                    <span className="badge badge-green tabular">+{ew.quantity}</span>
                  </div>
                ))
              ))}
            {selectedStaff.role === 'Software Developer' &&
              (devProjects.length === 0 ? (
                <div className="notice">No completed projects recorded yet.</div>
              ) : (
                devProjects.map((dp) => (
                  <div key={dp.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }}>{dp.projectName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatDateDisplay(dp.date)}
                      </div>
                    </div>
                    <a
                      href={dp.deploymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-soft btn-xs"
                    >
                      Open <ExternalLink size={11} />
                    </a>
                  </div>
                ))
              ))}
          </div>
        )}

        {/* Details Tab */}
        {profileTab === 'details' && (
          <div className="card stack-sm" style={{ fontSize: 13 }}>
            <div className="form-grid form-grid-2">
              <div><strong>Joining Date:</strong> {formatDateDisplay(selectedStaff.joiningDate)}</div>
              <div><strong>Date of Birth:</strong> {formatDateDisplay(selectedStaff.dob)}</div>
              <div><strong>Phone:</strong> {selectedStaff.phone || '—'}</div>
              <div><strong>Second Phone:</strong> {selectedStaff.secondPhone || '—'}</div>
              {selectedStaff.nicknamePhones?.length > 0 && (
                <div><strong>Nickname Phone(s):</strong> {selectedStaff.nicknamePhones.join(', ')}</div>
              )}
              <div><strong>WhatsApp:</strong> {selectedStaff.whatsapp || '—'}</div>
              <div><strong>Work Email:</strong> {selectedStaff.workEmail || '—'}</div>
              {selectedStaff.extraEmails?.length > 0 && (
                <div><strong>Extra Emails:</strong> {selectedStaff.extraEmails.join(', ')}</div>
              )}
              <div><strong>Blood Group:</strong> {selectedStaff.bloodGroup}</div>
              <div><strong>Marital Status:</strong> {selectedStaff.maritalStatus}</div>
              <div>
                {selectedStaff.maritalStatus === 'Married' ? (
                  <><strong>Husband:</strong> {selectedStaff.husbandName || '—'} ({selectedStaff.husbandPhone || '—'})</>
                ) : selectedStaff.maritalStatus === 'Unmarried' ? (
                  <><strong>Father:</strong> {selectedStaff.fatherName || '—'} ({selectedStaff.fatherPhone || '—'})</>
                ) : (
                  <><strong>{selectedStaff.otherRelationship || 'Emergency'}:</strong> {selectedStaff.otherPhone || '—'}</>
                )}
              </div>
              <div><strong>Current Address:</strong> {selectedStaff.currentAddress || '—'}</div>
              <div><strong>Aadhaar Address:</strong> {selectedStaff.aadhaarAddress || '—'}</div>
              <div>
                <strong>Device:</strong>{' '}
                {selectedStaff.phoneBrand === 'Other'
                  ? selectedStaff.phoneBrandCustom
                  : selectedStaff.phoneBrand}{' '}
                {selectedStaff.phoneSeries} {selectedStaff.phoneModel}
              </div>
              <div>
                <strong>Qualification:</strong> {selectedStaff.qualificationLevel}{' '}
                {selectedStaff.degreeStream} {selectedStaff.specialisation}
              </div>
              <div><strong>UPI ID:</strong> {selectedStaff.upiId || '—'}</div>
              <div><strong>Bank:</strong> {selectedStaff.bankName || '—'} ({selectedStaff.bankBranch || '—'})</div>
              <div><strong>A/C No:</strong> {selectedStaff.bankAccountNo || '—'}</div>
              <div><strong>IFSC / PAN:</strong> {selectedStaff.bankIfsc || '—'} / {selectedStaff.panNumber || '—'}</div>
            </div>

            {(selectedStaff.aadhaarFrontUrl || selectedStaff.aadhaarBackUrl) && (
              <div className="surface-alt stack-sm">
                <strong style={{ fontSize: 12 }}>
                  Owner-Only Aadhaar Document Inspection (Tap to Zoom / Download Original)
                </strong>
                <div className="form-grid form-grid-2">
                  {selectedStaff.aadhaarFrontUrl && (
                    <img
                      src={selectedStaff.aadhaarFrontUrl}
                      alt="Aadhaar Front"
                      title="Tap to zoom & download original"
                      onClick={() =>
                        setViewer({
                          url: selectedStaff.aadhaarFrontUrl!,
                          title: `${selectedStaff.fullName} (${selectedStaff.id}) — Aadhaar Front`,
                          fileName: selectedStaff.aadhaarFrontName || `${selectedStaff.id}_aadhaar_front.jpg`,
                        })
                      }
                      style={{
                        width: '100%',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        cursor: 'zoom-in',
                      }}
                    />
                  )}
                  {selectedStaff.aadhaarBackUrl && (
                    <img
                      src={selectedStaff.aadhaarBackUrl}
                      alt="Aadhaar Back"
                      title="Tap to zoom & download original"
                      onClick={() =>
                        setViewer({
                          url: selectedStaff.aadhaarBackUrl!,
                          title: `${selectedStaff.fullName} (${selectedStaff.id}) — Aadhaar Back`,
                          fileName: selectedStaff.aadhaarBackName || `${selectedStaff.id}_aadhaar_back.jpg`,
                        })
                      }
                      style={{
                        width: '100%',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        cursor: 'zoom-in',
                      }}
                    />
                  )}
                </div>
              </div>
            )}
            <div className="surface-alt row-between" style={{ alignItems: 'center', gap: 10 }}>
              <div className="row" style={{ gap: 10 }}>
                <img
                  src={selectedStaff.portraitUrl}
                  alt={selectedStaff.fullName}
                  className="avatar"
                  style={{ cursor: 'zoom-in' }}
                  onClick={() =>
                    setViewer({
                      url: selectedStaff.portraitUrl,
                      title: `${selectedStaff.fullName} (${selectedStaff.id}) — Face Photo`,
                      fileName: `${selectedStaff.id}_face_photo.jpg`,
                    })
                  }
                />
                <div style={{ fontSize: 12 }}>
                  <strong>Registered Face Photo</strong>
                  <div style={{ color: 'var(--text-muted)' }}>Tap photo to zoom &amp; download original</div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  const link = `${window.location.origin}/?staffId=${selectedStaff.id}`;
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(link).catch(() => {});
                  }
                  if (navigator.share) {
                    navigator
                      .share({
                        title: `World Building Login — ${selectedStaff.id}`,
                        text: `Login with your registered phone number to access your dashboard & attendance (${selectedStaff.id}):`,
                        url: link,
                      })
                      .catch(() => {});
                  }
                }}
              >
                Copy / Share Link
              </button>
            </div>
            <ImageViewerModal
              open={Boolean(viewer)}
              url={viewer?.url || ''}
              title={viewer?.title || ''}
              fileName={viewer?.fileName}
              onClose={() => setViewer(null)}
            />
          </div>
        )}

        {/* ID Card Tab (with WORLD BUILDING logo, strictly no private info) */}
        {profileTab === 'idcard' && (
          <div className="card stack">
            <div className="row-between no-print">
              <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                Printable ID shows company logo, portrait, name, role, department &amp; ID only.
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                <Printer size={14} /> Print ID Card
              </button>
            </div>
            <div className="id-card-preview" style={{ borderColor: '#4C1D95' }}>
              <div className="id-card-header" style={{ background: '#1E1038', borderBottomColor: '#C084FC' }}>
                <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 34, maxWidth: '100%' }} />
              </div>
              <div className="id-card-body">
                <img
                  src={selectedStaff.portraitUrl}
                  alt={selectedStaff.fullName}
                  className="id-card-photo"
                  style={{ borderColor: '#4C1D95' }}
                />
                <div style={{ fontSize: 18, fontWeight: 800 }}>{selectedStaff.fullName}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#6D28D9' }}>
                  {selectedStaff.role}
                </div>
                <div style={{ fontSize: 12, color: '#4B5563' }}>
                  {selectedStaff.department} Department
                </div>
                <div
                  style={{
                    marginTop: 6,
                    padding: '4px 14px',
                    borderRadius: 999,
                    background: '#1E1038',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: 14,
                    letterSpacing: '0.06em',
                  }}
                >
                  {selectedStaff.id}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Emergency Tab (auto-syncs into Salary Slip) */}
        {profileTab === 'emergency' && (
          <div className="card stack">
            <div className="row-between">
              <div>
                <strong style={{ fontSize: 15 }}>Emergency Advances / Deductions</strong>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  Any amount added here automatically syncs into {selectedStaff.id}&apos;s Salary Slip.
                </div>
              </div>
              <span className="badge badge-danger tabular">
                Total: {formatINR(autoEmergencyPaise)}
              </span>
            </div>

            <div className="form-grid form-grid-3">
              <input
                type="date"
                className="input"
                value={emDate}
                onChange={(e) => setEmDate(e.target.value)}
              />
              <input
                type="text"
                inputMode="decimal"
                className="input tabular"
                placeholder="Amount (₹)"
                value={emAmountRs}
                onChange={(e) => setEmAmountRs(e.target.value)}
              />
              <div className="row">
                <input
                  className="input"
                  placeholder="Optional label / note"
                  value={emNote}
                  onChange={(e) => setEmNote(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const paise = parseRupeesToPaise(emAmountRs);
                    if (!paise) return;
                    onAddEmergency(selectedStaff.id, emDate, paise, emNote.trim());
                    setEmAmountRs('');
                    setEmNote('');
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {myEmergencies.length === 0 ? (
              <div className="notice">No emergency amounts recorded for this cycle.</div>
            ) : (
              <div className="stack-sm">
                {myEmergencies.map((em) => (
                  <div key={em.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }} className="tabular">
                        {formatINR(em.amountPaise)}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatDateDisplay(em.date)} · {em.note || 'Emergency advance'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => onDeleteEmergency(em.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Monthly Attendance Report (Calendar & Summary Pills) */}
        {profileTab === 'attendance' && (
          <div className="card stack">
            <div
              style={{
                background: '#1E1038',
                color: '#FFFFFF',
                padding: '10px 14px',
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 34 }} />
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div style={{ fontWeight: 800 }}>Attendance Report · {monthPrefix}</div>
                <div style={{ opacity: 0.85 }}>Joined: {formatDateDisplay(selectedStaff.joiningDate)}</div>
              </div>
            </div>

            {/* Summary Pills */}
            <div className="row-wrap" style={{ gap: 6 }}>
              <span className="badge badge-neutral">Total Days: {daysInMonth}</span>
              <span className="badge badge-green">Present: {presentCount}</span>
              <span className="badge badge-danger">Absent: {absentCount}</span>
              <span className="badge badge-warn">Half-Day: {halfDayCount}</span>
              <span className="badge badge-neutral">Week Off: {weekOffCount}</span>
              <span className="badge badge-it">Holiday: {holidayCount}</span>
              <span className="badge badge-warn">Late: {lateCount}</span>
              <span className="badge badge-warn">Early Exit: {earlyExitCount}</span>
              <span className="badge badge-neutral">Leave: {leaveCount}</span>
            </div>

            {/* Sunday–Saturday Monthly Calendar Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 5,
              }}
            >
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div
                  key={d}
                  style={{
                    textAlign: 'center',
                    fontSize: 10,
                    fontWeight: 800,
                    color: 'var(--text-subtle)',
                    padding: '4px 0',
                  }}
                >
                  {d}
                </div>
              ))}
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`pad-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dayNum = i + 1;
                const dateKey = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                const rec = monthAtt.find((a) => a.date === dateKey);
                const eff = rec ? rec.ownerOverrideStatus || rec.status : '';
                const isSelected = selectedCalDate === dateKey;
                const bg = isSelected
                  ? 'rgba(15,23,42,0.1)'
                  : eff === 'Full day' || eff === 'Checked in'
                  ? 'rgba(16,185,129,0.14)'
                  : eff === 'Half day' || eff === 'Late'
                  ? 'rgba(245,158,11,0.14)'
                  : eff === 'Absent'
                  ? 'rgba(239,68,68,0.12)'
                  : 'rgba(248,250,252,0.85)';
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedCalDate(dateKey)}
                    style={{
                      background: bg,
                      border: isSelected ? '2px solid #0F172A' : '1px solid rgba(15,23,42,0.08)',
                      borderRadius: 10,
                      padding: 5,
                      minHeight: 46,
                      fontSize: 10,
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ fontWeight: 800 }}>{dayNum}</div>
                    {rec?.checkInUtc && (
                      <div style={{ color: '#047857', fontSize: 8.5 }}>
                        {formatTimeIST(rec.checkInUtc)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Check-In / Check-Out / Total Hours Panel */}
            {(() => {
              const selRec = monthAtt.find((a) => a.date === selectedCalDate);
              const totalMonthMinutes = monthAtt.reduce(
                (sum, a) => sum + (a.durationMinutes || 0),
                0
              );
              return (
                <>
                  <div className="surface-alt stack-sm">
                    <div className="row-between">
                      <strong style={{ fontSize: 13 }}>{formatDateDisplay(selectedCalDate)}</strong>
                      <span className="badge badge-neutral">
                        {selRec ? selRec.ownerOverrideStatus || selRec.status : 'No punch'}
                      </span>
                    </div>
                    <div className="form-grid form-grid-3" style={{ fontSize: 12 }}>
                      <div><strong>Check-In:</strong> {formatTimeIST(selRec?.checkInUtc)}</div>
                      <div><strong>Check-Out:</strong> {formatTimeIST(selRec?.checkOutUtc)}</div>
                      <div><strong>Hours:</strong> {formatDuration(selRec?.durationMinutes)}</div>
                    </div>
                  </div>
                  <div className="kpi-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="kpi-label">Total Monthly Hours</span>
                    <span className="kpi-value tabular" style={{ marginTop: 0 }}>
                      {formatDuration(totalMonthMinutes)}
                    </span>
                  </div>
                </>
              );
            })()}

            {/* Detailed Timings List */}
            {attendance.length > 0 && (
              <div className="stack-sm">
                <strong style={{ fontSize: 13 }}>Check-In / Check-Out Timings</strong>
                {attendance.map((a) => {
                  const eff = a.ownerOverrideStatus || a.status;
                  const branch = state.settings.branches.find((b) => b.id === a.checkInBranchId);
                  return (
                    <div key={a.id} className="surface-alt row-between">
                      <div>
                        <div style={{ fontWeight: 700 }}>{formatDateDisplay(a.date)}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          In: {formatTimeIST(a.checkInUtc)} · Out: {formatTimeIST(a.checkOutUtc)} ·{' '}
                          {formatDuration(a.durationMinutes)} · {branch?.name || '—'}
                        </div>
                      </div>
                      <span className="badge badge-green">{eff}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <SalarySlipModal
          open={salaryModalOpen}
          staff={selectedStaff}
          settings={state.settings}
          autoIncentivePaise={autoIncentivePaise}
          autoEmergencyPaise={autoEmergencyPaise}
          latestSlip={latestSlip}
          onFinalizeSlip={onFinalizeSalarySlip}
          onRestoreCycle={onRestoreSalaryCycle}
          onClose={() => setSalaryModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="stack">
      {/* Top Department Tabs with Small Count Badges Above */}
      <div className="row" style={{ gap: 8 }}>
        {(['IT', 'Non-IT'] as const).map((d) => (
          <div key={d} className="badge-tab-wrap">
            <span className="tab-count-pill">{countByDept(d)}</span>
            <button
              type="button"
              className={`badge-tab-btn ${deptFilter === d ? 'active' : ''}`}
              onClick={() => {
                setDeptFilter(d);
                setRoleFilter('Telecaller');
              }}
            >
              {d}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ marginTop: 14 }}
          onClick={onOpenAddStaff}
        >
          <UserPlus size={14} /> Add
        </button>
      </div>

      {/* Sub-Role Tabs Directly Below with Small Count Badges Above */}
      <div className="row" style={{ gap: 8 }}>
        {(deptFilter === 'IT'
          ? [
              { id: 'Telecaller', label: 'Telecalling' },
              { id: 'Software Developer', label: 'Software Developers' },
            ]
          : [
              { id: 'Telecaller', label: 'Telecalling' },
              { id: 'Video Editor', label: 'Video Editors' },
            ]
        ).map((sub) => (
          <div key={sub.id} className="badge-tab-wrap">
            <span className="tab-count-pill">{countByRole(deptFilter, sub.id)}</span>
            <button
              type="button"
              className={`badge-tab-btn ${roleFilter === sub.id ? 'active' : ''}`}
              onClick={() => setRoleFilter(sub.id)}
            >
              {sub.label}
            </button>
          </div>
        ))}
      </div>

      <div className="row" style={{ position: 'relative' }}>
        <Search size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-subtle)' }} />
        <input
          className="input"
          style={{ paddingLeft: 34 }}
          placeholder="Search by WB ID, phone, device model, name, or role…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="stack-sm">
        {activeStaff.length === 0 && (
          <div className="card stack-sm" style={{ textAlign: 'center', padding: '24px 16px' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>
              No staff added yet — Tap + Add Staff to begin
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Next ID ready: <strong>WB{String(state.nextStaffNumber).padStart(3, '0')}</strong>
            </div>
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddStaff}>
                <UserPlus size={14} /> + Add Staff
              </button>
            </div>
          </div>
        )}
        {activeStaff.map((s) => (
          <div
            key={s.id}
            className="staff-row"
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectStaff(s.id)}
          >
            <div className="staff-row-main">
              <img src={s.portraitUrl} alt={s.fullName} className="avatar" />
              <div style={{ minWidth: 0 }}>
                <div className="staff-name">
                  {s.fullName}
                  {s.nickname ? (
                    <span style={{ color: 'var(--text-subtle)', fontWeight: 600 }}>
                      {' '}
                      · {s.nickname}
                    </span>
                  ) : null}
                </div>
                <div className="staff-meta">
                  <span className="badge badge-neutral">{s.id}</span>
                  <span className={`badge ${s.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                    {s.department}
                  </span>
                  <span>{s.role}</span>
                </div>
              </div>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <ContactIcons phone={s.phone} whatsapp={s.whatsapp} email={s.workEmail} name={s.fullName} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
