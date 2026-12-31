import React from 'react';
import { Download } from 'lucide-react';

interface ApkDownloadBannerProps {
  dark?: boolean;
}

export const ApkDownloadBanner: React.FC<ApkDownloadBannerProps> = ({ dark = false }) => {
  return (
    <div
      style={{
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 14px',
        background: dark ? '#18181B' : '#0F172A',
        color: '#FFFFFF',
        borderBottom: '1px solid rgba(255,255,255,0.12)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        textAlign: 'center',
      }}
    >
      <a
        href="/worldbuilding-latest.apk?v=latest"
        download="WorldBuilding-Latest.apk"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          padding: '8px 16px',
          borderRadius: 999,
          background: '#FFFFFF',
          color: '#0A0A0A',
          fontSize: 12,
          fontWeight: 800,
          textDecoration: 'none',
          letterSpacing: '0.02em',
        }}
      >
        <Download size={14} /> Download APK File
      </a>
      <div
        style={{
          fontSize: 10,
          lineHeight: 1.35,
          color: '#CBD5E1',
          maxWidth: 420,
        }}
      >
        If installation fails: 1) Uninstall the old app first, 2) Tap &apos;Install anyway&apos; if
        Play Protect asks, 3) Enable &apos;Install unknown apps&apos; for Chrome.
      </div>
    </div>
  );
};
