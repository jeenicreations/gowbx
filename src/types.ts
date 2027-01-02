export type Department = 'IT' | 'Non-IT';
export type ITRole = 'Telecaller' | 'Software Developer';
export type NonITRole = 'Telecaller' | 'Video Editor' | 'CEO' | 'Manager';
export type StaffRole = ITRole | NonITRole;

export type MaritalStatus = 'Married' | 'Unmarried' | 'Others';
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

export interface EmergencyEntry {
  id: string;
  staffId: string;
  date: string; // YYYY-MM-DD
  amountPaise: number;
  note: string;
  createdAtUtc: string;
}

export interface SalarySlipRecord {
  id: string;
  staffId: string;
  monthLabel: string; // e.g. "December 2026"
  paidDate: string; // YYYY-MM-DD
  dayStartsDate: string; // Next cycle start date
  keyNote: string;
  salaryPaise: number; // Base salary entered manually
  incentivePaise: number; // Auto-pulled from telecaller incentive tracker
  emergencyPaise: number; // Auto-synced from employee Emergency tab
  netPayablePaise: number;
  finalizedAtUtc: string;
  restoredAtUtc?: string;
}

export interface StaffMember {
  id: string; // Sequential WB001, WB002, ...
  legacyId?: string;
  fullName: string;
  nickname: string; // Telecallers
  nicknamePhones: string[]; // 1, 2, or 3+ phones for telecallers
  department: Department;
  role: StaffRole;
  joiningDate: string; // YYYY-MM-DD (Asia/Kolkata)
  dob: string; // YYYY-MM-DD
  portraitUrl: string;
  phone: string;
  secondPhone: string;
  whatsapp: string;
  workEmail: string;
  extraEmails: string[]; // Multiple optional emails for Video Editors & Developers
  bloodGroup: string;
  currentAddress: string;
  aadhaarAddress: string;
  maritalStatus: MaritalStatus;
  husbandName: string;
  husbandPhone: string;
  fatherName: string;
  fatherPhone: string;
  otherRelationship: string;
  otherPhone: string;
  aadhaarConsentGiven: boolean;
  aadhaarConsentAt?: string;
  aadhaarFrontUploaded: boolean;
  aadhaarBackUploaded: boolean;
  aadhaarFrontName?: string;
  aadhaarBackName?: string;
  aadhaarFrontUrl?: string;
  aadhaarBackUrl?: string;
  phoneBrand: PhoneBrand;
  phoneBrandCustom: string;
  phoneSeries: string;
  phoneModel: string;
  qualificationLevel: QualificationLevel;
  degreeStream: DegreeStream | '';
  specialisation: string;
  graduationYear: string;
  upiId: string;
  bankName: string;
  bankAccountNo: string;
  bankIfsc: string;
  bankBranch: string;
  panNumber: string;
  monthlyBasicPaise: number;
  trainingDays: number; // Default 10 days for Offer Letter
  trainingPaid: boolean;
  salaryCycleStartDate?: string; // "Day Starts" reset marker
  lastPaidSlipId?: string;
  active: boolean;
  resignedAt?: string;
  personalLinkToken?: string;
  dataLinkToken?: string; // Separate face-scan-gated Data Link token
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
  department?: Department;
  telecallerStaffId?: string;
  telecallerNickname?: string;
  videoType?: 'Visual' | 'Strong' | 'Model+Visual';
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
  deploymentUrl: string;
  serverTimestamp: string;
  revision: number;
  deletedAt?: string;
}

export type AttendanceStatus =
  | 'Full day'
  | 'Half day'
  | 'Absent'
  | 'Checked in'
  | 'Week Off'
  | 'Holiday'
  | 'Late'
  | 'Early Exit'
  | 'Leave';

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
  capturedPhotoUrl?: string;
  durationMinutes?: number;
  status: AttendanceStatus;
  ownerOverrideStatus?: AttendanceStatus;
  exceptionReason?: string;
  exceptionStatus?: 'Pending' | 'Approved' | 'Rejected';
  verifiedBiometric: boolean;
  method?: 'face' | 'biometric' | 'manual';
  isLate?: boolean;
  revision: number;
  deletedAt?: string;
}

export interface LeaveRequest {
  id: string;
  staffId: string;
  date: string;
  type: 'Full Day Leave' | 'Half Day' | 'Permission';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAtUtc: string;
  reviewedAtUtc?: string;
}

export interface OfficeBranch {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  checkInTarget?: string; // e.g. '09:30'
  checkOutTarget?: string; // e.g. '18:30'
  shiftLabel?: string; // e.g. '9:30 AM – 6:30 PM'
}

export type LiveGpsStatus = 'Inside' | 'Outside' | 'Home' | 'Offline' | 'Uncertain';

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
  date: string;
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

export interface StaffMessage {
  id: string;
  staffId: string;
  category: 'Absence' | 'Personal Issue' | 'Harassment / Report' | 'General';
  text: string;
  createdAtUtc: string;
  readByOwner: boolean;
}

export interface LeadershipMember {
  id: string;
  roleTitle:
    | 'CEO (Both Branches)'
    | 'Branch 1 Manager'
    | 'Branch 2 Manager'
    | 'Founder'
    | 'Co-Founder';
  name: string;
  linkedStaffId?: string;
  photoUrl: string;
  phone: string;
  email: string;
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
  gstNumber: string;
  companyEmail: string;
  registeredAddress: string;
  founderName: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  theme: ThemeMode;
  minFullDayHours: number;
  branches: OfficeBranch[];
  googleMapsApiKeyConfigured: boolean;
  deletionPasswordSalt?: string;
  deletionPasswordHash?: string;
  deletionPasswordUpdatedAt?: string;
  failedPasswordAttempts: number;
  passwordLockedUntilUtc?: string;
}

export interface AppState {
  nextStaffNumber: number;
  staff: StaffMember[];
  payments: PaymentEntry[];
  editorWork: EditorWorkEntry[];
  devProjects: DevProjectEntry[];
  attendance: AttendanceRecord[];
  liveLocations: LiveLocationPing[];
  leadBatches: LeadBatch[];
  businessListings: BusinessListing[];
  salarySlips: SalarySlipRecord[];
  emergencyEntries: EmergencyEntry[];
  messages: StaffMessage[];
  leaveRequests?: LeaveRequest[];
  leadership: LeadershipMember[];
  trash: TrashRecord[];
  auditLog: AuditEntry[];
  settings: AppSettings;
}

export type ActiveTab = 'home' | 'staff' | 'attendance' | 'data' | 'offers' | 'gps' | 'more';
export type MoreSection =
  | 'menu'
  | 'operations'
  | 'editor-data'
  | 'resign'
  | 'trash'
  | 'salary-slips'
  | 'messages'
  | 'cctv'
  | 'audit'
  | 'owner'
  | 'settings';
