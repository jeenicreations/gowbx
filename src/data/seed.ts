import { AppState, StaffMember, StaffRole } from '../types';
import { generateSecureToken } from '../utils/format';

export function avatarDataUrl(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect width="96" height="96" rx="48" fill="${bg}"/>
    <text x="48" y="57" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface RawNonITStaff {
  id: string;
  legacyId: string;
  fullName: string;
  nickname: string;
  role: StaffRole;
  phone: string;
  email: string;
  bloodGroup: string;
  upi: string;
  currentAddress: string;
  dob: string;
  joiningDate: string;
}

const RAW_NON_IT_STAFF: RawNonITStaff[] = [
  { id: 'WB001', legacyId: '#1', fullName: 'PERLA POOJITHA', nickname: 'POOJI HI SOLUTIONS', role: 'CEO', phone: '7893906411', email: 'poojiperla@gmail.com', bloodGroup: 'A+', upi: 'Phone pay', currentAddress: 'Ongole, Gopal nagar', dob: '2006-02-17', joiningDate: '2026-08-31' },
  { id: 'WB002', legacyId: '#2', fullName: 'Kasa Triveni', nickname: 'Triveni', role: 'Manager', phone: '9194941324', email: '', bloodGroup: '', upi: '', currentAddress: 'Lingamgunta Mandal: Maddipadu VTC: Lingamgunta Post Office: Lingamgunta', dob: '2002-01-01', joiningDate: '2026-12-18' },
  { id: 'WB003', legacyId: '#3', fullName: 'GUMMA ASHMITHA', nickname: 'OJASWINI TEACHER', role: 'Telecaller', phone: '9912574829', email: 'gummaashmitha@gmail.com', bloodGroup: 'B+', upi: 'Phone pay', currentAddress: 'CHADHALAWADA, CHADHALAWADA', dob: '2001-04-09', joiningDate: '2026-09-01' },
  { id: 'WB004', legacyId: '#4', fullName: 'SHAIK NOWRIN', nickname: 'VISION CRAFT AI', role: 'Telecaller', phone: '9014452654', email: 'sknowrinshaik@gmail.com', bloodGroup: 'O+', upi: 'Phone pay', currentAddress: 'Ongole, Gopal nagar 4th line', dob: '2002-08-02', joiningDate: '2026-12-05' },
  { id: 'WB005', legacyId: '#5', fullName: 'PEEKA MEENA', nickname: 'ONE TWO MAX', role: 'Telecaller', phone: '8143303710', email: 'peekameena143@gmail.com', bloodGroup: '', upi: 'Phone pay', currentAddress: 'Ongole, BHRUNDHAN NAGAR 2nd LINE', dob: '2004-11-02', joiningDate: '2026-10-08' },
  { id: 'WB006', legacyId: '#6', fullName: 'NALAMALA SUBHASHINI', nickname: 'EDITOR', role: 'Video Editor', phone: '7702737502', email: 'suhasininamala@gmail.com', bloodGroup: 'B+', upi: 'Phone pay', currentAddress: 'ONGOLE, KOTHA MARKET', dob: '1992-10-11', joiningDate: '2026-11-04' },
  { id: 'WB007', legacyId: '#7', fullName: 'KOTHA SOWJANYA', nickname: 'EDITOR', role: 'Video Editor', phone: '7569889718', email: 'sowjanyakotha90@gmail.com', bloodGroup: 'O+', upi: 'PHONE PAY', currentAddress: 'ONGOLE, PRAGATHI NAGAR', dob: '1997-03-18', joiningDate: '2026-10-07' },
  { id: 'WB008', legacyId: '#8', fullName: 'SHAIK PRAVEENA', nickname: 'PURPLE DIGITAL MEDIA', role: 'Telecaller', phone: '9912316755', email: 'parveenashaik417@gmail.com', bloodGroup: 'B+', upi: 'Phone pay', currentAddress: 'ONGOLE, GOPAL NAGAR', dob: '1996-07-01', joiningDate: '2026-12-18' },
  { id: 'WB009', legacyId: '#9', fullName: 'GANGULA GANGOTHRI', nickname: 'EDITOR', role: 'Video Editor', phone: '9640531229', email: 'gangothrigangula@gmail.com', bloodGroup: 'A+', upi: 'Phone pay', currentAddress: 'R L PURAM, R L PURAM', dob: '2002-04-09', joiningDate: '2026-08-21' },
  { id: 'WB010', legacyId: '#10', fullName: 'BOJJA SRI NAVYA', nickname: 'CONTROL ABCD', role: 'Telecaller', phone: '7075052909', email: 'navyabojja@gmail.com', bloodGroup: 'O+', upi: 'Phone pay', currentAddress: 'KOLASANAKOTA, KOLASANAKOTA', dob: '2003-06-30', joiningDate: '2026-10-09' },
  { id: 'WB011', legacyId: '#11', fullName: 'SHAIK SHAMEENA', nickname: 'EDITOR', role: 'Video Editor', phone: '7893154246', email: 'skshameena109@gmail.com', bloodGroup: 'B+', upi: 'Phone pay', currentAddress: 'PODILI, PODILI', dob: '2002-08-19', joiningDate: '2026-09-10' },
  { id: 'WB012', legacyId: '#12', fullName: 'MANDA SANTHI PRIYA', nickname: 'EDITOR', role: 'Video Editor', phone: '7989008993', email: 'santhipriyamanda@gmail.com', bloodGroup: '', upi: 'Phone pay', currentAddress: 'EAST GANGAVARAM, EAST GANGAVARAM', dob: '2006-04-24', joiningDate: '2026-12-18' },
  { id: 'WB013', legacyId: '#13', fullName: 'CHIDELLA SUPRAJA', nickname: 'ORGANIC SERVICES', role: 'Telecaller', phone: '7702881141', email: 'chidellasupraja@gmail.com', bloodGroup: 'B+', upi: 'Phone pay', currentAddress: 'ONGOLE, DHEVUDU CHERUVU PARK', dob: '2003-01-22', joiningDate: '2026-12-18' },
  { id: 'WB014', legacyId: '#14', fullName: 'SHAIK SHAROON', nickname: 'EDITING', role: 'Video Editor', phone: '7989768280', email: 'annamsharoon@gmail.com', bloodGroup: 'O+', upi: 'UPI', currentAddress: 'Sigarayakonda, W/O Shaik Sulthan, 00, Balayogi Nagar, Singarayakonda', dob: '2002-10-31', joiningDate: '2026-10-07' },
  { id: 'WB015', legacyId: '#15', fullName: 'Galam Akshaya', nickname: 'Akhi / 4AM ADS', role: 'Telecaller', phone: '8919975362', email: 'galamramaiah8@gmail.com', bloodGroup: 'B+', upi: '', currentAddress: 'Inamanamelluru, Battulavaripalem', dob: '2007-04-04', joiningDate: '2026-12-18' },
  { id: 'WB016', legacyId: '#16', fullName: 'BATTULA SRIVIDYA', nickname: 'ALARAM AI', role: 'Telecaller', phone: '9014778014', email: 'srividyabattula49@gmail.com', bloodGroup: '', upi: 'Upi', currentAddress: 'Battula vari palem', dob: '2002-04-12', joiningDate: '2026-11-25' },
  { id: 'WB017', legacyId: '#17', fullName: 'Mattimalle subhashini', nickname: 'Trianglemax 2.0', role: 'Telecaller', phone: '9949818838', email: 'renamalasubhashini@gmail.com', bloodGroup: 'O+', upi: '', currentAddress: 'Singarayakonda, Konda ap', dob: '1986-04-14', joiningDate: '2026-11-14' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'WB';
}

export function buildNonITStaffSeed(): StaffMember[] {
  const nowIso = new Date().toISOString();
  return RAW_NON_IT_STAFF.map((r) => ({
    id: r.id,
    legacyId: r.legacyId,
    fullName: r.fullName,
    nickname: r.nickname,
    nicknamePhones: r.phone ? [r.phone] : [],
    department: 'Non-IT',
    role: r.role,
    joiningDate: r.joiningDate,
    dob: r.dob,
    portraitUrl: avatarDataUrl(
      getInitials(r.fullName),
      r.role === 'CEO' || r.role === 'Manager'
        ? '#0F172A'
        : r.role === 'Video Editor'
        ? '#4338CA'
        : '#047857'
    ),
    phone: r.phone,
    secondPhone: '',
    whatsapp: r.phone,
    workEmail: r.email,
    extraEmails: [],
    bloodGroup: r.bloodGroup,
    currentAddress: r.currentAddress,
    aadhaarAddress: '',
    maritalStatus: 'Unmarried',
    husbandName: '',
    husbandPhone: '',
    fatherName: '',
    fatherPhone: '',
    otherRelationship: '',
    otherPhone: '',
    aadhaarConsentGiven: false,
    aadhaarFrontUploaded: false,
    aadhaarBackUploaded: false,
    phoneBrand: 'Other',
    phoneBrandCustom: '',
    phoneSeries: '',
    phoneModel: '',
    qualificationLevel: 'Other',
    degreeStream: '',
    specialisation: '',
    graduationYear: '',
    upiId: r.upi,
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    bankBranch: '',
    panNumber: '',
    monthlyBasicPaise: 0,
    trainingDays: 10,
    trainingPaid: true,
    active: true,
    personalLinkToken: generateSecureToken(),
    dataLinkToken: generateSecureToken(),
    gpsConsentActive: false,
    revision: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

/** Clean initial state loaded with ONLY the 17 exact Non-IT staff records (WB001–WB017). */
export function createSeedState(): AppState {
  const nonITStaff = buildNonITStaffSeed();
  return {
    nextStaffNumber: 18, // Next auto-assigned ID is WB018
    staff: nonITStaff,
    payments: [],
    editorWork: [],
    devProjects: [],
    attendance: [],
    liveLocations: [],
    leadBatches: [],
    businessListings: [],
    salarySlips: [],
    emergencyEntries: [],
    messages: [],
    leaveRequests: [],
    leadership: [],
    trash: [],
    auditLog: [],
    settings: {
      companyName: 'WORLD BUILDING',
      gstNumber: '37HFOPD7870B1Z6',
      companyEmail: 'WORLDBUILDINGFOUNDER@GMAIL.COM',
      registeredAddress: 'Ongole, Prakasam District, Andhra Pradesh — 523001',
      founderName: 'WORLD BUILDING Founder',
      ownerName: 'Founder & Proprietor',
      ownerPhone: '',
      ownerEmail: 'WORLDBUILDINGFOUNDER@GMAIL.COM',
      theme: 'wb-light',
      minFullDayHours: 0,
      branches: [
        {
          id: 'ongole-branch-1',
          name: 'Ongole Branch 1',
          lat: 15.513118,
          lng: 80.03592,
          radiusMeters: 100,
          checkInTarget: '09:30',
          checkOutTarget: '18:30',
          shiftLabel: '9:30 AM – 6:30 PM',
        },
        {
          id: 'ongole-branch-2',
          name: 'Ongole Branch 2',
          lat: 15.492351,
          lng: 80.039241,
          radiusMeters: 100,
          checkInTarget: '09:00',
          checkOutTarget: '18:30',
          shiftLabel: '9:00 AM – 6:30 PM',
        },
      ],
      googleMapsApiKeyConfigured: false,
      failedPasswordAttempts: 0,
    },
  };
}

/** Empty shell state before Firestore onSnapshot delivers live cloud records. */
export function createEmptyState(): AppState {
  const base = createSeedState();
  return {
    ...base,
    nextStaffNumber: 1,
    staff: [],
  };
}
