import { Preferences } from '@capacitor/preferences';

// Data z doby, kdy se všechno ukládalo jen do Preferences. Při prvním spuštění
// s Firestore se nahrají do cloudu a z Preferences se smažou.
export async function nacistStaraData<T>(key: string): Promise<T[]> {
  try {
    const { value } = await Preferences.get({ key });
    const parsed: unknown = value === null ? [] : JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (error) {
    console.error(`Stará data „${key}“ se nepodařilo přečíst.`, error);
    return [];
  }
}

export async function smazatStaraData(key: string): Promise<void> {
  await Preferences.remove({ key });
}

// Firestore vrací dokumenty seřazené podle id, tak si pořadí vrátíme podle data vytvoření.
// Hodně staré záznamy createdAt mít nemusí, proto ?? ''.
export function odNejstarsiho(a: { createdAt?: string }, b: { createdAt?: string }): number {
  return (a.createdAt ?? '').localeCompare(b.createdAt ?? '');
}

export function odNejnovejsiho(a: { createdAt?: string }, b: { createdAt?: string }): number {
  return odNejstarsiho(b, a);
}
