const SPATNE_UDAJE = 'Špatný e-mail nebo heslo.';
const UCET_EXISTUJE = 'Účet s tímto e-mailem už existuje. Zkuste se přihlásit.';

const ZPRAVY: Record<string, string> = {
  'auth/invalid-email': 'E-mail nemá správný tvar.',
  'auth/missing-email': 'Vyplňte e-mail.',
  'auth/missing-password': 'Vyplňte heslo.',
  'auth/weak-password': 'Heslo je moc slabé, musí mít aspoň 6 znaků.',
  'auth/email-already-in-use': UCET_EXISTUJE,
  'auth/credential-already-in-use': UCET_EXISTUJE,
  'auth/invalid-credential': SPATNE_UDAJE,
  'auth/wrong-password': SPATNE_UDAJE,
  'auth/user-not-found': SPATNE_UDAJE,
  'auth/user-disabled': 'Tento účet je zablokovaný.',
  'auth/too-many-requests': 'Moc pokusů za sebou. Chvíli počkejte a zkuste to znovu.',
  'auth/network-request-failed': 'Nejde se připojit k internetu.',
  'auth/operation-not-allowed': 'Přihlášení e-mailem není ve Firebase zapnuté.',
};

// Firebase vrací chyby jako kódy (auth/…), uživateli ukážeme českou větu
export function zpravaChyby(error: unknown): string {
  const kod =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
  return ZPRAVY[kod] ?? 'Něco se pokazilo. Zkuste to prosím znovu.';
}
