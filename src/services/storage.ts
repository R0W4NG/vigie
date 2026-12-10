import { Preferences } from '@capacitor/preferences';

// Capacitor Preferences = la mémoire interne de l'application (comme dans l'exercice 6) :
//  - Android : SharedPreferences, iOS : UserDefaults, web : localStorage.
// On ajoute simplement une lecture / écriture en JSON et un préfixe "vigie:".

const PREFIX = 'vigie:';

export const readJson = async <T>(key: string, fallback: T): Promise<T> => {
  try {
    const { value } = await Preferences.get({ key: PREFIX + key });
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    // Donnée corrompue : on repart de la valeur par défaut plutôt que de planter
    return fallback;
  }
};

export const writeJson = async (key: string, value: unknown) => {
  await Preferences.set({ key: PREFIX + key, value: JSON.stringify(value) });
};

export const removeKey = async (key: string) => {
  await Preferences.remove({ key: PREFIX + key });
};
