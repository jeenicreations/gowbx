import React, { useMemo, useState } from 'react';
import { MapPin, ExternalLink, Radio, ShieldCheck } from 'lucide-react';
import { AppState, LiveGpsStatus } from '../types';
import { classifyLiveStatus, formatTimeIST } from '../utils/format';

interface LiveGpsViewProps {
  state: AppState;
  onToggleConsent: (staffId: string) => void;
}

export const LiveGpsView: React.FC<LiveGpsViewProps> = ({ state, onToggleConsent }) => {
  const [selectedBranchId, setSelectedBranchId] = useState(
    state.settings.branches[0]?.id || 'ongole-1'
  );
  const [focusedStaffId, setFocusedStaffId] = useState<string | null>(null);

  const activeBranch =
    state.settings.branches.find((b) => b.id === selectedBranchId) || state.settings.branches[0];

  const rows = useMemo(() => {
    const active = state.staff.filter((s) => s.active);
    return active.map((s) => {
      const ping = state.liveLocations.find((p) => p.staffId === s.id);
      const info = classifyLiveStatus(ping, state.settings.branches);
      return { staff: s, ping, ...info };
    });
  }, [state.staff, state.liveLocations, state.settings.branches]);

  const counts = useMemo(() => {
    const c: Record<LiveGpsStatus, number> = { Inside: 0, Outside: 0, Uncertain: 0, Offline: 0 };
    const seen = new Set<string>();
    for (const r of rows) {
      if (seen.has(r.staff.id)) continue;
      seen.add(r.staff.id);
      c[r.status]++;
    }
    return c;
  }, [rows]);

  const focused = focusedStaffId ? rows.find((r) => r.staff.id === focusedStaffId) : rows[0];

  // Position pins relatively inside the radar circle around selected branch
  const getPinStyle = (lat?: number, lng?: number, status?: LiveGpsStatus) => {
    if (lat === undefined || lng === undefined || status === 'Offline') {
      return { left: '14%', top: '82%' };
    }
    const dLat = (lat - activeBranch.lat) * 111320;
    const dLng = (lng - activeBranch.lng) * 111320 * Math.cos((activeBranch.lat * Math.PI) / 180);
    const scale = 85 / Math.max(activeBranch.radiusMeters, 50);
    const x = Math.max(-44, Math.min(44, (dLng * scale) / 2.2));
    const y = Math.max(-42, Math.min(42, (-dLat * scale) / 2.2));
    return { left: `${50 + x}%`, top: `${50 + y}%` };
  };

  return (
    <div className="stack">
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="kpi-card">
          <div className="kpi-label">Inside</div>
          <div className="kpi-value tabular" style={{ color: 'var(--accent-text)' }}>{counts.Inside}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Outside</div>
          <div className="kpi-value tabular" style={{ color: 'var(--danger)' }}>{counts.Outside}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Uncertain</div>
          <div className="kpi-value tabular" style={{ color: 'var(--warn)' }}>{counts.Uncertain}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Offline</div>
          <div className="kpi-value tabular" style={{ color: 'var(--text-subtle)' }}>{counts.Offline}</div>
        </div>
      </div>

      <div className="card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="seg-group">
            {state.settings.branches.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`seg-btn ${selectedBranchId === b.id ? 'active' : ''}`}
                onClick={() => setSelectedBranchId(b.id)}
              >
                {b.name} ({b.radiusMeters}m)
              </button>
            ))}
          </div>
          <span className="badge badge-neutral">
            <Radio size={12} /> Relative office-radius view (no Maps key)
          </span>
        </div>

        <div className="radar-canvas" aria-label={`Live GPS radar around ${activeBranch.name}`}>
          <div className="radar-ring" />
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              fontSize: 10,
              fontWeight: 800,
              color: 'var(--accent-text)',
              pointerEvents: 'none',
            }}
          >
            {activeBranch.name} · {activeBranch.radiusMeters}m
          </div>

          {rows.map((r) => {
            const st = getPinStyle(r.ping?.lat, r.ping?.lng, r.status);
            return (
              <button
                key={r.staff.id}
                type="button"
                className={`radar-pin ${r.status.toLowerCase()}`}
                style={st}
                onClick={() => setFocusedStaffId(r.staff.id)}
              >
                <img src={r.staff.portraitUrl} alt={r.staff.fullName} />
                <span className="radar-pin-label">{r.staff.nickname || r.staff.id}</span>
              </button>
            );
          })}
        </div>

        <div className="notice">
          <ShieldCheck size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
          Centre: <strong>{activeBranch.lat.toFixed(6)}, {activeBranch.lng.toFixed(6)}</strong>.
          Stale readings (&gt;90s) or weak GPS (&gt;80m accuracy) show as <strong>Offline / Uncertain</strong>,
          never as proof someone left. Pin links open the area in Google Maps without claiming a specific shop visit.
        </div>
      </div>

      {focused && (
        <div className="card row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="row">
            <img src={focused.staff.portraitUrl} alt={focused.staff.fullName} className="avatar" />
            <div>
              <div style={{ fontWeight: 800 }}>
                {focused.staff.fullName} <span className="badge badge-neutral">{focused.staff.id}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Status: <strong>{focused.status}</strong> · Accuracy:{' '}
                {focused.ping ? `±${focused.ping.accuracyMeters}m` : '—'} · Updated:{' '}
                {formatTimeIST(focused.ping?.updatedAtUtc)}
              </div>
            </div>
          </div>

          <div className="row-wrap" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => onToggleConsent(focused.staff.id)}
            >
              {focused.ping?.sharingEnabled ? 'Stop sharing' : 'Enable sharing'}
            </button>
            {focused.ping && (
              <a
                className="btn btn-primary btn-xs"
                href={`https://www.google.com/maps/search/?api=1&query=${focused.ping.lat},${focused.ping.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MapPin size={12} /> Nearby area <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      )}

      <div className="stack-sm">
        {rows.map((r) => (
          <div
            key={r.staff.id}
            className="staff-row"
            style={{ cursor: 'pointer' }}
            onClick={() => setFocusedStaffId(r.staff.id)}
          >
            <div className="staff-row-main">
              <img src={r.staff.portraitUrl} alt={r.staff.fullName} className="avatar avatar-sm" />
              <div>
                <div className="staff-name">
                  {r.staff.fullName} <span className="badge badge-neutral">{r.staff.id}</span>
                </div>
                <div className="staff-meta">
                  <span>{r.branchName || '—'}</span>
                  {r.distanceMeters !== undefined && <span>· {r.distanceMeters}m</span>}
                  <span>· ±{r.ping?.accuracyMeters ?? '—'}m</span>
                </div>
              </div>
            </div>
            <span
              className={`badge ${
                r.status === 'Inside'
                  ? 'badge-green'
                  : r.status === 'Outside'
                  ? 'badge-danger'
                  : r.status === 'Uncertain'
                  ? 'badge-warn'
                  : 'badge-neutral'
              }`}
            >
              {r.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
