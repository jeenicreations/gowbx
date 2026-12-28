import React, { useMemo, useState } from 'react';
import { Bell, Phone, MessageCircle, Printer, Mic } from 'lucide-react';
import { AppState, StaffMember } from '../types';
import { addDaysToDateKey, formatINR, toWhatsAppUrl } from '../utils/format';

interface WeeklySteveCardProps {
  state: AppState;
  selectedDate: string;
  onAskSteveRead: () => void;
  onOpenWeeklyPdf: () => void;
}

export const WeeklySteveCard: React.FC<WeeklySteveCardProps> = ({
  state,
  selectedDate,
  onAskSteveRead,
  onOpenWeeklyPdf,
}) => {
  const [scheduleLabel] = useState('Sunday 9:00 PM IST');
  const weekStart = addDaysToDateKey(selectedDate, -6);

  const summary = useMemo(() => {
    const active = state.staff.filter((s) => s.active);

    const calcTelecallers = (dept: 'IT' | 'Non-IT') => {
      const members = active.filter((s) => s.department === dept && s.role === 'Telecaller');
      const rows = members.map((s) => ({
        staff: s,
        val: state.payments
          .filter((p) => !p.deletedAt && p.staffId === s.id && p.date >= weekStart && p.date <= selectedDate)
          .reduce((a, p) => a + p.amountPaise, 0),
      }));
      rows.sort((a, b) => b.val - a.val);
      const total = rows.reduce((a, r) => a + r.val, 0);
      const avg = rows.length ? total / rows.length : 0;
      return {
        rows,
        total,
        avg,
        top: rows[0] || null,
        least: rows.length ? rows[rows.length - 1] : null,
      };
    };

    const itTc = calcTelecallers('IT');
    const nonItTc = calcTelecallers('Non-IT');

    const editors = active.filter((s) => s.role === 'Video Editor').map((s) => ({
      staff: s,
      val: state.editorWork
        .filter((w) => !w.deletedAt && w.staffId === s.id && w.date >= weekStart && w.date <= selectedDate)
        .reduce((a, w) => a + w.quantity, 0),
    }));
    editors.sort((a, b) => b.val - a.val);

    const devs = active.filter((s) => s.role === 'Software Developer').map((s) => ({
      staff: s,
      val: state.devProjects.filter(
        (d) => !d.deletedAt && d.staffId === s.id && d.date >= weekStart && d.date <= selectedDate
      ).length,
    }));
    devs.sort((a, b) => b.val - a.val);

    // Collect Needs Attention (Least this week) spotlight items
    const attention: Array<{ staff: StaffMember; label: string; pctVsAvg: number }> = [];
    if (itTc.least) {
      const pct = itTc.avg > 0 ? Math.round(((itTc.least.val - itTc.avg) / itTc.avg) * 100) : 0;
      attention.push({ staff: itTc.least.staff, label: formatINR(itTc.least.val), pctVsAvg: pct });
    }
    if (nonItTc.least) {
      const pct =
        nonItTc.avg > 0 ? Math.round(((nonItTc.least.val - nonItTc.avg) / nonItTc.avg) * 100) : 0;
      attention.push({
        staff: nonItTc.least.staff,
        label: formatINR(nonItTc.least.val),
        pctVsAvg: pct,
      });
    }
    if (editors.length > 0) {
      const leastEd = editors[editors.length - 1];
      const edAvg = editors.reduce((a, e) => a + e.val, 0) / editors.length;
      const pct = edAvg > 0 ? Math.round(((leastEd.val - edAvg) / edAvg) * 100) : 0;
      attention.push({ staff: leastEd.staff, label: `${leastEd.val} videos`, pctVsAvg: pct });
    }

    return {
      itTc,
      nonItTc,
      editors,
      devs,
      attention,
    };
  }, [state, selectedDate, weekStart]);

  if (state.staff.filter((s) => s.active).length === 0) return null;

  return (
    <div className="card stack-sm" aria-label="Steve Weekly Performance Update">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
        <div className="row" style={{ gap: 6 }}>
          <Bell size={15} color="#0F172A" />
          <strong style={{ fontSize: 13 }}>Weekly Report — Captain Rogers</strong>
        </div>
        <span className="badge badge-neutral">{scheduleLabel}</span>
      </div>

      <div className="form-grid form-grid-2" style={{ fontSize: 12 }}>
        <div className="surface-alt">
          <div style={{ fontWeight: 700 }}>IT Telecallers</div>
          <div className="tabular">Total: {formatINR(summary.itTc.total)}</div>
          <div style={{ color: '#64748B' }}>
            Top: {summary.itTc.top?.staff.nickname || summary.itTc.top?.staff.fullName || '—'}
          </div>
        </div>
        <div className="surface-alt">
          <div style={{ fontWeight: 700 }}>Non-IT Telecallers</div>
          <div className="tabular">Total: {formatINR(summary.nonItTc.total)}</div>
          <div style={{ color: '#64748B' }}>
            Top: {summary.nonItTc.top?.staff.nickname || summary.nonItTc.top?.staff.fullName || '—'}
          </div>
        </div>
      </div>

      {/* Needs Attention (Least This Week) Spotlight */}
      {summary.attention.length > 0 && (
        <div className="stack-sm">
          <div className="section-label danger">Needs Attention (Least This Week)</div>
          {summary.attention.map((item) => (
            <div key={item.staff.id} className="surface-alt row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div className="row" style={{ gap: 8 }}>
                <img src={item.staff.portraitUrl} alt={item.staff.fullName} className="avatar avatar-sm" />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>
                    {item.staff.nickname || item.staff.fullName}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>
                    {item.staff.fullName} · {item.staff.id} · {item.label} ({item.pctVsAvg}% vs avg)
                  </div>
                </div>
              </div>
              <div className="row" style={{ gap: 5 }}>
                <a className="btn btn-secondary btn-xs" href={`tel:${item.staff.phone}`} aria-label="Call">
                  <Phone size={11} />
                </a>
                <a
                  className="btn btn-secondary btn-xs"
                  href={toWhatsAppUrl(item.staff.whatsapp || item.staff.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                >
                  <MessageCircle size={11} />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="row-wrap" style={{ gap: 6 }}>
        <button type="button" className="btn btn-primary btn-xs" onClick={onAskSteveRead}>
          <Mic size={12} /> Ask Steve to Read
        </button>
        <button type="button" className="btn btn-secondary btn-xs" onClick={onOpenWeeklyPdf}>
          <Printer size={12} /> Open Full Report PDF
        </button>
      </div>
    </div>
  );
};
