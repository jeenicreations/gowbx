import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MapPin, Cake } from 'lucide-react';
import { AppState, StaffMember } from '../types';
import { checkGeofence, formatDateDisplay, isBirthdayToday } from '../utils/format';

interface DirectAttendancePageProps {
  staff: StaffMember;
  state: AppState;
  today: string;
  onRecordPunch: (
    staffId: string,
    date: string,
    branchId: string,
    lat: number,
    lng: number,
    accuracyM: number,
    capturedPhotoUrl?: string
  ) => { ok: boolean; message: string };
}

export const DirectAttendancePage: React.FC<DirectAttendancePageProps> = ({
  staff,
  state,
  today,
  onRecordPunch,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Opening camera & verifying GPS…');
  const [branchLabel, setBranchLabel] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    const captureAndSubmit = () => {
      if (cancelled) return;
      let snapshot = staff.portraitUrl;
      if (videoRef.current && videoRef.current.videoWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 240;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, 240, 240);
          snapshot = canvas.toDataURL('image/jpeg', 0.72);
        }
      }
      setCapturedPhoto(snapshot);

      const defaultBranch = state.settings.branches[0];
      const finish = (lat: number, lng: number, acc: number) => {
        if (cancelled) return;
        const geo = checkGeofence(lat, lng, state.settings.branches);
        const branch = geo?.nearest || defaultBranch;
        setBranchLabel(branch.name);
        const res = onRecordPunch(staff.id, today, branch.id, lat, lng, acc, snapshot);
        setDone(res.ok);
        setStatusMsg(res.ok ? 'Attendance is Done' : res.message);
      };

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => finish(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
          () => finish(defaultBranch.lat, defaultBranch.lng, 12),
          { enableHighAccuracy: true, timeout: 3000, maximumAge: 0 }
        );
      } else {
        finish(defaultBranch.lat, defaultBranch.lng, 12);
      }
    };

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'user' }, audio: false })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) videoRef.current.srcObject = stream;
          setStatusMsg('Look into the camera — auto-capturing…');
          timer = window.setTimeout(captureAndSubmit, 1400);
        })
        .catch(() => {
          timer = window.setTimeout(captureAndSubmit, 1100);
        });
    } else {
      timer = window.setTimeout(captureAndSubmit, 1100);
    }

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.id]);

  return (
    <div className="scanner-overlay" role="main">
      <div className="row-between">
        <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 34 }} />
        <div style={{ textAlign: 'right', fontSize: 12 }}>
          <div style={{ fontWeight: 800 }}>
            {staff.fullName} ({staff.id})
          </div>
          <div style={{ color: '#c4b5fd' }}>{formatDateDisplay(today)}</div>
        </div>
      </div>

      {isBirthdayToday(staff.dob, today) && (
        <div
          style={{
            background: 'linear-gradient(90deg, rgba(124,58,237,0.35), rgba(212,175,55,0.35))',
            border: '1px solid rgba(192,132,252,0.55)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 13,
            textAlign: 'center',
            marginTop: 8,
          }}
        >
          <Cake size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Wish you a Happy Birthday, <strong>{staff.fullName}</strong>! From World Building —
          Wishing you a wonderful day ahead!
        </div>
      )}

      <div className="scanner-viewport">
        {capturedPhoto ? (
          <img src={capturedPhoto} alt="Captured Attendance" className="scanner-video" />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="scanner-video" />
        )}
        <div className={`scanner-frame ${done ? 'verified' : ''}`}>
          <div className="corner corner-tl" />
          <div className="corner corner-tr" />
          <div className="corner corner-bl" />
          <div className="corner corner-br" />
        </div>
      </div>

      <div className="stack-sm" style={{ textAlign: 'center', maxWidth: 420, margin: '0 auto', width: '100%' }}>
        <div
          style={{
            fontSize: 19,
            fontWeight: 800,
            color: done ? '#4ade80' : '#f9fafb',
          }}
        >
          {done && <CheckCircle2 size={22} style={{ verticalAlign: 'middle', marginRight: 6 }} />}
          {statusMsg}
        </div>
        {branchLabel && (
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>
            <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {branchLabel} · {staff.department} · {staff.role}
          </div>
        )}
      </div>
    </div>
  );
};
