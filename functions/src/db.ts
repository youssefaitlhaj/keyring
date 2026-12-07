import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';

export const db = () => getFirestore();

/** Throws unless the caller is signed in and, when asked, has Full on every portfolio. */
export const caller = async (req: CallableRequest, needAdmin = false) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first');
  if (needAdmin && (await db().doc(`access/${uid}`).get()).get('admin') !== true)
    throw new HttpsError('permission-denied', 'Only someone with Full access on every portfolio can do this');
  return uid;
};
