import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';

// Imported first by index.ts: module imports evaluate before index's own body, so options set there come too late.
initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5 });
