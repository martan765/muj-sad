/** Převede datum na řetězec YYYY-MM-DD v místním čase. */
export function formatDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Vrátí lidsky čitelné stáří stromu, např. „3 roky“ nebo „méně než rok“. */
export function popisStari(datum: string, dnes: string): string {
  const [rokV, mesicV, denV] = datum.split('-').map(Number);
  const [rokD, mesicD, denD] = dnes.split('-').map(Number);

  let roky = rokD - rokV;
  if (mesicD < mesicV || (mesicD === mesicV && denD < denV)) {
    roky--;
  }

  if (roky < 1) {
    return 'méně než rok';
  }
  if (roky === 1) {
    return '1 rok';
  }
  if (roky <= 4) {
    return `${roky} roky`;
  }
  return `${roky} let`;
}
