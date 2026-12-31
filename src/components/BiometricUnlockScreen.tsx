import React, { useState } from 'react';
import { Fingerprint, Loader2, ShieldAlert } from 'lucide-react';
import { verifyBiometric } from '../lib/biometric';

interface BiometricUnlockScreenProps {
  credentialId: string | null;
  phoneNumber?: string | null;
  onUnlocked: () => void;
  onFallbackOtp: () => void;
}

export const BiometricUnlockScreen: React.FC<BiometricUnlockScreenProps> = ({
  credentialId,
  phoneNumber,
  onUnlocked,
  onFallbackOtp,
}) => {
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = async () => {
    if (verifying) return;
    setError(null);
    setVerifying(true);
    try {
      const ok = await verifyBiometric(credentialId);
      if (ok) {
        onUnlocked();
      } else {
        setError('Biometric verification failed. Please try again.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Fingerprint / Face unlock cancelled or failed. Try again.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const surface = '#1A1A1D';
  const raisedShadow =
    '10px 10px 24px rgba(0, 0, 0, 0.78), -6px -6px 18px rgba(255, 255, 255, 0.04)';
  const insetShadow =
    'inset 6px 6px 14px rgba(0, 0, 0, 0.85), inset -4px -4px 10px rgba(255, 255, 255, 0.04)';
  const btnRaisedShadow =
    '7px 7px 16px rgba(0, 0, 0, 0.82), -5px -5px 12px rgba(255, 255, 255, 0.05)';

  return (
    <div
      style={{
        minHeight: '100dvh',
        width: '100%',
        background: '#131316',
        color: '#F5F5F7',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 18px',
        boxSizing: 'border-box',
        fontFamily: 'Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 360,
          background: surface,
          borderRadius: 34,
          padding: '38px 26px 32px',
          boxShadow: raisedShadow,
          border: '1px solid rgba(255, 255, 255, 0.03)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            borderRadius: '50%',
            background: surface,
            boxShadow: raisedShadow,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 22,
            padding: 10,
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              boxShadow: insetShadow,
              overflow: 'hidden',
              background: '#1C1C1F',
              padding: 4,
              boxSizing: 'border-box',
            }}
          >
            <img
              src="/wb-logo.png?v=2"
              alt="WORLD BUILDING"
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
            />
          </div>
        </div>

        <h1 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>
          Welcome back
        </h1>
        <p style={{ margin: '0 0 22px', fontSize: 13, color: '#9CA3AF' }}>
          {phoneNumber ? `Signed in as ${phoneNumber}` : 'WORLD BUILDING'}
        </p>

        {error && (
          <div
            role="alert"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 14px',
              marginBottom: 16,
              borderRadius: 14,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.38)',
              color: '#F87171',
              fontSize: 12,
              textAlign: 'left',
            }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={verifying}
          onClick={handleUnlock}
          style={{
            width: '100%',
            padding: '14px 18px',
            borderRadius: 999,
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: '#FFFFFF',
            color: '#0A0A0A',
            boxShadow: btnRaisedShadow,
            fontSize: 14,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            cursor: verifying ? 'wait' : 'pointer',
            opacity: verifying ? 0.78 : 1,
          }}
        >
          {verifying ? (
            <>
              <Loader2 size={18} style={{ animation: 'spin 0.8s linear infinite' }} />
              Verifying…
            </>
          ) : (
            <>
              <Fingerprint size={18} />
              Unlock with Fingerprint / Face
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onFallbackOtp}
          style={{
            marginTop: 16,
            background: 'none',
            border: 'none',
            color: '#9CA3AF',
            fontSize: 12,
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          Use Mobile OTP Instead
        </button>
      </div>
    </div>
  );
};
