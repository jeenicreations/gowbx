export type Department = 'IT' | 'Non-IT';
export type ITRole = 'Telecaller' | 'Software Developer';
export type NonITRole = 'Telecaller' | 'Video Editor';
export type StaffRole = ITRole | NonITRole;

export type MaritalStatus = 'Married' | 'Unmarried';
export type PhoneBrand =
  | 'Samsung'
  | 'Apple'
  | 'Vivo'
  | 'OPPO'
  | 'Xiaomi / Redmi'
  | 'realme'
  | 'OnePlus'
  | 'iQOO'
  | 'Motorola'
  | 'Google Pixel'
  | 'Other';

export type QualificationLevel =
  | '10th'
  | 'Intermediate'
  | 'ITI'
  | 'Diploma'
  | 'Degree'
  | 'Postgraduate'
  | 'Doctorate'
  | 'Other';

export type DegreeStream =
  | 'BA'
  | 'BSc'
  | 'BCom'
  | 'BBA'
  | 'BCA'
  | 'BE'
  | 'BTech'
  | 'BPharm'
  | 'MA'
  | 'MSc'
  | 'MCom'
  | 'MBA'
  | 'MCA'
  | 'MTech'
  | 'Other';

export type ThemeMode = 'wb-light' | 'cred-dark';

export interface StaffMember {
  id: string; // Sequential WB001, WB002, ...
  legacyId?: string;
  fullName: string;
  nickname: string; // Required only for Telecallers; cleared for Editors/Developers
  department: Department;
  role: StaffRole;
  joiningDate: string; // YYYY-MM-DD (Asia/Kolkata)
  portraitUrl: string;
  phone: string;
  secondPhone: string;
  whatsapp: string;
  workEmail: string;
  bloodGroup: string;
  currentAddress: string;
  aadhaarAddress: string;
  maritalStatus: MaritalStatus;
  husbandName: string;
  husbandPhone: string;
  fatherName: string;
  fatherPhone: string;
  aadhaarConsentGiven: boolean;
  aadhaarConsentAt?: string;
  aadhaarFrontUploaded: boolean;
  aadhaarBackUploaded: boolean;
  aadhaarFrontName?: string;
  aadhaarBackName?: string;
  phoneBrand: PhoneBrand;
  phoneBrandCustom: string;
  phoneSeries: string;
  phoneModel: string;
  qualificationLevel: QualificationLevel;
  degreeStream: DegreeStream | '';
  specialisation: string;
  graduationYear: string;
  upiId: string;
  monthlyBasicPaise: number;
  active: boolean;
  resignedAt?: string;
  personalLinkToken?: string; // High-entropy revocable token; never restored on undelete
  linkRevokedAt?: string;
  gpsConsentActive: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntry {
  id: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  staffId: string;
  departmentAtCollection: Department;
  amountPaise: number; // Strictly integer paise
  note: string;
  serverTimestamp: string; // UTC ISO
  revision: number;
  idempotencyKey: string;
  deletedAt?: string;
  deletedBy?: string;
}

export interface EditorWorkEntry {
  id: string;
  date: string;
  staffId: string;
  quantity: number;
  note: string;
  serverTimestamp: string;
  revision: number;
  deletedAt?: string;
}

export interface DevProjectEntry {
  id: string;
  date: string;
  staffId: string;
  projectName: string;
  deploymentUrl: string; // HTTPS required
  serverTimestamp: string;
  revision: number;
  deletedAt?: string;
}

export type AttendanceStatus = 'Full day' | 'Half day' | 'Absent' | 'Checked in';

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  staffId: string;
  checkInUtc?: string;
  checkOutUtc?: string;
  checkInBranchId?: string;
  checkOutBranchId?: string;
  checkInLat?: number;
  checkInLng?: number;
  checkInAccuracyM?: number;
  checkOutLat?: number;
  checkOutLng?: number;
  checkOutAccuracyM?: number;
  durationMinutes?: number;
  status: AttendanceStatus;
  ownerOverrideStatus?: 'Full day' | 'Half day' | 'Absent';
  exceptionReason?: string;
  exceptionStatus?: 'Pending' | 'Approved' | 'Rejected';
  verifiedBiometric: boolean;
  revision: number;
  deletedAt?: string;
}

export interface OfficeBranch {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export type LiveGpsStatus = 'Inside' | 'Outside' | 'Offline' | 'Uncertain';

export interface LiveLocationPing {
  staffId: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  updatedAtUtc: string;
  branchId?: string;
  sharingEnabled: boolean;
}

export interface BusinessListing {
  id: string;
  batchId: string;
  date: string; // YYYY-MM-DD
  editorStaffId: string;
  category: string;
  businessName: string;
  address: string;
  city: string;
  website: string;
  phone: string;
  whatsapp: string;
  email: string;
  rawSource: string;
  serverTimestamp: string;
  deletedAt?: string;
}

export interface LeadBatch {
  id: string;
  date: string;
  editorStaffId: string;
  defaultCity: string;
  defaultCategory: string;
  rawText: string;
  listingCount: number;
  distinctPhoneCount: number;
  idempotencyKey: string;
  serverTimestamp: string;
  deletedAt?: string;
}

export interface TrashRecord {
  id: string;
  entityType: 'staff' | 'payment' | 'editor_work' | 'dev_project' | 'attendance' | 'lead_batch';
  entityId: string;
  label: string;
  department?: Department;
  impactPaise?: number;
  deletedAt: string;
  reason: string;
  snapshot: unknown;
}

export interface AuditEntry {
  id: string;
  timestampUtc: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}

export interface AppSettings {
  companyName: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  theme: ThemeMode;
  minFullDayHours: number; // Starts at 0 per spec
  branches: OfficeBranch[];
  googleMapsApiKeyConfigured: boolean;
  // Salted SHA-256 hash stored locally for preview guard; NEVER a hard-coded default password
  deletionPasswordSalt?: string;
  deletionPasswordHash?: string;
  deletionPasswordUpdatedAt?: string;
  failedPasswordAttempts: number;
  passwordLockedUntilUtc?: string;
}

export interface AppState {
  nextStaffNumber: number; // Single shared sequence: 1 -> WB001, never decremented or computed from row count
  staff: StaffMember[];
  payments: PaymentEntry[];
  editorWork: EditorWorkEntry[];
  devProjects: DevProjectEntry[];
  attendance: AttendanceRecord[];
  liveLocations: LiveLocationPing[];
  leadBatches: LeadBatch[];
  businessListings: BusinessListing[];
  trash: TrashRecord[];
  auditLog: AuditEntry[];
  settings: AppSettings;
}

export type ActiveTab = 'home' | 'staff' | 'attendance' | 'gps' | 'more';
export type MoreSection =
  | 'menu'
  | 'editor-data'
  | 'resign'
  | 'trash'
  | 'salary-slips'
  | 'upi'
  | 'audit'
  | 'owner'
  | 'settings';
