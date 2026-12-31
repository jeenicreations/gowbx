import React, { useState } from 'react';
import { X, ZoomIn, ZoomOut, Download, RotateCcw } from 'lucide-react';

interface ImageViewerModalProps {
  open: boolean;
  url: string;
  title: string;
  fileName?: string;
  onClose: () => void;
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({
  open,
  url,
  title,
  fileName,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);

  if (!open || !url) return null;

  const handleDownload = async () => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fileName || `${title.replace(/\s+/g, '_')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
    } catch {
      // Fallback: open original full-resolution URL in new tab
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0, 0, 0, 0.96)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          color: '#FFFFFF',
          gap: 10,
        }}
      >
        <div
          style={{
            fontSize: 14,
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.5).toFixed(1))))}
            title="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: 11, minWidth: 34, textAlign: 'center', color: '#E5E7EB' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            title="Zoom In"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => setZoom(1)}
            title="Reset Zoom"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-xs"
            onClick={handleDownload}
            title="Download Original Full-Quality File"
          >
            <Download size={13} /> Download Original
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => {
              setZoom(1);
              onClose();
            }}
            aria-label="Close viewer"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Scrollable/zoomable original-resolution image canvas */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          alignItems: zoom <= 1 ? 'center' : 'flex-start',
          justifyContent: zoom <= 1 ? 'center' : 'flex-start',
          padding: 16,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <img
          src={url}
          alt={title}
          onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
          style={{
            maxWidth: zoom <= 1 ? '100%' : 'none',
            maxHeight: zoom <= 1 ? '100%' : 'none',
            width: zoom > 1 ? `${zoom * 100}%` : 'auto',
            height: 'auto',
            objectFit: 'contain',
            cursor: zoom === 1 ? 'zoom-in' : 'zoom-out',
            borderRadius: 6,
            boxShadow: '0 12px 40px rgba(0,0,0,0.65)',
          }}
        />
      </div>
    </div>
  );
};
