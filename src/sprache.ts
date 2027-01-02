/* BuchZeit – sprache: Sprachen, Übersetzen, Zahlen und Datum (Etappe 20).
   Neue Sprache: Datei src/lang/xx.ts (Typ Sprachdatei – die Typprüfung verlangt alle Schlüssel) und Eintrag in SPRACHEN. */
import {GERAET} from './ablage.js';
import {de} from './lang/de.js';
import type {Mehrzahl, Schluessel, Sprachdatei} from './lang/de.js';
import {en} from './lang/en.js';
import {ru} from './lang/ru.js';

export const SPRACHEN = ['de', 'en', 'ru'] as const;
export type Sprache = (typeof SPRACHEN)[number];
const DATEIEN: Record<Sprache, Sprachdatei> = {de, en, ru};
/** Name jeder Sprache in ihr selbst (für den Umschalter) */
export const SPRACHNAME: Record<Sprache, string> = {de: 'Deutsch', en: 'English', ru: 'Русский'};
/** Gebietsschema für Intl (Zahlen, Datum) */
const LOCALE: Record<Sprache, string> = {de: 'de-DE', en: 'en-GB', ru: 'ru-RU'};
const KEY = 'buchzeit.lang';

/** Browsersprache: erste passende aus SPRACHEN, sonst Englisch @param L navigator.languages */
export function erkennen(
  L: readonly string[] = (typeof navigator !== 'undefined' && navigator.languages) || []
): Sprache {
  for (const l of L) {
    const k = String(l || '')
      .slice(0, 2)
      .toLowerCase();
    if ((SPRACHEN as readonly string[]).includes(k)) return k as Sprache;
  }
  return 'en';
}
let aktiv: Sprache | null = null;
/** aktuelle Sprache: gewählt, sonst Browsersprache beim ersten Start */
export function sprache(): Sprache {
  if (aktiv) return aktiv;
  let s: string | null = null;
  try {
    s = GERAET.text(KEY);
  } catch (e) {}
  aktiv = (SPRACHEN as readonly string[]).includes(s || '') ? (s as Sprache) : erkennen();
  return aktiv;
}
export const locale = () => LOCALE[sprache()];
/** Text zu einem Schlüssel; {name} wird ersetzt @param k @param p */
export function t(k: Schluessel, p?: Record<string, string | number>): string {
  const d = DATEIEN[sprache()];
  let s: string = d[k] ?? de[k] ?? k;
  if (p) for (const n in p) s = s.split('{' + n + '}').join(String(p[n]));
  return s;
}
/** Text mit der richtigen Mehrzahl für n (Intl.PluralRules: Deutsch/Englisch one/other, Russisch one/few/many)
 * @param b Grundform (Schlüssel ohne #one/#other) @param n Anzahl @param p Platzhalter (Standard {n}) */
export function tn(b: Mehrzahl, n: number, p: Record<string, string | number> = {n}): string {
  const d = DATEIEN[sprache()] as Record<string, string | undefined>;
  const form = new Intl.PluralRules(locale()).select(n);
  let s: string = d[b + '#' + form] ?? d[b + '#other'] ?? (de as Record<string, string>)[b + '#other'] ?? b;
  for (const k in p) s = s.split('{' + k + '}').join(String(p[k]));
  return s;
}
/** Ein Schlüssel in allen Sprachen (z. B. zum Erkennen von Tabellenspalten beim Import) @param k */
export const inAllenSprachen = (k: Schluessel): string[] => [...new Set(SPRACHEN.map(l => DATEIEN[l][k]))];
/* Monatsnamen (lang/kurz) – Arrays werden beim Sprachwechsel neu gefüllt, damit bestehende Aufrufe weiter gehen */
export function monatsnamen(art: 'long' | 'short') {
  const f = new Intl.DateTimeFormat(locale(), {month: art, timeZone: 'UTC'});
  return Array.from({length: 12}, (_, i) => f.format(new Date(Date.UTC(2026, i, 15))).replace(/\.$/, ''));
}
/** Zahl im Format der Sprache @param x @param o Intl-Optionen */
export const zahl = (x: number, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale(), o).format(x);
/** Datum (JJJJ-MM-TT) im Format der Sprache @param iso @param o Intl-Optionen (Standard: Tag, Monat, Jahr) */
export function datum(
  iso: string,
  o: Intl.DateTimeFormatOptions = {day: 'numeric', month: 'numeric', year: 'numeric'}
) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || '');
  if (!m) return '';
  return new Intl.DateTimeFormat(locale(), {...o, timeZone: 'UTC'}).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
}
const hoerer: (() => void)[] = [];
/** bei Sprachwechsel neu zeichnen @param f */
export const beiWechsel = (f: () => void) => hoerer.push(f);
/** Sprache wechseln und merken @param s */
export function setzeSprache(s: Sprache) {
  aktiv = s;
  try {
    GERAET.textSetzen(KEY, s);
  } catch (e) {}
  if (typeof document !== 'undefined') {
    document.documentElement.lang = s;
    domUebersetzen();
  }
  for (const f of hoerer) f();
}
/** feste Texte im HTML: data-i18n (Text), data-i18n-ph (Platzhalter), data-i18n-al (aria-label), data-i18n-html */
export function domUebersetzen(root: Document | Element = document) {
  /* Teaser-Video in der gewählten Sprache (Etappe 21) */
  for (const el of root.querySelectorAll('video[data-vid]') as NodeListOf<HTMLVideoElement>) {
    const s = sprache();
    if (!el.src.endsWith(`teaser.${s}.mp4`)) {
      el.poster = `media/teaser.${s}.jpg`;
      el.src = `media/teaser.${s}.mp4`;
    }
  }
  for (const el of root.querySelectorAll('[data-i18n]') as NodeListOf<HTMLElement>)
    el.textContent = t(el.dataset.i18n as Schluessel);
  /* Infoseite und Datenschutz gleich in der App-Sprache öffnen (Etappe 64: ohne Weiterleitung) */
  for (const el of root.querySelectorAll('a[data-i18n-seite]') as NodeListOf<HTMLAnchorElement>)
    el.setAttribute('href', `${el.dataset.i18nSeite}${sprache() === 'de' ? '' : '.' + sprache()}.html`);
  for (const el of root.querySelectorAll('[data-i18n-html]') as NodeListOf<HTMLElement>)
    el.innerHTML = t(el.dataset.i18nHtml as Schluessel);
  for (const el of root.querySelectorAll('[data-i18n-ph]') as NodeListOf<HTMLInputElement>)
    el.placeholder = t(el.dataset.i18nPh as Schluessel);
  for (const el of root.querySelectorAll('[data-i18n-al]') as NodeListOf<HTMLElement>)
    el.setAttribute('aria-label', t(el.dataset.i18nAl as Schluessel));
  for (const el of root.querySelectorAll('[data-i18n-ti]') as NodeListOf<HTMLElement>)
    el.title = t(el.dataset.i18nTi as Schluessel);
}
