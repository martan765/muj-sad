// Webová konfigurace Firebase identifikuje projekt a smí být v klientské aplikaci.
// Přístup k datům chrání přihlášení a pravidla Firestore.
export const environment = {
  production: false,
  // klíč z developer.mapy.com - je vidět v aplikaci, proto ho v konzoli omezte na své domény
  // bez klíče se adresy a výběr na mapě jen schovají
  mapyCz: {
    apiKey: 'BUsRib1pOMaw9QneAlgESdLdhM7Qnr1oIGUe5b8aLxs',
  },
  firebase: {
    apiKey: 'AIzaSyCWrBWIiqOpi9Sz6DdRPo-_WI4Oi19dZB0',
    authDomain: 'muj-sad.firebaseapp.com',
    projectId: 'muj-sad',
    storageBucket: 'muj-sad.firebasestorage.app',
    messagingSenderId: '890409826917',
    appId: '1:890409826917:web:9527f82bde6ef50d2fe48c',
  },
};
