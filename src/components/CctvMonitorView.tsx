import React, { useEffect, useRef, useState } from 'react';
import {
  Video,
  Volume2,
  VolumeX,
  Camera,
  Maximize2,
  ArrowLeft,
  ShieldCheck,
  Activity,
  Mic,
  Settings,
} from 'lucide-react';
import { AppState } from '../types';
import { COLLECTIONS, setCloudDoc, subscribeDocument } from '../lib/firebaseSync';

export interface CctvConfig {
  branch1Url: string;
  branch2Url: string;
  aiEndpointUrl: string;
  consentNoticeEnabled: boolean;
}

const DEFAULT_CCTV_CONFIG: CctvConfig = {
  branch1Url: '',
  branch2Url: '',
  aiEndpointUrl: '',
  consentNoticeEnabled: true,
};

interface CctvMonitorViewProps {
  state: AppState;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const CctvMonitorView: React.FC<CctvMonitorViewProps> = ({
  state,
  onBack,
  onToast,
}) => {
  const [branchId, setBranchId] = useState(state.settings.branches[0]?.id || 'ongole-branch-1');
  const [config, setConfig] = useState<CctvConfig>(DEFAULT_CCTV_CONFIG);
  const [showSetup, setShowSetup] = useState(false);

  useEffect(() => {
    const unsub = subscribeDocument<CctvConfig>(COLLECTIONS.settings, 'cameras', (docData) => {
      if (docData) setConfig({ ...DEFAULT_CCTV_CONFIG, ...docData });
    });
    return () => unsub();
  }, []);
  const [muted, setMuted] = useState(true);
  const [connStatus, setConnStatus] = useState<'LIVE' | 'RECONNECTING' | 'OFFLINE'>('OFFLINE');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeBranch =
    state.settings.branches.find((b) => b.id === branchId) || state.settings.branches[0];
  const streamUrl =
    branchId === 'ongole-branch-1' ? config.branch1Url.trim() : config.branch2Url.trim();

  const saveConfig = (next: CctvConfig) => {
    setConfig(next);
    setCloudDoc(COLLECTIONS.settings, 'cameras', next as unknown as Record<string, unknown>)
      .then(() => onToast('CCTV settings synced to cloud'))
      .catch((err) =>
        onToast(`Failed to sync CCTV settings: ${err instanceof Error ? err.message : 'error'}`)
      );
  };

  const handleSnapshot = () => {
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const c = document.createElement('canvas');
      c.width = videoRef.current.videoWidth;
      c.height = videoRef.current.videoHeight;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png');
        a.download = `wb-cctv-${branchId}-${Date.now()}.png`;
        a.click();
        onToast('Snapshot saved');
        return;
      }
    }
    onToast('Connect a live stream URL first to capture snapshot');
  };

  const handleFullscreen = () => {
    if (containerRef.current?.requestFullscreen) {
      containerRef.current.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="stack">
      <div className="row-between">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={14} /> More
        </button>
        <strong style={{ fontSize: 15 }}>Smart CCTV Monitor</strong>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => setShowSetup((v) => !v)}
          aria-label="CCTV Setup"
        >
          <Settings size={13} /> Setup
        </button>
      </div>

      {/* Branch Camera Toggle */}
      <div className="seg-group" style={{ width: '100%' }}>
        {state.settings.branches.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`seg-btn ${branchId === b.id ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setBranchId(b.id);
              setConnStatus('OFFLINE');
            }}
          >
            {b.name}
          </button>
        ))}
      </div>

      {/* Owner-Only CCTV Setup Panel (MediaMTX / go2rtc / HLS / WebRTC) */}
      {showSetup && (
        <div className="card stack-sm">
          <strong style={{ fontSize: 13 }}>CCTV Setup (Owner-Only)</strong>
          <div className="notice">
            Browsers cannot play raw <code>rtsp://</code> streams directly. Paste an HLS (<code>.m3u8</code>)
            or WebRTC relay URL from <strong>MediaMTX / go2rtc / Cloudflare Stream</strong>.
          </div>
          <div className="field">
            <label>Ongole Branch 1 Stream URL (HLS / WebRTC)</label>
            <input
              className="input"
              placeholder="https://relay.yourdomain.com/branch1/index.m3u8"
              value={config.branch1Url}
              onChange={(e) => setConfig({ ...config, branch1Url: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Ongole Branch 2 Stream URL (HLS / WebRTC)</label>
            <input
              className="input"
              placeholder="https://relay.yourdomain.com/branch2/index.m3u8"
              value={config.branch2Url}
              onChange={(e) => setConfig({ ...config, branch2Url: e.target.value })}
            />
          </div>
          <div className="field">
            <label>AI Audio / Vision Processing Endpoint (Optional)</label>
            <input
              className="input"
              placeholder="https://us-central1-worldbuilding-staff-data.cloudfunctions.net/cctvAi"
              value={config.aiEndpointUrl}
              onChange={(e) => setConfig({ ...config, aiEndpointUrl: e.target.value })}
            />
          </div>
          <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.consentNoticeEnabled}
              onChange={(e) => setConfig({ ...config, consentNoticeEnabled: e.target.checked })}
            />
            <span>Enable Branch Camera &amp; Audio Consent Notice</span>
          </label>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: 'fit-content' }}
            onClick={() => {
              saveConfig(config);
              setShowSetup(false);
            }}
          >
            Save CCTV Settings
          </button>
        </div>
      )}

      {/* Live Video Player Card */}
      <div className="card stack-sm" ref={containerRef}>
        <div className="row-between">
          <div>
            <strong style={{ fontSize: 13 }}>{activeBranch.name}</strong>
            <div style={{ fontSize: 10, color: '#64748B' }}>
              {activeBranch.lat.toFixed(6)}, {activeBranch.lng.toFixed(6)}
            </div>
          </div>
          <span
            className={`badge ${
              connStatus === 'LIVE'
                ? 'badge-green'
                : connStatus === 'RECONNECTING'
                ? 'badge-gold'
                : 'badge-neutral'
            }`}
          >
            {streamUrl ? connStatus : 'OFFLINE'}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            borderRadius: 16,
            overflow: 'hidden',
            background: '#0F172A',
            minHeight: 196,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#CBD5E1',
          }}
        >
          {streamUrl ? (
            <video
              ref={videoRef}
              src={streamUrl}
              autoPlay
              playsInline
              muted={muted}
              controls={false}
              onCanPlay={() => setConnStatus('LIVE')}
              onWaiting={() => setConnStatus('RECONNECTING')}
              onError={() => setConnStatus('OFFLINE')}
              style={{ width: '100%', maxHeight: 240, display: 'block', objectFit: 'cover' }}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: 24 }}>
              <Video size={32} opacity={0.65} />
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8 }}>
                No Camera Stream Configured
              </div>
              <div style={{ fontSize: 11, opacity: 0.75, marginTop: 2 }}>
                Tap <strong>Setup</strong> above to add your HLS / WebRTC relay URL.
              </div>
            </div>
          )}
        </div>

        <div className="row-wrap" style={{ justifyContent: 'space-between', gap: 6 }}>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => setMuted((m) => !m)}
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              {muted ? 'Unmute Audio' : 'Mute Audio'}
            </button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={handleSnapshot}>
              <Camera size={13} /> Snapshot
            </button>
          </div>
          <button type="button" className="btn btn-secondary btn-xs" onClick={handleFullscreen}>
            <Maximize2 size={13} /> Fullscreen
          </button>
        </div>

        {config.consentNoticeEnabled && (
          <div className="notice" style={{ fontSize: 11 }}>
            <ShieldCheck size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Owner-only access. Camera &amp; audio monitoring is active for branch compliance.
          </div>
        )}
      </div>

      {/* AI Movement & Desk Activity Analytics Cards */}
      <div className="section-label">DESK ACTIVITY ANALYTICS</div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Active Detected</div>
          <div className="kpi-value tabular">0</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Zone Occupancy</div>
          <div className="kpi-value tabular">0%</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Longest Idle</div>
          <div className="kpi-value tabular">—</div>
        </div>
      </div>

      <div className="card stack-sm">
        <div className="row" style={{ gap: 6 }}>
          <Activity size={15} color="#475569" />
          <strong style={{ fontSize: 13 }}>Zone Occupancy Breakdown</strong>
        </div>
        <div className="surface-alt row-between" style={{ fontSize: 12 }}>
          <span>Telecaller Zone</span>
          <span style={{ color: '#64748B' }}>Awaiting AI vision worker</span>
        </div>
        <div className="surface-alt row-between" style={{ fontSize: 12 }}>
          <span>Video Editor Zone</span>
          <span style={{ color: '#64748B' }}>Awaiting AI vision worker</span>
        </div>
      </div>

      {/* AI Audio Transcription & Speech Summary (Telugu + English) */}
      <div className="section-label">AI AUDIO TRANSCRIPT (TELUGU + ENGLISH)</div>
      <div className="card stack-sm">
        <div className="row" style={{ gap: 6 }}>
          <Mic size={15} color="#475569" />
          <strong style={{ fontSize: 13 }}>Live Transcript &amp; Topic Summary</strong>
        </div>
        <div className="notice">
          {config.aiEndpointUrl
            ? `Connected endpoint: ${config.aiEndpointUrl}. Waiting for office audio chunks…`
            : 'No AI audio endpoint connected yet. Configure a Whisper / Gemini Audio Cloud Function URL in Setup to enable live Telugu + English transcripts.'}
        </div>
      </div>
    </div>
  );
};
