import { arrayUnion, doc, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { app, db } from '../firebase';

// Ask permission, get this device's push token, save it so the cloud function can notify it.
export async function enablePush(uid, mins) {
  if (!(await isSupported())) {
    throw new Error('This browser cannot do push. On iPhone: Share → Add to Home Screen, then open it from there.');
  }
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications were not allowed.');
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(getMessaging(app), { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
  await setDoc(doc(db, 'users', uid), { tokens: arrayUnion(token), remindMins: mins }, { merge: true });
}

export const setRemindMins = (uid, mins) => setDoc(doc(db, 'users', uid), { remindMins: mins }, { merge: true });
