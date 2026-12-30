/* BuchZeit – praesenter (OOP-Etappe 6): schlanke View-Models zwischen Fachklassen und Ansicht.
   Die Fachklasse Statistik rechnet; der Presenter macht daraus anzeigefertige Kacheln (Wert, Text) und sagt bei
   jedem Wert, ob er gemessen oder geschätzt ist – die Ansicht zeichnet nur noch. Texte kommen aus der Sprachdatei.
   „Beides“: Hörzeit ist immer gemessen; Lesezeit ist geschätzt (Standard-Lesetempo), bis der Lese-Timer ein
   eigenes Tempo gemessen hat. */
import {locale, t, tn} from './sprache.js';
import {MN, MS, S, dimK, esc, facK, fdate, hm, hrs, kOf, serKey, today, ymi} from './grundlagen.js';
import {sterne} from './modell.js';
import {paceDay} from './tempo.js';
import {serStats} from './erfolge.js';
import {ymStr} from './statistikansicht.js';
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

/** Daten einer Karte zum Teilen (Bild): Kacheln mit Herkunft, Balken, Liste, Fußzeile */
export interface KartenModell {
  file: string;
  title: string;
  sub: string;
  kpis: Kachel[];
  badge?: string;
  bars?: [string, number][];
  barsTitle?: string;
  list?: string[];
  listTitle?: string;
  foot: string;
}
/** View-Model für die Bilder zum Teilen (Monat, Jahr; andere Karten über modell()) */
export class KartenPresenter {
  /** einheitliches Modell: alte Kachel-Paare [Wert, Text] zählen als gemessen; sind Werte geschätzt,
   * erklärt die Fußzeile „ca.“ @param o */
  static modell(o: Record<string, any>): KartenModell {
    const kpis: Kachel[] = (o.kpis || []).map((k: any) =>
      Array.isArray(k) ? {wert: String(k[0]), text: String(k[1]), herkunft: 'gemessen'} : k
    );
    const geschaetzt = kpis.some(k => k.herkunft === 'geschaetzt');
    return {...o, kpis, foot: (o.foot || '') + (geschaetzt ? ` · ${t('au.caHinweis')}` : '')} as KartenModell;
  }
  /** Monatskarte @param k Monatsschlüssel */
  monat(k: number): KartenModell {
    const bm = new Statistik(S.books).monate(),
      v = bm[k] || {min: 0, n: 0},
      pdy = paceDay(),
      d = pdy.d,
      exp = d * dimK(k) * facK(k),
      /* geschätzt: Tempo „gemessen“ gewählt, aber noch zu wenig gemessen */
      tempoHer: Herkunft = pdy.art === 'meas' && !pdy.measured ? 'geschaetzt' : 'gemessen',
      rec = new Statistik(S.books).rekorde();
    const plan = S.books.filter(b => kOf(b) === k),
      pd = plan.filter(b => b.status === 'done').length;
    const list = S.books
      .filter(b => b.status === 'done' && b.done && ymi(+b.done.slice(0, 4), +b.done.slice(5, 7)) === k)
      .sort((a, b) => a.done.localeCompare(b.done))
      .map(b => b.title + (b.rating ? ' ' + sterne(b.rating) : ''));
    return {
      file: `buchzeit-${ymStr(k)}.png`,
      title: `${MN[k % 12]} ${Math.floor(k / 12)}`,
      sub: t('au.monat'),
      kpis: [
        {wert: String(v.n), text: tn('au.fertig', v.n), herkunft: 'gemessen'},
        {wert: hrs(v.min), text: t('stn.done'), herkunft: 'gemessen'},
        {
          wert: `${caVor(tempoHer)}${exp ? Math.round((v.min / exp) * 100) : 0} %`,
          text: t('au.vomTempo'),
          herkunft: tempoHer
        },
        {wert: `${pd} / ${plan.length}`, text: t('au.planGeschafft'), herkunft: 'gemessen'}
      ],
      badge: rec.month && rec.month.k === k && v.min > 0 ? t('au.bester') : '',
      list,
      foot: `${t('dk.fuss')} · ${fdate(today())}`
    };
  }
  /** Jahreskarte @param y Jahr */
  jahr(y: number): KartenModell {
    const a = ymi(y, 1),
      bm = new Statistik(S.books).monate(),
      yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + ''));
    let min = 0;
    const bars: any[] = [];
    for (let i = 0; i < 12; i++) {
      const v = (bm[a + i] || {min: 0}).min;
      min += v;
      bars.push([MS[i].slice(0, 1), v]);
    }
    const ser = Object.entries(serStats())
      .filter(
        ([s, v]) =>
          v.total > 1 &&
          v.done === v.total &&
          S.books.some(b => serKey(b) === s && b.status === 'done' && b.done.startsWith(y + ''))
      )
      .map(([s]) => s);
    const best: number = bars.reduce((m, b, i) => (b[1] > bars[m][1] ? i : m), 0),
      au: Record<string, any> = {};
    for (const b of yb) au[b.author] = (au[b.author] || 0) + b.umfang;
    const ta = Object.entries(au).sort((p, q) => q[1] - p[1])[0];
    return {
      file: `buchzeit-${y}.png`,
      title: t('au.jahr', {y}),
      sub: ta ? t('au.meist', {x: ta[0]}) : t('au.rueckblick'),
      kpis: [
        {wert: String(yb.length), text: tn('au.fertig', yb.length), herkunft: 'gemessen'},
        {wert: hrs(min), text: t('stn.done'), herkunft: 'gemessen'},
        {wert: bars[best][1] ? MN[best] : '–', text: t('au.besterM'), herkunft: 'gemessen'},
        {wert: String(ser.length), text: tn('au.reihe', ser.length), herkunft: 'gemessen'}
      ],
      bars,
      barsTitle: t('au.stdMonat'),
      list: ser.length
        ? ser
        : yb
            .slice()
            .sort((p, q) => (q.rating || 0) - (p.rating || 0))
            .map(b => b.title),
      listTitle: ser.length ? t('au.reihenAb') : t('au.gehoert'),
      foot: `${t('dk.fuss')} · ${fdate(today())}`
    };
  }
}
export const KARTEN = new KartenPresenter();
