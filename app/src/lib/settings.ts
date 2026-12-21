import { Appearance } from 'react-native';
import { getLocales } from 'expo-localization';
import { getDb } from './db';
import { createStore } from './store';

export const LANGUAGES = [
  ['en', 'English'], ['zh', '中文'], ['hi', 'हिन्दी'], ['es', 'Español'], ['ar', 'العربية'],
  ['fr', 'Français'], ['bn', 'বাংলা'], ['pt', 'Português'], ['id', 'Bahasa Indonesia'], ['ru', 'Русский'],
] as const;
export type Language = (typeof LANGUAGES)[number][0];
export type ThemeMode = 'system' | 'light' | 'dark';

export const settings = createStore<{ language: Language | null; theme: ThemeMode }>({ language: null, theme: 'system' });

export function systemLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return LANGUAGES.find(([c]) => c === code)?.[0] ?? 'en';
}

const applyTheme = (theme: ThemeMode) => Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);

export async function loadSettings() {
  const db = await getDb();
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM kv');
  const kv = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const next = {
    language: (kv.language || null) as Language | null,
    theme: (kv.theme || 'system') as ThemeMode,
  };
  applyTheme(next.theme);
  settings.set(next);
}

export async function updateSettings(patch: Partial<ReturnType<typeof settings.get>>) {
  const next = { ...settings.get(), ...patch };
  settings.set(next);
  if (patch.theme) applyTheme(patch.theme);
  const db = await getDb();
  for (const [key, value] of Object.entries(patch))
    await db.run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, value ?? '');
}
