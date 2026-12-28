import React, { useEffect, useRef, useState } from 'react';

export interface FaceIdScanPopupProps {
  open: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

type ScanPhase = 'scanning' | 'processing' | 'unlocked' | 'closing';

// Carefully structured front-facing 3D-style biometric face mesh (normalized 0..140 x 0..160)
const MESH_NODES: Array<[number, number]> = [
  // Outer jawline & crown contour (0..15)
  [70, 14], [48, 20], [31, 36], [23, 58], [22, 82], [28, 106], [42, 126], [56, 139],
  [70, 144], [84, 139], [98, 126], [112, 106], [118, 82], [117, 58], [109, 36], [92, 20],
  // Upper forehead & brow arch (16..24)
  [70, 29], [52, 34], [38, 47], [88, 34], [102, 47],
  [44, 58], [58, 55], [82, 55], [96, 58],
  // Eyes left (25..29) & right (30..34)
  [37, 68], [46, 63], [55, 68], [46, 72], [46, 68],
  [85, 68], [94, 63], [103, 68], [94, 72], [94, 68],
  // Nose bridge, wings & tip (35..41)
  [70, 56], [70, 68], [70, 82], [70, 94], [61, 91], [79, 91], [70, 98],
  // Cheekbones & temples (42..47)
  [34, 84], [48, 86], [56, 102], [106, 84], [92, 86], [84, 102],
  // Lips outline (48..55)
  [54, 113], [63, 108], [70, 110], [77, 108], [86, 113], [77, 119], [70, 121], [63, 119],
  // Chin & lower cheeks (56..58)
  [70, 133], [52, 123], [88, 123],
];

// Clean triangulated connections for authentic Apple Face ID wireframe appearance
const MESH_EDGES: Array<[number, number]> = [
  // Outer contour loop
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8],
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0],
  // Forehead lattice
  [0, 16], [1, 17], [15, 19], [16, 17], [16, 19], [17, 18], [19, 20],
  [2, 18], [14, 20], [16, 22], [16, 23], [17, 21], [19, 24], [18, 21], [20, 24],
  [16, 35], [22, 35], [23, 35],
  // Brows
  [3, 21], [21, 22], [23, 24], [24, 13],
  // Left eye outline & radial struts
  [25, 26], [26, 27], [27, 28], [28, 25], [21, 26], [22, 27], [22, 26], [21, 25],
  [3, 25], [4, 42], [25, 42], [28, 43], [27, 36],
  // Right eye outline & radial struts
  [30, 31], [31, 32], [32, 33], [33, 30], [23, 30], [24, 31], [23, 31], [24, 32],
  [13, 32], [12, 45], [32, 45], [33, 46], [30, 36],
  // Nose bridge & tip
  [35, 36], [36, 37], [37, 38], [38, 41], [37, 39], [37, 40], [39, 38], [40, 38],
  [39, 41], [40, 41], [36, 43], [36, 46], [39, 43], [40, 46], [39, 44], [40, 47],
  // Cheeks & jaw triangulation
  [42, 43], [43, 44], [42, 44], [5, 42], [5, 44], [6, 57], [44, 57],
  [45, 46], [46, 47], [45, 47], [11, 45], [11, 47], [10, 58], [47, 58],
  [4, 42], [12, 45],
  // Lips
  [48, 49], [49, 50], [50, 51], [51, 52], [52, 53], [53, 54], [54, 55], [55, 48],
  [48, 50], [50, 52], [50, 54], [48, 54], [54, 52],
  // Connect nose / cheeks / chin to lips
  [41, 50], [39, 49], [40, 51], [44, 48], [47, 52],
  [57, 48], [57, 55], [58, 52], [58, 53],
  [55, 56], [54, 56], [53, 56], [57, 56], [58, 56],
  [7, 56], [9, 56], [8, 56], [6, 57], [10, 58],
];

// Subtle glowing green scan particles across the face mesh
const PARTICLES: Array<{ cx: number; cy: number; delay: string; r: number }> = [
  { cx: 52, cy: 34, delay: '0.25s', r: 1.8 },
  { cx: 88, cy: 34, delay: '0.32s', r: 1.6 },
  { cx: 70, cy: 56, delay: '0.68s', r: 2.0 },
  { cx: 46, cy: 68, delay: '0.88s', r: 1.9 },
  { cx: 94, cy: 68, delay: '0.94s', r: 1.9 },
  { cx: 34, cy: 84, delay: '1.18s', r: 1.6 },
  { cx: 106, cy: 84, delay: '1.22s', r: 1.6 },
  { cx: 70, cy: 94, delay: '1.38s', r: 2.0 },
  { cx: 63, cy: 108, delay: '1.62s', r: 1.7 },
  { cx: 77, cy: 108, delay: '1.68s', r: 1.7 },
  { cx: 70, cy: 133, delay: '2.02s', r: 1.8 },
];

export const FaceIdScanPopup: React.FC<FaceIdScanPopupProps> = ({
  open,
  onSuccess,
  onCancel,
}) => {
  const [phase, setPhase] = useState<ScanPhase>('scanning');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) {
      clearTimers();
      setPhase('scanning');
      return;
    }

    setPhase('scanning');
    clearTimers();

    // Total timeline = 5.0 seconds:
    // 0.0s -> 2.5s : SCANNING
    // 2.5s -> 4.0s : PROCESSING (1.5s)
    // 4.0s -> 4.8s : UNLOCKED hold (0.8s)
    // 4.8s -> 5.0s : Exit scale-down & fade-out (0.2s) -> onSuccess()
    timersRef.current.push(
      window.setTimeout(() => setPhase('processing'), 2500),
      window.setTimeout(() => setPhase('unlocked'), 4000),
      window.setTimeout(() => setPhase('closing'), 4800),
      window.setTimeout(() => {
        onSuccess?.();
      }, 5000)
    );

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const showScanner = phase === 'scanning';
  const showRing = phase === 'processing' || phase === 'unlocked' || phase === 'closing';
  const isUnlocked = phase === 'unlocked' || phase === 'closing';

  return (
    <div
      className={`fid-overlay ${phase === 'closing' ? 'fid-overlay-exit' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Face ID Scan"
    >
      <style>{`
        .fid-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          display: flex;
          align-items: center;
          justify-content: center;
          animation: fidOverlayIn 0.24s ease forwards;
        }
        .fid-overlay-exit {
          animation: fidOverlayOut 0.2s ease forwards;
        }
        .fid-modal {
          width: 280px;
          height: 340px;
          background: #000000;
          border-radius: 28px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: 36px 24px 28px;
          box-sizing: border-box;
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Plus Jakarta Sans', sans-serif;
          animation: fidSpringIn 0.42s cubic-bezier(0.34, 1.4, 0.64, 1) forwards;
        }
        .fid-modal-exit {
          animation: fidScaleOut 0.2s ease forwards;
        }
        .fid-stage {
          position: relative;
          width: 176px;
          height: 176px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fid-layer {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: opacity 0.38s ease, transform 0.38s ease;
        }
        .fid-layer-hidden {
          opacity: 0;
          transform: scale(0.92);
          pointer-events: none;
        }
        .fid-layer-visible {
          opacity: 1;
          transform: scale(1);
        }
        .fid-scan-rect {
          animation: fidScanSweep 2.45s cubic-bezier(0.35, 0.05, 0.25, 1) forwards;
        }
        .fid-scan-beam {
          animation: fidBeamSweep 2.45s cubic-bezier(0.35, 0.05, 0.25, 1) forwards;
        }
        .fid-particle {
          opacity: 0;
          animation: fidParticleGlow 0.9s ease forwards;
        }
        .fid-ring-progress {
          stroke-dasharray: 377;
          stroke-dashoffset: 377;
          transform: rotate(-90deg);
          transform-origin: 70px 70px;
          animation: fidRingFill 1.5s cubic-bezier(0.45, 0, 0.2, 1) forwards;
        }
        .fid-ring-complete {
          stroke-dasharray: 377;
          stroke-dashoffset: 0;
          transform: rotate(-90deg);
          transform-origin: 70px 70px;
        }
        .fid-glow-pulse {
          position: absolute;
          width: 140px;
          height: 140px;
          border-radius: 50%;
          pointer-events: none;
          animation: fidPulseOnce 0.8s ease-out forwards;
        }
        .fid-check-path {
          stroke-dasharray: 72;
          stroke-dashoffset: 72;
          animation: fidCheckDraw 0.36s cubic-bezier(0.25, 0.8, 0.3, 1) 0.08s forwards;
        }
        .fid-text-block {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          min-height: 52px;
        }
        .fid-status-text {
          margin: 0;
          color: #ffffff;
          font-size: 16px;
          font-weight: 500;
          letter-spacing: 0.01em;
          transition: opacity 0.26s ease;
        }
        .fid-cancel-btn {
          background: transparent;
          border: none;
          color: #8a8a8e;
          font-size: 13px;
          font-weight: 400;
          cursor: pointer;
          padding: 4px 10px;
          transition: opacity 0.25s ease, color 0.15s ease;
        }
        .fid-cancel-btn:hover {
          color: #ffffff;
        }
        .fid-cancel-hidden {
          opacity: 0;
          pointer-events: none;
        }
        @keyframes fidOverlayIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes fidOverlayOut {
          from { opacity: 1; }
          to { opacity: 0; }
        }
        @keyframes fidSpringIn {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes fidScaleOut {
          from { opacity: 1; transform: scale(1); }
          to { opacity: 0; transform: scale(0.92); }
        }
        @keyframes fidScanSweep {
          0% { height: 0px; }
          100% { height: 162px; }
        }
        @keyframes fidBeamSweep {
          0% { transform: translateY(8px); opacity: 0; }
          10% { opacity: 0.9; }
          90% { opacity: 0.85; }
          100% { transform: translateY(152px); opacity: 0; }
        }
        @keyframes fidParticleGlow {
          0% { opacity: 0; transform: scale(0.4); }
          40% { opacity: 1; transform: scale(1.25); }
          100% { opacity: 0.7; transform: scale(1); }
        }
        @keyframes fidRingFill {
          from { stroke-dashoffset: 377; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes fidCheckDraw {
          from { stroke-dashoffset: 72; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes fidPulseOnce {
          0% { box-shadow: 0 0 0 0 rgba(0, 230, 118, 0.55); opacity: 1; }
          100% { box-shadow: 0 0 0 26px rgba(0, 230, 118, 0); opacity: 0; }
        }
      `}</style>

      <div className={`fid-modal ${phase === 'closing' ? 'fid-modal-exit' : ''}`}>
        <div className="fid-stage">
          {/* STEP 1: Corner Brackets + 3D Face Wireframe Mesh */}
          <div className={`fid-layer ${showScanner ? 'fid-layer-visible' : 'fid-layer-hidden'}`}>
            <svg width="176" height="176" viewBox="0 0 176 176" fill="none">
              <defs>
                <clipPath id="fidFaceScanClip">
                  <rect className="fid-scan-rect" x="0" y="0" width="140" height="0" />
                </clipPath>
                <linearGradient id="fidBeamGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#00E676" stopOpacity="0" />
                  <stop offset="50%" stopColor="#00E676" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#00E676" stopOpacity="0" />
                </linearGradient>
                <filter id="fidGreenGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* 4 Neon Green L-Shape Corner Brackets (4px thickness, rounded ends) */}
              <g stroke="#00E676" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 42V22C12 16.477 16.477 12 22 12H42" />
                <path d="M134 12H154C159.523 12 164 16.477 164 22V42" />
                <path d="M12 134V154C12 159.523 16.477 164 22 164H42" />
                <path d="M164 134V154C164 159.523 159.523 164 154 164H134" />
              </g>

              {/* Centered Face Mesh Group */}
              <g transform="translate(18, 8)">
                {/* Base white/light-grey wireframe mesh */}
                <g stroke="rgba(255,255,255,0.28)" strokeWidth="0.75">
                  {MESH_EDGES.map(([a, b], i) => (
                    <line
                      key={`we-${i}`}
                      x1={MESH_NODES[a][0]}
                      y1={MESH_NODES[a][1]}
                      x2={MESH_NODES[b][0]}
                      y2={MESH_NODES[b][1]}
                    />
                  ))}
                </g>
                <g fill="rgba(255,255,255,0.52)">
                  {MESH_NODES.map(([x, y], i) => (
                    <circle key={`wn-${i}`} cx={x} cy={y} r={i >= 25 && i <= 34 ? 1.0 : 0.85} />
                  ))}
                </g>

                {/* Green progressive scan overlay filling top -> bottom */}
                <g clipPath="url(#fidFaceScanClip)" filter="url(#fidGreenGlow)">
                  <g stroke="#00E676" strokeWidth="0.95" strokeOpacity="0.88">
                    {MESH_EDGES.map(([a, b], i) => (
                      <line
                        key={`ge-${i}`}
                        x1={MESH_NODES[a][0]}
                        y1={MESH_NODES[a][1]}
                        x2={MESH_NODES[b][0]}
                        y2={MESH_NODES[b][1]}
                      />
                    ))}
                  </g>
                  <g fill="#00E676">
                    {MESH_NODES.map(([x, y], i) => (
                      <circle key={`gn-${i}`} cx={x} cy={y} r={i >= 25 && i <= 34 ? 1.3 : 1.05} />
                    ))}
                  </g>
                </g>

                {/* Glowing particles appearing during scan */}
                {PARTICLES.map((pt, i) => (
                  <circle
                    key={`pt-${i}`}
                    className="fid-particle"
                    cx={pt.cx}
                    cy={pt.cy}
                    r={pt.r}
                    fill="#00E676"
                    filter="url(#fidGreenGlow)"
                    style={{ animationDelay: pt.delay }}
                  />
                ))}

                {/* Subtle sweeping scan line */}
                <line
                  className="fid-scan-beam"
                  x1="14"
                  y1="0"
                  x2="126"
                  y2="0"
                  stroke="url(#fidBeamGrad)"
                  strokeWidth="1.6"
                />
              </g>
            </svg>
          </div>

          {/* STEP 2 & STEP 3: Circular Ring + Self-Drawing Checkmark */}
          <div className={`fid-layer ${showRing ? 'fid-layer-visible' : 'fid-layer-hidden'}`}>
            {isUnlocked && <div className="fid-glow-pulse" />}
            <svg width="140" height="140" viewBox="0 0 140 140" fill="none">
              <circle cx="70" cy="70" r="60" stroke="#222222" strokeWidth="4" />
              {showRing && (
                <circle
                  cx="70"
                  cy="70"
                  r="60"
                  stroke="#00E676"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className={isUnlocked ? 'fid-ring-complete' : 'fid-ring-progress'}
                />
              )}
              {isUnlocked && (
                <path
                  d="M44 72L61 89L97 52"
                  stroke="#00E676"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="fid-check-path"
                />
              )}
            </svg>
          </div>
        </div>

        {/* Status Text & Cancel */}
        <div className="fid-text-block">
          <p className="fid-status-text">
            {phase === 'scanning' && 'Scanning'}
            {phase === 'processing' && 'Processing'}
            {(phase === 'unlocked' || phase === 'closing') && 'Unlocked'}
          </p>
          <button
            type="button"
            className={`fid-cancel-btn ${isUnlocked ? 'fid-cancel-hidden' : ''}`}
            onClick={() => {
              clearTimers();
              onCancel?.();
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

/** Minimal button-triggered demo wrapper for testing FaceIdScanPopup directly. */
export const FaceIdScanDemo: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          background: '#000000',
          color: '#FFFFFF',
          border: '1px solid #00E676',
          borderRadius: 12,
          padding: '12px 22px',
          fontSize: 15,
          fontWeight: 500,
          cursor: 'pointer',
        }}
      >
        Scan Face ID
      </button>
      <FaceIdScanPopup
        open={open}
        onCancel={() => setOpen(false)}
        onSuccess={() => setOpen(false)}
      />
    </div>
  );
};

export default FaceIdScanPopup;
