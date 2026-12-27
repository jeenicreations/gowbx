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
  workingDays: number;
  paidDays: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  latestSlip?: SalarySlipRecord;
  onFinalizeSlip: (slip: Omit<SalarySlipRecord, 'id' | 'finalizedAtUtc'>) => void;
  onRestoreCycle: (staffId: string) => void;
  onClose: () => void;
}

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({
  open,
  staff,
  settings,
  workingDays,
  paidDays,
  presentCount,
  absentCount,
  halfDayCount,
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
  // Owner manually enters salary, incentives, advance/loan (never auto-filled blindly)
  const [basicRs, setBasicRs] = useState('');
  const [hraRs, setHraRs] = useState('');
  const [specialRs, setSpecialRs] = useState('');
  const [convRs, setConvRs] = useState('');
  const [incentiveRs, setIncentiveRs] = useState('');
  const [otRs, setOtRs] = useState('');
  const [advanceRs, setAdvanceRs] = useState('');
  const [otherDedRs, setOtherDedRs] = useState('');
  const [dayStartsDate, setDayStartsDate] = useState(today);
  const [keyNote, setKeyNote] = useState(`Day Starts ${today}`);
  const [securityCode, setSecurityCode] = useState('');
  const [nextTapCount, setNextTapCount] = useState(0); // 5-tap confirmation safety
  const [error, setError] = useState('');

  if (!open) return null;

  const toPaise = (s: string) => Math.max(0, Math.round((Number(s) || 0) * 100));
  const basicPaise = toPaise(basicRs);
  const hraPaise = toPaise(hraRs);
  const specialPaise = toPaise(specialRs);
  const convPaise = toPaise(convRs);
  const incentivePaise = toPaise(incentiveRs);
  const otPaise = toPaise(otRs);
  const grossPaise = basicPaise + hraPaise + specialPaise + convPaise + incentivePaise + otPaise;
  const advanceLoanPaise = toPaise(advanceRs);
  const otherDeductionPaise = toPaise(otherDedRs);
  const netPayablePaise = Math.max(0, grossPaise - advanceLoanPaise - otherDeductionPaise);
  const lopDays = Math.max(0, workingDays - paidDays);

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
      setError('Enter an owner security code / confirmation phrase to finalize.');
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
        keyNote: keyNote.trim() || `Day Starts ${dayStartsDate}`,
        basicPaise,
        hraPaise,
        specialAllowancePaise: specialPaise,
        conveyancePaise: convPaise,
        incentivePaise,
        otPaise,
        advanceLoanPaise,
        otherDeductionPaise,
        netPayablePaise,
        workingDays,
        paidDays,
        lopDays,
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
              Digital Salary Slip · {staff.fullName} ({staff.id})
            </h3>
            <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
              Enter exact figures manually before generating PDF &amp; resetting next cycle.
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-xs" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        {/* Immediate Restore Safety when cycle was finalized */}
        {staff.salaryCycleStartDate && (
          <div className="notice notice-warn row-between no-print" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span>
              Last finalized: <strong>Day Starts {formatDateDisplay(staff.salaryCycleStartDate)}</strong>
              {latestSlip ? ` (${formatINR(latestSlip.netPayablePaise)})` : ''}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => onRestoreCycle(staff.id)}
            >
              <RotateCcw size={12} /> Restore to Active Cycle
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
                <label>Basic Salary (₹) *</label>
                <input type="number" min={0} className="input tabular" placeholder="Enter manually" value={basicRs} onChange={(e) => setBasicRs(e.target.value)} />
              </div>
              <div className="field">
                <label>HRA (₹)</label>
                <input type="number" min={0} className="input tabular" value={hraRs} onChange={(e) => setHraRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Special Allowance (₹)</label>
                <input type="number" min={0} className="input tabular" value={specialRs} onChange={(e) => setSpecialRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Conveyance / Medical (₹)</label>
                <input type="number" min={0} className="input tabular" value={convRs} onChange={(e) => setConvRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Bonus / Incentives for {staff.id} (₹)</label>
                <input type="number" min={0} className="input tabular" value={incentiveRs} onChange={(e) => setIncentiveRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Overtime (OT) (₹)</label>
                <input type="number" min={0} className="input tabular" value={otRs} onChange={(e) => setOtRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Salary Advance / Loan Deduction (₹)</label>
                <input type="number" min={0} className="input tabular" value={advanceRs} onChange={(e) => setAdvanceRs(e.target.value)} />
              </div>
              <div className="field">
                <label>Other Deductions (PF/Leave) (₹)</label>
                <input type="number" min={0} className="input tabular" value={otherDedRs} onChange={(e) => setOtherDedRs(e.target.value)} />
              </div>
            </div>

            <div className="surface-alt row-between">
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>Net Payable Preview</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }} className="tabular">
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
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { setNextTapCount(0); setStep('confirm'); }}>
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
              Finalizing marks this salary paid and sets <strong>Day Starts {formatDateDisplay(dayStartsDate)}</strong>{' '}
              as the reset date for the next cycle. Tap <strong>Next</strong> 5 times to confirm safely.
            </div>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Day Starts Date (next cycle)</label>
                <input
                  type="date"
                  className="input"
                  value={dayStartsDate}
                  onChange={(e) => {
                    setDayStartsDate(e.target.value);
                    setKeyNote(`Day Starts ${e.target.value}`);
                  }}
                />
              </div>
              <div className="field">
                <label>Key Note</label>
                <input className="input" value={keyNote} onChange={(e) => setKeyNote(e.target.value)} />
              </div>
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
                <CheckCircle2 size={12} /> Payslip Ready
              </span>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep('entry')}>
                  Edit figures
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> Download / Print PDF
                </button>
              </div>
            </div>

            {/* Official Printable Payslip */}
            <div
              style={{
                background: '#FFFFFF',
                color: '#111827',
                border: '1.5px solid #3B0764',
                borderRadius: 12,
                overflow: 'hidden',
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
                  style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover', border: '2px solid #4C1D95' }}
                />
              </div>

              <div className="form-grid form-grid-2" style={{ fontSize: 12 }}>
                <div><strong>Name:</strong> {staff.fullName}</div>
                <div><strong>Employee ID:</strong> {staff.id}</div>
                <div><strong>Designation:</strong> {staff.role}</div>
                <div><strong>Department:</strong> {staff.department}</div>
                <div><strong>Date of Joining:</strong> {formatDateDisplay(staff.joiningDate)}</div>
                <div><strong>PAN:</strong> {staff.panNumber || '—'}</div>
                <div><strong>Bank:</strong> {staff.bankName || '—'} ({staff.bankBranch || '—'})</div>
                <div><strong>A/C &amp; IFSC:</strong> {staff.bankAccountNo || '—'} / {staff.bankIfsc || '—'}</div>
              </div>

              <div style={{ fontSize: 11, background: '#F3F4F6', padding: '6px 10px', borderRadius: 6 }}>
                <strong>Attendance Summary:</strong> Working Days: {workingDays} · Paid Days: {paidDays} ·
                LOP: {lopDays} · Present: {presentCount} · Absent: {absentCount} · Half-Day: {halfDayCount}
              </div>

              <table className="data-table" style={{ fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>Earnings</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Deductions</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Basic Salary</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(basicPaise)}</td>
                    <td>Salary Advance / Loan</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(advanceLoanPaise)}</td>
                  </tr>
                  <tr>
                    <td>HRA</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(hraPaise)}</td>
                    <td>Other Deductions</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(otherDeductionPaise)}</td>
                  </tr>
                  <tr>
                    <td>Special Allowance</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(specialPaise)}</td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr>
                    <td>Conveyance / Medical</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(convPaise)}</td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr>
                    <td><strong>Incentive ({staff.id})</strong></td>
                    <td style={{ textAlign: 'right', color: '#0E7A55' }} className="tabular"><strong>{formatINR(incentivePaise)}</strong></td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr>
                    <td>Overtime (OT)</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(otPaise)}</td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr style={{ fontWeight: 800, background: '#F9FAFB' }}>
                    <td>Gross Earnings</td>
                    <td style={{ textAlign: 'right' }} className="tabular">{formatINR(grossPaise)}</td>
                    <td>Net Payable</td>
                    <td style={{ textAlign: 'right', color: '#1E1038', fontSize: 14 }} className="tabular">
                      {formatINR(netPayablePaise)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ fontSize: 12 }}>
                <strong>Amount in Words:</strong> {numberToIndianWords(netPayablePaise / 100)}
              </div>

              <div className="row-between" style={{ alignItems: 'flex-end', paddingTop: 8 }}>
                <div style={{ fontSize: 11, color: '#6B7280' }}>
                  <div>Founder: <strong>{settings.founderName}</strong></div>
                  <div>This is a computer-generated payslip.</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <img src="/wb-stamp.svg" alt="World Building Proprietor Stamp & Signature" style={{ height: 68 }} />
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
