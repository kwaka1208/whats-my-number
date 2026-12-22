import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, onValue, ref } from 'firebase/database';

const env = import.meta.env;
const useEmulator = env.VITE_USE_EMULATOR === 'true';

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: useEmulator
    ? 'http://127.0.0.1:9000?ns=demo-headnumber-default-rtdb'
    : env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-headnumber',
  appId: env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
export const db = getDatabase(app);

if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}

/** 匿名でサインインする。同じブラウザなら次回も同じIDになる */
export function ensureUser(): Promise<User> {
  return new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) {
        stop();
        resolve(user);
      }
    });
    signInAnonymously(auth).catch(reject);
  });
}

/** サーバーとつながっているかを知らせる。起動直後の未接続は数秒待ってから知らせる */
export function watchConnection(callback: (connected: boolean) => void) {
  let timer: number | undefined;
  onValue(ref(db, '.info/connected'), (snap) => {
    clearTimeout(timer);
    if (snap.val() === true) callback(true);
    else timer = window.setTimeout(() => callback(false), 3000);
  });
}

/** サーバー時刻と端末の時計のずれ（ミリ秒） */
let serverOffset = 0;
onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
  serverOffset = snap.val() ?? 0;
});
export const serverNow = () => Date.now() + serverOffset;
