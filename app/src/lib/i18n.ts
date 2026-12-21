import ar from '../i18n/app_ar.json';
import bn from '../i18n/app_bn.json';
import en from '../i18n/app_en.json';
import es from '../i18n/app_es.json';
import fr from '../i18n/app_fr.json';
import hi from '../i18n/app_hi.json';
import id from '../i18n/app_id.json';
import pt from '../i18n/app_pt.json';
import ru from '../i18n/app_ru.json';
import zh from '../i18n/app_zh.json';
import { settings, systemLanguage } from './settings';
import type { MovementType } from './repo';

const all: Record<string, Record<string, string>> = { ar, bn, en, es, fr, hi, id, pt, ru, zh };
export type Key = keyof typeof en;
export type T = (key: Key) => string;

export function useT(): T {
  const { language } = settings.use();
  const strings = all[language ?? systemLanguage()];
  return (key) => strings[key] ?? en[key];
}

export const movementLabel = (t: T, type: MovementType) =>
  t(({ IN: 'movementIn', OUT: 'movementOut', SALE: 'movementSale', ADJUSTMENT: 'movementAdjustment', VOID: 'movementVoid' } as const)[type]);
