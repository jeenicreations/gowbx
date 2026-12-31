import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Download,
  FileText,
  MessageCircle,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { AppState, LeaveRequest } from '../types';
import {
  ATTENDANCE_START_DATE,
  addDaysToDateKey,
  csvSafeCell,
  formatINR,
  getMonthPrefix,
  parseRupeesToPaise,
} from '../utils/format';

interface OperationsHubViewProps {
  state: AppState;
  selectedDate: string;
  isAdminFounder: boolean;
  onBack: () => void;
  onAddAdvance: (staffId: string, date: string, amountPaise: number, note: string) => void;
  onSubmitLeave: (staffId: string, date: string, type: LeaveRequest['type'], reason: string) => void;
  onReviewLeave: (req: LeaveRequest, status: 'Approved' | 'Rejected') => void;
  onToast: (msg: string) => void;
}

export const OperationsHubView: React.FC<OperationsHubViewProps> = ({
  state,
  selectedDate,
  isAdminFounder,
  onBack,
  onAddAdvance,
  onSubmitLeave,
  onReviewLeave,
  onToast,
}) => {
  const [tab, setTab] = useState<'leaderboard' | 'payroll' | 'leaves'>(
    isAdminFounder ? 'payroll' : 'leaderboard'
  );
  const [monthPrefix, setMonthPrefix] = useState(getMonthPrefix(selectedDate));

  // Advance form state
  const [advStaffId, setAdvStaffId] = useState(state.staff[0]?.id || 'WB001');
  const [advAmountRs, setAdvAmountRs] = useState('');
  const [advNote, setAdvNote] = useState('');

  // Leave request form state
  const [lvStaffId, setLvStaffId] = useState(state.staff[0]?.id || 'WB001');
  const [lvDate, setLvDate] = useState(selectedDate);
  const [lvType, setLvType] = useState<LeaveRequest['type']>('Full Day Leave');
  const [lvReason, setLvReason] = useState('');

  const activeStaff = useMemo(() => state.staff.filter((s) => s.active), [state.staff]);
  const weekStart = addDaysToDateKey(selectedDate, -6);

  // Leaderboard calculations (current week & month)
  const leaderboard = useMemo(() => {
    const tcMonth = activeStaff
      .filter((s) => s.role === 'Telecaller')
      .map((s) => {
        const monthPaise = state.payments
          .filter((p) => !p.deletedAt && p.staffId === s.id && p.date.startsWith(monthPrefix))
          .reduce((sum, p) => sum + p.amountPaise, 0);
        const weekPaise = state.payments
          .filter((p) => !p.deletedAt && p.staffId === s.id && p.date >= weekStart && p.date <= selectedDate)
          .reduce((sum, p) => sum + p.amountPaise, 0);
        return { staff: s, monthPaise, weekPaise };
      })
      .sort((a, b) => b.monthPaise - a.monthPaise);

    const edMonth = activeStaff
      .filter((s) => s.role === 'Video Editor')
      .map((s) => {
        const monthLogs = state.editorWork.filter(
          (w) => !w.deletedAt && w.staffId === s.id && w.date.startsWith(monthPrefix)
        );
        const weekLogs = state.editorWork.filter(
          (w) => !w.deletedAt && w.staffId === s.id && w.date >= weekStart && w.date <= selectedDate
        );
        const sumByTag = (logs: typeof monthLogs, tag: string) =>
          logs
            .filter((l) => (l.note || '').toLowerCase().includes(tag))
            .reduce((sum, l) => sum + l.quantity, 0);
        return {
          staff: s,
          monthVideos: monthLogs.reduce((sum, l) => sum + l.quantity, 0),
          weekVideos: weekLogs.reduce((sum, l) => sum + l.quantity, 0),
          visualCount: sumByTag(monthLogs, 'visual'),
          strongCount: sumByTag(monthLogs, 'strong'),
          modelVisualCount: sumByTag(monthLogs, 'model'),
        };
      })
      .sort((a, b) => b.monthVideos - a.monthVideos);

    return {
      topTcMonth: tcMonth[0],
      topTcWeek: [...tcMonth].sort((a, b) => b.weekPaise - a.weekPaise)[0],
      topEdMonth: edMonth[0],
      topEdWeek: [...edMonth].sort((a, b) => b.weekVideos - a.weekVideos)[0],
      tcMonth,
      edMonth,
    };
  }, [activeStaff, state.payments, state.editorWork, monthPrefix, weekStart, selectedDate]);

  // Automatic Payroll calculations
  const payrollRows = useMemo(() => {
    return activeStaff.map((s) => {
      const monthAtt = state.attendance.filter(
        (a) =>
          !a.deletedAt &&
          a.staffId === s.id &&
          a.date >= ATTENDANCE_START_DATE &&
          a.date.startsWith(monthPrefix)
      );
      const fullDays = monthAtt.filter(
        (a) => (a.ownerOverrideStatus || a.status) === 'Full day'
      ).length;
      const halfDays = monthAtt.filter(
        (a) => (a.ownerOverrideStatus || a.status) === 'Half day'
      ).length;
      const lateCount = monthAtt.filter((a) => a.isLate).length;

      const monthlyBasePaise = s.monthlyBasicPaise || 0;
      const dailyRatePaise = Math.round(monthlyBasePaise / 30);
      const attendancePayPaise =
        fullDays * dailyRatePaise + Math.round(halfDays * 0.5 * dailyRatePaise);

      const collectionsPaise = state.payments
        .filter((p) => !p.deletedAt && p.staffId === s.id && p.date.startsWith(monthPrefix))
        .reduce((sum, p) => sum + p.amountPaise, 0);
      const videosCount = state.editorWork
        .filter((w) => !w.deletedAt && w.staffId === s.id && w.date.startsWith(monthPrefix))
        .reduce((sum, w) => sum + w.quantity, 0);
      // 10% telecaller incentive default estimate or ₹50/video for editors
      const incentivePaise =
        s.role === 'Telecaller'
          ? Math.round(collectionsPaise * 0.1)
          : s.role === 'Video Editor'
          ? videosCount * 5000
          : 0;

      const advancesPaise = (state.emergencyEntries || [])
        .filter((e) => e.staffId === s.id && e.date.startsWith(monthPrefix))
        .reduce((sum, e) => sum + e.amountPaise, 0);

      const netPayablePaise = Math.max(0, attendancePayPaise + incentivePaise - advancesPaise);

      return {
        staff: s,
        fullDays,
        halfDays,
        lateCount,
        dailyRatePaise,
        attendancePayPaise,
        collectionsPaise,
        videosCount,
        incentivePaise,
        advancesPaise,
        netPayablePaise,
      };
    });
  }, [activeStaff, state.attendance, state.payments, state.editorWork, state.emergencyEntries, monthPrefix]);

  const handlePrintPayslip = (row: (typeof payrollRows)[number]) => {
    const win = window.open('', '_blank', 'width=720,height=900');
    if (!win) {
      onToast('Allow pop-ups to generate PDF payslip.');
      return;
    }
    const html = `<!doctype html><html><head><title>Payslip - ${row.staff.fullName}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 32px; color: #111; }
        .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111; padding-bottom: 14px; margin-bottom: 20px; }
        .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
        .total { font-size: 20px; font-weight: 800; margin-top: 16px; border-top: 2px solid #111; padding-top: 12px; display: flex; justify-content: space-between; }
      </style></head><body>
      <div class="hdr">
        <div><h1 style="margin:0;letter-spacing:2px;">WORLD BUILDING</h1><div style="font-size:12px;color:#555;">GST: ${state.settings.gstNumber} · ${state.settings.companyEmail}</div></div>
        <div style="text-align:right;font-size:13px;"><strong>PAYSLIP</strong><br/>Month: ${monthPrefix}</div>
      </div>
      <div class="row"><span><strong>Employee:</strong> ${row.staff.fullName} (${row.staff.id})</span><span><strong>Role:</strong> ${row.staff.role} (${row.staff.department})</span></div>
      <div class="row"><span><strong>Attendance:</strong> ${row.fullDays} Full Days · ${row.halfDays} Half Days · ${row.lateCount} Late</span><span><strong>Daily Rate:</strong> ${formatINR(row.dailyRatePaise)}</span></div>
      <div class="row"><span>Attendance Earnings</span><span>${formatINR(row.attendancePayPaise)}</span></div>
      <div class="row"><span>${row.staff.role === 'Video Editor' ? `Video Output Payout (${row.videosCount} vids)` : 'Telecaller Incentives'}</span><span>${formatINR(row.incentivePaise)}</span></div>
      <div class="row"><span>Less: Salary Advances / Deductions</span><span>-${formatINR(row.advancesPaise)}</span></div>
      <div class="total"><span>NET PAYABLE</span><span>${formatINR(row.netPayablePaise)}</span></div>
      <p style="margin-top:40px;font-size:11px;color:#666;">Generated by WORLD BUILDING Operations · Ongole Branch 1 & 2</p>
      <script>window.print();</script>
    </body></html>`;
    win.document.write(html);
    win.document.close();
  };

  const handleShareWhatsApp = (row: (typeof payrollRows)[number]) => {
    const phone = (row.staff.whatsapp || row.staff.phone || '').replace(/\D/g, '');
    const text = `WORLD BUILDING Payslip (${monthPrefix})\nName: ${row.staff.fullName} (${row.staff.id})\nRole: ${row.staff.role}\nAttendance: ${row.fullDays} Full, ${row.halfDays} Half, ${row.lateCount} Late\nEarnings: ${formatINR(row.attendancePayPaise)}\nIncentives/Videos: ${formatINR(row.incentivePaise)}\nAdvances: -${formatINR(row.advancesPaise)}\nNet Payable: ${formatINR(row.netPayablePaise)}`;
    const url = phone
      ? `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadMonthlyCsv = () => {
    const headers = [
      'Staff ID',
      'Full Name',
      'Role',
      'Department',
      'Full Days',
      'Half Days',
      'Late Count',
      'Collections (INR)',
      'Videos Completed',
      'Advances (INR)',
      'Net Payable (INR)',
    ];
    const lines = [
      headers.map(csvSafeCell).join(','),
      ...payrollRows.map((r) =>
        [
          r.staff.id,
          r.staff.fullName,
          r.staff.role,
          r.staff.department,
          String(r.fullDays),
          String(r.halfDays),
          String(r.lateCount),
          (r.collectionsPaise / 100).toFixed(2),
          String(r.videosCount),
          (r.advancesPaise / 100).toFixed(2),
          (r.netPayablePaise / 100).toFixed(2),
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worldbuilding-monthly-report-${monthPrefix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloaded monthly report (${monthPrefix}) CSV`);
  };

  const leaveRequests = (state.leaveRequests || [])
    .slice()
    .sort((a, b) => (b.createdAtUtc || '').localeCompare(a.createdAtUtc || ''));

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-xs" onClick={onBack}>
            <ArrowLeft size={14} /> Back
          </button>
          <strong style={{ fontSize: 16 }}>Payroll, Targets &amp; Leaves</strong>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input
            type="month"
            className="input"
            style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
            value={monthPrefix}
            onChange={(e) => setMonthPrefix(e.target.value)}
          />
          {isAdminFounder && (
            <button type="button" className="btn btn-primary btn-xs" onClick={handleDownloadMonthlyCsv}>
              <Download size={13} /> Download Monthly Report
            </button>
          )}
        </div>
      </div>

      <div className="seg-group" style={{ width: 'fit-content' }}>
        {isAdminFounder && (
          <button
            type="button"
            className={`seg-btn ${tab === 'payroll' ? 'active' : ''}`}
            onClick={() => setTab('payroll')}
          >
            <Wallet size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Payroll
          </button>
        )}
        <button
          type="button"
          className={`seg-btn ${tab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setTab('leaderboard')}
        >
          <Trophy size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          Leaderboard &amp; Targets
        </button>
        <button
          type="button"
          className={`seg-btn ${tab === 'leaves' ? 'active' : ''}`}
          onClick={() => setTab('leaves')}
        >
          <CalendarClock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          Leaves ({leaveRequests.filter((l) => l.status === 'Pending').length})
        </button>
      </div>

      {/* PAYROLL & ADVANCES (ADMIN/FOUNDER ONLY) */}
      {tab === 'payroll' && isAdminFounder && (
        <div className="stack">
          <div className="card stack-sm">
            <strong style={{ fontSize: 14 }}>Log Salary Advance / Deduction</strong>
            <div className="form-grid form-grid-3">
              <select
                className="select"
                value={advStaffId}
                onChange={(e) => setAdvStaffId(e.target.value)}
              >
                {activeStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.id})
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="decimal"
                className="input tabular"
                placeholder="Amount (₹)"
                value={advAmountRs}
                onChange={(e) => setAdvAmountRs(e.target.value)}
              />
              <div className="row">
                <input
                  className="input"
                  placeholder="Note / reason"
                  value={advNote}
                  onChange={(e) => setAdvNote(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const paise = parseRupeesToPaise(advAmountRs);
                    if (!paise) {
                      onToast('Enter a valid advance amount.');
                      return;
                    }
                    onAddAdvance(advStaffId, selectedDate, paise, advNote.trim() || 'Salary Advance');
                    setAdvAmountRs('');
                    setAdvNote('');
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>

          <div className="stack-sm">
            {payrollRows.map((row) => (
              <div key={row.staff.id} className="card stack-sm">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{row.staff.fullName}</strong>{' '}
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      ({row.staff.id} · {row.staff.role})
                    </span>
                    <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                      Full: {row.fullDays} · Half/Pending: {row.halfDays} · Late: {row.lateCount}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Net Payable</div>
                    <strong className="tabular" style={{ fontSize: 17 }}>
                      {formatINR(row.netPayablePaise)}
                    </strong>
                  </div>
                </div>
                <div className="row-wrap" style={{ fontSize: 11, color: 'var(--text-muted)', gap: 12 }}>
                  <span>Base/Att: {formatINR(row.attendancePayPaise)}</span>
                  <span>Incentive/Vid: +{formatINR(row.incentivePaise)}</span>
                  <span>Advances: -{formatINR(row.advancesPaise)}</span>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={() => handlePrintPayslip(row)}
                  >
                    <FileText size={12} /> Generate PDF Payslip
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => handleShareWhatsApp(row)}
                  >
                    <MessageCircle size={12} /> Share on WhatsApp
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LEADERBOARD & TARGETS */}
      {tab === 'leaderboard' && (
        <div className="stack">
          <div className="card stack-sm">
            <strong style={{ fontSize: 14 }}>🏆 Top Performers Leaderboard</strong>
            <div className="form-grid form-grid-2">
              <div className="surface-alt stack-sm">
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  #1 TELECALLER (MONTH)
                </div>
                <strong>{leaderboard.topTcMonth?.staff.fullName || 'No data yet'}</strong>
                {isAdminFounder && leaderboard.topTcMonth && (
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    {formatINR(leaderboard.topTcMonth.monthPaise)}
                  </div>
                )}
              </div>
              <div className="surface-alt stack-sm">
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  #1 EDITOR (MONTH)
                </div>
                <strong>{leaderboard.topEdMonth?.staff.fullName || 'No data yet'}</strong>
                {leaderboard.topEdMonth && (
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    {leaderboard.topEdMonth.monthVideos} videos completed
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card stack-sm">
            <strong style={{ fontSize: 14 }}>Editor Video Output Targets (Visual / Strong / Model+Visual)</strong>
            {leaderboard.edMonth.length === 0 ? (
              <div className="notice">No editors found.</div>
            ) : (
              leaderboard.edMonth.map((e) => {
                const pct = Math.min(100, Math.round((e.monthVideos / 60) * 100));
                return (
                  <div key={e.staff.id} className="surface-alt stack-sm">
                    <div className="row-between">
                      <span style={{ fontWeight: 700, fontSize: 13 }}>
                        {e.staff.fullName} ({e.staff.id})
                      </span>
                      <span className="tabular" style={{ fontSize: 12 }}>
                        {e.monthVideos} / 60 vids ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: 6, background: 'rgba(15,23,42,0.08)', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: '#4338CA' }} />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Visual: {e.visualCount} · Strong: {e.strongCount} · Model+Visual: {e.modelVisualCount}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* LEAVE / PERMISSION REQUESTS */}
      {tab === 'leaves' && (
        <div className="stack">
          <div className="card stack-sm">
            <strong style={{ fontSize: 14 }}>New Leave / Permission Request</strong>
            <div className="form-grid form-grid-2">
              <select className="select" value={lvStaffId} onChange={(e) => setLvStaffId(e.target.value)}>
                {activeStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.id})
                  </option>
                ))}
              </select>
              <input
                type="date"
                className="input"
                min={ATTENDANCE_START_DATE}
                value={lvDate}
                onChange={(e) => setLvDate(e.target.value)}
              />
              <select
                className="select"
                value={lvType}
                onChange={(e) => setLvType(e.target.value as LeaveRequest['type'])}
              >
                <option value="Full Day Leave">Full Day Leave</option>
                <option value="Half Day">Half Day</option>
                <option value="Permission">Permission</option>
              </select>
              <input
                className="input"
                placeholder="Reason"
                value={lvReason}
                onChange={(e) => setLvReason(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: 'fit-content' }}
              onClick={() => {
                onSubmitLeave(lvStaffId, lvDate, lvType, lvReason.trim() || 'Requested');
                setLvReason('');
              }}
            >
              Submit Request
            </button>
          </div>

          <div className="stack-sm">
            {leaveRequests.length === 0 ? (
              <div className="notice">No leave requests yet.</div>
            ) : (
              leaveRequests.map((req) => {
                const staff = state.staff.find((s) => s.id === req.staffId);
                return (
                  <div key={req.id} className="card row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>{staff?.fullName || req.staffId}</strong> · {req.type}
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {req.date} · {req.reason}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      {req.status === 'Pending' ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => onReviewLeave(req, 'Approved')}
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-xs"
                            onClick={() => onReviewLeave(req, 'Rejected')}
                          >
                            <X size={12} /> Reject
                          </button>
                        </>
                      ) : (
                        <span
                          className={`badge ${req.status === 'Approved' ? 'badge-success' : 'badge-danger'}`}
                        >
                          {req.status}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
