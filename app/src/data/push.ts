import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { app, auth, db } from '../firebase';

// Which device record this browser registered, so Settings can say "On for this device" and turn it off again.
const KEY = 'kr-device';
export const deviceId = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export type AlertState = 'on' | 'off' | 'denied' | 'unsupported' | 'ios';
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const supported = async () => 'Notification' in window && 'serviceWorker' in navigator && (await isSupported().catch(() => false));

export async function alertState(): Promise<AlertState> {
  if (ios() && !installed()) return 'ios'; // Safari on iPhone only allows alerts from the home-screen app
  if (!(await supported())) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && deviceId() ? 'on' : 'off';
}

const label = () => navigator.userAgent.match(/iPhone|iPad|Android|Macintosh|Windows|Linux/)?.[0]?.replace('Macintosh', 'Mac') ?? 'Browser'; // i18n-skip: stored label

/** Asks for permission, then records this device's push token on the signed-in person. */
export async function enableAlerts(): Promise<'on' | 'denied' | 'unsupported'> {
  if (!(await supported())) return 'unsupported';
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const token = await getToken(getMessaging(app), { serviceWorkerRegistration: await navigator.serviceWorker.ready });
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  const id = [...hash.slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join(''); // same token, same record
  await setDoc(doc(db, 'members', auth.currentUser!.uid, 'devices', id), { token, label: label(), createdAt: serverTimestamp() });
  localStorage.setItem(KEY, id);
  return 'on';
}

export async function disableAlerts(id: string) {
  await deleteToken(getMessaging(app)).catch(() => undefined);
  await deleteDoc(doc(db, 'members', auth.currentUser!.uid, 'devices', id));
  localStorage.removeItem(KEY);
}
