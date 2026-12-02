import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

import { environment } from '../environments/environment';

const app = initializeApp(environment.firebase);

// initializeAuth místo getAuth - v Android WebView getAuth umí zamrznout,
// takhle se relace uloží do IndexedDB a přežije i restart appky
export const firebaseAuth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
// e-mail pro obnovu hesla přijde česky
firebaseAuth.languageCode = 'cs';

// persistentLocalCache = offline režim, data se drží v zařízení a synchronizují se samy
// ignoreUndefinedProperties - nepovinná pole (poznámka, podnož…) můžou být undefined, jinak by Firestore zápis odmítl
export const firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
});
