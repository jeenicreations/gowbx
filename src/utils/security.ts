/**
 * Salted SHA-256 deletion password verification helper using Web Crypto.
 * Preview/local storage only — production MUST verify on the server with argon2/scrypt + session auth.
 */
export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const data = new TextEncoder().encode(`${saltHex}::${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPasswordWithSalt(
  password: string,
  saltHex?: string,
  expectedHash?: string
): Promise<boolean> {
  if (!saltHex || !expectedHash || !password) return false;
  const computed = await hashPasswordWithSalt(password, saltHex);
  // Constant-time-style comparison
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}
