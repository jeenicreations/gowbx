import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Pencil,
  Printer,
  ArrowLeft,
  Search,
  ExternalLink,
  MessageCircle,
  Mail,
  FileText,
  CreditCard,
} from 'lucide-react';
import { AppState, Department, SalarySlipRecord, StaffMember } from '../types';
import { ContactIcons } from './ContactIcons';
import { SalarySlipModal } from './SalarySlipModal';
import {
  formatDateDisplay,
  formatDuration,
  formatINR,
  formatTimeIST,
  getMonthPrefix,
  toWhatsAppUrl,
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
}) => {
  const [deptFilter, setDeptFilter] = useState<'BOTH' | Department>('BOTH');
  const [search, setSearch] = useState('');
  const [profileTab, setProfileTab] = useState<
    'activity' | 'details' | 'idcard' | 'offer' | 'attendance'
  >('activity');
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);

  const activeStaff = useMemo(
    () =>
      state.staff.filter((s) => {
        if (!s.active) return false;
        if (deptFilter !== 'BOTH' && s.department !== deptFilter) return false;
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
    [state.staff, deptFilter, search]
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

    const offerMessage = `Hello ${selectedStaff.fullName} (${selectedStaff.id}),\n\nCongratulations! Here is your official Offer Letter from ${state.settings.companyName} for the position of ${selectedStaff.role} (${selectedStaff.department}).\nTraining Period: ${selectedStaff.trainingDays || 10} Days (${selectedStaff.trainingPaid ? 'Paid / Included' : 'Unpaid orientation'}).\nJoining Date: ${formatDateDisplay(selectedStaff.joiningDate)}.\n\nRegards,\n${state.settings.founderName}\n${state.settings.companyEmail}`;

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

        {/* Profile Tabs: Activity | Details | ID Card | Offer Letter | Attendance */}
        <div className="row-wrap no-print">
          <div className="seg-group" style={{ overflowX: 'auto', maxWidth: '100%' }}>
            {(
              [
                ['activity', 'Activity'],
                ['details', 'Details'],
                ['idcard', 'ID Card'],
                ['offer', 'Offer Letter'],
                ['attendance', 'Attendance'],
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
                <strong style={{ fontSize: 12 }}>Owner-Only Aadhaar Document Inspection</strong>
                <div className="form-grid form-grid-2">
                  {selectedStaff.aadhaarFrontUrl && (
                    <img
                      src={selectedStaff.aadhaarFrontUrl}
                      alt="Aadhaar Front"
                      style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                  )}
                  {selectedStaff.aadhaarBackUrl && (
                    <img
                      src={selectedStaff.aadhaarBackUrl}
                      alt="Aadhaar Back"
                      style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                  )}
                </div>
              </div>
            )}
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

        {/* Offer Letter Generator Tab */}
        {profileTab === 'offer' && (
          <div className="card stack">
            <div className="row-between no-print" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span className="badge badge-gold">
                <FileText size={12} /> Official Offer Letter
              </span>
              <div className="row-wrap" style={{ gap: 6 }}>
                <a
                  href={toWhatsAppUrl(selectedStaff.whatsapp || selectedStaff.phone, offerMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-soft btn-xs"
                >
                  <MessageCircle size={13} /> Send via WhatsApp
                </a>
                <a
                  href={`mailto:${selectedStaff.workEmail}?subject=${encodeURIComponent(
                    `Offer Letter — ${state.settings.companyName} (${selectedStaff.id})`
                  )}&body=${encodeURIComponent(offerMessage)}`}
                  className="btn btn-secondary btn-xs"
                >
                  <Mail size={13} /> Send via Email
                </a>
                <button type="button" className="btn btn-primary btn-xs" onClick={() => window.print()}>
                  <Printer size={13} /> Download PDF
                </button>
              </div>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                color: '#111827',
                border: '1.5px solid #3B0764',
                borderRadius: 12,
                padding: 18,
              }}
              className="stack-sm"
            >
              <div
                style={{
                  background: '#1E1038',
                  color: '#FFFFFF',
                  padding: '10px 14px',
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 42 }} />
                <div style={{ textAlign: 'right', fontSize: 11, lineHeight: 1.4 }}>
                  <div style={{ fontWeight: 800 }}>GST: {state.settings.gstNumber}</div>
                  <div>{state.settings.companyEmail}</div>
                </div>
              </div>

              <div className="row-between">
                <div>
                  <h3 style={{ margin: '6px 0 2px', color: '#1E1038' }}>OFFER LETTER</h3>
                  <div style={{ fontSize: 12, color: '#4B5563' }}>
                    Date: {formatDateDisplay(selectedDate)} · Ref: WB/OL/{selectedStaff.id}
                  </div>
                </div>
                <img
                  src={selectedStaff.portraitUrl}
                  alt={selectedStaff.fullName}
                  style={{ width: 58, height: 58, borderRadius: 10, objectFit: 'cover', border: '2px solid #4C1D95' }}
                />
              </div>

              <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                <p>Dear <strong>{selectedStaff.fullName}</strong> ({selectedStaff.id}),</p>
                <p>
                  We are pleased to offer you the position of <strong>{selectedStaff.role}</strong> in the{' '}
                  <strong>{selectedStaff.department} Department</strong> at{' '}
                  <strong>{state.settings.companyName}</strong>.
                </p>
                <ul>
                  <li><strong>Day-1 Start / Joining Date:</strong> {formatDateDisplay(selectedStaff.joiningDate)}</li>
                  <li>
                    <strong>Training Period:</strong> {selectedStaff.trainingDays || 10} Days (
                    {selectedStaff.trainingPaid ? 'Paid / Included in salary' : 'Unpaid orientation'})
                  </li>
                  <li>
                    <strong>Monthly Basic Compensation:</strong>{' '}
                    {formatINR(selectedStaff.monthlyBasicPaise)} + Applicable Incentives
                  </li>
                  <li><strong>Official Email:</strong> {state.settings.companyEmail}</li>
                </ul>
                <p>Welcome to the WORLD BUILDING team. We look forward to building great success together.</p>
              </div>

              <div className="row-between" style={{ alignItems: 'flex-end', paddingTop: 10 }}>
                <div style={{ fontSize: 12 }}>
                  <div><strong>{state.settings.founderName}</strong></div>
                  <div style={{ color: '#6B7280' }}>Founder &amp; Proprietor · {state.settings.companyName}</div>
                </div>
                <img src="/wb-stamp.svg" alt="World Building Stamp & Signature" style={{ height: 70 }} />
              </div>
            </div>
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
                const bg =
                  eff === 'Full day' || eff === 'Checked in'
                    ? 'var(--accent-soft)'
                    : eff === 'Half day' || eff === 'Late'
                    ? 'var(--warn-bg)'
                    : eff === 'Absent'
                    ? 'var(--danger-bg)'
                    : 'var(--surface-alt)';
                return (
                  <div
                    key={dateKey}
                    style={{
                      background: bg,
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: 5,
                      minHeight: 48,
                      fontSize: 10,
                    }}
                  >
                    <div style={{ fontWeight: 800 }}>{dayNum}</div>
                    {rec?.checkInUtc && (
                      <div style={{ color: 'var(--accent-text)', fontSize: 9 }}>
                        {formatTimeIST(rec.checkInUtc)}
                      </div>
                    )}
                    {rec?.checkOutUtc && (
                      <div style={{ color: 'var(--text-muted)', fontSize: 9 }}>
                        {formatTimeIST(rec.checkOutUtc)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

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
          workingDays={daysInMonth}
          paidDays={Math.max(presentCount + halfDayCount * 0.5, 0)}
          presentCount={presentCount}
          absentCount={absentCount}
          halfDayCount={halfDayCount}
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
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="seg-group">
          {(['BOTH', 'IT', 'Non-IT'] as const).map((d) => (
            <button
              key={d}
              type="button"
              className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
              onClick={() => setDeptFilter(d)}
            >
              {d}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddStaff}>
          <UserPlus size={14} /> Add staff
        </button>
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
