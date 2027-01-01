import React, { useState, useEffect } from 'react';
import { X, Upload, ShieldCheck, Plus } from 'lucide-react';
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
import { isFirebaseConfigured } from '../lib/firebase';
import { COLLECTIONS, updateCloudDoc, uploadPrivateFileWithProgress } from '../lib/firebaseSync';

const PHONE_BRANDS: PhoneBrand[] = [
  'Samsung', 'Apple', 'Vivo', 'OPPO', 'Xiaomi / Redmi', 'realme',
  'OnePlus', 'iQOO', 'Motorola', 'Google Pixel', 'Other',
];
const QUALIFICATIONS: QualificationLevel[] = [
  '10th', 'Intermediate', 'ITI', 'Diploma', 'Degree', 'Postgraduate', 'Doctorate', 'Other',
];
const DEGREE_STREAMS: DegreeStream[] = [
  'BA', 'BSc', 'BCom', 'BBA', 'BCA', 'BE', 'BTech', 'BPharm',
  'MA', 'MSc', 'MCom', 'MBA', 'MCA', 'MTech', 'Other',
];
const YEARS = Array.from({ length: 65 }, (_, i) => String(2026 - i));
const MONTHS = [
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12',
];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));

function makeInitialsAvatar(name: string): string {
  const initials =
    (name || 'WB')
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() || '')
      .slice(0, 2)
      .join('') || 'WB';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect width="96" height="96" rx="48" fill="#4C1D95"/>
    <text x="48" y="57" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface StaffFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  nextStaffNumber: number;
  editingStaff?: StaffMember | null;
  onSave: (
    data: Omit<
      StaffMember,
      'id' | 'createdAt' | 'updatedAt' | 'revision' | 'active' | 'gpsConsentActive'
    >,
    existingId?: string
  ) => void;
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
  const [nicknamePhones, setNicknamePhones] = useState<string[]>(['']);
  const [joiningDate, setJoiningDate] = useState(getTodayIST());
  const [joinYear, setJoinYear] = useState(getTodayIST().slice(0, 4));
  const [joinMonth, setJoinMonth] = useState(getTodayIST().slice(5, 7));
  const [joinDay, setJoinDay] = useState(getTodayIST().slice(8, 10));
  const [dobYear, setDobYear] = useState('2000');
  const [dobMonth, setDobMonth] = useState('01');
  const [dobDay, setDobDay] = useState('01');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [extraEmails, setExtraEmails] = useState<string[]>([]);
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [currentAddress, setCurrentAddress] = useState('');
  const [aadhaarAddress, setAadhaarAddress] = useState('');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>('Unmarried');
  const [husbandName, setHusbandName] = useState('');
  const [husbandPhone, setHusbandPhone] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [otherRelationship, setOtherRelationship] = useState('');
  const [otherPhone, setOtherPhone] = useState('');
  const [aadhaarConsentGiven, setAadhaarConsentGiven] = useState(true);
  const [aadhaarFrontName, setAadhaarFrontName] = useState('');
  const [aadhaarBackName, setAadhaarBackName] = useState('');
  const [aadhaarFrontUrl, setAadhaarFrontUrl] = useState('');
  const [aadhaarBackUrl, setAadhaarBackUrl] = useState('');
  const [aadhaarUploading, setAadhaarUploading] = useState<'front' | 'back' | null>(null);
  const [aadhaarError, setAadhaarError] = useState('');
  const [aadhaarSuccess, setAadhaarSuccess] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [photoError, setPhotoError] = useState('');
  const [photoSuccess, setPhotoSuccess] = useState('');
  const [phoneBrand, setPhoneBrand] = useState<PhoneBrand>('Samsung');
  const [phoneBrandCustom, setPhoneBrandCustom] = useState('');
  const [phoneSeries, setPhoneSeries] = useState('');
  const [phoneModel, setPhoneModel] = useState('');
  const [qualificationLevel, setQualificationLevel] = useState<QualificationLevel>('Degree');
  const [degreeStream, setDegreeStream] = useState<DegreeStream | ''>('BCom');
  const [specialisation, setSpecialisation] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [basicRupees, setBasicRupees] = useState('18000');
  const [trainingDays, setTrainingDays] = useState('10');
  const [trainingPaid, setTrainingPaid] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && editingStaff) {
      setFullName(editingStaff.fullName);
      setDepartment(editingStaff.department);
      setRole(editingStaff.role);
      setNickname(editingStaff.nickname);
      setNicknamePhones(
        editingStaff.nicknamePhones?.length ? editingStaff.nicknamePhones : ['']
      );
      setJoiningDate(editingStaff.joiningDate);
      const [jy = '2026', jm = '01', jd = '01'] = (editingStaff.joiningDate || getTodayIST()).split('-');
      setJoinYear(jy);
      setJoinMonth(jm);
      setJoinDay(jd);
      const [y = '2000', m = '01', d = '01'] = (editingStaff.dob || '2000-01-01').split('-');
      setDobYear(y);
      setDobMonth(m);
      setDobDay(d);
      setPortraitUrl(editingStaff.portraitUrl);
      setPhone(editingStaff.phone);
      setWhatsapp(editingStaff.whatsapp);
      setWorkEmail(editingStaff.workEmail);
      setExtraEmails(editingStaff.extraEmails || []);
      setBloodGroup(editingStaff.bloodGroup);
      setCurrentAddress(editingStaff.currentAddress);
      setAadhaarAddress(editingStaff.aadhaarAddress);
      setMaritalStatus(editingStaff.maritalStatus);
      setHusbandName(editingStaff.husbandName);
      setHusbandPhone(editingStaff.husbandPhone);
      setFatherName(editingStaff.fatherName);
      setFatherPhone(editingStaff.fatherPhone);
      setOtherRelationship(editingStaff.otherRelationship || '');
      setOtherPhone(editingStaff.otherPhone || '');
      setAadhaarConsentGiven(editingStaff.aadhaarConsentGiven);
      setAadhaarFrontName(editingStaff.aadhaarFrontName || '');
      setAadhaarBackName(editingStaff.aadhaarBackName || '');
      setAadhaarFrontUrl(editingStaff.aadhaarFrontUrl || '');
      setAadhaarBackUrl(editingStaff.aadhaarBackUrl || '');
      setPhoneBrand(editingStaff.phoneBrand);
      setPhoneBrandCustom(editingStaff.phoneBrandCustom);
      setPhoneSeries(editingStaff.phoneSeries);
      setPhoneModel(editingStaff.phoneModel);
      setQualificationLevel(editingStaff.qualificationLevel);
      setDegreeStream(editingStaff.degreeStream);
      setSpecialisation(editingStaff.specialisation);
      setGraduationYear(editingStaff.graduationYear);
      setUpiId(editingStaff.upiId);
      setBankName(editingStaff.bankName || '');
      setBankAccountNo(editingStaff.bankAccountNo || '');
      setBankIfsc(editingStaff.bankIfsc || '');
      setBankBranch(editingStaff.bankBranch || '');
      setPanNumber(editingStaff.panNumber || '');
      setBasicRupees(String(Math.round(editingStaff.monthlyBasicPaise / 100)));
      setTrainingDays(String(editingStaff.trainingDays ?? 10));
      setTrainingPaid(editingStaff.trainingPaid ?? true);
    } else {
      setFullName('');
      setDepartment('IT');
      setRole('Telecaller');
      setNickname('');
      setNicknamePhones(['']);
      setJoiningDate(getTodayIST());
      const [tj = '2026', tm = '01', td = '01'] = getTodayIST().split('-');
      setJoinYear(tj);
      setJoinMonth(tm);
      setJoinDay(td);
      setDobYear('2000');
      setDobMonth('01');
      setDobDay('01');
      setPortraitUrl('');
      setPhone('');
      setWhatsapp('');
      setWorkEmail('');
      setExtraEmails([]);
      setBloodGroup('O+');
      setCurrentAddress('');
      setAadhaarAddress('');
      setMaritalStatus('Unmarried');
      setHusbandName('');
      setHusbandPhone('');
      setFatherName('');
      setFatherPhone('');
      setOtherRelationship('');
      setOtherPhone('');
      setAadhaarConsentGiven(true);
      setAadhaarFrontName('');
      setAadhaarBackName('');
      setAadhaarFrontUrl('');
      setAadhaarBackUrl('');
      setPhoneBrand('Samsung');
      setPhoneBrandCustom('');
      setPhoneSeries('');
      setPhoneModel('');
      setQualificationLevel('Degree');
      setDegreeStream('BCom');
      setSpecialisation('');
      setGraduationYear('');
      setUpiId('');
      setBankName('');
      setBankAccountNo('');
      setBankIfsc('');
      setBankBranch('');
      setPanNumber('');
      setBasicRupees('18000');
      setTrainingDays('10');
      setTrainingPaid(true);
    }
    setAadhaarError('');
    setAadhaarSuccess('');
    setAadhaarUploading(null);
    setPhotoError('');
    setPhotoSuccess('');
    setPhotoUploading(false);
    setPhotoProgress(0);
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
    if (!nextAllowed.includes(role)) setRole('Telecaller');
  };

  const handleRoleChange = (r: StaffRole) => {
    setRole(r);
    if (r !== 'Telecaller') {
      setNickname('');
      setNicknamePhones(['']);
    }
  };

  const handleMaritalChange = (m: MaritalStatus) => {
    setMaritalStatus(m);
    if (m === 'Married') {
      setFatherName('');
      setFatherPhone('');
      setOtherRelationship('');
      setOtherPhone('');
    } else if (m === 'Unmarried') {
      setHusbandName('');
      setHusbandPhone('');
      setOtherRelationship('');
      setOtherPhone('');
    } else {
      setHusbandName('');
      setHusbandPhone('');
      setFatherName('');
      setFatherPhone('');
    }
  };

  const getFileExt = (file: File): string => {
    const fromName = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (fromName && fromName.length <= 5) return fromName;
    const fromMime = file.type.split('/')[1]?.toLowerCase().replace('jpeg', 'jpg');
    return fromMime || 'jpg';
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const formatStorageError = (err: unknown): string => {
    const code = (err as { code?: string })?.code;
    const message =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);
    return code ? `${code}: ${message}` : message;
  };

  /**
   * Resize & compress face photo client-side (max 800px, JPEG quality 0.78, ~100-200 KB)
   * before uploading to Firebase Storage for fast mobile upload/loading while keeping faces sharp.
   */
  const compressFacePhoto = (file: File): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not decode image. Please try JPG, PNG, or WEBP.'));
      };
      img.onload = () => {
        URL.revokeObjectURL(url);
        const MAX_W = 800;
        let { width, height } = img;
        if (width > MAX_W || height > MAX_W) {
          if (width >= height) {
            height = Math.round((height * MAX_W) / width);
            width = MAX_W;
          } else {
            width = Math.round((width * MAX_W) / height);
            height = MAX_W;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable for compression.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress photo.'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          0.78
        );
      };
      img.src = url;
    });

  /**
   * Upload compressed face photo (max 800px, quality 0.78) to Firebase Storage with progress:
   * staff_docs/{staffId}/face_photo.jpg
   */
  const handlePortraitUpload = async (file?: File) => {
    if (!file) return;
    setPhotoError('');
    setPhotoSuccess('');
    setPhotoProgress(0);

    const extOk = /\.(jpe?g|png|webp|heic|heif|bmp|tiff?)$/i.test(file.name);
    const mimeOk = file.type.startsWith('image/') || file.type === '';
    if (!mimeOk && !extOk) {
      setPhotoError('Unsupported file type. Please choose JPG, PNG, HEIC, or WEBP.');
      return;
    }

    if (!isFirebaseConfigured) {
      setPhotoError('storage/not-configured: Firebase Storage is not configured.');
      return;
    }

    const tempObjectUrl = URL.createObjectURL(file);
    setPortraitUrl(tempObjectUrl);
    setPhotoUploading(true);

    const targetId =
      mode === 'edit' && editingStaff ? editingStaff.id : formatStaffId(nextStaffNumber);
    const storagePath = `staff_docs/${targetId}/face_photo.jpg`;

    try {
      let uploadBlob: Blob = file;
      try {
        uploadBlob = await compressFacePhoto(file);
      } catch {
        // Fallback to raw file if browser cannot decode format (e.g. HEIC on desktop Chrome)
      }
      const downloadUrl = await uploadPrivateFileWithProgress(storagePath, uploadBlob, (pct) => {
        setPhotoProgress(pct);
      });
      setPortraitUrl(downloadUrl);

      // Immediately persist facePhotoUrl & portraitUrl when editing an existing staff record
      if (mode === 'edit' && editingStaff) {
        await updateCloudDoc(COLLECTIONS.staff, editingStaff.id, {
          facePhotoUrl: downloadUrl,
          portraitUrl: downloadUrl,
        });
      }

      setPhotoSuccess(
        `Uploaded (${formatFileSize(uploadBlob.size)}) & saved to Firestore!`
      );
    } catch (err) {
      console.error('[Storage] Face photo upload failed:', err);
      setPhotoError(`Upload failed — ${formatStorageError(err)}`);
      setPortraitUrl(editingStaff?.portraitUrl || '');
    } finally {
      URL.revokeObjectURL(tempObjectUrl);
      setPhotoUploading(false);
    }
  };

  /**
   * Upload FULL ORIGINAL / UNCOMPRESSED Aadhaar Front/Back image directly to Firebase Storage:
   * staff_docs/{staffId}/aadhaar_front.{ext}
   * staff_docs/{staffId}/aadhaar_back.{ext}
   */
  const handleAadhaarUpload = async (side: 'front' | 'back', file?: File) => {
    if (!file) return;
    setAadhaarError('');
    setAadhaarSuccess('');

    if (!isFirebaseConfigured) {
      setAadhaarError('storage/not-configured: Firebase Storage is not configured.');
      return;
    }

    const targetId =
      mode === 'edit' && editingStaff ? editingStaff.id : formatStaffId(nextStaffNumber);
    const ext = getFileExt(file);
    const storagePath = `staff_docs/${targetId}/aadhaar_${side}.${ext}`;

    setAadhaarUploading(side);
    try {
      const downloadUrl = await uploadPrivateFileWithProgress(storagePath, file);
      if (side === 'front') {
        setAadhaarFrontName(file.name);
        setAadhaarFrontUrl(downloadUrl);
        if (mode === 'edit' && editingStaff) {
          await updateCloudDoc(COLLECTIONS.staff, editingStaff.id, {
            aadhaarFrontUrl: downloadUrl,
            aadhaarFrontName: file.name,
            aadhaarFrontUploaded: true,
          });
        }
      } else {
        setAadhaarBackName(file.name);
        setAadhaarBackUrl(downloadUrl);
        if (mode === 'edit' && editingStaff) {
          await updateCloudDoc(COLLECTIONS.staff, editingStaff.id, {
            aadhaarBackUrl: downloadUrl,
            aadhaarBackName: file.name,
            aadhaarBackUploaded: true,
          });
        }
      }
      setAadhaarSuccess(
        `Aadhaar ${side} uploaded at FULL original quality (${formatFileSize(file.size)}).`
      );
    } catch (err) {
      console.error(`[Storage] Aadhaar ${side} upload failed:`, err);
      setAadhaarError(`Aadhaar ${side} upload failed — ${formatStorageError(err)}`);
    } finally {
      setAadhaarUploading(null);
    }
  };

  // Flexible registration: never block if optional fields are missing!
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName =
      fullName.trim() || nickname.trim() || `Employee ${formatStaffId(nextStaffNumber)}`;
    const basicNum = Math.max(0, Math.round(Number(basicRupees) || 0));

    onSave(
      {
        fullName: displayName,
        nickname: role === 'Telecaller' ? nickname.trim() : '',
        nicknamePhones:
          role === 'Telecaller'
            ? nicknamePhones.map((p) => p.trim()).filter(Boolean)
            : [],
        department,
        role,
        joiningDate: `${joinYear}-${joinMonth}-${joinDay}` || joiningDate || getTodayIST(),
        dob: `${dobYear}-${dobMonth}-${dobDay}`,
        portraitUrl: portraitUrl || makeInitialsAvatar(displayName),
        phone: phone.trim(),
        secondPhone: '',
        whatsapp: whatsapp.trim() || phone.trim(),
        workEmail: workEmail.trim(),
        extraEmails: extraEmails.map((em) => em.trim()).filter(Boolean),
        bloodGroup,
        currentAddress: currentAddress.trim(),
        aadhaarAddress: aadhaarAddress.trim(),
        maritalStatus,
        husbandName: maritalStatus === 'Married' ? husbandName.trim() : '',
        husbandPhone: maritalStatus === 'Married' ? husbandPhone.trim() : '',
        fatherName: maritalStatus === 'Unmarried' ? fatherName.trim() : '',
        fatherPhone: maritalStatus === 'Unmarried' ? fatherPhone.trim() : '',
        otherRelationship: maritalStatus === 'Others' ? otherRelationship.trim() : '',
        otherPhone: maritalStatus === 'Others' ? otherPhone.trim() : '',
        aadhaarConsentGiven,
        aadhaarConsentAt: new Date().toISOString(),
        aadhaarFrontUploaded: Boolean(aadhaarFrontName),
        aadhaarBackUploaded: Boolean(aadhaarBackName),
        aadhaarFrontName,
        aadhaarBackName,
        aadhaarFrontUrl,
        aadhaarBackUrl,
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
        bankName: bankName.trim(),
        bankAccountNo: bankAccountNo.trim(),
        bankIfsc: bankIfsc.trim().toUpperCase(),
        bankBranch: bankBranch.trim(),
        panNumber: panNumber.trim().toUpperCase(),
        monthlyBasicPaise: basicNum * 100,
        trainingDays: Math.max(0, parseInt(trainingDays, 10) || 10),
        trainingPaid,
        salaryCycleStartDate: editingStaff?.salaryCycleStartDate,
        lastPaidSlipId: editingStaff?.lastPaidSlipId,
        personalLinkToken: editingStaff?.personalLinkToken,
        dataLinkToken: editingStaff?.dataLinkToken,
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
                ? `Edit Staff · ${editingStaff?.id}`
                : `Register Staff · Auto ID ${formatStaffId(nextStaffNumber)}`}
            </h3>
            <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
              Flexible registration — save immediately even if only 1 or 2 fields are filled.
            </div>
          </div>
          <button className="btn btn-secondary btn-xs" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          {/* Portrait: Gallery & Camera picker (NO capture attribute so phone gallery opens cleanly) */}
          <div className="surface-alt row-wrap" style={{ gap: 12 }}>
            <img
              src={portraitUrl || makeInitialsAvatar(fullName)}
              alt="Portrait preview"
              className="avatar avatar-lg"
            />
            <div className="stack-sm" style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                Staff Face Photo — Full Original Quality (Zero Compression)
              </div>
              <label
                className="btn btn-secondary btn-sm"
                style={{ width: 'fit-content', opacity: photoUploading ? 0.6 : 1 }}
              >
                <Upload size={14} />{' '}
                {photoUploading
                  ? `Uploading photo... ${photoProgress}%`
                  : 'Choose Original Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={photoUploading}
                  onChange={(e) => {
                    handlePortraitUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {photoSuccess && (
                <div style={{ fontSize: 11, color: '#047857', fontWeight: 600 }}>
                  {photoSuccess}
                </div>
              )}
              {photoError && (
                <div className="notice notice-danger" style={{ fontSize: 11, padding: '6px 9px' }}>
                  {photoError}
                </div>
              )}
            </div>
          </div>

          {/* Core Identity & Dates */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Full Name</label>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Joining Date (Year | Month | Date)</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <select className="select" value={joinYear} onChange={(e) => setJoinYear(e.target.value)}>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select className="select" value={joinMonth} onChange={(e) => setJoinMonth(e.target.value)}>
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select className="select" value={joinDay} onChange={(e) => setJoinDay(e.target.value)}>
                  {DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Side-by-side Date of Birth rotating/scroll pickers: Year | Month | Date */}
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Date of Birth (Year | Month | Date)</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <select className="select" value={dobYear} onChange={(e) => setDobYear(e.target.value)}>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select className="select" value={dobMonth} onChange={(e) => setDobMonth(e.target.value)}>
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select className="select" value={dobDay} onChange={(e) => setDobDay(e.target.value)}>
                  {DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Department</label>
              <select
                className="select"
                value={department}
                onChange={(e) => handleDeptChange(e.target.value as Department)}
              >
                <option value="IT">IT</option>
                <option value="Non-IT">Non-IT</option>
              </select>
            </div>
            <div className="field">
              <label>Role</label>
              <select
                className="select"
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as StaffRole)}
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Telecaller Nickname & Multiple Nickname Phone Numbers */}
          {role === 'Telecaller' && (
            <div className="surface-alt stack-sm">
              <div className="field">
                <label>Telecaller Nickname</label>
                <input
                  className="input"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Short name shown in dashboard & recognition"
                />
              </div>
              <div className="stack-sm">
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  Nickname Phone Number(s) (1, 2, or 3+ numbers)
                </label>
                {nicknamePhones.map((np, idx) => (
                  <div key={idx} className="row">
                    <input
                      className="input"
                      placeholder={`Nickname phone #${idx + 1}`}
                      value={np}
                      onChange={(e) => {
                        const next = [...nicknamePhones];
                        next[idx] = e.target.value;
                        setNicknamePhones(next);
                      }}
                    />
                    {nicknamePhones.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-xs"
                        onClick={() =>
                          setNicknamePhones(nicknamePhones.filter((_, i) => i !== idx))
                        }
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  style={{ width: 'fit-content' }}
                  onClick={() => setNicknamePhones([...nicknamePhones, ''])}
                >
                  <Plus size={12} /> Add another number
                </button>
              </div>
            </div>
          )}

          {/* Contacts */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Employee Personal Number</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="field">
              <label>WhatsApp Number</label>
              <input className="input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            </div>
            <div className="field">
              <label>Primary Work Email</label>
              <input type="email" className="input" value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} />
            </div>
          </div>

          {/* Multiple optional emails for Video Editors & Software Developers */}
          {(role === 'Video Editor' || role === 'Software Developer') && (
            <div className="surface-alt stack-sm">
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                Optional Additional Work Emails ({role})
              </label>
              {extraEmails.map((em, idx) => (
                <div key={idx} className="row">
                  <input
                    type="email"
                    className="input"
                    placeholder={`Extra email #${idx + 1}`}
                    value={em}
                    onChange={(e) => {
                      const next = [...extraEmails];
                      next[idx] = e.target.value;
                      setExtraEmails(next);
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => setExtraEmails(extraEmails.filter((_, i) => i !== idx))}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                style={{ width: 'fit-content' }}
                onClick={() => setExtraEmails([...extraEmails, ''])}
              >
                <Plus size={12} /> Add optional email
              </button>
            </div>
          )}

          {/* Marital status: Married / Unmarried / Others */}
          <div className="surface-alt stack-sm">
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Marital Status</label>
                <select
                  className="select"
                  value={maritalStatus}
                  onChange={(e) => handleMaritalChange(e.target.value as MaritalStatus)}
                >
                  <option value="Unmarried">Unmarried</option>
                  <option value="Married">Married</option>
                  <option value="Others">Others</option>
                </select>
              </div>
              <div className="field">
                <label>Blood Group</label>
                <select className="select" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
            </div>

            {maritalStatus === 'Married' && (
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Husband&apos;s Name</label>
                  <input className="input" value={husbandName} onChange={(e) => setHusbandName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Husband&apos;s Phone</label>
                  <input className="input" value={husbandPhone} onChange={(e) => setHusbandPhone(e.target.value)} />
                </div>
              </div>
            )}
            {maritalStatus === 'Unmarried' && (
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Father&apos;s Name</label>
                  <input className="input" value={fatherName} onChange={(e) => setFatherName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Father&apos;s Phone</label>
                  <input className="input" value={fatherPhone} onChange={(e) => setFatherPhone(e.target.value)} />
                </div>
              </div>
            )}
            {maritalStatus === 'Others' && (
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Relationship (e.g. Mother, Brother, Sister)</label>
                  <input
                    className="input"
                    value={otherRelationship}
                    onChange={(e) => setOtherRelationship(e.target.value)}
                    placeholder="Mother / Brother / Sister"
                  />
                </div>
                <div className="field">
                  <label>Emergency Contact Phone</label>
                  <input
                    className="input"
                    value={otherPhone}
                    onChange={(e) => setOtherPhone(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Addresses */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Current Address</label>
              <textarea className="textarea" style={{ minHeight: 56 }} value={currentAddress} onChange={(e) => setCurrentAddress(e.target.value)} />
            </div>
            <div className="field">
              <label>Address on Aadhaar</label>
              <textarea className="textarea" style={{ minHeight: 56 }} value={aadhaarAddress} onChange={(e) => setAadhaarAddress(e.target.value)} />
            </div>
          </div>

          {/* UPI ID + Bank Details directly beneath */}
          <div className="surface-alt stack-sm">
            <strong style={{ fontSize: 13 }}>UPI &amp; Bank Details</strong>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>UPI ID</label>
                <input className="input" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@upi" />
              </div>
              <div className="field">
                <label>PAN Number</label>
                <input className="input" value={panNumber} onChange={(e) => setPanNumber(e.target.value.toUpperCase())} placeholder="ABCDE1234F" />
              </div>
              <div className="field">
                <label>Bank Name</label>
                <input className="input" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="State Bank of India" />
              </div>
              <div className="field">
                <label>Account Number</label>
                <input className="input tabular" value={bankAccountNo} onChange={(e) => setBankAccountNo(e.target.value)} />
              </div>
              <div className="field">
                <label>IFSC Code</label>
                <input className="input" value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} />
              </div>
              <div className="field">
                <label>Bank Branch Location</label>
                <input className="input" value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} placeholder="Ongole, Hyderabad…" />
              </div>
            </div>
          </div>

          {/* Device Details */}
          <div className="form-grid form-grid-3">
            <div className="field">
              <label>Phone Brand</label>
              <select className="select" value={phoneBrand} onChange={(e) => setPhoneBrand(e.target.value as PhoneBrand)}>
                {PHONE_BRANDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            {phoneBrand === 'Other' && (
              <div className="field">
                <label>Custom Brand</label>
                <input className="input" value={phoneBrandCustom} onChange={(e) => setPhoneBrandCustom(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label>Series</label>
              <input className="input" value={phoneSeries} onChange={(e) => setPhoneSeries(e.target.value)} placeholder="Galaxy M" />
            </div>
            <div className="field">
              <label>Exact Model</label>
              <input className="input" value={phoneModel} onChange={(e) => setPhoneModel(e.target.value)} placeholder="Galaxy M35 5G" />
            </div>
          </div>

          {/* Qualification & Offer Letter Defaults */}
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
                  <option value="">Select</option>
                  {DEGREE_STREAMS.map((ds) => (
                    <option key={ds} value={ds}>{ds}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Specialisation / Year</label>
              <input className="input" value={specialisation} onChange={(e) => setSpecialisation(e.target.value)} placeholder="CSE, Computers…" />
            </div>
            <div className="field">
              <label>Monthly Basic Salary (₹)</label>
              <input type="number" min={0} className="input tabular" value={basicRupees} onChange={(e) => setBasicRupees(e.target.value)} />
            </div>
            <div className="field">
              <label>Training Period (days)</label>
              <input type="number" min={0} className="input tabular" value={trainingDays} onChange={(e) => setTrainingDays(e.target.value)} />
            </div>
            <div className="field">
              <label>Training Pay</label>
              <select className="select" value={trainingPaid ? 'paid' : 'unpaid'} onChange={(e) => setTrainingPaid(e.target.value === 'paid')}>
                <option value="paid">Paid / Included in salary</option>
                <option value="unpaid">Unpaid orientation</option>
              </select>
            </div>
          </div>

          {/* Front & Back Aadhaar Upload (High-res sharp validation, owner-only) */}
          <div className="surface-alt stack-sm">
            <div className="row" style={{ gap: 6 }}>
              <ShieldCheck size={16} color="var(--accent-text)" />
              <strong style={{ fontSize: 13 }}>Front &amp; Back Aadhaar Upload (Clear Original Quality)</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Documents are strictly owner-only and never exposed on ID cards, logs, or public screens.
              Blurry/low-res uploads are rejected automatically.
            </div>
            <div className="form-grid form-grid-2">
              <label
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'flex-start', opacity: aadhaarUploading === 'front' ? 0.6 : 1 }}
              >
                <Upload size={14} />{' '}
                {aadhaarUploading === 'front'
                  ? 'Uploading original Front…'
                  : aadhaarFrontName || 'Upload Front Aadhaar (Original)'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={aadhaarUploading !== null}
                  onChange={(e) => {
                    handleAadhaarUpload('front', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              <label
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'flex-start', opacity: aadhaarUploading === 'back' ? 0.6 : 1 }}
              >
                <Upload size={14} />{' '}
                {aadhaarUploading === 'back'
                  ? 'Uploading original Back…'
                  : aadhaarBackName || 'Upload Back Aadhaar (Original)'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={aadhaarUploading !== null}
                  onChange={(e) => {
                    handleAadhaarUpload('back', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {aadhaarSuccess && (
              <div style={{ fontSize: 11, color: '#047857', fontWeight: 600 }}>
                {aadhaarSuccess}
              </div>
            )}
            {aadhaarError && <div className="notice notice-danger">{aadhaarError}</div>}
          </div>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={photoUploading || aadhaarUploading !== null}
            >
              {photoUploading || aadhaarUploading !== null
                ? 'Uploading Original…'
                : mode === 'edit'
                ? 'Save Profile'
                : `Register ${formatStaffId(nextStaffNumber)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
