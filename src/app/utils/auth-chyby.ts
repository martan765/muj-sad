const SPATNE_UDAJE = 'Špatný e-mail nebo heslo.';
const UCET_EXISTUJE = 'Účet s tímhle e-mailem už existuje. Zkus se přihlásit.';

const ZPRAVY: Record<string, string> = {
  'auth/invalid-email': 'E-mail nemá správný tvar.',
  'auth/missing-email': 'Vyplň e-mail.',
  'auth/missing-password': 'Vyplň heslo.',
  'auth/weak-password': 'Heslo je moc slabé, musí mít aspoň 6 znaků.',
  'auth/email-already-in-use': UCET_EXISTUJE,
  'auth/credential-already-in-use': UCET_EXISTUJE,
  'auth/invalid-credential': SPATNE_UDAJE,
  'auth/wrong-password': SPATNE_UDAJE,
  'auth/user-not-found': SPATNE_UDAJE,
  'auth/user-disabled': 'Tenhle účet je zablokovaný.',
  'auth/too-many-requests': 'Moc pokusů za sebou. Chvíli počkej a zkus to znovu.',
  'auth/network-request-failed': 'Nejde se připojit k internetu.',
  'auth/operation-not-allowed': 'Přihlášení e-mailem není ve Firebase zapnuté.',
};

// Firebase vrací chyby jako kódy (auth/…), uživateli ukážeme českou větu
export function zpravaChyby(error: unknown): string {
  const kod =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
  return ZPRAVY[kod] ?? 'Něco se pokazilo. Zkus to prosím znovu.';
}
