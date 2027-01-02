/* BuchZeit – filterkontext: verbindet die Filter-Bausteine mit den Büchern der App (Etappe 52).
   FilterbareAnsicht: gemeinsame Form aller Ansichten und Dialoge mit Filter. erstelleAuswahlKontext: für Dialoge mit
   Mehrfachauswahl – ein BuchFilter, eine FilterLeiste, eine Auswahl, zusammen weitergereicht. */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {EINDRUECKE} from './modell.js';
import type {Book} from './modell.js';
import {S, genreGleich, genreName, isWish, issues, qHit, serKey, srcName} from './grundlagen.js';
import {covStand} from './cover.js';
import {BuchFilter} from './buchfilter.js';
import type {FilterAuswahl, FilterFeld} from './buchfilter.js';
import {FehlendeAngaben} from './fehlendeangaben.js';
import {FilterLeiste, FilterSteuerung} from './filterleiste.js';
import {Auswahl} from './auswahl.js';

export interface FilterbareAnsicht {
  readonly filter: BuchFilter<Book>;
  readonly leiste: FilterLeiste<Book>;
}
/** Namen der Wunschlisten, auf denen ein Wunsch steht */
const wunschlistenVon = (b: Book) =>
  Object.values(S.gl)
    .filter(l => !l.del && l.has(b.id))
    .map(l => l.n);
export const FEHLT = new FehlendeAngaben(id => covStand(id));
export const neuerFilter = (auswahl: FilterAuswahl = {}) =>
  new BuchFilter<Book>(
    {
      merkliste: b => isWish(b),
      reihe: b => serKey(b),
      genre: g => genreGleich(g),
      suche: (b, q) => qHit(b, q),
      fehlt: b => FEHLT.fuer(b),
      pruefen: b => issues(b).lvl > 0,
      wunschlisten: b => wunschlistenVon(b)
    },
    auswahl
  );
/** Beschriftung von Werten, die übersetzt werden */
const wert = (f: FilterFeld, w: string) =>
  f === 'quelle'
    ? srcName(w) || w
    : f === 'ei' && EINDRUECKE.includes(w)
      ? t(('ei.' + w) as Schluessel)
      : f === 'genre'
        ? genreName(w)
        : w;

export type FilterKontextWahl = {
  id: string;
  felder: readonly FilterFeld[];
  mitStatus?: boolean;
  buecher: () => readonly Book[];
  beiAenderung: () => void;
  auswahl?: FilterAuswahl;
  qId?: string;
  /** eigene Wertelisten, siehe LeistenTexte */ werte?: (f: FilterFeld) => string[] | undefined;
};
/** ein Filter mit seiner Leiste – je Ansicht oder Dialog genau einmal */
export function erstelleFilterKontext(o: FilterKontextWahl): FilterbareAnsicht {
  const filter = neuerFilter(o.auswahl);
  return {
    filter,
    leiste: new FilterLeiste(
      o.id,
      new FilterSteuerung(filter, o.felder, !!o.mitStatus, o.buecher, o.beiAenderung, {wert, werte: o.werte}),
      o.qId
    )
  };
}
/** wie erstelleFilterKontext, dazu die Mehrfachauswahl @param o.vor vorab gewählte Bücher */
export function erstelleAuswahlKontext(
  o: FilterKontextWahl & {vor?: Iterable<string>}
): FilterbareAnsicht & {auswahl: Auswahl} {
  return {...erstelleFilterKontext(o), auswahl: new Auswahl(o.vor)};
}
