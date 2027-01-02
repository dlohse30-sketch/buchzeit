/* BuchZeit – ausgaben: Preis je Buch und Abo-Kosten, Kachel „Ausgaben“ in der Statistik (Etappe 18).
   Beträge in Cent (ganze Zahlen), damit sich nichts verrundet. Abos zählen nur bis zum aktuellen Monat. */
import {locale, t} from './sprache.js';
import {S, curK, esc, isWish, kOf} from './grundlagen.js';
import type {Buchartig} from './typen.js';
import {credPaused} from './quellen.js';
import {GeldBetrag} from './werte.js';
import {BUCHUNGS_ARTEN, buchungsSumme} from './buchungen.js';
import type {Buchung} from './buchungen.js';
import type {Schluessel} from './lang/de.js';

/** „12,99“, „12.99 €“, „€ 9“ → Cent; 0 bei leer oder ungültig (OOP 1: rechnet GeldBetrag) @param v */
export const preisAus = (v: string | number) => GeldBetrag.ausText(v).cent;
/** Cent → „12,99 €“ @param c */
export const euro = (c: number) =>
  (Math.round(c) / 100).toLocaleString(locale(), {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' €';
/** Cent → Eingabefeld „12,99“ (leer bei 0) @param c */
export const preisFeld = (c: number) => new GeldBetrag(c).feld;

/** Ausgaben im Zeitraum [a, b] (Monatsschlüssel) für Hören, Lesen oder beides */
export function ausgaben(a: number, b: number, sm: 'hoer' | 'lese' | 'beide') {
  const passt = (x: Buchartig) => (sm === 'beide' ? true : sm === 'lese' ? x.medium === 'lese' : x.medium !== 'lese');
  const B = S.books.filter(x => !x.reOf && x.preis > 0 && !isWish(x) && passt(x) && kOf(x) >= a && kOf(x) <= b);
  const buecher = B.reduce((s, x) => s + x.preis, 0);
  /* Abos (nur Hören): Monate von a bis zum aktuellen Monat (höchstens b) */
  let aud = 0,
    nAud = 0,
    spo = 0,
    nSpo = 0,
    ku = 0,
    nKu = 0;
  /* Kindle Unlimited (Etappe 22, .34): zählt beim Lesen, bis zum aktuellen Monat */
  if (sm !== 'hoer' && (S.kosten.ku || 0) > 0)
    for (let k = a; k <= Math.min(b, curK()); k++) {
      ku += S.kosten.ku || 0;
      nKu++;
    }
  if (sm !== 'lese') {
    const bis = Math.min(b, curK());
    for (let k = a; k <= bis; k++) {
      if (S.kosten.aud > 0 && !credPaused(k)) {
        aud += S.kosten.aud;
        nAud++;
      }
      if (S.kosten.spo > 0) {
        spo += S.kosten.spo;
        nSpo++;
      }
    }
  }
  const fertig = S.books.filter(
    x => x.status === 'done' && !isWish(x) && passt(x) && kOf(x) >= a && kOf(x) <= b
  ).length;
  /* weitere Ausgaben: Guthaben und Audible gehören zum Hören; externe Käufe zum Medium ihres Buchs, ohne Buch zu „Beides“
     (bzw. zum einzigen Medium, das es gibt) */
  const nurEins = new Set(S.books.map(x => x.medium === 'lese')).size < 2;
  const medium = (x: Buchung) => {
    if (x.art !== 'extern') return sm !== 'lese';
    if (sm === 'beide') return true;
    const bu = x.buch ? S.books.find(y => y.id === x.buch) : undefined;
    return bu ? passt(bu) : nurEins;
  };
  const weitere = buchungsSumme(
    S.buchungen,
    a,
    b,
    id => S.books.some(x => x.id === id && !x.reOf && x.preis > 0),
    medium
  );
  const summe = buecher + aud + spo + ku + weitere.summe;
  return {
    buecher,
    nB: B.length,
    aud,
    nAud,
    spo,
    nSpo,
    ku,
    nKu,
    weitere,
    summe,
    fertig,
    proBuch: fertig ? Math.round(summe / fertig) : 0
  };
}
/** Kachel für die Statistik (leer, solange weder Preise noch Abo-Kosten eingetragen sind) */
export function ausgabenHTML(a: number, b: number, sm: 'hoer' | 'lese' | 'beide') {
  const z = ausgaben(a, b, sm);
  const knopf = `<button type="button" class="lnk" data-buchungen>${t('bu.knopf')}</button>`;
  if (!z.summe) return S.buchungen.some(x => !x.weg) ? `<div class="box ausg">${knopf}</div>` : '';
  const teile = [
    z.nB ? `${t('ag2.buecher')} ${euro(z.buecher)} (${z.nB})` : '',
    z.nAud ? `${t('ag2.abo')} ${euro(S.kosten.aud)} × ${z.nAud} = ${euro(z.aud)}` : '',
    z.nSpo ? `Spotify ${euro(S.kosten.spo)} × ${z.nSpo} = ${euro(z.spo)}` : '',
    z.nKu ? `Kindle Unlimited ${euro(S.kosten.ku || 0)} × ${z.nKu} = ${euro(z.ku)}` : '',
    ...BUCHUNGS_ARTEN.map(k =>
      z.weitere.jeArt[k].n
        ? `${t(('bu.art_' + k) as Schluessel)} ${euro(z.weitere.jeArt[k].c)} (${z.weitere.jeArt[k].n})`
        : ''
    )
  ].filter(Boolean);
  return `<div class="box ausg"><b>💶 ${t('ag2.titel', {x: euro(z.summe)})}</b><p class="meta">${esc(teile.join(' · '))}${z.proBuch ? ` · ${t('ag2.schnitt', {x: euro(z.proBuch)})}` : ''}</p>${knopf}</div>`;
}
