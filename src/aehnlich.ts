/* BuchZeit – aehnlich (Etappe 61): „Habe ich das schon?“ über Sprachen hinweg und Reihen von selbst erkennen.
   Feste Regeln, ohne KI und ohne Netz; kein DOM, keine Texte. Die App warnt nur – entschieden wird vom Menschen.
   titel: gleicher Titel ohne Artikel und Füllwörter („Der Hobbit“ / „The Hobbit“) beim selben Autor
   band: derselbe Autor, dieselbe Reihe (auch „Chroniken von Narnia“ / „Chronicles of Narnia“) und dieselbe Bandnummer */

export interface AehnlichBuch {
  id?: string;
  title?: string;
  author?: string;
  series?: string;
  reOf?: string;
}
export interface AehnlichRegeln<B> {
  /** Reihenname ohne Nummer */ reihe(b: B): string;
  /** Bandnummer (NaN = keine) */ band(b: B): number;
  nachname(autor?: string): string;
}
export interface Aehnlich<B> {
  buch: B;
  art: 'titel' | 'band';
}
/** Artikel und Füllwörter (deutsch, englisch) sowie Wörter, die nur „Reihe“ bedeuten */
const FUELL = new Set(
  (
    'der die das den dem des ein eine einer eines einem einen und von vom zu zum zur im in am an auf ' +
    'the a of and to on at reihe series serie saga trilogie trilogy zyklus cycle band bd teil buch book volume vol'
  ).split(' ')
);
/** gleichbedeutende Wörter in Reihennamen */
const GLEICH: Record<string, string> = {chroniken: 'chronik', chronicles: 'chronik', chronicle: 'chronik'};
/** bedeutungstragende Wörter eines Titels oder Reihennamens */
export function kernWoerter(s?: string): string[] {
  return String(s || '')
    .toLowerCase()
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/[’'`]s\b/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9а-я]+/)
    .filter(w => w && !FUELL.has(w))
    .map(w => GLEICH[w] || w);
}
const gleich = (a: string[], b: string[]) => a.length > 0 && a.length === b.length && a.every((w, i) => w === b[i]);
/** dieselbe Reihe: gleiche Kernwörter oder ein gemeinsames seltenes Wort (Eigenname, mindestens 5 Buchstaben) */
export function gleicheReihe(a: string, b: string): boolean {
  const x = kernWoerter(a),
    y = kernWoerter(b);
  return gleich(x, y) || x.some(w => w.length >= 5 && w !== 'chronik' && y.includes(w));
}
export class AehnlichPruefer<B extends AehnlichBuch> {
  constructor(private r: AehnlichRegeln<B>) {}
  /** ähnliches Buch im Bestand, sonst null @param c neues Buch @param bestand @param ohne diese ID nicht */
  finde(c: B, bestand: readonly B[], ohne = ''): Aehnlich<B> | null {
    const la = this.r.nachname(c.author);
    /* ohne Autor wäre jeder Vergleich geraten */
    if (!la) return null;
    const k = kernWoerter(c.title),
      n = this.r.band(c),
      re = this.r.reihe(c);
    for (const x of bestand) {
      if (x.reOf || (ohne && x.id === ohne) || this.r.nachname(x.author) !== la) continue;
      if (gleich(k, kernWoerter(x.title)) && !this.andererBand(n, x)) return {buch: x, art: 'titel'};
      if (re && n >= 0 && this.r.band(x) === n && gleicheReihe(re, this.r.reihe(x))) return {buch: x, art: 'band'};
    }
    return null;
  }
  /** beide haben eine Bandnummer, aber verschiedene („Saga“ 1 und „Saga“ 2) */
  private andererBand(n: number, x: B) {
    const m = this.r.band(x);
    return n >= 0 && m >= 0 && n !== m;
  }
  /** Reihe aus dem Titel erkennen: der Titel nennt eine vorhandene Reihe samt Nummer
   * („Die Sturmlicht-Chroniken 4“, „… – Scythe, Band 2“) @returns Reihenfeld, z. B. „Scythe 2“, sonst '' */
  reiheAus(titel: string, autor: string, bestand: readonly B[], nummer: (titel: string, reihe: string) => number) {
    const la = this.r.nachname(autor),
      t = ' ' + kernWoerter(titel).join(' ') + ' ';
    let best = '';
    for (const x of bestand) {
      const re = x.series ? this.r.reihe(x) : '';
      if (!re || (la && this.r.nachname(x.author) !== la)) continue;
      const w = kernWoerter(re);
      if (!w.length || w.join('').length < 4 || !t.includes(' ' + w.join(' ') + ' ')) continue;
      if (re.length > best.length) best = re;
    }
    if (!best) return '';
    const n = nummer(titel, best);
    return n >= 0 ? `${best} ${n}` : '';
  }
}
