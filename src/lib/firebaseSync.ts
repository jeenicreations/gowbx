import {
  collection,
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { ref, uploadBytes, uploadString, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseConfigured } from './firebase';
import type {
  StaffMember,
  PaymentEntry,
  AttendanceRecord,
  EditorWorkEntry,
  DevProjectEntry,
  LeadBatch,
  SalarySlipRecord,
  StaffMessage,
  AppSettings,
} from '../types';

export const COLLECTIONS = {
  staff: 'staff',
  payments: 'payments',
  attendance: 'attendance',
  workLogs: 'workLogs',
  editorLeads: 'editorLeads',
  salarySlips: 'salarySlips',
  offerLetters: 'offerLetters',
  messages: 'messages',
  settings: 'settings',
} as const;

/** Save or update a staff record in Firestore `staff/{id}`. */
export async function syncStaffToCloud(member: StaffMember): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, COLLECTIONS.staff, member.id),
    {
      ...member,
      status: member.active ? 'Active' : 'Resigned',
      currentCycleStartDate: member.salaryCycleStartDate || null,
      attendanceToken: member.personalLinkToken || null,
      dataToken: member.dataLinkToken || null,
      updatedAtServer: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Save a payment entry in Firestore `payments/{id}`. */
export async function syncPaymentToCloud(entry: PaymentEntry): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, COLLECTIONS.payments, entry.id),
    {
      staffId: entry.staffId,
      department: entry.departmentAtCollection,
      date: entry.date,
      amount: entry.amountPaise,
      note: entry.note,
      revision: entry.revision,
      deletedAt: entry.deletedAt || null,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Save an attendance record using required doc ID format `${staffId}_${date}`. */
export async function syncAttendanceToCloud(rec: AttendanceRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const docId = `${rec.staffId}_${rec.date}`;
  await setDoc(
    doc(db, COLLECTIONS.attendance, docId),
    {
      ...rec,
      gps: {
        lat: rec.checkOutLat ?? rec.checkInLat ?? null,
        lng: rec.checkOutLng ?? rec.checkInLng ?? null,
        accuracy: rec.checkOutAccuracyM ?? rec.checkInAccuracyM ?? null,
      },
      updatedAtServer: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Save editor video count or developer project log in `workLogs/{id}`. */
export async function syncWorkLogToCloud(
  entry: (EditorWorkEntry & { kind: 'editor' }) | (DevProjectEntry & { kind: 'developer' })
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, COLLECTIONS.workLogs, entry.id),
    {
      ...entry,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Save auto-submitted editor Google data batch in `editorLeads/{batch.id}`. */
export async function syncEditorLeadBatchToCloud(
  batch: LeadBatch,
  parsedBusinesses: unknown[]
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, COLLECTIONS.editorLeads, batch.id), {
    editorId: batch.editorStaffId,
    date: batch.date,
    rawText: batch.rawText,
    parsedBusinesses,
    listingCount: batch.listingCount,
    distinctPhoneCount: batch.distinctPhoneCount,
    createdAt: serverTimestamp(),
  });
}

/** Finalize salary slip & automatically reset staff/{staffId}.currentCycleStartDate. */
export async function syncSalarySlipToCloud(
  slip: SalarySlipRecord,
  paymentProofUrl?: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, COLLECTIONS.salarySlips, slip.id), {
    staffId: slip.staffId,
    monthYear: slip.monthLabel,
    baseSalary: slip.salaryPaise,
    incentives: slip.incentivePaise,
    emergencyDeduction: slip.emergencyPaise,
    netPayable: slip.netPayablePaise,
    paymentProofUrl: paymentProofUrl || null,
    dayStartsDate: slip.dayStartsDate,
    note: slip.keyNote,
    status: slip.restoredAtUtc ? 'Restored' : 'Paid',
    paidAt: serverTimestamp(),
  });
  await updateDoc(doc(db, COLLECTIONS.staff, slip.staffId), {
    currentCycleStartDate: slip.dayStartsDate,
    salaryCycleStartDate: slip.dayStartsDate,
    updatedAtServer: serverTimestamp(),
  }).catch(() => {});
}

/** Save a private staff message in `messages/{id}`. */
export async function syncMessageToCloud(msg: StaffMessage): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, COLLECTIONS.messages, msg.id), {
    staffId: msg.staffId,
    messageText: msg.text,
    type: msg.category,
    isRead: msg.readByOwner,
    createdAt: serverTimestamp(),
  });
}

/** Save company branches, GST, email, and owner settings in `settings/company`. */
export async function syncSettingsToCloud(settings: AppSettings): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, COLLECTIONS.settings, 'company'),
    {
      companyName: settings.companyName,
      gstNumber: settings.gstNumber,
      companyEmail: settings.companyEmail,
      registeredAddress: settings.registeredAddress,
      founderName: settings.founderName,
      branches: settings.branches,
      minFullDayHours: settings.minFullDayHours,
      updatedAtServer: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Upload binary file (Photo, Aadhaar, Payment Proof, PDF) privately to Firebase Storage. */
export async function uploadPrivateFile(
  path: string,
  file: File | Blob
): Promise<string | null> {
  if (!isFirebaseConfigured || !storage) return null;
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

/** Upload base64 data URL (camera snapshot) privately to Firebase Storage. */
export async function uploadPrivateDataUrl(
  path: string,
  dataUrl: string
): Promise<string | null> {
  if (!isFirebaseConfigured || !storage) return null;
  const fileRef = ref(storage, path);
  await uploadString(fileRef, dataUrl, 'data_url');
  return getDownloadURL(fileRef);
}

/** Subscribe to real-time updates on a collection (returns unsubscribe). */
export function subscribeCollection<T>(
  collectionName: string,
  onData: (rows: T[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, collectionName),
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
      onData(rows);
    },
    () => {
      // Silently ignore permission errors until auth/rules are deployed
    }
  );
}
