import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { ref, uploadBytes, uploadBytesResumable, uploadString, getDownloadURL } from 'firebase/storage';
import { db, storage, auth, isFirebaseConfigured } from './firebase';
import type {
  StaffMember,
  PaymentEntry,
  AttendanceRecord,
  EditorWorkEntry,
  DevProjectEntry,
  LeadBatch,
  BusinessListing,
  SalarySlipRecord,
  StaffMessage,
  LeaveRequest,
  EmergencyEntry,
  LeadershipMember,
  LiveLocationPing,
  TrashRecord,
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
  leaveRequests: 'leaveRequests',
  emergencyEntries: 'emergencyEntries',
  trash: 'trash',
  leadership: 'leadership',
  liveLocations: 'liveLocations',
  settings: 'settings',
} as const;

/** Recursively strip undefined keys so Firestore never rejects writes. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function assertDb() {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Firebase is not configured. Check VITE_FIREBASE_* environment variables in .env.local or Vercel.'
    );
  }
  return db;
}

/** Generic Firestore helpers */
export async function addCloudDoc(
  collectionName: string,
  data: Record<string, unknown>
): Promise<string> {
  const firestore = assertDb();
  const docRef = await addDoc(collection(firestore, collectionName), {
    ...stripUndefined(data),
    createdAtServer: serverTimestamp(),
  });
  return docRef.id;
}

export async function setCloudDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  merge = true
): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, collectionName, docId),
    {
      ...stripUndefined(data),
      updatedAtServer: serverTimestamp(),
    },
    { merge }
  );
}

export async function updateCloudDoc(
  collectionName: string,
  docId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const firestore = assertDb();
  await updateDoc(doc(firestore, collectionName, docId), {
    ...stripUndefined(patch),
    updatedAtServer: serverTimestamp(),
  });
}

export async function deleteCloudDoc(collectionName: string, docId: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, collectionName, docId));
}

/** Save or update a staff record in Firestore `staff/{id}` (includes normalized 10-digit personal phone across unified fields). */
export async function syncStaffToCloud(member: StaffMember): Promise<void> {
  const firestore = assertDb();
  const clean10 = (member.phone || '').replace(/\D/g, '').slice(-10);
  await setDoc(
    doc(firestore, COLLECTIONS.staff, member.id),
    stripUndefined({
      ...member,
      phone: clean10 || member.phone || '',
      employeePersonalNumber: clean10 || member.phone || '',
      personalPhone: clean10 || member.phone || '',
      phoneE164: clean10.length === 10 ? `+91${clean10}` : null,
      facePhotoUrl: member.portraitUrl || null,
      status: member.active ? 'Active' : 'Resigned',
      currentCycleStartDate: member.salaryCycleStartDate ?? null,
      attendanceToken: member.personalLinkToken ?? null,
      dataToken: member.dataLinkToken ?? null,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save or update a payment entry in Firestore `payments/{id}`. */
export async function syncPaymentToCloud(entry: PaymentEntry): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.payments, entry.id),
    stripUndefined({
      ...entry,
      department: entry.departmentAtCollection,
      amount: entry.amountPaise,
      deletedAt: entry.deletedAt ?? null,
      deletedBy: entry.deletedBy ?? null,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save an attendance record using doc ID `${staffId}_${date}` (or existing doc id if present). */
export async function syncAttendanceToCloud(rec: AttendanceRecord): Promise<void> {
  const firestore = assertDb();
  const docId = `${rec.staffId}_${rec.date}`;
  await setDoc(
    doc(firestore, COLLECTIONS.attendance, docId),
    stripUndefined({
      ...rec,
      id: docId,
      gps: {
        lat: rec.checkOutLat ?? rec.checkInLat ?? null,
        lng: rec.checkOutLng ?? rec.checkInLng ?? null,
        accuracy: rec.checkOutAccuracyM ?? rec.checkInAccuracyM ?? null,
      },
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save editor video count or developer project log in `workLogs/{id}`. */
export async function syncWorkLogToCloud(
  entry: (EditorWorkEntry & { kind: 'editor' }) | (DevProjectEntry & { kind: 'developer' })
): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.workLogs, entry.id),
    stripUndefined({
      ...entry,
      deletedAt: entry.deletedAt ?? null,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save auto-submitted editor Google data batch + parsed businesses in `editorLeads/{batch.id}`. */
export async function syncEditorLeadBatchToCloud(
  batch: LeadBatch,
  parsedBusinesses: BusinessListing[]
): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.editorLeads, batch.id),
    stripUndefined({
      ...batch,
      editorId: batch.editorStaffId,
      parsedBusinesses,
      deletedAt: batch.deletedAt ?? null,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Finalize salary slip & automatically reset staff/{staffId}.currentCycleStartDate. */
export async function syncSalarySlipToCloud(
  slip: SalarySlipRecord,
  paymentProofUrl?: string
): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.salarySlips, slip.id),
    stripUndefined({
      ...slip,
      monthYear: slip.monthLabel,
      baseSalary: slip.salaryPaise,
      incentives: slip.incentivePaise,
      emergencyDeduction: slip.emergencyPaise,
      netPayable: slip.netPayablePaise,
      paymentProofUrl: paymentProofUrl ?? null,
      note: slip.keyNote,
      status: slip.restoredAtUtc ? 'Restored' : 'Paid',
      paidAt: serverTimestamp(),
    }),
    { merge: true }
  );
  await setDoc(
    doc(firestore, COLLECTIONS.staff, slip.staffId),
    {
      currentCycleStartDate: slip.dayStartsDate,
      salaryCycleStartDate: slip.dayStartsDate,
      lastPaidSlipId: slip.id,
      updatedAtServer: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Save a private staff message in `messages/{id}`. */
export async function syncMessageToCloud(msg: StaffMessage): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.messages, msg.id),
    stripUndefined({
      ...msg,
      messageText: msg.text,
      type: msg.category,
      isRead: msg.readByOwner,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save a leave / permission request in `leaveRequests/{id}`. */
export async function syncLeaveRequestToCloud(req: LeaveRequest): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.leaveRequests, req.id),
    stripUndefined({
      ...req,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save an emergency advance entry in `emergencyEntries/{id}`. */
export async function syncEmergencyToCloud(entry: EmergencyEntry): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.emergencyEntries, entry.id),
    stripUndefined({
      ...entry,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save a leadership member in `leadership/{id}`. */
export async function syncLeadershipToCloud(member: LeadershipMember): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.leadership, member.id),
    stripUndefined({
      ...member,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save a live GPS ping in `liveLocations/{staffId}`. */
export async function syncLiveLocationToCloud(ping: LiveLocationPing): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.liveLocations, ping.staffId),
    stripUndefined({
      ...ping,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save a recycle-bin trash record in `trash/{id}`. */
export async function syncTrashToCloud(item: TrashRecord): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.trash, item.id),
    stripUndefined({
      ...item,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save dual branch GPS locations directly in Firestore `settings/locations`. */
export async function syncLocationsToCloud(branches: AppSettings['branches']): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.settings, 'locations'),
    stripUndefined({
      branches,
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Save company branches, theme, password hash, and nextStaffNumber in `settings/company`. */
export async function syncSettingsToCloud(
  settings: AppSettings,
  nextStaffNumber?: number
): Promise<void> {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, COLLECTIONS.settings, 'company'),
    stripUndefined({
      ...settings,
      ...(typeof nextStaffNumber === 'number' ? { nextStaffNumber } : {}),
      updatedAtServer: serverTimestamp(),
    }),
    { merge: true }
  );
}

/** Upload binary file (Photo, Aadhaar, Payment Proof, PDF) privately to Firebase Storage. */
export async function uploadPrivateFile(
  path: string,
  file: File | Blob
): Promise<string | null> {
  if (!isFirebaseConfigured || !storage) return null;
  if (auth?.currentUser) {
    await auth.currentUser.getIdToken(true);
  }
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

/**
 * Upload binary file with live progress percentage (0..100) using uploadBytesResumable.
 * Forces a fresh ID token before upload so Firebase Storage rules see the latest phone claim.
 */
export async function uploadPrivateFileWithProgress(
  path: string,
  file: File | Blob,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!isFirebaseConfigured || !storage) {
    throw new Error('storage/not-configured: Firebase Storage is not initialized.');
  }
  if (!auth?.currentUser) {
    throw new Error('auth/not-signed-in: You must be signed in before uploading files.');
  }
  await auth.currentUser.getIdToken(true);

  const fileRef = ref(storage, path);
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type || 'image/jpeg',
    });
    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        onProgress?.(pct);
      },
      (err) => {
        reject(err);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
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

/** Subscribe to real-time updates on a Firestore collection (surfaces errors via onError). */
export function subscribeCollection<T>(
  collectionName: string,
  onData: (rows: T[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onError?.(new Error('Firebase is not configured. Check VITE_FIREBASE_* environment variables.'));
    return () => {};
  }
  return onSnapshot(
    collection(db, collectionName),
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
      onData(rows);
    },
    (err) => {
      console.error(`[Firestore] Error subscribing to "${collectionName}":`, err);
      const tagged = new Error(`[${collectionName}] ${err.message}`);
      onError?.(tagged);
    }
  );
}

/** Subscribe to real-time updates on a single Firestore document. */
export function subscribeDocument<T>(
  collectionName: string,
  docId: string,
  onData: (data: T | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onError?.(new Error('Firebase is not configured. Check VITE_FIREBASE_* environment variables.'));
    return () => {};
  }
  return onSnapshot(
    doc(db, collectionName, docId),
    (snapshot) => {
      if (snapshot.exists()) {
        onData(snapshot.data() as T);
      } else {
        onData(null);
      }
    },
    (err) => {
      console.error(`[Firestore] Error subscribing to "${collectionName}/${docId}":`, err);
      onError?.(err);
    }
  );
}
