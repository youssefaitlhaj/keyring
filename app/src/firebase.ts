import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const local = import.meta.env.DEV || import.meta.env.VITE_EMULATORS === '1';
const demo: FirebaseOptions = { apiKey: 'demo-key', authDomain: 'demo-keyring.firebaseapp.com', projectId: 'demo-keyring', storageBucket: 'demo-keyring.appspot.com', appId: 'demo' };
// Firebase Hosting serves the project's web config at this reserved URL, so deploys need no keys in the code.
const config: FirebaseOptions = local ? demo : await (await fetch('/__/firebase/init.json')).json();

export const app = initializeApp(config);
export const auth = getAuth(app);
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const storage = getStorage(app);
export const fns = getFunctions(app, 'europe-west1');

if (local) {
  // Tests run their own emulators on other ports (e2e/ports.ts), passed in by playwright.config.ts.
  const port = (k: string, d: number) => Number(import.meta.env[`VITE_EMU_${k}`] ?? d);
  connectAuthEmulator(auth, `http://127.0.0.1:${port('AUTH', 9099)}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', port('FIRESTORE', 8080));
  connectStorageEmulator(storage, '127.0.0.1', port('STORAGE', 9199));
  connectFunctionsEmulator(fns, '127.0.0.1', port('FUNCTIONS', 5001));
}
