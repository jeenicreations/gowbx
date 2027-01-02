import React, { useMemo } from 'react';
import { AppState } from '../types';
import { addDaysToDateKey, formatINR, getMonthPrefix } from '../utils/format';

interface MintdayHeroCardsProps {
  state: AppState;
  selectedDate: string;
}

export const MintdayHeroCards: React.FC<MintdayHeroCardsProps> = ({ state, selectedDate }) => {
  const monthPrefix = getMonthPrefix(selectedDate);

  const stats = useMemo(() => {
    const livePay = state.payments.filter((p) => !p.deletedAt);
    const totalPaise = livePay.reduce((s, p) => s + p.amountPaise, 0);
    const todayPaise = livePay
      .filter((p) => p.date === selectedDate)
      .reduce((s, p) => s + p.amountPaise, 0);
    const monthPaise = livePay
      .filter((p) => p.date.startsWith(monthPrefix))
      .reduce((s, p) => s + p.amountPaise, 0);
    const monthVideos = state.editorWork
      .filter((w) => !w.deletedAt && w.date.startsWith(monthPrefix))
      .reduce((s, w) => s + w.quantity, 0);
    const activeStaff = state.staff.filter((s) => s.active).length;

    const last7 = Array.from({ length: 7 }, (_, i) => {
      const dk = addDaysToDateKey(selectedDate, i - 6);
      const val = livePay
        .filter((p) => p.date === dk)
        .reduce((s, p) => s + p.amountPaise, 0);
      return {
        date: dk,
        label: dk.slice(8, 10),
        val,
      };
    });
    const maxVal = Math.max(1, ...last7.map((d) => d.val));

    // Default monthly goal ₹5,00,000 for visual segmented pill progress
    const targetPct = Math.min(100, Math.round((monthPaise / 50000000) * 100));

    return { totalPaise, todayPaise, monthPaise, monthVideos, activeStaff, last7, maxVal, targetPct };
  }, [state.payments, state.editorWork, state.staff, selectedDate, monthPrefix]);

  const totalPills = 14;
  const filledPills = Math.max(1, Math.round((stats.targetPct / 100) * totalPills));

  return (
    <div className="stack-sm">
      {/* Main Balance / Total Earnings Hero Card — Mintday Pastel Mint Green */}
      <div
        style={{
          borderRadius: 24,
          padding: '20px 18px',
          background:
            'radial-gradient(rgba(22, 101, 52, 0.08) 1.2px, transparent 1.2px), linear-gradient(135deg, #dcfce7 0%, #d9f99d 100%)',
          backgroundSize: '14px 14px, 100% 100%',
          border: '1px solid rgba(22, 101, 52, 0.14)',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#166534', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Total Earnings
          </div>
          <div
            className="tabular"
            style={{
              fontSize: 'clamp(26px, 7vw, 34px)',
              fontWeight: 900,
              color: '#0f172a',
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
              marginTop: 4,
            }}
          >
            {formatINR(stats.totalPaise)}
          </div>
          <div style={{ fontSize: 11, color: '#166534', marginTop: 6, fontWeight: 600 }}>
            Month: {formatINR(stats.monthPaise)} · {stats.activeStaff} active staff
          </div>
        </div>
        <div
          aria-hidden="true"
          style={{
            width: 62,
            height: 62,
            borderRadius: 20,
            background: 'linear-gradient(145deg, #ffffff, #bbf7d0)',
            boxShadow: '0 10px 22px rgba(22, 101, 52, 0.18), inset 0 2px 4px rgba(255,255,255,0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 30,
            flexShrink: 0,
          }}
        >
          👛
        </div>
      </div>

      {/* Side-by-Side 2-Column Secondary Metric Cards */}
      <div className="form-grid form-grid-2" style={{ gap: 10 }}>
        {/* Left: Soft Pastel Sky Blue with Mini Pill Bar Chart */}
        <div
          style={{
            borderRadius: 22,
            padding: '14px 14px 12px',
            background: '#dbeafe',
            border: '1px solid rgba(37, 99, 235, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#1e40af' }}>Today</span>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 9,
                background: 'rgba(255,255,255,0.8)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
              }}
            >
              💸
            </span>
          </div>
          <div className="tabular" style={{ fontSize: 20, fontWeight: 900, color: '#0f172a' }}>
            {formatINR(stats.todayPaise)}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 28 }}>
            {stats.last7.map((d) => {
              const h = d.val > 0 ? Math.max(25, Math.round((d.val / stats.maxVal) * 100)) : 20;
              const isActive = d.date === selectedDate || d.val === stats.maxVal;
              return (
                <div
                  key={d.date}
                  style={{
                    flex: 1,
                    height: `${h}%`,
                    borderRadius: 999,
                    background: isActive ? '#2563eb' : '#93c5fd',
                    transition: 'height 240ms ease',
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Right: Soft Pastel Warm Peach with Segmented Green Pill Progress Bar */}
        <div
          style={{
            borderRadius: 22,
            padding: '14px 14px 12px',
            background: '#ffedd5',
            border: '1px solid rgba(194, 65, 12, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#9a3412' }}>Monthly Goal</span>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 9,
                background: 'rgba(255,255,255,0.8)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
              }}
            >
              🎬
            </span>
          </div>
          <div className="tabular" style={{ fontSize: 20, fontWeight: 900, color: '#0f172a' }}>
            {stats.targetPct}% <span style={{ fontSize: 11, fontWeight: 600, color: '#9a3412' }}>· {stats.monthVideos} vids</span>
          </div>
          <div style={{ display: 'flex', gap: 3, alignItems: 'center', height: 22 }}>
            {Array.from({ length: totalPills }, (_, idx) => (
              <span
                key={idx}
                style={{
                  flex: 1,
                  height: idx < filledPills ? 18 : 14,
                  borderRadius: 999,
                  background: idx < filledPills ? '#16a34a' : 'rgba(255, 255, 255, 0.72)',
                  transition: 'all 220ms ease',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Category Pastel Quick Chips */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {[
          { label: 'Pay', emoji: '👛', bg: '#dcfce7', color: '#166534' },
          { label: 'Videos', emoji: '🎬', bg: '#dbeafe', color: '#1e40af' },
          { label: 'Calls', emoji: '📞', bg: '#ffedd5', color: '#9a3412' },
          { label: 'Shift', emoji: '☕', bg: '#f3e8ff', color: '#6b21a8' },
        ].map((c) => (
          <div
            key={c.label}
            style={{
              background: c.bg,
              color: c.color,
              borderRadius: 16,
              padding: '8px 6px',
              textAlign: 'center',
              fontSize: 10,
              fontWeight: 800,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <span style={{ fontSize: 16 }}>{c.emoji}</span>
            <span>{c.label}</span>
          </div>
        ))}
      </div>

      {/* Smooth 7-Day Vertical Pill Bar Chart */}
      <div
        className="card"
        style={{
          borderRadius: 22,
          padding: '14px 14px 10px',
          background: 'rgba(255, 255, 255, 0.85)',
        }}
      >
        <div className="row-between" style={{ marginBottom: 10 }}>
          <strong style={{ fontSize: 13 }}>Daily Rhythm (Last 7 Days)</strong>
          <span style={{ fontSize: 11, color: '#2563eb', fontWeight: 700 }}>Active peak</span>
        </div>
        <div
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: 8,
            alignItems: 'end',
            height: 82,
            paddingTop: 6,
            borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
            backgroundImage:
              'linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)',
            backgroundSize: '100% 28px',
          }}
        >
          {stats.last7.map((d) => {
            const pct = d.val > 0 ? Math.max(18, Math.round((d.val / stats.maxVal) * 100)) : 12;
            const highlight = d.val > 0 && d.val === stats.maxVal;
            return (
              <div
                key={d.date}
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                }}
              >
                <div
                  title={`${d.date}: ${formatINR(d.val)}`}
                  style={{
                    width: '68%',
                    height: `${pct}%`,
                    borderRadius: 999,
                    background: highlight ? '#2563eb' : '#dbeafe',
                    transition: 'height 260ms ease',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: 8,
            marginTop: 6,
            textAlign: 'center',
            fontSize: 10,
            fontWeight: 700,
            color: '#64748b',
          }}
        >
          {stats.last7.map((d) => (
            <span key={d.date}>{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
};
