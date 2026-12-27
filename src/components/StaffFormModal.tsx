import React, { useState, useEffect } from 'react';
import { X, Upload, ShieldCheck } from 'lucide-react';
import {
  DegreeStream,
  Department,
  MaritalStatus,
  PhoneBrand,
  QualificationLevel,
  StaffMember,
  StaffRole,
} from '../types';
import { formatStaffId, getTodayIST } from '../utils/format';

const PHONE_BRANDS: PhoneBrand[] = [
  'Samsung',
  'Apple',
  'Vivo',
  'OPPO',
  'Xiaomi / Redmi',
  'realme',
  'OnePlus',
  'iQOO',
  'Motorola',
  'Google Pixel',
  'Other',
];

const QUALIFICATIONS: QualificationLevel[] = [
  '10th',
  'Intermediate',
  'ITI',
  'Diploma',
  'Degree',
  'Postgraduate',
  'Doctorate',
  'Other',
];

const DEGREE_STREAMS: DegreeStream[] = [
  'BA',
  'BSc',
  'BCom',
  'BBA',
  'BCA',
  'BE',
  'BTech',
  'BPharm',
  'MA',
  'MSc',
  'MCom',
  'MBA',
  'MCA',
  'MTech',
  'Other',
];

function makeInitialsAvatar(name: string): string {
  const initials = (name || 'WB')
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() || '')
    .slice(0, 2)
    .join('') || 'WB';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect width="96" height="96" rx="48" fill="#0B3D2E"/>
    <text x="48" y="57" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface StaffFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  nextStaffNumber: number;
  editingStaff?: StaffMember | null;
  onSave: (data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt' | 'revision' | 'active' | 'gpsConsentActive'>, existingId?: string) => void;
  onClose: () => void;
}

export const StaffFormModal: React.FC<StaffFormModalProps> = ({
  open,
  mode,
  nextStaffNumber,
  editingStaff,
  onSave,
  onClose,
}) => {
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState<Department>('IT');
  const [role, setRole] = useState<StaffRole>('Telecaller');
  const [nickname, setNickname] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayIST());
  const [portraitUrl, setPortraitUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [secondPhone, setSecondPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [currentAddress, setCurrentAddress] = useState('');
  const [aadhaarAddress, setAadhaarAddress] = useState('');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>('Unmarried');
  const [husbandName, setHusbandName] = useState('');
  const [husbandPhone, setHusbandPhone] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [aadhaarConsentGiven, setAadhaarConsentGiven] = useState(false);
  const [aadhaarFrontName, setAadhaarFrontName] = useState('');
  const [aadhaarBackName, setAadhaarBackName] = useState('');
  const [phoneBrand, setPhoneBrand] = useState<PhoneBrand>('Samsung');
  const [phoneBrandCustom, setPhoneBrandCustom] = useState('');
  const [phoneSeries, setPhoneSeries] = useState('');
  const [phoneModel, setPhoneModel] = useState('');
  const [qualificationLevel, setQualificationLevel] = useState<QualificationLevel>('Degree');
  const [degreeStream, setDegreeStream] = useState<DegreeStream | ''>('BCom');
  const [specialisation, setSpecialisation] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [upiId, setUpiId] = useState('');
  const [basicRupees, setBasicRupees] = useState('18000');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && editingStaff) {
      setFullName(editingStaff.fullName);
      setDepartment(editingStaff.department);
      setRole(editingStaff.role);
      setNickname(editingStaff.nickname);
      setJoiningDate(editingStaff.joiningDate);
      setPortraitUrl(editingStaff.portraitUrl);
      setPhone(editingStaff.phone);
      setSecondPhone(editingStaff.secondPhone);
      setWhatsapp(editingStaff.whatsapp);
      setWorkEmail(editingStaff.workEmail);
      setBloodGroup(editingStaff.bloodGroup);
      setCurrentAddress(editingStaff.currentAddress);
      setAadhaarAddress(editingStaff.aadhaarAddress);
      setMaritalStatus(editingStaff.maritalStatus);
      setHusbandName(editingStaff.husbandName);
      setHusbandPhone(editingStaff.husbandPhone);
      setFatherName(editingStaff.fatherName);
      setFatherPhone(editingStaff.fatherPhone);
      setAadhaarConsentGiven(editingStaff.aadhaarConsentGiven);
      setAadhaarFrontName(editingStaff.aadhaarFrontName || '');
      setAadhaarBackName(editingStaff.aadhaarBackName || '');
      setPhoneBrand(editingStaff.phoneBrand);
      setPhoneBrandCustom(editingStaff.phoneBrandCustom);
      setPhoneSeries(editingStaff.phoneSeries);
      setPhoneModel(editingStaff.phoneModel);
      setQualificationLevel(editingStaff.qualificationLevel);
      setDegreeStream(editingStaff.degreeStream);
      setSpecialisation(editingStaff.specialisation);
      setGraduationYear(editingStaff.graduationYear);
      setUpiId(editingStaff.upiId);
      setBasicRupees(String(Math.round(editingStaff.monthlyBasicPaise / 100)));
    } else {
      setFullName('');
      setDepartment('IT');
      setRole('Telecaller');
      setNickname('');
      setJoiningDate(getTodayIST());
      setPortraitUrl('');
      setPhone('');
      setSecondPhone('');
      setWhatsapp('');
      setWorkEmail('');
      setBloodGroup('O+');
      setCurrentAddress('');
      setAadhaarAddress('');
      setMaritalStatus('Unmarried');
      setHusbandName('');
      setHusbandPhone('');
      setFatherName('');
      setFatherPhone('');
      setAadhaarConsentGiven(false);
      setAadhaarFrontName('');
      setAadhaarBackName('');
      setPhoneBrand('Samsung');
      setPhoneBrandCustom('');
      setPhoneSeries('');
      setPhoneModel('');
      setQualificationLevel('Degree');
      setDegreeStream('BCom');
      setSpecialisation('');
      setGraduationYear('');
      setUpiId('');
      setBasicRupees('18000');
    }
    setError('');
  }, [open, mode, editingStaff]);

  if (!open) return null;

  const allowedRoles: StaffRole[] =
    department === 'IT'
      ? ['Telecaller', 'Software Developer']
      : ['Telecaller', 'Video Editor'];

  const handleDeptChange = (d: Department) => {
    setDepartment(d);
    const nextAllowed: StaffRole[] =
      d === 'IT' ? ['Telecaller', 'Software Developer'] : ['Telecaller', 'Video Editor'];
    if (!nextAllowed.includes(role)) {
      setRole('Telecaller');
    }
  };

  const handleRoleChange = (r: StaffRole) => {
    setRole(r);
    // Changing to editor or developer hides and clears nickname per spec
    if (r !== 'Telecaller') setNickname('');
  };

  const handleMaritalChange = (m: MaritalStatus) => {
    setMaritalStatus(m);
    // Clear obsolete relationship fields when switching status
    if (m === 'Married') {
      setFatherName('');
      setFatherPhone('');
    } else {
      setHusbandName('');
      setHusbandPhone('');
    }
  };

  const handlePortraitUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPortraitUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (role === 'Telecaller' && !nickname.trim()) {
      setError('Nickname is required for Telecallers.');
      return;
    }
    if (!phone.trim()) {
      setError('Employee phone number is required.');
      return;
    }
    if (maritalStatus === 'Married' && (!husbandName.trim() || !husbandPhone.trim())) {
      setError("Married status requires husband's name and phone.");
      return;
    }
    if (maritalStatus === 'Unmarried' && (!fatherName.trim() || !fatherPhone.trim())) {
      setError("Unmarried status requires father's name and phone.");
      return;
    }
    if (phoneBrand === 'Other' && !phoneBrandCustom.trim()) {
      setError('Enter the custom phone brand name for Other.');
      return;
    }
    if (!aadhaarConsentGiven) {
      setError('Confirm employee consent before saving personal/document details.');
      return;
    }

    const basicNum = Math.max(0, Math.round(Number(basicRupees) || 0));

    onSave(
      {
        fullName: fullName.trim(),
        nickname: role === 'Telecaller' ? nickname.trim() : '',
        department,
        role,
        joiningDate,
        portraitUrl: portraitUrl || makeInitialsAvatar(fullName),
        phone: phone.trim(),
        secondPhone: secondPhone.trim(),
        whatsapp: whatsapp.trim() || phone.trim(),
        workEmail: workEmail.trim(),
        bloodGroup,
        currentAddress: currentAddress.trim(),
        aadhaarAddress: aadhaarAddress.trim(),
        maritalStatus,
        husbandName: maritalStatus === 'Married' ? husbandName.trim() : '',
        husbandPhone: maritalStatus === 'Married' ? husbandPhone.trim() : '',
        fatherName: maritalStatus === 'Unmarried' ? fatherName.trim() : '',
        fatherPhone: maritalStatus === 'Unmarried' ? fatherPhone.trim() : '',
        aadhaarConsentGiven,
        aadhaarConsentAt: new Date().toISOString(),
        aadhaarFrontUploaded: Boolean(aadhaarFrontName),
        aadhaarBackUploaded: Boolean(aadhaarBackName),
        aadhaarFrontName,
        aadhaarBackName,
        phoneBrand,
        phoneBrandCustom: phoneBrand === 'Other' ? phoneBrandCustom.trim() : '',
        phoneSeries: phoneSeries.trim(),
        phoneModel: phoneModel.trim(),
        qualificationLevel,
        degreeStream:
          qualificationLevel === 'Degree' || qualificationLevel === 'Postgraduate'
            ? degreeStream
            : '',
        specialisation: specialisation.trim(),
        graduationYear: graduationYear.trim(),
        upiId: upiId.trim(),
        monthlyBasicPaise: basicNum * 100,
        personalLinkToken: editingStaff?.personalLinkToken,
        linkRevokedAt: editingStaff?.linkRevokedAt,
      },
      mode === 'edit' && editingStaff ? editingStaff.id : undefined
    );
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet modal-sheet-lg">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17 }}>
              {mode === 'edit'
                ? `Edit staff · ${editingStaff?.id}`
                : `Add staff · Auto ID ${formatStaffId(nextStaffNumber)}`}
            </h3>
            <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
              Single shared WB sequence — never computed from row count, never reissued.
            </div>
          </div>
          <button className="btn btn-secondary btn-xs" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          {/* Portrait & Identity */}
          <div className="surface-alt row-wrap" style={{ gap: 12 }}>
            <img
              src={portraitUrl || makeInitialsAvatar(fullName)}
              alt="Portrait preview"
              className="avatar avatar-lg"
            />
            <div className="stack-sm" style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>Front-facing profile photo</div>
              <label className="btn btn-secondary btn-sm" style={{ width: 'fit-content' }}>
                <Upload size={14} /> Camera / Upload portrait
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  style={{ display: 'none' }}
                  onChange={(e) => handlePortraitUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Full name *</label>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Joining date *</label>
              <input type="date" className="input" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} required />
            </div>
            <div className="field">
              <label>Department *</label>
              <select className="select" value={department} onChange={(e) => handleDeptChange(e.target.value as Department)}>
                <option value="IT">IT</option>
                <option value="Non-IT">Non-IT</option>
              </select>
            </div>
            <div className="field">
              <label>Role *</label>
              <select className="select" value={role} onChange={(e) => handleRoleChange(e.target.value as StaffRole)}>
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {role === 'Telecaller' && (
              <div className="field">
                <label>Nickname (Telecallers only) *</label>
                <input
                  className="input"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Short name shown in trophy card"
                  required
                />
              </div>
            )}

            <div className="field">
              <label>Blood group</label>
              <select className="select" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Contacts */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Employee phone *</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div className="field">
              <label>Separate second phone</label>
              <input className="input" value={secondPhone} onChange={(e) => setSecondPhone(e.target.value)} />
            </div>
            <div className="field">
              <label>WhatsApp number</label>
              <input className="input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            </div>
            <div className="field">
              <label>Work email</label>
              <input type="email" className="input" value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} />
            </div>
          </div>

          {/* Addresses */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Current address</label>
              <textarea className="textarea" style={{ minHeight: 62 }} value={currentAddress} onChange={(e) => setCurrentAddress(e.target.value)} />
            </div>
            <div className="field">
              <label>Address on Aadhaar</label>
              <textarea className="textarea" style={{ minHeight: 62 }} value={aadhaarAddress} onChange={(e) => setAadhaarAddress(e.target.value)} />
            </div>
          </div>

          {/* Marital status & family */}
          <div className="surface-alt stack-sm">
            <div className="field" style={{ maxWidth: 220 }}>
              <label>Marital status</label>
              <select
                className="select"
                value={maritalStatus}
                onChange={(e) => handleMaritalChange(e.target.value as MaritalStatus)}
              >
                <option value="Unmarried">Unmarried</option>
                <option value="Married">Married</option>
              </select>
            </div>
            {maritalStatus === 'Married' ? (
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Husband&apos;s name *</label>
                  <input className="input" value={husbandName} onChange={(e) => setHusbandName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Husband&apos;s phone *</label>
                  <input className="input" value={husbandPhone} onChange={(e) => setHusbandPhone(e.target.value)} required />
                </div>
              </div>
            ) : (
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Father&apos;s name *</label>
                  <input className="input" value={fatherName} onChange={(e) => setFatherName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Father&apos;s phone *</label>
                  <input className="input" value={fatherPhone} onChange={(e) => setFatherPhone(e.target.value)} required />
                </div>
              </div>
            )}
          </div>

          {/* Device Details */}
          <div className="form-grid form-grid-3">
            <div className="field">
              <label>Phone brand</label>
              <select className="select" value={phoneBrand} onChange={(e) => setPhoneBrand(e.target.value as PhoneBrand)}>
                {PHONE_BRANDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            {phoneBrand === 'Other' && (
              <div className="field">
                <label>Custom brand *</label>
                <input className="input" value={phoneBrandCustom} onChange={(e) => setPhoneBrandCustom(e.target.value)} required />
              </div>
            )}
            <div className="field">
              <label>Series (e.g. Galaxy M)</label>
              <input className="input" value={phoneSeries} onChange={(e) => setPhoneSeries(e.target.value)} />
            </div>
            <div className="field">
              <label>Exact model (e.g. Galaxy M35 5G)</label>
              <input className="input" value={phoneModel} onChange={(e) => setPhoneModel(e.target.value)} />
            </div>
          </div>

          {/* Qualification */}
          <div className="form-grid form-grid-3">
            <div className="field">
              <label>Qualification</label>
              <select className="select" value={qualificationLevel} onChange={(e) => setQualificationLevel(e.target.value as QualificationLevel)}>
                {QUALIFICATIONS.map((q) => (
                  <option key={q} value={q}>{q}</option>
                ))}
              </select>
            </div>
            {(qualificationLevel === 'Degree' || qualificationLevel === 'Postgraduate') && (
              <div className="field">
                <label>Degree / Stream</label>
                <select className="select" value={degreeStream} onChange={(e) => setDegreeStream(e.target.value as DegreeStream)}>
                  <option value="">Select stream</option>
                  {DEGREE_STREAMS.map((ds) => (
                    <option key={ds} value={ds}>{ds}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Specialisation</label>
              <input className="input" value={specialisation} onChange={(e) => setSpecialisation(e.target.value)} />
            </div>
            <div className="field">
              <label>Year</label>
              <input className="input" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="e.g. 2024" />
            </div>
          </div>

          {/* Payroll fields (preview salary slips & UPI) */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Monthly Basic Salary (₹)</label>
              <input type="number" min={0} className="input tabular" value={basicRupees} onChange={(e) => setBasicRupees(e.target.value)} />
            </div>
            <div className="field">
              <label>UPI ID (optional)</label>
              <input className="input" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@upi" />
            </div>
          </div>

          {/* Masked Aadhaar & Privacy Consent */}
          <div className="surface-alt stack-sm">
            <div className="row" style={{ gap: 6 }}>
              <ShieldCheck size={16} color="var(--accent-text)" />
              <strong style={{ fontSize: 13 }}>Masked Aadhaar document (owner-only storage)</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Accept masked Aadhaar copies only. Full Aadhaar digits are never placed on the ID card
              or logs, and no government Aadhaar verification is run in this flow.
            </div>
            <div className="form-grid form-grid-2">
              <label className="btn btn-secondary btn-sm" style={{ justifyContent: 'flex-start' }}>
                <Upload size={14} /> {aadhaarFrontName || 'Upload masked front'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => setAadhaarFrontName(e.target.files?.[0]?.name || '')}
                />
              </label>
              <label className="btn btn-secondary btn-sm" style={{ justifyContent: 'flex-start' }}>
                <Upload size={14} /> {aadhaarBackName || 'Upload masked back'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => setAadhaarBackName(e.target.files?.[0]?.name || '')}
                />
              </label>
            </div>
            <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={aadhaarConsentGiven}
                onChange={(e) => setAadhaarConsentGiven(e.target.checked)}
              />
              <span>Employee permission obtained for storing profile &amp; masked document data for HR/attendance purposes.</span>
            </label>
          </div>

          {error && <div className="notice notice-danger">{error}</div>}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">
              {mode === 'edit' ? 'Save profile' : `Register ${formatStaffId(nextStaffNumber)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
