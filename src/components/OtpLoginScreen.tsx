import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from 'firebase/auth';
import { collection, getDocs } from 'firebase/firestore';
import { ArrowRight, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth, db } from '../lib/firebase';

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
export const STAFF_NOT_FOUND_MESSAGE =
  'This number is not registered as an Employee Personal Number. Please contact Admin.';

/** Strictly normalize any Indian phone input to +91XXXXXXXXXX (no spaces, dashes, or duplicate +91). */
export function normalizeToIndianE164(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  if (digits.length > 12 && digits.startsWith('9191')) {
    return `+91${digits.slice(digits.length - 10)}`;
  }
  return digits ? `+${digits}` : '';
}

/** Normalize any phone value to strictly its last 10 digits (strips +91, spaces, dashes, parens). */
export function normalizePhone10(val?: string | null): string {
  if (!val) return '';
  return String(val).replace(/\D/g, '').slice(-10);
}

/** Check ALL known staff phone field names using last-10-digit normalization. */
export function staffDocMatchesPhone(data: Record<string, unknown>, target10: string): boolean {
  if (!target10 || target10.length !== 10) return false;
  const fields = [
    data.employeePersonalNumber,
    data.personalPhone,
    data.phone,
    data.phoneNumber,
    data.mobile,
    data.contactNumber,
    data.altPhone,
  ];
  return fields.some((v) => String(v || '').replace(/\D/g, '').slice(-10) === target10);
}

/**
 * Pre-check Firestore `staff` before sending OTP.
 * If Firestore rules throw `permission-denied` before login, returns `'auth-first'` so OTP proceeds
 * and `App.tsx` strictly verifies the staff document right after `auth.currentUser` is authenticated.
 */
export async function precheckStaffPersonalPhone(
  normalizedE164: string
): Promise<'matched' | 'not-found' | 'auth-first'> {
  if (!db) return 'auth-first';
  const target10 = normalizePhone10(normalizedE164);
  if (target10.length !== 10) return 'not-found';
  try {
    const snap = await getDocs(collection(db, 'staff'));
    const found = snap.docs.some((d) => {
      const data = d.data() as Record<string, unknown>;
      if (data.active === false) return false;
      return staffDocMatchesPhone(data, target10);
    });
    return found ? 'matched' : 'not-found';
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    console.warn('[Auth] Pre-login staff lookup blocked (proceeding with auth-first OTP):', code, err);
    if (code === 'permission-denied' || code.includes('permission')) {
      return 'auth-first';
    }
    return 'auth-first';
  }
}

export function isAuthorizedPhone(phone?: string | null): boolean {
  if (!phone) return false;
  return ALLOWED_AUTH_PHONES.has(normalizeToIndianE164(phone));
}

/** Manager number (+919494132492) sees attendance/leaves/targets; Admin/Founder numbers also see revenue & payroll. */
export const MANAGER_ONLY_PHONES: ReadonlySet<string> = new Set(['+919494132492']);

export function isAdminFounderPhone(phone?: string | null): boolean {
  if (!phone) return false;
  const normalized = normalizeToIndianE164(phone);
  return ALLOWED_AUTH_PHONES.has(normalized) && !MANAGER_ONLY_PHONES.has(normalized);
}

function formatExactFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err);

  if (code === 'auth/billing-not-enabled') {
    return 'Notice: Firebase requires billing or test number setup. If using a test number, enter verification code.';
  }
  if (code) {
    return `${code}: ${message}`;
  }
  return message || 'Unknown Firebase Phone Auth error.';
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
  const recaptchaHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendTimer]);

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore clear errors on unmounted nodes
      }
      recaptchaRef.current = null;
    }
    const container = document.getElementById('recaptcha-container');
    if (container) container.innerHTML = '';
  };

  useEffect(() => {
    return () => clearRecaptcha();
  }, []);

  const createRecaptchaVerifier = async (): Promise<RecaptchaVerifier> => {
    if (!auth) {
      throw new Error('auth/not-initialized: Firebase Auth is not initialized.');
    }
    clearRecaptcha();

    const outer = recaptchaHostRef.current || document.getElementById('recaptcha-container');
    if (!outer) {
      throw new Error('recaptcha/missing-container: Could not find #recaptcha-container element.');
    }

    const mount = document.createElement('div');
    mount.id = `recaptcha-mount-${Date.now()}`;
    outer.appendChild(mount);

    const verifier = new RecaptchaVerifier(auth, mount, {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => {
        setError('reCAPTCHA expired. Please tap the arrow button to retry.');
        clearRecaptcha();
      },
    });

    await verifier.render();
    recaptchaRef.current = verifier;
    return verifier;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending) return;

    setError(null);
    setStatusMsg(null);
    onClearExternalError?.();

    const normalized = normalizeToIndianE164(phoneInput);
    if (!/^\+91\d{10}$/.test(normalized)) {
      setError('Invalid number: Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    const isAdmin = ALLOWED_AUTH_PHONES.has(normalized);
    if (!isAdmin) {
      setSending(true);
      const check = await precheckStaffPersonalPhone(normalized);
      if (check === 'not-found') {
        setSending(false);
        setError(STAFF_NOT_FOUND_MESSAGE);
        return;
      }
      setSending(false);
    }

    if (!auth) {
      setError('auth/not-initialized: Firebase Auth is not configured.');
      return;
    }

    setSending(true);
    try {
      const verifier = await createRecaptchaVerifier();
      const confirmation = await signInWithPhoneNumber(auth, normalized, verifier);
      confirmationRef.current = confirmation;
      setStep('otp');
      setOtpInput('');
      setResendTimer(30);
      setStatusMsg(`6-digit OTP sent to ${normalized}`);
    } catch (err) {
      console.error('[Firebase Phone Auth] Send OTP failed:', err);
      clearRecaptcha();
      setError(formatExactFirebaseError(err));
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;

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
      // onAuthStateChanged in App.tsx verifies allowlist & unlocks dashboard permanently
    } catch (err) {
      console.error('[Firebase Phone Auth] Verify OTP failed:', err);
      setError(formatExactFirebaseError(err));
    } finally {
      setVerifying(false);
    }
  };

  const activeError = error || externalError;
  const displayNormalized = normalizeToIndianE164(phoneInput);

  // Dark monochrome neumorphic design tokens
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
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 18px',
        boxSizing: 'border-box',
        fontFamily: 'Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
    >
      <style>{`
        @keyframes wb-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .wb-otp-spinner {
          animation: wb-spin 0.8s linear infinite;
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: 372,
          background: surface,
          borderRadius: 34,
          padding: '38px 26px 32px',
          boxShadow: raisedShadow,
          border: '1px solid rgba(255, 255, 255, 0.03)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {/* Raised / Embossed Circular Neumorphic Ring with WB LOGO */}
        <div
          style={{
            width: 108,
            height: 108,
            borderRadius: '50%',
            background: surface,
            boxShadow: raisedShadow,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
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
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              background: '#1C1C1F',
              padding: 4,
              boxSizing: 'border-box',
            }}
          >
            <img
              src="/wb-logo.png?v=2"
              alt="WORLD BUILDING"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>
        </div>

        {/* Headings */}
        <h1
          style={{
            margin: '0 0 6px',
            fontSize: 23,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: '#FFFFFF',
            textAlign: 'center',
          }}
        >
          Welcome back
        </h1>
        <p
          style={{
            margin: '0 0 26px',
            fontSize: 13,
            color: '#9CA3AF',
            textAlign: 'center',
            letterSpacing: '0.01em',
          }}
        >
          Sign in to World Building
        </p>

        {/* Exact Error Display (Red Text) */}
        {activeError && (
          <div
            role="alert"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 14px',
              marginBottom: 18,
              borderRadius: 16,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.38)',
              color: '#F87171',
              fontSize: 12,
              fontWeight: 600,
              lineHeight: 1.45,
              wordBreak: 'break-word',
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
              width: '100%',
              boxSizing: 'border-box',
              padding: '9px 14px',
              marginBottom: 18,
              borderRadius: 16,
              background: '#161618',
              boxShadow: insetShadow,
              color: '#D1D5DB',
              fontSize: 12,
              textAlign: 'center',
            }}
          >
            {statusMsg}
          </div>
        )}

        {step === 'phone' ? (
          <form
            onSubmit={handleSendOtp}
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
            }}
          >
            {/* Dark Recessed Mobile Number Input */}
            <div
              style={{
                width: '100%',
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: '#161618',
                boxShadow: insetShadow,
                borderRadius: 999,
                padding: '6px 18px',
              }}
            >
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#E5E7EB',
                  borderRight: '1px solid rgba(255, 255, 255, 0.12)',
                  paddingRight: 12,
                  userSelect: 'none',
                }}
              >
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="Enter your mobile number"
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
                  fontSize: 15,
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  padding: '12px 0',
                  width: '100%',
                }}
                maxLength={16}
              />
            </div>

            {phoneInput.trim().length > 0 && (
              <div style={{ fontSize: 11, color: '#71717A', marginTop: -10 }}>
                {displayNormalized}
              </div>
            )}

            {/* Raised Circular Arrow Submit Button */}
            <button
              type="submit"
              disabled={sending}
              aria-label="Send OTP"
              title={sending ? 'Sending OTP...' : 'Send OTP'}
              style={{
                marginTop: 6,
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                background: surface,
                boxShadow: btnRaisedShadow,
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: sending ? 'wait' : 'pointer',
                opacity: sending ? 0.78 : 1,
              }}
            >
              {sending ? (
                <Loader2 size={24} className="wb-otp-spinner" />
              ) : (
                <ArrowRight size={24} strokeWidth={2.2} />
              )}
            </button>

            <div style={{ fontSize: 11, color: '#71717A', marginTop: -6 }}>
              {sending ? 'Sending OTP...' : 'Tap arrow to receive 6-digit OTP'}
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleVerifyOtp}
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 12,
                color: '#9CA3AF',
              }}
            >
              <span>
                Code sent to <strong style={{ color: '#FFFFFF' }}>{displayNormalized}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setOtpInput('');
                  setError(null);
                  setStatusMsg(null);
                  confirmationRef.current = null;
                  clearRecaptcha();
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#E5E7EB',
                  fontSize: 11,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Change
              </button>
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
                boxShadow: insetShadow,
                border: 'none',
                borderRadius: 999,
                padding: '15px 18px',
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '0.45em',
                textAlign: 'center',
                outline: 'none',
              }}
            />

            <button
              type="submit"
              disabled={verifying || otpInput.length !== 6}
              aria-label="Verify OTP"
              style={{
                marginTop: 4,
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                background: '#FFFFFF',
                boxShadow: btnRaisedShadow,
                color: '#0A0A0A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: verifying ? 'wait' : 'pointer',
                opacity: verifying || otpInput.length !== 6 ? 0.5 : 1,
              }}
            >
              {verifying ? (
                <Loader2 size={24} className="wb-otp-spinner" />
              ) : (
                <ArrowRight size={24} strokeWidth={2.5} />
              )}
            </button>

            <button
              type="button"
              disabled={resendTimer > 0 || sending}
              onClick={() => handleSendOtp()}
              style={{
                padding: '10px 18px',
                borderRadius: 999,
                border: 'none',
                background: surface,
                boxShadow: btnRaisedShadow,
                color: resendTimer > 0 ? '#6B7280' : '#E5E7EB',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: resendTimer > 0 || sending ? 'not-allowed' : 'pointer',
              }}
            >
              {sending ? (
                <>
                  <Loader2 size={13} className="wb-otp-spinner" />
                  Sending OTP...
                </>
              ) : (
                <>
                  <RefreshCw size={13} />
                  {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : 'Resend OTP'}
                </>
              )}
            </button>
          </form>
        )}

        {/* Dedicated reCAPTCHA mount container */}
        <div id="recaptcha-container" ref={recaptchaHostRef} style={{ marginTop: 8 }} />

        <div
          style={{
            marginTop: 22,
            textAlign: 'center',
            fontSize: 10,
            color: '#52525B',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          WORLD BUILDING · AUTHORIZED ACCESS
        </div>
      </div>
    </div>
  );
};
