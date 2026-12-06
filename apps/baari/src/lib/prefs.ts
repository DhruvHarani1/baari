import AsyncStorage from '@react-native-async-storage/async-storage';

/** Small, non-secret preferences kept on the device (language, last mode, selected clinic). */
export interface Prefs {
  language?: 'en' | 'hi';
  mode?: 'patient' | 'clinic';
  clinicId?: string;
}

const KEY = 'baari.prefs.v1';

export async function loadPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Prefs) : {};
  } catch {
    return {};
  }
}

export async function savePrefs(update: Partial<Prefs>): Promise<void> {
  const current = await loadPrefs();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...current, ...update }));
}
