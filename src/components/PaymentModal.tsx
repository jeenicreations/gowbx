import React, { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';
import { Department, PaymentEntry, StaffMember } from '../types';
import { formatINR, parseRupeesToPaise, formatDateTimeIST } from '../utils/format';

interface PaymentModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  defaultDate: string;
  defaultStaffId?: string;
  editingEntry?: PaymentEntry | null;
  staff: StaffMember[];
  onSave: (payload: {
    id?: string;
    date: string;
    staffId: string;
    departmentAtCollection: Department;
    amountPaise: number;
    note: string;
  }) => void;
  onRequestDelete?: (entry: PaymentEntry) => void;
  onClose: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  mode,
  defaultDate,
  defaultStaffId,
  editingEntry,
  staff,
  onSave,
  onRequestDelete,
  onClose,
}) => {
  const telecallers = staff.filter((s) => s.active && s.role === 'Telecaller');
  const [date, setDate] = useState(defaultDate);
  const [staffId, setStaffId] = useState(defaultStaffId || telecallers[0]?.id || '');
  const [amountRupees, setAmountRupees] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && editingEntry) {
      setDate(editingEntry.date);
      setStaffId(editingEntry.staffId);
      setAmountRupees(String(editingEntry.amountPaise / 100));
      setNote(editingEntry.note);
    } else {
      setDate(defaultDate);
      setStaffId(defaultStaffId || telecallers[0]?.id || '');
      setAmountRupees('');
      setNote('');
    }
    setError('');
  }, [open, mode, editingEntry, defaultDate, defaultStaffId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const person = staff.find((s) => s.id === staffId);
    if (!person) {
      setError('Select a valid telecaller.');
      return;
    }
    const paise = parseRupeesToPaise(amountRupees);
    if (!paise) {
      setError('Enter a valid positive rupee amount (up to 2 decimal places).');
      return;
    }
    onSave({
      id: editingEntry?.id,
      date,
      staffId: person.id,
      departmentAtCollection:
        mode === 'edit' && editingEntry ? editingEntry.departmentAtCollection : person.department,
      amountPaise: paise,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>
            {mode === 'edit' ? 'Edit payment entry' : 'Add payment'}
          </h3>
          <button className="btn btn-secondary btn-xs" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Collection Date (IST)</label>
              <input
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Telecaller</label>
              <select
                className="select"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                required
              >
                {telecallers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.nickname || t.id}) · {t.id} · {t.department}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Amount (₹ INR — saved as integer paise)</label>
            <input
              type="text"
              inputMode="decimal"
              className="input tabular"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="e.g. 550 or 2500.50"
              autoFocus
              required
            />
          </div>

          <div className="field">
            <label>Optional note</label>
            <input
              type="text"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Website advance, Google setup"
            />
          </div>

          {mode === 'edit' && editingEntry && (
            <div className="notice">
              Saved {formatDateTimeIST(editingEntry.serverTimestamp)} · Rev {editingEntry.revision} ·{' '}
              Dept at collection: <strong>{editingEntry.departmentAtCollection}</strong>
            </div>
          )}

          {error && <div className="notice notice-danger">{error}</div>}

          <div className="row-between" style={{ marginTop: 8 }}>
            {mode === 'edit' && editingEntry && onRequestDelete ? (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => {
                  onClose();
                  onRequestDelete(editingEntry);
                }}
              >
                <Trash2 size={14} /> Move to Trash ({formatINR(editingEntry.amountPaise)})
              </button>
            ) : (
              <span />
            )}
            <div className="row">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {mode === 'edit' ? 'Save changes' : 'Save payment'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
