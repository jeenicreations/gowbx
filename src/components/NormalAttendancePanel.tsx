import React, { useMemo, useState } from 'react';
import { AppState, AttendanceRecord, StaffMember } from '../types';
import { syncAttendanceToCloud } from '../lib/firebaseSync';
import { formatDateDisplay } from '../utils/format';

interface NormalAttendancePanelProps {
  state: AppState;
  selectedDate: string;
}

export const NormalAttendancePanel: React.FC<NormalAttendancePanelProps> = ({
  state,
  selectedDate,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const activeStaff = useMemo(
    () =>
      state.staff
        .filter((s) => s.active)
        .slice()
        .sort((a, b) => a.id.localeCompare(b.id)),
    [state.staff]
  );

  const getRecFor = (staffId: string) =>
    state.attendance.find((a) => !a.deletedAt && a.staffId === staffId && a.date === selectedDate);

  const isMarkedPresent = (staffId: string) => {
    const rec = getRecFor(staffId);
    if (!rec) return false;
    const eff = rec.ownerOverrideStatus || rec.status;
    return eff === 'Full day' || eff === 'Checked in' || eff === 'Half day';
  };

  const { presentList, absentList } = useMemo(() => {
    const present: StaffMember[] = [];
    const absent: StaffMember[] = [];
    for (const s of activeStaff) {
      if (isMarkedPresent(s.id)) present.push(s);
      else absent.push(s);
    }
    return { presentList: present, absentList: absent };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStaff, state.attendance, selectedDate]);

  const toggleStaff = async (member: StaffMember, markPresent: boolean) => {
    if (busyId) return;
    setBusyId(member.id);
    setToastMsg(null);
    const existing = getRecFor(member.id);
    const docId = `${member.id}_${selectedDate}`;
    const nowIso = new Date().toISOString();

    const record: AttendanceRecord = markPresent
      ? {
          ...(existing || {
            id: docId,
            date: selectedDate,
            staffId: member.id,
            verifiedBiometric: false,
            revision: 0,
          }),
          id: docId,
          date: selectedDate,
          staffId: member.id,
          checkInUtc: existing?.checkInUtc || nowIso,
          status: 'Full day',
          ownerOverrideStatus: 'Full day',
          method: 'manual',
          revision: (existing?.revision || 0) + 1,
        }
      : {
          ...(existing || {
            id: docId,
            date: selectedDate,
            staffId: member.id,
            verifiedBiometric: false,
            revision: 0,
          }),
          id: docId,
          date: selectedDate,
          staffId: member.id,
          status: 'Absent',
          ownerOverrideStatus: 'Absent',
          method: 'manual',
          revision: (existing?.revision || 0) + 1,
        };

    try {
      await syncAttendanceToCloud(record);
      setToastMsg(
        markPresent
          ? `${member.fullName} marked Present (+)`
          : `${member.fullName} marked Absent (-)`
      );
    } catch (err) {
      setToastMsg(
        `Sync failed: ${err instanceof Error ? err.message : 'Could not update attendance.'}`
      );
    } finally {
      setBusyId(null);
    }
  };

  const getPhoto = (s: StaffMember) =>
    (s as StaffMember & { facePhotoUrl?: string }).facePhotoUrl || s.portraitUrl;

  const renderRow = (s: StaffMember, present: boolean) => (
    <div
      key={s.id}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '10px 12px',
        borderRadius: 20,
        background: present ? '#dcfce7' : 'rgba(255, 255, 255, 0.85)',
        border: present
          ? '1px solid rgba(22, 163, 74, 0.35)'
          : '1px solid rgba(15, 23, 42, 0.08)',
        boxShadow: '0 4px 14px rgba(15, 23, 42, 0.05)',
        transition: 'background-color 180ms ease, border-color 180ms ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <img
          src={getPhoto(s)}
          alt={s.fullName}
          loading="lazy"
          style={{
            width: 72,
            height: 72,
            borderRadius: 16,
            objectFit: 'cover',
            flexShrink: 0,
            border: present ? '2px solid #16a34a' : '1px solid rgba(15,23,42,0.12)',
            background: '#e2e8f0',
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: present ? '#166534' : '#64748b' }}>
            {s.id} · {s.department}
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: '#0f172a',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {s.fullName}
          </div>
          <div style={{ fontSize: 12, color: '#475569' }}>{s.role}</div>
        </div>
      </div>

      <button
        type="button"
        disabled={busyId === s.id}
        onClick={() => toggleStaff(s, !present)}
        aria-label={present ? `Mark ${s.fullName} Absent` : `Mark ${s.fullName} Present`}
        title={present ? 'Tap to switch back to Absent (-)' : 'Tap to mark Present (+)'}
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          border: 'none',
          background: present ? '#16a34a' : '#fee2e2',
          color: present ? '#ffffff' : '#dc2626',
          fontSize: 24,
          fontWeight: 900,
          lineHeight: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: busyId === s.id ? 'wait' : 'pointer',
          opacity: busyId === s.id ? 0.6 : 1,
          flexShrink: 0,
          boxShadow: present
            ? '0 6px 16px rgba(22, 163, 74, 0.35)'
            : '0 4px 10px rgba(220, 38, 38, 0.14)',
        }}
      >
        {present ? '−' : '+'}
      </button>
    </div>
  );

  return (
    <div className="stack">
      {/* Live Summary Banner */}
      <div
        className="card row-between"
        style={{
          borderRadius: 20,
          padding: '12px 14px',
          background: 'rgba(255,255,255,0.85)',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div>
          <strong style={{ fontSize: 14 }}>Normal Attendance · {formatDateDisplay(selectedDate)}</strong>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Admin manual toggle — tap <strong>+</strong> to mark Present, <strong>−</strong> to revert Absent.
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span
            className="badge"
            style={{ background: '#dcfce7', color: '#166534', fontWeight: 800, padding: '5px 10px' }}
          >
            Present (+): {presentList.length}
          </span>
          <span
            className="badge"
            style={{ background: '#fee2e2', color: '#dc2626', fontWeight: 800, padding: '5px 10px' }}
          >
            Absent (−): {absentList.length}
          </span>
        </div>
      </div>

      {toastMsg && (
        <div className="notice" style={{ fontSize: 12, fontWeight: 700 }}>
          {toastMsg}
        </div>
      )}

      {/* Present (+) Section (Top) */}
      <div className="stack-sm">
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#166534',
            textTransform: 'uppercase',
            paddingLeft: 4,
          }}
        >
          Present (+) — {presentList.length}
        </div>
        {presentList.length === 0 ? (
          <div className="notice" style={{ fontSize: 12 }}>
            No staff marked Present yet. Tap <strong>+</strong> beside a photo below.
          </div>
        ) : (
          presentList.map((s) => renderRow(s, true))
        )}
      </div>

      {/* Not Marked / Absent (-) Section (Below) */}
      <div className="stack-sm">
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#dc2626',
            textTransform: 'uppercase',
            paddingLeft: 4,
          }}
        >
          Not Marked / Absent (−) — {absentList.length}
        </div>
        {absentList.length === 0 ? (
          <div className="notice" style={{ fontSize: 12 }}>
            Everyone is marked Present!
          </div>
        ) : (
          absentList.map((s) => renderRow(s, false))
        )}
      </div>
    </div>
  );
};
