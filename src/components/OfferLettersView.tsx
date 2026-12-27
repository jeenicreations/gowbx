import React, { useMemo, useState } from 'react';
import { Printer, MessageCircle, Mail, FileText, ArrowLeft } from 'lucide-react';
import { AppState, Department, StaffMember } from '../types';
import {
  addDaysToDateKey,
  formatDateDisplay,
  formatINR,
  getTodayIST,
  toWhatsAppUrl,
} from '../utils/format';

type TemplateKey =
  | 'it-telecaller'
  | 'it-developer'
  | 'nonit-telecaller'
  | 'nonit-editor';

interface TemplateDef {
  key: TemplateKey;
  dept: Department;
  role: StaffMember['role'];
  title: string;
  hasTarget: boolean;
  defaultHours: string;
  defaultResponsibilities: string;
}

const TEMPLATES: TemplateDef[] = [
  {
    key: 'it-telecaller',
    dept: 'IT',
    role: 'Telecaller',
    title: 'IT — Telecaller Offer Letter',
    hasTarget: true,
    defaultHours: '09:30 AM – 06:30 PM',
    defaultResponsibilities:
      'Client outreach calls, follow-ups, package onboarding, and daily CRM updates for IT services.',
  },
  {
    key: 'it-developer',
    dept: 'IT',
    role: 'Software Developer',
    title: 'IT — Software Developer Offer Letter',
    hasTarget: false,
    defaultHours: '09:30 AM – 06:30 PM (8 hours/day)',
    defaultResponsibilities:
      'Design, build, test, and deploy web/mobile applications and client websites on Vercel and production servers.',
  },
  {
    key: 'nonit-telecaller',
    dept: 'Non-IT',
    role: 'Telecaller',
    title: 'Non-IT — Telecaller Offer Letter',
    hasTarget: true,
    defaultHours: '09:30 AM – 06:30 PM',
    defaultResponsibilities:
      'Outreach calls, booking confirmations, client coordination, and daily collection logging for Non-IT services.',
  },
  {
    key: 'nonit-editor',
    dept: 'Non-IT',
    role: 'Video Editor',
    title: 'Non-IT — Editor Offer Letter',
    hasTarget: false,
    defaultHours: '09:30 AM – 06:30 PM (8 hours/day)',
    defaultResponsibilities:
      'Video/photo editing (Wedding films, Memorial tributes, Reels, revisions) and daily business listing compilation.',
  },
];

interface OfferLettersViewProps {
  state: AppState;
}

export const OfferLettersView: React.FC<OfferLettersViewProps> = ({ state }) => {
  const today = getTodayIST();
  const [selectedKey, setSelectedKey] = useState<TemplateKey | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [trainingStart, setTrainingStart] = useState(today);
  const [trainingEnd, setTrainingEnd] = useState(addDaysToDateKey(today, 9));
  const [salaryRs, setSalaryRs] = useState('18000');
  const [targetText, setTargetText] = useState('₹1,00,000 / month or 100 calls/day');
  const [incentiveText, setIncentiveText] = useState('5% commission on verified collections');
  const [workingHours, setWorkingHours] = useState('09:30 AM – 06:30 PM (8 hours/day)');
  const [responsibilities, setResponsibilities] = useState('');

  const activeTemplate = selectedKey
    ? TEMPLATES.find((t) => t.key === selectedKey) || null
    : null;

  const matchingStaff = useMemo(() => {
    if (!activeTemplate) return [];
    return state.staff.filter(
      (s) => s.active && s.department === activeTemplate.dept && s.role === activeTemplate.role
    );
  }, [state.staff, activeTemplate]);

  const employee =
    matchingStaff.find((s) => s.id === selectedStaffId) ||
    matchingStaff[0] ||
    state.staff.find((s) => s.active);

  const openTemplate = (t: TemplateDef) => {
    setSelectedKey(t.key);
    const firstMatch = state.staff.find(
      (s) => s.active && s.department === t.dept && s.role === t.role
    );
    setSelectedStaffId(firstMatch?.id || state.staff[0]?.id || '');
    setSalaryRs(firstMatch ? String(Math.round(firstMatch.monthlyBasicPaise / 100)) : '18000');
    setWorkingHours(t.defaultHours);
    setResponsibilities(t.defaultResponsibilities);
  };

  if (!activeTemplate) {
    return (
      <div className="stack">
        <div className="card card-tight">
          <div style={{ fontSize: 16, fontWeight: 800 }}>Offer Letters</div>
          <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
            Select an IT or Non-IT role template to generate, download PDF, or send via WhatsApp / Email.
          </div>
        </div>

        <div className="stack-sm">
          <strong style={{ fontSize: 13, color: 'var(--badge-it-text)' }}>IT Department</strong>
          <div className="form-grid form-grid-2">
            {TEMPLATES.filter((t) => t.dept === 'IT').map((t) => (
              <button
                key={t.key}
                type="button"
                className="card stack-sm"
                style={{ textAlign: 'left', border: '1px solid var(--border)' }}
                onClick={() => openTemplate(t)}
              >
                <div className="row-between">
                  <span className="badge badge-it">{t.dept}</span>
                  <FileText size={16} color="var(--accent-text)" />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  {t.hasTarget
                    ? 'Includes Target + Incentive/Commission structure'
                    : 'Includes Working Hours + Role Responsibilities (No Targets)'}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="stack-sm">
          <strong style={{ fontSize: 13, color: 'var(--badge-nonit-text)' }}>Non-IT Department</strong>
          <div className="form-grid form-grid-2">
            {TEMPLATES.filter((t) => t.dept === 'Non-IT').map((t) => (
              <button
                key={t.key}
                type="button"
                className="card stack-sm"
                style={{ textAlign: 'left', border: '1px solid var(--border)' }}
                onClick={() => openTemplate(t)}
              >
                <div className="row-between">
                  <span className="badge badge-nonit">{t.dept}</span>
                  <FileText size={16} color="var(--accent-text)" />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                  {t.hasTarget
                    ? 'Includes Target + Incentive/Commission structure'
                    : 'Includes Working Hours + Role Responsibilities (No Targets)'}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const salaryPaise = Math.max(0, Math.round((Number(salaryRs) || 0) * 100));
  const shareMessage = `Hello ${employee?.fullName || 'Candidate'} (${employee?.id || ''}),\n\nCongratulations! Please find your ${activeTemplate.title} from ${state.settings.companyName}.\nTraining: ${formatDateDisplay(trainingStart)} to ${formatDateDisplay(trainingEnd)}.\nMonthly Salary: ${formatINR(salaryPaise)}.\n${activeTemplate.hasTarget ? `Target: ${targetText}\nIncentives: ${incentiveText}` : `Working Hours: ${workingHours}`}\n\nRegards,\n${state.settings.founderName}\n${state.settings.companyEmail}`;

  return (
    <div className="stack">
      <div className="row-between no-print" style={{ flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedKey(null)}>
          <ArrowLeft size={14} /> All 4 Templates
        </button>
        <div className="row-wrap" style={{ gap: 6 }}>
          {employee && (
            <a
              href={toWhatsAppUrl(employee.whatsapp || employee.phone, shareMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft btn-xs"
            >
              <MessageCircle size={13} /> Send via WhatsApp
            </a>
          )}
          <a
            href={`mailto:${employee?.workEmail || ''}?subject=${encodeURIComponent(
              `${activeTemplate.title} — ${state.settings.companyName}`
            )}&body=${encodeURIComponent(shareMessage)}`}
            className="btn btn-secondary btn-xs"
          >
            <Mail size={13} /> Send via Email
          </a>
          <button type="button" className="btn btn-primary btn-xs" onClick={() => window.print()}>
            <Printer size={13} /> Download PDF
          </button>
        </div>
      </div>

      {/* Editor Controls */}
      <div className="card stack-sm no-print">
        <strong style={{ fontSize: 14 }}>Edit {activeTemplate.title}</strong>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Select Employee</label>
            <select
              className="select"
              value={employee?.id || ''}
              onChange={(e) => {
                setSelectedStaffId(e.target.value);
                const st = state.staff.find((s) => s.id === e.target.value);
                if (st) setSalaryRs(String(Math.round(st.monthlyBasicPaise / 100)));
              }}
            >
              {state.staff
                .filter((s) => s.active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.id}) · {s.department} {s.role}
                  </option>
                ))}
            </select>
          </div>
          <div className="field">
            <label>Monthly Salary (₹)</label>
            <input
              type="number"
              min={0}
              className="input tabular"
              value={salaryRs}
              onChange={(e) => setSalaryRs(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Training Start Date (default 10 days)</label>
            <input
              type="date"
              className="input"
              value={trainingStart}
              onChange={(e) => {
                setTrainingStart(e.target.value);
                setTrainingEnd(addDaysToDateKey(e.target.value, 9));
              }}
            />
          </div>
          <div className="field">
            <label>Training End Date</label>
            <input
              type="date"
              className="input"
              value={trainingEnd}
              onChange={(e) => setTrainingEnd(e.target.value)}
            />
          </div>
        </div>

        {activeTemplate.hasTarget ? (
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Monthly / Daily Target</label>
              <input className="input" value={targetText} onChange={(e) => setTargetText(e.target.value)} />
            </div>
            <div className="field">
              <label>Incentive / Commission Structure</label>
              <input className="input" value={incentiveText} onChange={(e) => setIncentiveText(e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Working Hours (No Targets)</label>
              <input className="input" value={workingHours} onChange={(e) => setWorkingHours(e.target.value)} />
            </div>
            <div className="field">
              <label>Role Responsibilities</label>
              <input
                className="input"
                value={responsibilities}
                onChange={(e) => setResponsibilities(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Printable Offer Letter Preview */}
      <div
        style={{
          background: '#FFFFFF',
          color: '#111827',
          border: '1.5px solid #3B0764',
          borderRadius: 12,
          padding: 18,
        }}
        className="stack-sm"
      >
        <div
          style={{
            background: '#1E1038',
            color: '#FFFFFF',
            padding: '10px 14px',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <img src="/wb-logo.svg" alt="WORLD BUILDING" style={{ height: 42 }} />
          <div style={{ textAlign: 'right', fontSize: 11, lineHeight: 1.4 }}>
            <div style={{ fontWeight: 800 }}>GST: {state.settings.gstNumber}</div>
            <div>{state.settings.companyEmail}</div>
          </div>
        </div>

        <div className="row-between">
          <div>
            <h3 style={{ margin: '6px 0 2px', color: '#1E1038' }}>{activeTemplate.title}</h3>
            <div style={{ fontSize: 12, color: '#4B5563' }}>
              Ref: WB/OL/{employee?.id || 'NEW'} · Date: {formatDateDisplay(today)}
            </div>
          </div>
          {employee?.portraitUrl && (
            <img
              src={employee.portraitUrl}
              alt={employee.fullName}
              style={{ width: 58, height: 58, borderRadius: 10, objectFit: 'cover', border: '2px solid #4C1D95' }}
            />
          )}
        </div>

        <div style={{ fontSize: 13, lineHeight: 1.65 }}>
          <p>
            Dear <strong>{employee?.fullName || 'Candidate'}</strong> ({employee?.id || '—'}),
          </p>
          <p>
            We are pleased to offer you the position of <strong>{activeTemplate.role}</strong> in the{' '}
            <strong>{activeTemplate.dept} Department</strong> at{' '}
            <strong>{state.settings.companyName}</strong>.
          </p>
          <ul>
            <li>
              <strong>Training Period:</strong> {formatDateDisplay(trainingStart)} to{' '}
              {formatDateDisplay(trainingEnd)} (10 Days Training)
            </li>
            <li>
              <strong>Monthly Salary:</strong> {formatINR(salaryPaise)}
            </li>
            {activeTemplate.hasTarget ? (
              <>
                <li><strong>Target:</strong> {targetText}</li>
                <li><strong>Incentive / Commission Structure:</strong> {incentiveText}</li>
              </>
            ) : (
              <>
                <li><strong>Working Hours:</strong> {workingHours}</li>
                <li><strong>Role Responsibilities:</strong> {responsibilities}</li>
              </>
            )}
            <li><strong>Company Email:</strong> {state.settings.companyEmail}</li>
          </ul>
          <p>Welcome to {state.settings.companyName}. We look forward to working with you!</p>
        </div>

        <div className="row-between" style={{ alignItems: 'flex-end', paddingTop: 10 }}>
          <div style={{ fontSize: 12 }}>
            <div><strong>{state.settings.founderName}</strong></div>
            <div style={{ color: '#6B7280' }}>Founder &amp; Proprietor · {state.settings.companyName}</div>
          </div>
          <img src="/wb-stamp.svg" alt="World Building Stamp & Signature" style={{ height: 70 }} />
        </div>
      </div>
    </div>
  );
};
