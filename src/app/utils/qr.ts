/** Předpona v QR kódu, aby se daly poznat štítky z této aplikace. */
const PREDPONA = 'muj-sad:strom:';

export function qrObsahStromu(id: string): string {
  return PREDPONA + id;
}

/** Z naskenovaného textu vytáhne ID stromu. Přijme i holé ID. */
export function idStromuZQr(text: string): string | null {
  const obsah = text.trim();
  if (!obsah) {
    return null;
  }
  return obsah.startsWith(PREDPONA) ? obsah.slice(PREDPONA.length) || null : obsah;
}
