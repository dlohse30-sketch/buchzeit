/* BuchZeit – praesenter (OOP-Etappe 6): schlanke View-Models zwischen Fachklassen und Ansicht.
   Die Fachklasse Statistik rechnet; der Presenter macht daraus anzeigefertige Kacheln (Wert, Text) und sagt bei
   jedem Wert, ob er gemessen oder geschätzt ist – die Ansicht zeichnet nur noch. Texte kommen aus der Sprachdatei.
   „Beides“: Hörzeit ist immer gemessen; Lesezeit ist geschätzt (Standard-Lesetempo), bis der Lese-Timer ein
   eigenes Tempo gemessen hat. */
import {locale, t} from './sprache.js';
import {S, esc, hm} from './grundlagen.js';
import {Statistik} from './statistik.js';
import type {Buchartig} from './typen.js';

/** Herkunft eines Werts */
export type Herkunft = 'gemessen' | 'geschaetzt';
/** eine Kachel der Statistik */
export interface Kachel {
  wert: string;
  text: string;
  /** enthält der Wert geschätzte Anteile? */ herkunft: Herkunft;
}
/** Lesetempo: gemessen (Lese-Timer) oder geschätzt (Standard) */
export function lesetempo() {
  const g = Statistik.seitenProStd(S.leseSitz || []);
  return {sph: g || Statistik.SPH_STANDARD, herkunft: (g ? 'gemessen' : 'geschaetzt') as Herkunft, ca: !g};
}
const std = (min: number) => Math.round(min / 60).toLocaleString(locale());
/** „ca. “ vor geschätzten Werten */
export const caVor = (h: Herkunft) => (h === 'geschaetzt' ? t('bd.ca') + ' ' : '');

/** View-Model „Beides“ (Überblick, Verlauf) */
export class BeidesPresenter {
  readonly tempo: ReturnType<typeof lesetempo>;
  constructor(tempo = lesetempo()) {
    this.tempo = tempo;
  }
  /** Kacheln des Überblicks @param BA Bücher im Zeitraum @param stand geschaffte Menge je Buch
   * @param fmtZ fertig nach Format @param einfach nur Grundkacheln */
  kacheln(
    BA: Buchartig[],
    stand: (b: Buchartig) => number,
    fmtZ: {druck: number; ebook: number; hoer: number},
    einfach = false
  ) {
    const h = this.tempo.herkunft,
      z = new Statistik(BA).beides(stand, this.tempo.sph);
    const K: Kachel[] = [
      {wert: `${z.fertig} / ${z.alle}`, text: t('bd.fertig2', {h: z.fertigH, l: z.fertigL}), herkunft: 'gemessen'},
      {
        wert: `${caVor(h)}${std(z.buchMin)} ${t('e.std')}`,
        text: t('bd.buchzeit', {h: std(z.hoerMin) + ' ' + t('e.std'), l: caVor(h) + std(z.leseMin) + ' ' + t('e.std')}),
        herkunft: z.leseMin > 0 ? h : 'gemessen'
      }
    ];
    if (!einfach)
      K.push({wert: `${z.seiten.toLocaleString(locale())} ${t('e.s')}`, text: t('bd.seiten'), herkunft: 'gemessen'});
    K.push({
      wert: z.bewertung ? z.bewertung.toLocaleString(locale(), {maximumFractionDigits: 1}) + ' ★' : '–',
      text: `${t('kp.bewertung')}${z.nBew ? ` ${t('kp.aus', {n: z.nBew})}` : ''}`,
      herkunft: 'gemessen'
    });
    if (!einfach)
      K.push({wert: `${fmtZ.druck} · ${fmtZ.ebook} · ${fmtZ.hoer}`, text: t('bd.format'), herkunft: 'gemessen'});
    return K;
  }
  /** Hinweis unter dem Überblick: woher die Lesezeit kommt */
  get fussnote() {
    return this.tempo.herkunft === 'geschaetzt'
      ? t('bd.tempoCa', {n: Statistik.SPH_STANDARD})
      : t('bd.tempoGem', {n: Math.round(this.tempo.sph)});
  }
  /** Legende „Lesen“ im Verlauf: bei geschätzter Lesezeit gekennzeichnet */
  get lesenLegende() {
    return this.tempo.herkunft === 'geschaetzt' ? `${t('h.lesen')} (${t('bd.geschaetzt')})` : t('h.lesen');
  }
  /** Beschriftung einer Säule (Vorlesehilfe) @param h Hörminuten @param l Leseminuten */
  saeule(h: number, l: number) {
    return t('bd.saeule', {h: hm(h), l: caVor(this.tempo.herkunft) + hm(l)});
  }
}
/** Kacheln zeichnen; geschätzte Werte tragen data-herkunft für Gestaltung und Tests @param K */
export function kachelnHTML(K: Kachel[]) {
  return `<div class="kp">${K.map(k => `<div data-herkunft="${k.herkunft}"><b>${esc(k.wert)}</b><span>${esc(k.text)}</span></div>`).join('')}</div>`;
}
