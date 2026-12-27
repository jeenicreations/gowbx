import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Pencil,
  Printer,
  ArrowLeft,
  Search,
  ExternalLink,
} from 'lucide-react';
import { AppState, Department, StaffMember } from '../types';
import { ContactIcons } from './ContactIcons';
import {
  formatDateDisplay,
  formatDuration,
  formatINR,
  formatTimeIST,
  getMonthPrefix,
} from '../utils/format';

interface StaffViewProps {
  state: AppState;
  selectedDate: string;
  selectedStaffId: string | null;
  onSelectStaff: (id: string | null) => void;
  onOpenAddStaff: () => void;
  onOpenEditStaff: (staff: StaffMember) => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  state,
  selectedDate,
  selectedStaffId,
  onSelectStaff,
  onOpenAddStaff,
  onOpenEditStaff,
}) => {
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [search, setSearch] = useState('');
  const [profileTab, setProfileTab] = useState<'activity' | 'details' | 'idcard' | 'attendance' | 'salary'>('activity');

  const activeStaff = useMemo(
    () =>
      state.staff.filter((s) => {
        if (!s.active) return false;
        if (deptFilter !== 'All' && s.department !== deptFilter) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          s.id.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.nickname.toLowerCase().includes(q) ||
          s.role.toLowerCase().includes(q)
        );
      }),
    [state.staff, deptFilter, search]
  );

  const selectedStaff = selectedStaffId
    ? state.staff.find((s) => s.id === selectedStaffId)
    : null;

  if (selectedStaff) {
    const monthPrefix = getMonthPrefix(selectedDate);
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

    const monthPaymentsPaise = payments
      .filter((p) => p.date.startsWith(monthPrefix))
      .reduce((acc, p) => acc + p.amountPaise, 0);
    const incentivePaise = Math.round(monthPaymentsPaise * 0.05); // 5% preview incentive calc
    const fullDays = attendance.filter(
      (a) => a.date.startsWith(monthPrefix) && (a.ownerOverrideStatus || a.status) === 'Full day'
    ).length;
    const halfDays = attendance.filter(
      (a) => a.date.startsWith(monthPrefix) && (a.ownerOverrideStatus || a.status) === 'Half day'
    ).length;
    const payableDays = Math.max(fullDays + halfDays * 0.5, 24); // Preview default fallback
    const pfPaise = Math.round(selectedStaff.monthlyBasicPaise * 0.05);
    const netPayablePaise = selectedStaff.monthlyBasicPaise + incentivePaise - pfPaise;

    return (
      <div className="stack">
        <div className="row-between no-print">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectStaff(null)}>
            <ArrowLeft size={14} /> All staff
          </button>
          <span className="badge badge-neutral">{selectedStaff.id}</span>
        </div>

        {/* Photo first, Edit below/beside, then Call/SMS/WhatsApp/Email */}
        <div className="card no-print">
          <div className="row-wrap" style={{ alignItems: 'center', gap: 14 }}>
            <img src={selectedStaff.portraitUrl} alt={selectedStaff.fullName} className="avatar avatar-lg" />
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
                <span className={`badge ${selectedStaff.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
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

        {/* Profile Tabs */}
        <div className="row-wrap no-print">
          <div className="seg-group" style={{ overflowX: 'auto', maxWidth: '100%' }}>
            {(
              [
                ['activity', 'Activity'],
                ['details', 'Details'],
                ['idcard', 'ID card'],
                ['attendance', 'Attendance'],
                ['salary', 'Salary slip'],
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
            <h4 style={{ margin: 0 }}>Complete history</h4>
            {selectedStaff.role === 'Telecaller' && (
              payments.length === 0 ? (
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
              )
            )}
            {selectedStaff.role === 'Video Editor' && (
              editorWork.length === 0 ? (
                <div className="notice">No edited video counts recorded yet.</div>
              ) : (
                editorWork.map((ew) => (
                  <div key={ew.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }}>{formatDateDisplay(ew.date)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ew.note || 'Video work'}</div>
                    </div>
                    <span className="badge badge-green tabular">+{ew.quantity}</span>
                  </div>
                ))
              )
            )}
            {selectedStaff.role === 'Software Developer' && (
              devProjects.length === 0 ? (
                <div className="notice">No completed projects recorded yet.</div>
              ) : (
                devProjects.map((dp) => (
                  <div key={dp.id} className="surface-alt row-between">
                    <div>
                      <div style={{ fontWeight: 700 }}>{dp.projectName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateDisplay(dp.date)}</div>
                    </div>
                    <a href={dp.deploymentUrl} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-xs">
                      Open <ExternalLink size={11} />
                    </a>
                  </div>
                ))
              )
            )}
          </div>
        )}

        {/* Details Tab */}
        {profileTab === 'details' && (
          <div className="card form-grid form-grid-2" style={{ fontSize: 13 }}>
            <div><strong>Joining date:</strong> {formatDateDisplay(selectedStaff.joiningDate)}</div>
            <div><strong>Phone:</strong> {selectedStaff.phone}</div>
            <div><strong>Second phone:</strong> {selectedStaff.secondPhone || '—'}</div>
            <div><strong>WhatsApp:</strong> {selectedStaff.whatsapp || '—'}</div>
            <div><strong>Work email:</strong> {selectedStaff.workEmail || '—'}</div>
            <div><strong>Blood group:</strong> {selectedStaff.bloodGroup}</div>
            <div><strong>Marital status:</strong> {selectedStaff.maritalStatus}</div>
            <div>
              {selectedStaff.maritalStatus === 'Married' ? (
                <><strong>Husband:</strong> {selectedStaff.husbandName || '—'} ({selectedStaff.husbandPhone || '—'})</>
              ) : (
                <><strong>Father:</strong> {selectedStaff.fatherName || '—'} ({selectedStaff.fatherPhone || '—'})</>
              )}
            </div>
            <div><strong>Current address:</strong> {selectedStaff.currentAddress || '—'}</div>
            <div><strong>Aadhaar address:</strong> {selectedStaff.aadhaarAddress || '—'}</div>
            <div>
              <strong>Device:</strong>{' '}
              {selectedStaff.phoneBrand === 'Other' ? selectedStaff.phoneBrandCustom : selectedStaff.phoneBrand}{' '}
              {selectedStaff.phoneSeries} {selectedStaff.phoneModel}
            </div>
            <div>
              <strong>Qualification:</strong> {selectedStaff.qualificationLevel}{' '}
              {selectedStaff.degreeStream} {selectedStaff.specialisation}{' '}
              {selectedStaff.graduationYear ? `(${selectedStaff.graduationYear})` : ''}
            </div>
            <div>
              <strong>Masked Aadhaar:</strong> Front: {selectedStaff.aadhaarFrontUploaded ? 'Uploaded' : 'Missing'} · Back:{' '}
              {selectedStaff.aadhaarBackUploaded ? 'Uploaded' : 'Missing'}
            </div>
            <div><strong>UPI ID:</strong> {selectedStaff.upiId || '—'}</div>
          </div>
        )}

        {/* Printable ID Card (STRICTLY company name, portrait, full name, role, department, ID ONLY) */}
        {profileTab === 'idcard' && (
          <div className="card stack">
            <div className="row-between no-print">
              <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                Printable ID excludes family, Aadhaar, and health details.
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                <Printer size={14} /> Print ID Card
              </button>
            </div>
            <div className="id-card-preview">
              <div className="id-card-header">{state.settings.companyName.toUpperCase()}</div>
              <div className="id-card-body">
                <img src={selectedStaff.portraitUrl} alt={selectedStaff.fullName} className="id-card-photo" />
                <div style={{ fontSize: 18, fontWeight: 800 }}>{selectedStaff.fullName}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0E7A55' }}>{selectedStaff.role}</div>
                <div style={{ fontSize: 12, color: '#4F635B' }}>{selectedStaff.department} Department</div>
                <div
                  style={{
                    marginTop: 6,
                    padding: '4px 14px',
                    borderRadius: 999,
                    background: '#0B3D2E',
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

        {/* Attendance Tab */}
        {profileTab === 'attendance' && (
          <div className="card stack-sm">
            <h4 style={{ margin: 0 }}>Check-in / Check-out logs</h4>
            {attendance.length === 0 ? (
              <div className="notice">No attendance punches recorded yet.</div>
            ) : (
              attendance.map((a) => {
                const effStatus = a.ownerOverrideStatus || a.status;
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
                    <span className="badge badge-green">{effStatus}</span>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Digital Salary Slip Tab */}
        {profileTab === 'salary' && (
          <div className="card stack">
            <div className="row-between no-print">
              <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                Preview salary slip for {monthPrefix}
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                <Printer size={14} /> Download / Print Salary Slip (PDF)
              </button>
            </div>
            <div className="surface-alt stack-sm" style={{ background: '#FFFFFF', color: '#10201A' }}>
              <div className="row-between" style={{ borderBottom: '2px solid #0B3D2E', paddingBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: '#0B3D2E' }}>
                    {state.settings.companyName}
                  </div>
                  <div style={{ fontSize: 11, color: '#4F635B' }}>Monthly Digital Salary Slip · {monthPrefix}</div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12 }}>
                  <strong>{selectedStaff.id}</strong>
                  <div>{selectedStaff.department}</div>
                </div>
              </div>
              <div className="form-grid form-grid-2" style={{ fontSize: 13 }}>
                <div><strong>Name:</strong> {selectedStaff.fullName}</div>
                <div><strong>Role:</strong> {selectedStaff.role}</div>
                <div><strong>Payable Days:</strong> {payableDays} days</div>
                <div><strong>UPI / Transfer:</strong> {selectedStaff.upiId || 'Bank Transfer'}</div>
              </div>
              <table className="data-table">
                <tbody>
                  <tr>
                    <td>Basic Salary</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(selectedStaff.monthlyBasicPaise)}</td>
                  </tr>
                  <tr>
                    <td>Incentives / Bonus (5% collections preview)</td>
                    <td style={{ textAlign: 'right', color: '#0E7A55' }} className="tabular">+{formatINR(incentivePaise)}</td>
                  </tr>
                  <tr>
                    <td>Deductions (PF / Leave / Late)</td>
                    <td style={{ textAlign: 'right', color: '#B42318' }} className="tabular">-{formatINR(pfPaise)}</td>
                  </tr>
                  <tr style={{ fontWeight: 800, fontSize: 15 }}>
                    <td>Net Payable Salary</td>
                    <td style={{ textAlign: 'right', color: '#0B3D2E' }} className="tabular">{formatINR(netPayablePaise)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="seg-group">
          {(['All', 'IT', 'Non-IT'] as const).map((d) => (
            <button
              key={d}
              type="button"
              className={`seg-btn ${deptFilter === d ? 'active' : ''}`}
              onClick={() => setDeptFilter(d)}
            >
              {d === 'All' ? 'All staff' : d}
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
          placeholder="Search by WB ID, name, nickname, or role…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="stack-sm">
        {activeStaff.map((s) => (
          <div key={s.id} className="staff-row" style={{ cursor: 'pointer' }} onClick={() => onSelectStaff(s.id)}>
            <div className="staff-row-main">
              <img src={s.portraitUrl} alt={s.fullName} className="avatar" />
              <div style={{ minWidth: 0 }}>
                <div className="staff-name">
                  {s.fullName}
                  {s.nickname ? <span style={{ color: 'var(--text-subtle)', fontWeight: 600 }}> · {s.nickname}</span> : null}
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
