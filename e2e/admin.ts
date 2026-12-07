// Test helpers that act on the emulators with the Admin SDK (rules do not apply).
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

export const PROJECT = 'demo-keyring';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= '127.0.0.1:9199';
if (!getApps().length) initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` });
export const db = getFirestore();
export const adminAuth = getAuth();
export const bucket = () => getStorage().bucket();
export const PASSWORD = 'keyring-dev-1';

/** Empties Firestore and Auth in the emulators. */
export async function reset() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
}
export const user = (email: string, displayName: string) => adminAuth.createUser({ email, displayName, password: PASSWORD, emailVerified: true });

/** Waits until a Function has written something, e.g. an access record. */
export async function until<T>(f: () => Promise<T | undefined | false>, ms = 20000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f();
    if (v) return v;
    if (Date.now() > end) throw new Error('Timed out waiting for the emulators');
    await new Promise(r => setTimeout(r, 250));
  }
}
