import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getAnalytics, Analytics } from 'firebase/analytics';
import { getAuth, Auth, setPersistence, browserLocalPersistence } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCrMI0COhUom9A_MaJqy4AxeD_du24SXm8',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'gowbx-8705b.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gowbx-8705b',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gowbx-8705b.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1044377823730',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1044377823730:web:de8573975c865e317ce36b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-XKK6VEV2KD',
};

/** True when all core Firebase config fields are present (from env vars or default web config). */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.storageBucket &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let auth: Auth | null = null;
let analytics: Analytics | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  db = getFirestore(app);
  storage = getStorage(app);
  auth = getAuth(app);
  if (typeof window !== 'undefined') {
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('[Firebase Auth] Failed to set browserLocalPersistence:', err);
    });
  }
  if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
    try {
      analytics = getAnalytics(app);
    } catch {
      // Analytics optional (may be blocked by adblockers/localhost)
    }
  }
}

export { app, db, storage, auth, analytics, firebaseConfig };
