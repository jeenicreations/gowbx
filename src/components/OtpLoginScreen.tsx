import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import { ArrowRight, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth } from '../lib/firebase';

export const ALLOWED_AUTH_PHONES: ReadonlySet<string> = new Set([
  '+917893906411',
  '+919494132492',
  '+917730046586',
  '+917989736006',
  '+919032669598',
  '+919381845011',
  '+917207038845',
]);

export const ACCESS_DENIED_MESSAGE =
  'Access Denied: This number is not authorized to log in.';

/** Normalize any Indian phone input into strict E.164 format: +91XXXXXXXXXX */
export function normalizeToIndianE164(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  return digits ? `+${digits}` : '';
}

export function isAuthorizedPhone(phone?: string | null): boolean {
  if (!phone) return false;
  return ALLOWED_AUTH_PHONES.has(normalizeToIndianE164(phone));
}

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : 'Authentication failed.';
  if (code === 'auth/invalid-verification-code') {
    return 'Invalid 6-digit OTP code. Please check and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'OTP has expired. Please request a new code.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Phone Authentication is not enabled in Firebase Console (Authentication → Sign-in method → Phone).';
  }
  if (code === 'auth/captcha-check-failed') {
    return 'reCAPTCHA verification failed. Please ensure your domain is listed in Firebase Authorized Domains.';
  }
  if (code === 'auth/billing-not-enabled') {
    return 'SMS OTP requires Blaze billing or configured Firebase test phone numbers in Firebase Console.';
  }
  return msg;
}

interface OtpLoginScreenProps {
  externalError?: string | null;
  onClearExternalError?: () => void;
}

export const OtpLoginScreen: React.FC<OtpLoginScreenProps> = ({
  externalError,
  onClearExternalError,
}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendTimer]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const resetRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore
      }
      recaptchaRef.current = null;
    }
    const container = document.getElementById('wb-recaptcha-container');
    if (container) container.innerHTML = '';
  };

  const getRecaptchaVerifier = () => {
    if (!auth) {
      throw new Error('Firebase Auth is not initialized.');
    }
    if (!recaptchaRef.current) {
      recaptchaRef.current = new RecaptchaVerifier(auth, 'wb-recaptcha-container', {
        size: 'invisible',
      });
    }
    return recaptchaRef.current;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setStatusMsg(null);
    onClearExternalError?.();

    const normalized = normalizeToIndianE164(phoneInput);
    if (!/^\+91\d{10}$/.test(normalized)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    // STRICT ALLOWLIST CHECK — NEVER call signInWithPhoneNumber for unauthorized numbers
    if (!ALLOWED_AUTH_PHONES.has(normalized)) {
      setError(ACCESS_DENIED_MESSAGE);
      return;
    }

    if (!auth) {
      setError('Firebase Auth is not configured.');
      return;
    }

    setSending(true);
    try {
      resetRecaptcha();
      const verifier = getRecaptchaVerifier();
      const confirmation = await signInWithPhoneNumber(auth, normalized, verifier);
      confirmationRef.current = confirmation;
      setStep('otp');
      setOtpInput('');
      setResendTimer(30);
      setStatusMsg(`6-digit OTP sent to ${normalized}`);
    } catch (err) {
      resetRecaptcha();
      setError(friendlyAuthError(err));
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    onClearExternalError?.();

    const code = otpInput.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      setError('Enter the full 6-digit OTP code.');
      return;
    }
    if (!confirmationRef.current) {
      setError('OTP session expired. Please request a new OTP.');
      setStep('phone');
      return;
    }

    setVerifying(true);
    try {
      await confirmationRef.current.confirm(code);
      // onAuthStateChanged in App.tsx validates allowlist & unlocks dashboard
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setVerifying(false);
    }
  };

  const activeError = error || externalError;
  const displayNormalized = normalizeToIndianE164(phoneInput);

  return (
    <div
      style={{
        minHeight: '100dvh',
        width: '100%',
        background: '#000000',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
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
          maxWidth: 380,
          background: '#0D0D0F',
          border: '1px solid #262629',
          borderRadius: 24,
          padding: '28px 22px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
        }}
      >
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div
            style={{
              width: 48,
              height: 48,
              margin: '0 auto 14px',
              borderRadius: 14,
              border: '1px solid #2E2E32',
              background: '#141416',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Lock size={20} color="#FFFFFF" />
          </div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: '0.18em',
              color: '#FFFFFF',
              marginBottom: 6,
            }}
          >
            WORLDBUILDING
          </div>
          <div style={{ fontSize: 12, color: '#9CA3AF', letterSpacing: '0.02em' }}>
            Authorized Access Only · Phone OTP
          </div>
        </div>

        {/* Error Alert */}
        {activeError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 12px',
              marginBottom: 16,
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#FCA5A5',
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{activeError}</span>
          </div>
        )}

        {/* Status Message */}
        {statusMsg && !activeError && (
          <div
            style={{
              padding: '9px 12px',
              marginBottom: 16,
              borderRadius: 12,
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid #2E2E32',
              color: '#E5E7EB',
              fontSize: 12,
              textAlign: 'center',
            }}
          >
            {statusMsg}
          </div>
        )}

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#9CA3AF', textTransform: 'uppercase' }}>
              Mobile Number
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: '#161618',
                border: '1px solid #2E2E32',
                borderRadius: 14,
                padding: '4px 12px',
              }}
            >
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#D1D5DB',
                  borderRight: '1px solid #2E2E32',
                  paddingRight: 10,
                  userSelect: 'none',
                }}
              >
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="Enter 10-digit number"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (error) setError(null);
                  onClearExternalError?.();
                }}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#FFFFFF',
                  fontSize: 16,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  padding: '12px 2px',
                  width: '100%',
                }}
                maxLength={14}
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              style={{
                marginTop: 6,
                width: '100%',
                padding: '14px 16px',
                borderRadius: 14,
                border: 'none',
                background: '#FFFFFF',
                color: '#000000',
                fontSize: 14,
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: sending ? 'wait' : 'pointer',
                opacity: sending ? 0.7 : 1,
              }}
            >
              {sending ? 'Sending OTP…' : 'Send OTP'}
              {!sending && <ArrowRight size={16} />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#9CA3AF', textTransform: 'uppercase' }}>
                Enter 6-Digit OTP
              </label>
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setOtpInput('');
                  setError(null);
                  setStatusMsg(null);
                  confirmationRef.current = null;
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#D1D5DB',
                  fontSize: 11,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Change number
              </button>
            </div>

            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: -8 }}>
              Sent to <strong style={{ color: '#FFFFFF' }}>{displayNormalized}</strong>
            </div>

            <input
              type="tel"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="• • • • • •"
              value={otpInput}
              onChange={(e) => {
                setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (error) setError(null);
              }}
              maxLength={6}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                background: '#161618',
                border: '1px solid #2E2E32',
                borderRadius: 14,
                padding: '14px 16px',
                color: '#FFFFFF',
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '0.45em',
                textAlign: 'center',
                outline: 'none',
              }}
            />

            <button
              type="submit"
              disabled={verifying || otpInput.length !== 6}
              style={{
                marginTop: 4,
                width: '100%',
                padding: '14px 16px',
                borderRadius: 14,
                border: 'none',
                background: '#FFFFFF',
                color: '#000000',
                fontSize: 14,
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: verifying ? 'wait' : 'pointer',
                opacity: verifying || otpInput.length !== 6 ? 0.55 : 1,
              }}
            >
              {verifying ? 'Verifying…' : 'Verify & Login'}
            </button>

            <button
              type="button"
              disabled={resendTimer > 0 || sending}
              onClick={() => handleSendOtp()}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 12,
                border: '1px solid #2E2E32',
                background: 'transparent',
                color: resendTimer > 0 ? '#6B7280' : '#FFFFFF',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: resendTimer > 0 || sending ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={13} />
              {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : 'Resend OTP'}
            </button>
          </form>
        )}

        {/* Invisible reCAPTCHA mount node */}
        <div id="wb-recaptcha-container" />

        <div
          style={{
            marginTop: 22,
            textAlign: 'center',
            fontSize: 10,
            color: '#6B7280',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Strict Allowlist Security · GST 37HFOPD7870B1Z6
        </div>
      </div>
    </div>
  );
};
