/* BuchZeit – pullliste: Reihen folgen, „Bald erscheint“, neue Bände am Erscheinungstag auf Merkliste/Wunschliste (Etappe 16).
   Erscheinungsdaten kommen aus dem Buch („Erscheint am“) oder aus dem Import (League of Comic Geeks) – ohne Server. */
import {wishEnd} from './grundlagen.js';
import {openSheet} from './anschluss.js';
import {Reihe} from './reihe.js';
import {REIHEN_REGELN} from './reihen.js';
import {t} from './sprache.js';
import {S, esc, fdate, kOf, serKey, today, ymi} from './grundlagen.js';
import {WM, WY} from './modell.js';
import type {Book} from './modell.js';
import {toast} from './fenster.js';
import {change} from './speichern.js';

import {icsSpeichern} from './kalender.js';

export type Abo = '' | 'merk' | 'wunsch';
/** wie einer Reihe gefolgt wird ('' = nicht) @param k Reihenname ohne Bandnummer */
export const aboVon = (k: string): Abo => (S.serSt[k] && S.serSt[k].abo) || '';
/** Reihe folgen oder nicht mehr folgen @param k @param abo */
export function folgen(k: string, abo: Abo) {
  change(
    () => {
      const alt = S.serSt[k] || {st: '', t: 0};
      S.serSt[k] = abo ? {...alt, abo, t: Date.now()} : {st: alt.st, t: Date.now()};
    },
    abo ? t(abo === 'merk' ? 'pl.folgtM' : 'pl.folgtW', {k}) : t('pl.nichtMehr', {k})
  );
}
const offen = (b: Book) => !b.reOf && b.status !== 'done' && b.status !== 'dnf';
/** Bücher mit Erscheinungsdatum ab heute (gefolgte Reihen zuerst) @param heute */
export function baldListe(heute = today()) {
  return S.books
    .filter(b => offen(b) && b.rel && b.rel >= heute)
    .sort((a, b) => a.rel.localeCompare(b.rel) || a.title.localeCompare(b.title, 'de'));
}
/** am Erscheinungstag: Bände gefolgter Reihen, die noch im Erscheinungsmonat warten, auf Merkliste/Wunschliste @param heute */
export function ankunft(heute = today()): Book[] {
  return S.books.filter(b => {
    if (!offen(b) || !b.rel || b.rel > heute || b.status !== 'open') return false;
    const abo = aboVon(serKey(b));
    if (!abo) return false;
    const relK = ymi(+b.rel.slice(0, 4), +b.rel.slice(5, 7));
    if (b.isWish()) return abo === 'wunsch' && !b.gift && !b.owned;
    return kOf(b) === relK;
  });
}
/** Ankunft ausführen (beim Öffnen und nach dem Laden) @param heute */
export function ankunftAusfuehren(heute = today()) {
  const L = ankunft(heute);
  if (!L.length) return [];
  change(() => {
    for (const b of L) {
      if (!b.isWish()) {
        b.year = WY;
        b.month = WM;
        b.pinned = true;
        b.order = wishEnd();
      }
      if (aboVon(serKey(b)) === 'wunsch' && !b.owned) b.gift = true;
    }
  }, '');
  toast(
    L.length === 1
      ? `🆕 ${t(aboVon(serKey(L[0])) === 'wunsch' ? 'pl.erschW' : 'pl.erschM', {t: L[0].title})}`
      : `🆕 ${t('pl.erschN', {n: L.length})}`
  );
  return L;
}
/** nächster Band einer Reihe (für „＋ Nächster Band“) @param k */
export function naechsterBand(k: string) {
  /* OOP 5: das Aggregat Reihe kennt Nummer, Autor und Medium */
  const v = new Reihe(
    k,
    S.books.filter(b => !b.reOf && serKey(b) === k),
    REIHEN_REGELN
  ).naechsterBand();
  return {...v, year: WY, month: WM, pinned: true};
}
/** HTML-Kasten „Bald erscheint“ für die Ansicht Reihen */
export function baldHTML(heute = today()) {
  const L = baldListe(heute).slice(0, 12);
  if (!L.length) return '';
  return `<div class="box bald"><b>${t('pl.bald')}</b><ul class="dl">${L.map(
    b =>
      `<li><span class="bd">${fdate(b.rel)}</span> <b>${esc(b.title)}</b>${aboVon(serKey(b)) ? ' <span class="meta">🔔</span>' : ''}<button type="button" class="lnk" data-relics="${esc(b.id)}" aria-label="${t('pl.kalender', {t: esc(b.title)})}">📅</button></li>`
  ).join(
    ''
  )}</ul>${L.length >= 12 ? `<p class="meta">${t('pl.weitere')}</p>` : ''}<div class="acts"><button type="button" class="btn sm" id="baldalle">📆 ${t('ek.alle')}</button></div></div>`;
}
/** Auswahl „Folgen“ und „＋ Nächster Band“ in einer Reihe @param k */
export function aboHTML(k: string) {
  const a = aboVon(k);
  return `<label class="sf abo">🔔 <select data-abo="${esc(k)}" aria-label="${t('pl.folgenAl', {k: esc(k)})}"><option value=""${a ? '' : ' selected'}>${t('pl.nicht')}</option><option value="merk"${a === 'merk' ? ' selected' : ''}>${t('pl.folgenM')}</option><option value="wunsch"${a === 'wunsch' ? ' selected' : ''}>${t('pl.folgenW')}</option></select></label>${a ? `<button class="lnk" data-nband="${esc(k)}">＋ ${t('pl.naechster')}</button>` : ''}`;
}
export function relIcs(id: string) {
  const b = S.books.find(x => x.id === id);
  if (!b || !b.rel) return;
  icsSpeichern(`erscheint-${b.title.replace(/[^\wäöüÄÖÜß-]+/g, '-').slice(0, 40)}`, {
    titel: `🆕 ${t('pl.erscheint', {t: b.title})}`,
    datum: b.rel,
    text: b.series ? `Reihe ${b.series}` : 'BuchZeit',
    vorher: 0,
    uid: 'bz-rel-' + b.id
  });
}
export function init() {
  document.addEventListener('change', (e: Event) => {
    const t = e.target as HTMLSelectElement;
    if (t && t.dataset && t.dataset.abo !== undefined && t.closest('#vser')) {
      const v = t.value === 'merk' || t.value === 'wunsch' ? t.value : '';
      folgen(t.dataset.abo, v);
    }
  });
  document.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const ic = t.closest('[data-relics]') as HTMLElement;
    if (ic) {
      relIcs(ic.dataset.relics);
      return;
    }
    const nb = t.closest('[data-nband]') as HTMLElement;
    if (nb) openSheet(null, naechsterBand(nb.dataset.nband));
  });
  if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(() => ankunftAusfuehren(), 1200));
}
