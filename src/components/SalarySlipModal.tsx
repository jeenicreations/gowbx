import React, { useState } from 'react';
import { Printer, X, Lock, RotateCcw, CheckCircle2 } from 'lucide-react';
import { AppSettings, SalarySlipRecord, StaffMember } from '../types';
import {
  formatDateDisplay,
  formatINR,
  getTodayIST,
  numberToIndianWords,
} from '../utils/format';
import { verifyPasswordWithSalt } from '../utils/security';

interface SalarySlipModalProps {
  open: boolean;
  staff: StaffMember;
  settings: AppSettings;
  autoIncentivePaise: number;
  autoEmergencyPaise: number;
  latestSlip?: SalarySlipRecord;
  onFinalizeSlip: (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => void;
  onRestoreCycle: (staffId: string) => void;
  onClose: () => void;
}

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({
  open,
  staff,
  settings,
  autoIncentivePaise,
  autoEmergencyPaise,
  latestSlip,
  onFinalizeSlip,
  onRestoreCycle,
  onClose,
}) => {
  const today = getTodayIST();
  const [step, setStep] = useState<'entry' | 'confirm' | 'preview'>('entry');
  const [monthLabel, setMonthLabel] = useState(
    new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date())
  );
  // ONLY 3 components: Manual Salary, Auto-pulled Incentives, Auto-synced Emergency
  const [salaryRs, setSalaryRs] = useState('');
  // Default Day Starts to tomorrow (Day 1 of next cycle) when resetting
  const [dayStartsDate, setDayStartsDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [keyNote, setKeyNote] = useState(`Day Starts: ${today}`);
  const [securityCode, setSecurityCode] = useState('');
  const [nextTapCount, setNextTapCount] = useState(0);
  const [error, setError] = useState('');

  if (!open) return null;

  const salaryPaise = Math.max(0, Math.round((Number(salaryRs) || 0) * 100));
  const netPayablePaise = Math.max(0, salaryPaise + autoIncentivePaise - autoEmergencyPaise);

  const handleConfirmNextTap = async () => {
    setError('');
    if (settings.deletionPasswordHash && settings.deletionPasswordSalt) {
      const ok = await verifyPasswordWithSalt(
        securityCode,
        settings.deletionPasswordSalt,
        settings.deletionPasswordHash
      );
      if (!ok) {
        setError('Invalid owner security code.');
        return;
      }
    } else if (!securityCode.trim()) {
      setError('Enter an owner security code / confirmation phrase.');
      return;
    }

    const nextCount = nextTapCount + 1;
    setNextTapCount(nextCount);
    if (nextCount >= 5) {
      onFinalizeSlip({
        staffId: staff.id,
        monthLabel,
        paidDate: today,
        dayStartsDate,
        keyNote: keyNote.trim() || `Day Starts: ${dayStartsDate}`,
        salaryPaise,
        incentivePaise: autoIncentivePaise,
        emergencyPaise: autoEmergencyPaise,
        netPayablePaise,
      });
      setStep('preview');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet modal-sheet-lg stack">
        <div className="row-between no-print">
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              Salary Slip · {staff.fullName} ({staff.id})
            </h3>
            <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
              Simplified payslip: Salary + Auto Incentives − Emergency only.
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-xs" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        {staff.salaryCycleStartDate && (
          <div className="notice notice-warn row-between no-print" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span>
              Last finalized: <strong>Day Starts: {formatDateDisplay(staff.salaryCycleStartDate)}</strong>
              {latestSlip ? ` (${formatINR(latestSlip.netPayablePaise)})` : ''}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => onRestoreCycle(staff.id)}
            >
              <RotateCcw size={12} /> Restore
            </button>
          </div>
        )}

        {step === 'entry' && (
          <div className="stack-sm">
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Month &amp; Year</label>
                <input className="input" value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)} />
              </div>
              <div className="field">
                <label>Salary (Base Pay ₹) — Enter manually</label>
                <input
                  type="number"
                  min={0}
                  className="input tabular"
                  placeholder="e.g. 18000"
                  value={salaryRs}
                  onChange={(e) => setSalaryRs(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="surface-alt">
                <div style={{ fontSize: 11, color: 'var(--text-subtle)', fontWeight: 700 }}>
                  INCENTIVES ({staff.id} · AUTO-PULLED)
                </div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }}>
                  +{formatINR(autoIncentivePaise)}
                </div>
              </div>
              <div className="surface-alt">
                <div style={{ fontSize: 11, color: 'var(--text-subtle)', fontWeight: 700 }}>
                  EMERGENCY (AUTO-SYNCED FROM PROFILE)
                </div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--danger)' }}>
                  −{formatINR(autoEmergencyPaise)}
                </div>
              </div>
            </div>

            <div className="field">
              <label>Day Starts (Next cycle start date)</label>
              <input
                type="date"
                className="input"
                value={dayStartsDate}
                onChange={(e) => {
                  setDayStartsDate(e.target.value);
                  setKeyNote(`Day Starts: ${e.target.value}`);
                }}
              />
            </div>

            <div className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-subtle)', fontWeight: 700 }}>NET PAYABLE</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-text)' }} className="tabular">
                  {formatINR(netPayablePaise)}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {numberToIndianWords(netPayablePaise / 100)}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep('preview')}>
                  Preview PDF
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setNextTapCount(0);
                    setStep('confirm');
                  }}
                >
                  Done → Finalize
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'confirm' && (
          <div className="stack-sm">
            <div className="notice notice-danger">
              <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              Confirming sets <strong>Day Starts: {formatDateDisplay(dayStartsDate)}</strong> and resets
              the employee&apos;s cycle fresh from that date. Tap <strong>Next</strong> 5 times to confirm.
            </div>
            <div className="field">
              <label>Key Note</label>
              <input className="input" value={keyNote} onChange={(e) => setKeyNote(e.target.value)} />
            </div>
            <div className="field">
              <label>Owner Security Code</label>
              <input
                type="password"
                className="input"
                placeholder="Enter owner security code"
                value={securityCode}
                onChange={(e) => setSecurityCode(e.target.value)}
              />
            </div>
            {error && <div className="notice notice-danger">{error}</div>}
            <div className="row-between">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep('entry')}>
                Back
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleConfirmNextTap}>
                Next ({nextTapCount}/5)
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="stack-sm">
            <div className="row-between no-print">
              <span className="badge badge-green">
                <CheckCircle2 size={12} /> Salary Slip Ready
              </span>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep('entry')}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    // Auto-archive completed cycle & reset employee Data Link to Day 1 immediately on download!
                    if (!staff.salaryCycleStartDate || staff.salaryCycleStartDate !== dayStartsDate) {
                      onFinalizeSlip({
                        staffId: staff.id,
                        monthLabel,
                        paidDate: today,
                        dayStartsDate,
                        keyNote: keyNote.trim() || `Day Starts: ${dayStartsDate}`,
                        salaryPaise,
                        incentivePaise: autoIncentivePaise,
                        emergencyPaise: autoEmergencyPaise,
                        netPayablePaise,
                      });
                    }
                    window.print();
                  }}
                >
                  <Printer size={14} /> Download / Print PDF (Auto-Reset Day 1)
                </button>
              </div>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                color: '#111827',
                border: '1.5px solid #3B0764',
                borderRadius: 12,
                padding: 16,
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
                  gap: 12,
                }}
              >
                <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 42 }} />
                <div style={{ textAlign: 'right', fontSize: 11, lineHeight: 1.4 }}>
                  <div style={{ fontWeight: 800 }}>GST: {settings.gstNumber}</div>
                  <div>{settings.companyEmail}</div>
                  <div>{settings.registeredAddress}</div>
                </div>
              </div>

              <div className="row-between" style={{ borderBottom: '1px solid #E5E7EB', paddingBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>Payslip for {monthLabel}</div>
                  <div style={{ fontSize: 11, color: '#4B5563' }}>Founder: {settings.founderName}</div>
                </div>
                <img
                  src={staff.portraitUrl}
                  alt={staff.fullName}
                  style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', border: '2px solid #4C1D95' }}
                />
              </div>

              <div className="form-grid form-grid-2" style={{ fontSize: 12 }}>
                <div><strong>Name:</strong> {staff.fullName}</div>
                <div><strong>Employee ID:</strong> {staff.id}</div>
                <div><strong>Department:</strong> {staff.department}</div>
                <div><strong>Role:</strong> {staff.role}</div>
                <div><strong>Bank:</strong> {staff.bankName || '—'} ({staff.bankBranch || '—'})</div>
                <div><strong>A/C &amp; IFSC:</strong> {staff.bankAccountNo || '—'} / {staff.bankIfsc || '—'}</div>
              </div>

              <table className="data-table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Component</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Salary (Base Pay)</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(salaryPaise)}</td>
                  </tr>
                  <tr>
                    <td>Incentives ({staff.id})</td>
                    <td style={{ textAlign: 'right', color: '#0E7A55' }} className="tabular">
                      +{formatINR(autoIncentivePaise)}
                    </td>
                  </tr>
                  <tr>
                    <td>Emergency (Advance / Deduction)</td>
                    <td style={{ textAlign: 'right', color: '#B42318' }} className="tabular">
                      −{formatINR(autoEmergencyPaise)}
                    </td>
                  </tr>
                  <tr style={{ fontWeight: 800, background: '#F9FAFB', fontSize: 15 }}>
                    <td>Net Payable Salary</td>
                    <td style={{ textAlign: 'right', color: '#1E1038' }} className="tabular">
                      {formatINR(netPayablePaise)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ fontSize: 12 }}>
                <strong>Amount in Words:</strong> {numberToIndianWords(netPayablePaise / 100)}
              </div>
              <div style={{ fontSize: 12, color: '#4B5563' }}>
                <strong>Day Starts:</strong> {formatDateDisplay(dayStartsDate)}
              </div>

              <div className="row-between" style={{ alignItems: 'flex-end', paddingTop: 8 }}>
                <div style={{ fontSize: 11, color: '#6B7280' }}>
                  <div>Founder: <strong>{settings.founderName}</strong></div>
                  <div>This is a computer-generated payslip.</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <img src="/wb-stamp.svg" alt="World Building Stamp & Signature" style={{ height: 68 }} />
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#1E40AF' }}>Authorised Signatory</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
