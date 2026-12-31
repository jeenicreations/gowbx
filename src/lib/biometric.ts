import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';

const BIO_STORAGE_PREFIX = 'wb-biometric-v1-';

export interface BiometricPref {
  biometricEnabled: boolean;
  credentialId: string | null;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(str: string): ArrayBuffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function phoneKey(phone?: string | null): string {
  return (phone || 'default').replace(/\D/g, '') || 'default';
}

/** Check if the current device supports a platform biometric authenticator (Fingerprint / Face ID). */
export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!window.PublicKeyCredential) return false;
  if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Load cached biometric setting from localStorage (instant sync on app open). */
export function getLocalBiometricPref(phone?: string | null): BiometricPref {
  try {
    const raw = localStorage.getItem(`${BIO_STORAGE_PREFIX}${phoneKey(phone)}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BiometricPref>;
      return {
        biometricEnabled: Boolean(parsed.biometricEnabled),
        credentialId: parsed.credentialId || null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { biometricEnabled: false, credentialId: null };
}

/** Save biometric preference in BOTH localStorage and Firestore (`users/{phoneNumber}`). */
export async function saveBiometricPref(
  phone: string | null | undefined,
  pref: BiometricPref
): Promise<void> {
  if (!phone) {
    throw new Error('Please log in with your authorized Mobile Number + OTP first.');
  }
  try {
    localStorage.setItem(`${BIO_STORAGE_PREFIX}${phoneKey(phone)}`, JSON.stringify(pref));
  } catch {
    // ignore storage errors
  }
  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'users', phone),
      {
        phoneNumber: phone,
        biometricEnabled: pref.biometricEnabled,
        credentialId: pref.credentialId,
        biometric: {
          enabled: pref.biometricEnabled,
          credentialId: pref.credentialId,
        },
        updatedAtServer: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

/** Load biometric preference from Firestore (`users/{phoneNumber}`) and mirror to localStorage. */
export async function fetchCloudBiometricPref(phone: string): Promise<BiometricPref> {
  const local = getLocalBiometricPref(phone);
  if (!isFirebaseConfigured || !db) return local;
  try {
    const snap = await getDoc(doc(db, 'users', phone));
    if (snap.exists()) {
      const d = snap.data() as {
        biometricEnabled?: boolean;
        credentialId?: string | null;
        biometric?: { enabled?: boolean; credentialId?: string | null };
      };
      const merged: BiometricPref = {
        biometricEnabled: Boolean(d.biometric?.enabled ?? d.biometricEnabled),
        credentialId: d.biometric?.credentialId ?? d.credentialId ?? null,
      };
      try {
        localStorage.setItem(`${BIO_STORAGE_PREFIX}${phoneKey(phone)}`, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    }
  } catch {
    // fall back to local pref if offline/rules pending
  }
  return local;
}

/**
 * Register a platform biometric passkey (Fingerprint / Face Unlock) via WebAuthn.
 * Returns the Base64URL-encoded credential ID.
 */
export async function registerBiometric(userLabel: string): Promise<string> {
  const supported = await isBiometricAvailable();
  if (!supported) {
    throw new Error('Biometric sensor not available on this device — use OTP login instead.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'WORLD BUILDING' },
      user: {
        id: userId,
        name: userLabel || 'wb-user',
        displayName: userLabel || 'WORLD BUILDING User',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error('Biometric registration was cancelled.');
  }
  return bufferToBase64Url(cred.rawId);
}

/** Verify user presence via device Fingerprint / Face Unlock (WebAuthn). */
export async function verifyBiometric(credentialId?: string | null): Promise<boolean> {
  const supported = await isBiometricAvailable();
  if (!supported) {
    throw new Error('Biometric sensor not available on this device — use OTP login instead.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge,
    userVerification: 'required',
    timeout: 60000,
    ...(credentialId
      ? {
          allowCredentials: [
            {
              type: 'public-key' as const,
              id: base64UrlToBuffer(credentialId),
              transports: ['internal'] as AuthenticatorTransport[],
            },
          ],
        }
      : {}),
  };

  const assertion = await navigator.credentials.get({ publicKey });
  return Boolean(assertion);
}
