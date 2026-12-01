import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { environment } from '../environments/environment';

// initializeApp() se volá jen tady, ostatní soubory importují hotové instance
const app = initializeApp(environment.firebase);

// initializeAuth místo getAuth – v Android WebView (Capacitor) getAuth umí zamrznout,
// IndexedDB persistence funguje na webu i v APK a relace přežije restart aplikace
export const firebaseAuth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

export const firestore = getFirestore(app);
