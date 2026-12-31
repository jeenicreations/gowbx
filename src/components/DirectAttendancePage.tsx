import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MapPin, Cake, ArrowRight } from 'lucide-react';
import { AppState, StaffMember } from '../types';
import {
  checkGeofence,
  formatDateDisplay,
  formatTimeIST,
  getBranchShiftInfo,
  hasUploadedFacePhoto,
  isBirthdayToday,
  isCheckInLate,
} from '../utils/format';
import { verifyFaceMatch } from '../lib/faceMatch';
import { playAttendanceSuccessChime } from '../lib/sound';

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

    if (!hasUploadedFacePhoto(staff.portraitUrl)) {
      setDone(false);
      setStatusMsg(
        'Face photo not uploaded. Please upload staff face photo in Staff Details first.'
      );
      return;
    }

    const captureAndSubmit = async () => {
      if (cancelled) return;
      let snapshot: string | null = null;
      if (videoRef.current && videoRef.current.videoWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, 480, 480);
          snapshot = canvas.toDataURL('image/jpeg', 0.85);
        }
      }
      if (!snapshot) {
        setDone(false);
        setStatusMsg('Live camera image required for strict face verification. Please allow camera access.');
        return;
      }
      setCapturedPhoto(snapshot);
      setStatusMsg('Verifying face match against registered staff photo…');

      const matchRes = await verifyFaceMatch(staff.portraitUrl, snapshot);
      if (cancelled) return;
      if (!matchRes.matched) {
        setDone(false);
        setStatusMsg(matchRes.message);
        return;
      }

      const finish = (lat: number, lng: number, acc: number) => {
        if (cancelled) return;
        const geo = checkGeofence(lat, lng, state.settings.branches);
        if (!geo || !geo.inside) {
          const dist = geo ? Math.round(geo.distanceMeters) : 0;
          const nearestName = geo?.nearest.name || 'office branch';
          setDone(false);
          setBranchLabel(nearestName);
          setStatusMsg(
            `Outside office geofence (${dist} m from ${nearestName}). Check-in blocked — move inside Ongole Branch 1 or Branch 2 radius.`
          );
          return;
        }
        setBranchLabel(geo.nearest.name);
        const res = onRecordPunch(staff.id, today, geo.nearest.id, lat, lng, acc, snapshot);
        setDone(res.ok);
        if (res.ok) {
          playAttendanceSuccessChime();
          setStatusMsg("Attendance is Done! Let's do work.");
        } else {
          setStatusMsg(res.message);
        }
      };

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => finish(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
          (err) => {
            if (cancelled) return;
            setDone(false);
            setStatusMsg(
              `GPS required for attendance (${err.message}). Please enable location access inside Ongole Branch 1 or Branch 2.`
            );
          },
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
        );
      } else {
        setDone(false);
        setStatusMsg('GPS is not supported on this device.');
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
          timer = window.setTimeout(captureAndSubmit, 1300);
        })
        .catch(() => {
          timer = window.setTimeout(captureAndSubmit, 1000);
        });
    } else {
      timer = window.setTimeout(captureAndSubmit, 1000);
    }

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.id]);

  const attRec = state.attendance.find(
    (a) => !a.deletedAt && a.staffId === staff.id && a.date === today
  );
  const assignedBranch =
    state.settings.branches.find((b) => b.name === branchLabel) || state.settings.branches[0];
  const shiftInfo = getBranchShiftInfo(assignedBranch);
  const isLateCheckIn = attRec?.isLate ?? (attRec?.checkInUtc ? isCheckInLate(attRec.checkInUtc, assignedBranch) : false);
  const dataLinkUrl = `/data/${staff.id}/${staff.dataLinkToken || staff.id}`;

  return (
    <div className="scanner-overlay" style={{ background: '#0A0A0A', position: 'fixed', overflow: 'hidden' }} role="main">
      {/* Subtle floating confetti triangles in Pink, Teal, and Orange (KICK style) */}
      <span className="wb-confetti" style={{ top: '12%', left: '8%', borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderBottom: '13px solid #FF1E6E' }} />
      <span className="wb-confetti" style={{ top: '18%', right: '10%', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: '11px solid #10B981', animationDelay: '0.6s' }} />
      <span className="wb-confetti" style={{ bottom: '20%', left: '12%', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: '11px solid #FF5E1A', animationDelay: '1.1s' }} />
      <span className="wb-confetti" style={{ bottom: '16%', right: '9%', borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderBottom: '12px solid #FF1E6E', animationDelay: '1.5s' }} />

      <div className="row-between" style={{ position: 'relative', zIndex: 2 }}>
        <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 34 }} />
        <div style={{ textAlign: 'right', fontSize: 12 }}>
          <div style={{ fontWeight: 800 }}>
            {staff.fullName} ({staff.id})
          </div>
          <div style={{ color: '#c4b5fd' }}>{formatDateDisplay(today)}</div>
          <div style={{ color: '#E5E7EB', fontSize: 11, marginTop: 2 }}>
            Please check in by <strong>{shiftInfo.checkInDisplay}</strong> · {shiftInfo.shiftLabel}
            {isLateCheckIn && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: '#EF4444',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 10,
                }}
              >
                LATE
              </span>
            )}
          </div>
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

      <div
        className="stack-sm"
        style={{ textAlign: 'center', maxWidth: 420, margin: '0 auto', width: '100%' }}
      >
        {done && (
          <div style={{ fontSize: 15, fontWeight: 800, color: '#ffffff' }}>
            {staff.fullName}
          </div>
        )}
        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: done ? '#4ade80' : '#f9fafb',
          }}
        >
          {done && <CheckCircle2 size={24} style={{ verticalAlign: 'middle', marginRight: 6 }} />}
          {statusMsg}
        </div>
        <div style={{ fontSize: 12, color: '#cbd5e1' }}>
          Check-In: <strong>{formatTimeIST(attRec?.checkInUtc)}</strong> · Check-Out:{' '}
          <strong>{formatTimeIST(attRec?.checkOutUtc)}</strong>
        </div>
        {branchLabel && (
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>
            <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {branchLabel} · {staff.department} · {staff.role}
          </div>
        )}
        {done && (
          <a
            href={dataLinkUrl}
            className="btn btn-primary"
            style={{ marginTop: 6, textDecoration: 'none' }}
          >
            Check Your Data <ArrowRight size={15} />
          </a>
        )}
      </div>
    </div>
  );
};
