import React, { useState } from 'react';
import { Lock, AlertTriangle, X } from 'lucide-react';
import { AppSettings } from '../types';
import { generateSaltHex, hashPasswordWithSalt, verifyPasswordWithSalt } from '../utils/security';

interface PasswordModalProps {
  open: boolean;
  title: string;
  scopeDescription: string;
  impactNote?: string;
  confirmLabel?: string;
  settings: AppSettings;
  onUpdatePasswordConfig: (salt: string, hash: string) => void;
  onRecordFailedAttempt: () => void;
  onResetFailedAttempts: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

export const PasswordModal: React.FC<PasswordModalProps> = ({
  open,
  title,
  scopeDescription,
  impactNote,
  confirmLabel = 'Confirm',
  settings,
  onUpdatePasswordConfig,
  onRecordFailedAttempt,
  onResetFailedAttempts,
  onConfirm,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const isConfigured = Boolean(settings.deletionPasswordHash && settings.deletionPasswordSalt);
  const lockedUntilMs = settings.passwordLockedUntilUtc
    ? new Date(settings.passwordLockedUntilUtc).getTime()
    : 0;
  const isLocked = lockedUntilMs > Date.now();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isLocked) {
      setError('Too many failed attempts. Please wait a minute before trying again.');
      return;
    }

    if (!isConfigured) {
      if (password.length < 6) {
        setError('Set an owner deletion password of at least 6 characters (no default password exists).');
        return;
      }
      if (password !== confirmNewPassword) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      const salt = generateSaltHex();
      const hash = await hashPasswordWithSalt(password, salt);
      onUpdatePasswordConfig(salt, hash);
      setBusy(false);
      setPassword('');
      setConfirmNewPassword('');
      onConfirm();
      return;
    }

    setBusy(true);
    const ok = await verifyPasswordWithSalt(
      password,
      settings.deletionPasswordSalt,
      settings.deletionPasswordHash
    );
    setBusy(false);

    if (!ok) {
      onRecordFailedAttempt();
      setError('Incorrect deletion password. Action blocked.');
      return;
    }

    onResetFailedAttempts();
    setPassword('');
    onConfirm();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pwd-modal-title">
      <div className="modal-sheet">
        <div className="row-between" style={{ marginBottom: 10 }}>
          <div className="row">
            <Lock size={18} color="var(--danger)" />
            <h3 id="pwd-modal-title" style={{ margin: 0, fontSize: 16 }}>
              {title}
            </h3>
          </div>
          <button className="btn btn-secondary btn-xs" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <div className="notice notice-danger" style={{ marginBottom: 10 }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div>{scopeDescription}</div>
              {impactNote && (
                <div style={{ marginTop: 4, fontWeight: 700 }}>{impactNote}</div>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          {!isConfigured ? (
            <>
              <div className="notice notice-warn">
                No deletion password is set yet (no hard-coded default exists). Create your owner deletion
                password now to authorize destructive actions.
              </div>
              <div className="field">
                <label>Create owner deletion password (min 6 chars)</label>
                <input
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  autoFocus
                />
              </div>
              <div className="field">
                <label>Confirm password</label>
                <input
                  type="password"
                  className="input"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </div>
            </>
          ) : (
            <div className="field">
              <label>Enter owner deletion password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Owner deletion password"
                autoFocus
              />
            </div>
          )}

          {error && <div className="notice notice-danger">{error}</div>}

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={busy || isLocked}>
              {busy ? 'Verifying…' : isConfigured ? confirmLabel : `Save password & ${confirmLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
