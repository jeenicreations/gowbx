import React, { useMemo, useState } from 'react';
import {
  MapPin,
  ExternalLink,
  Radio,
  Phone,
  MessageCircle,
  X,
} from 'lucide-react';
import { AppState, LiveGpsStatus } from '../types';
import {
  classifyLiveStatus,
  formatTimeIST,
  haversineMeters,
  toWhatsAppUrl,
} from '../utils/format';

interface LiveGpsViewProps {
  state: AppState;
  onToggleConsent: (staffId: string) => void;
}

function formatDistanceKmM(meters?: number): string {
  if (meters === undefined || meters === null || !Number.isFinite(meters)) return '—';
  const rounded = Math.round(meters);
  if (rounded < 1000) return `${rounded} m away`;
  const km = Math.floor(rounded / 1000);
  const rem = rounded % 1000;
  return rem === 0 ? `${km} km away` : `${km} km ${rem} m away`;
}

export const LiveGpsView: React.FC<LiveGpsViewProps> = ({ state, onToggleConsent }) => {
  const [selectedBranchId, setSelectedBranchId] = useState(
    state.settings.branches[0]?.id || 'ongole-branch-1'
  );
  const [popupStaffId, setPopupStaffId] = useState<string | null>(null);

  const activeBranch =
    state.settings.branches.find((b) => b.id === selectedBranchId) || state.settings.branches[0];

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

  const rows = useMemo(() => {
    return state.staff
      .filter((s) => s.active)
      .map((s) => {
        const ping = state.liveLocations.find((p) => p.staffId === s.id);
        const info = classifyLiveStatus(ping, [activeBranch]);
        const branchDistanceM = ping
          ? Math.round(haversineMeters(ping.lat, ping.lng, activeBranch.lat, activeBranch.lng))
          : undefined;
        return { staff: s, ping, branchDistanceM, ...info };
      });
  }, [state.staff, state.liveLocations, activeBranch]);

  const counts = useMemo(() => {
    let inside = 0;
    let outside = 0;
    let offline = 0;
    for (const r of rows) {
      if (r.status === 'Inside') inside++;
      else if (r.status === 'Outside' || r.status === 'Home') outside++;
      else offline++;
    }
    return { inside, outside, offline };
  }, [rows]);

  const popupRow = popupStaffId ? rows.find((r) => r.staff.id === popupStaffId) : null;

  const getPinStyle = (lat?: number, lng?: number, status?: LiveGpsStatus) => {
    if (lat === undefined || lng === undefined || status === 'Offline') {
      return { left: '16%', top: '80%' };
    }
    const dLat = (lat - activeBranch.lat) * 111320;
    const dLng = (lng - activeBranch.lng) * 111320 * Math.cos((activeBranch.lat * Math.PI) / 180);
    const scale = 82 / Math.max(activeBranch.radiusMeters, 50);
    const x = Math.max(-42, Math.min(42, (dLng * scale) / 2.2));
    const y = Math.max(-40, Math.min(40, (-dLat * scale) / 2.2));
    return { left: `${50 + x}%`, top: `${50 + y}%` };
  };

  const ringColor = (status: LiveGpsStatus) => {
    if (status === 'Inside') return '#059669'; // Emerald Green
    if (status === 'Outside' || status === 'Home') return '#D97706'; // Amber / Orange
    return '#94A3B8'; // Grey Offline/Uncertain
  };

  return (
    <div className="stack">
      {/* 1. Branch Selector */}
      <div className="seg-group" style={{ width: '100%' }}>
        {state.settings.branches.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`seg-btn ${selectedBranchId === b.id ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => setSelectedBranchId(b.id)}
          >
            {b.name}
          </button>
        ))}
      </div>

      {/* Live Inside / Outside / Offline Summary Pills */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Inside Office</div>
          <div className="kpi-value tabular" style={{ color: '#047857' }}>
            {counts.inside}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Outside Office</div>
          <div className="kpi-value tabular" style={{ color: '#B45309' }}>
            {counts.outside}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Offline / Uncertain</div>
          <div className="kpi-value tabular" style={{ color: '#64748B' }}>
            {counts.offline}
          </div>
        </div>
      </div>

      {/* 2. Google Maps Embed (when key set) OR Graceful Interactive Relative Radar Fallback */}
      <div className="card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <strong style={{ fontSize: 13 }}>
            {activeBranch.name} · {activeBranch.radiusMeters} m radius
          </strong>
          <span className="badge badge-neutral">
            <Radio size={11} /> {mapsApiKey ? 'Google Maps Live' : 'Relative Radar View'}
          </span>
        </div>

        {mapsApiKey ? (
          <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(15,23,42,0.08)' }}>
            <iframe
              title={activeBranch.name}
              width="100%"
              height="270"
              style={{ border: 0, display: 'block' }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://www.google.com/maps/embed/v1/view?key=${encodeURIComponent(
                mapsApiKey
              )}&center=${activeBranch.lat},${activeBranch.lng}&zoom=17`}
            />
          </div>
        ) : (
          <div className="radar-canvas" aria-label={`Relative radar around ${activeBranch.name}`}>
            {/* 100 m translucent radius circle */}
            <div className="radar-ring" />
            {/* World Building Center Logo Pin */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: '#0F172A',
                color: '#FFFFFF',
                border: '2px solid #FFFFFF',
                boxShadow: '0 4px 12px rgba(15,23,42,0.2)',
                display: 'grid',
                placeItems: 'center',
                fontSize: 11,
                fontWeight: 800,
                zIndex: 2,
              }}
            >
              WB
            </div>

            {/* Employee Photo Markers with status ring + mini WB badge */}
            {rows.map((r) => {
              const st = getPinStyle(r.ping?.lat, r.ping?.lng, r.status);
              const color = ringColor(r.status);
              return (
                <button
                  key={r.staff.id}
                  type="button"
                  className="radar-pin"
                  style={{ ...st, zIndex: 3 }}
                  onClick={() => setPopupStaffId(r.staff.id)}
                >
                  <div style={{ position: 'relative' }}>
                    <img
                      src={r.staff.portraitUrl}
                      alt={r.staff.fullName}
                      style={{
                        border: `2.5px solid ${color}`,
                        boxShadow: `0 0 0 2px #FFFFFF, 0 2px 8px rgba(15,23,42,0.18)`,
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: -3,
                        bottom: -2,
                        background: '#0F172A',
                        color: '#FFFFFF',
                        fontSize: 7,
                        fontWeight: 800,
                        padding: '1px 3px',
                        borderRadius: 999,
                        border: '1px solid #FFFFFF',
                      }}
                    >
                      WB
                    </span>
                  </div>
                  <span className="radar-pin-label">
                    {r.staff.nickname || r.staff.id}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="notice">
          Center: <strong>{activeBranch.lat.toFixed(6)}, {activeBranch.lng.toFixed(6)}</strong>.
          Stale readings (&gt;90s) or weak GPS (&gt;80m) appear as <strong>Offline / Uncertain</strong>.
        </div>
      </div>

      {/* 3. Employee List with Exact km + m Distance & Google Maps Pin Link */}
      <div className="stack-sm">
        {rows.length === 0 ? (
          <div className="notice">No active staff available for GPS tracking yet.</div>
        ) : (
          rows.map((r) => {
            const color = ringColor(r.status);
            const mapsUrl = r.ping
              ? `https://www.google.com/maps/search/?api=1&query=${r.ping.lat},${r.ping.lng}`
              : `https://www.google.com/maps/search/?api=1&query=${activeBranch.lat},${activeBranch.lng}`;
            return (
              <div
                key={r.staff.id}
                className="staff-row"
                style={{ cursor: 'pointer', flexWrap: 'wrap', gap: 8 }}
                onClick={() => setPopupStaffId(r.staff.id)}
              >
                <div className="staff-row-main">
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <img
                      src={r.staff.portraitUrl}
                      alt={r.staff.fullName}
                      className="avatar avatar-sm"
                      style={{ border: `2px solid ${color}` }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: -2,
                        bottom: -2,
                        background: '#0F172A',
                        color: '#FFFFFF',
                        fontSize: 6.5,
                        fontWeight: 800,
                        padding: '1px 3px',
                        borderRadius: 999,
                      }}
                    >
                      WB
                    </span>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="staff-name">
                      {r.staff.nickname || r.staff.fullName}
                    </div>
                    <div className="staff-meta">
                      <span>{r.staff.fullName}</span>
                      <span className="badge badge-neutral">{r.staff.id}</span>
                      {r.status !== 'Inside' && r.branchDistanceM !== undefined && (
                        <span>· {formatDistanceKmM(r.branchDistanceM)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                  <span
                    className={`badge ${
                      r.status === 'Inside'
                        ? 'badge-green'
                        : r.status === 'Outside' || r.status === 'Home'
                        ? 'badge-gold'
                        : 'badge-neutral'
                    }`}
                  >
                    {r.status === 'Inside' ? 'Inside Office' : r.status === 'Offline' ? 'Offline' : 'Outside'}
                  </span>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-xs"
                    title="Open in Google Maps"
                  >
                    <MapPin size={12} /> <ExternalLink size={10} />
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. Interactive White Frosted Glass Staff Detail Popup Card */}
      {popupRow && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPopupStaffId(null)}>
          <div className="modal-sheet stack-sm" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div className="row" style={{ gap: 10 }}>
                <div style={{ position: 'relative' }}>
                  <img
                    src={popupRow.staff.portraitUrl}
                    alt={popupRow.staff.fullName}
                    className="avatar"
                    style={{ border: `2.5px solid ${ringColor(popupRow.status)}` }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      right: -2,
                      bottom: -2,
                      background: '#0F172A',
                      color: '#FFFFFF',
                      fontSize: 7,
                      fontWeight: 800,
                      padding: '1px 4px',
                      borderRadius: 999,
                    }}
                  >
                    WB
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>
                    {popupRow.staff.nickname || popupRow.staff.fullName}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    {popupRow.staff.fullName} · {popupRow.staff.id}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setPopupStaffId(null)}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>

            <div className="row-wrap" style={{ gap: 6 }}>
              <span className={`badge ${popupRow.staff.department === 'IT' ? 'badge-it' : 'badge-nonit'}`}>
                {popupRow.staff.department}
              </span>
              <span className="badge badge-neutral">{popupRow.staff.role}</span>
              <span
                className={`badge ${
                  popupRow.status === 'Inside'
                    ? 'badge-green'
                    : popupRow.status === 'Outside' || popupRow.status === 'Home'
                    ? 'badge-gold'
                    : 'badge-neutral'
                }`}
              >
                {popupRow.status === 'Inside' ? 'Inside Office' : popupRow.status}
              </span>
            </div>

            <div className="surface-alt stack-sm" style={{ fontSize: 12 }}>
              <div>
                <strong>Distance from {activeBranch.name}:</strong>{' '}
                {formatDistanceKmM(popupRow.branchDistanceM)}
              </div>
              <div>
                <strong>Near:</strong>{' '}
                {popupRow.status === 'Inside'
                  ? `${activeBranch.name} Office Premises`
                  : popupRow.ping
                  ? 'Nearby landmark / road (tap Open in Google Maps for exact area)'
                  : 'No live GPS ping received yet'}
              </div>
              <div>
                <strong>GPS Accuracy:</strong>{' '}
                {popupRow.ping ? `±${popupRow.ping.accuracyMeters} m` : '—'} ·{' '}
                <strong>Last Updated:</strong>{' '}
                {formatTimeIST(popupRow.ping?.updatedAtUtc)}
              </div>
            </div>

            <div className="row-wrap" style={{ gap: 6 }}>
              <a
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                href={
                  popupRow.ping
                    ? `https://www.google.com/maps/search/?api=1&query=${popupRow.ping.lat},${popupRow.ping.lng}`
                    : `https://www.google.com/maps/search/?api=1&query=${activeBranch.lat},${activeBranch.lng}`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <MapPin size={14} /> Open in Google Maps
              </a>
              <a className="btn btn-secondary btn-sm" href={`tel:${popupRow.staff.phone}`}>
                <Phone size={14} /> Call
              </a>
              <a
                className="btn btn-secondary btn-sm"
                href={toWhatsAppUrl(popupRow.staff.whatsapp || popupRow.staff.phone)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={14} /> WhatsApp
              </a>
            </div>

            <button
              type="button"
              className="btn btn-soft btn-xs"
              style={{ width: 'fit-content' }}
              onClick={() => onToggleConsent(popupRow.staff.id)}
            >
              {popupRow.ping?.sharingEnabled ? 'Stop GPS Sharing' : 'Enable GPS Sharing'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
