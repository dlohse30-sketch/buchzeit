/* BuchZeit – statistik: reiner Rechen-Baustein für Auswertungen (Etappe 10).
   Bekommt eine Liste von Büchern und rechnet; kein Bildschirm, kein Speicher (Tests: tests/rechnen.test.mjs).
   Medium: Minuten (Hören) und Seiten (Lesen) werden nie zusammengezählt. Standard ist „hoer“ –
   so bleiben alle bisherigen Zahlen gleich; „lese“ wertet die Bücher zum Lesen aus. */

/** Monatsschlüssel aus Jahr und Monat (1–12) @param y @param m */
const monat = (y: number, m: number) => y * 12 + m - 1;
/** Tag als Zahl (Tage seit 1970) @param s JJJJ-MM-TT */
const tagNr = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};
/** gehört das Buch zum Medium m? @param b @param m */
export const istMedium = (b: any, m: string) => (b.medium === 'lese' ? 'lese' : 'hoer') === m;

/** Ein fertiges Buch gleichmäßig auf die Tage zwischen Beginn und Ende verteilen.
 * Ohne Beginn: 90 je Tag rückwärts (Minuten bzw. Seiten), höchstens 400 Tage.
 * @param b @param add */
export function spreadBook(b: any, add: (k: number, menge: number, tag: number) => void) {
  const end = tagNr(b.done);
  let st = b.start ? tagNr(b.start) + (b.pauseDays || 0) : end - Math.max(0, Math.ceil(b.umfang / 90) - 1);
  if (!(st <= end)) st = end;
  if (end - st > 400) st = end - 400;
  const n = end - st + 1,
    per = b.umfang / n;
  for (let d = st; d <= end; d++) {
    const x = new Date(d * 864e5);
    add(monat(x.getUTCFullYear(), x.getUTCMonth() + 1), per, d);
  }
}
/** Je Monat: Menge (min: Minuten bzw. Seiten), abgeschlossene Bücher n, davon Wiederholungen re
 * @param books @param m Medium */
export function doneByMonth(books: any[], m: string = 'hoer') {
  const o = {} as Record<number, {min: number; n: number; re?: number}>;
  const g = (k: number) => o[k] || (o[k] = {min: 0, n: 0});
  for (const b of books) {
    if (b.status !== 'done' || !b.done || !istMedium(b, m)) continue;
    const [y, mo] = b.done.split('-').map(Number),
      x = g(monat(y, mo));
    x.n++;
    if (b.reOf) x.re = (x.re || 0) + 1;
    spreadBook(b, (k, v) => {
      g(k).min += v;
    });
  }
  for (const k in o) o[k].min = Math.round(o[k].min);
  return o;
}
/** Rekorde: stärkster Monat (Menge, Bücher), stärkstes Quartal (Bücher), längstes Buch
 * @param books @param m */
export function records(books: any[], m: string = 'hoer') {
  const bm = doneByMonth(books, m),
    r = {
      month: null,
      monthN: null,
      quarter: null,
      longest: null
    } as {month: any; monthN: any; quarter: any; longest: any};
  for (const k in bm) {
    const x = bm[k];
    if (!r.month || x.min > r.month.min) r.month = {k: +k, min: x.min};
    if (!r.monthN || x.n > r.monthN.n) r.monthN = {k: +k, n: x.n};
  }
  const q = {} as Record<number, number>;
  for (const k in bm) {
    const qk = +k - (+k % 3);
    q[qk] = (q[qk] || 0) + bm[k].n;
  }
  for (const k in q) if (!r.quarter || q[k] > r.quarter.n) r.quarter = {k: +k, n: q[k]};
  for (const b of books)
    if (b.status === 'done' && istMedium(b, m) && (!r.longest || b.umfang > r.longest.umfang)) r.longest = b;
  return r;
}
/** Summe aller abgeschlossenen Bücher (Minuten bzw. Seiten) @param books @param m */
export const totalDone = (books: any[], m: string = 'hoer') =>
  books.reduce((s, b) => s + (b.status === 'done' && istMedium(b, m) ? b.umfang || 0 : 0), 0);
/** abgeschlossene Bücher je Medium und zusammen @param books */
export function buecherZahl(books: any[]) {
  const o = {hoer: 0, lese: 0, alle: 0};
  for (const b of books)
    if (b.status === 'done' && !b.reOf) {
      o[b.medium === 'lese' ? 'lese' : 'hoer']++;
      o.alle++;
    }
  return o;
}
/** Lesetempo aus dem Lesetagebuch (Etappe 14a): Seiten pro Tag in den letzten `monate` Monaten bis heute.
 * Gezählt wird ab dem ersten Eintrag im Zeitraum (wer gerade erst anfängt, wird nicht verdünnt).
 * Unter `minTage` Tagen Spanne gilt das Tempo als noch nicht gemessen.
 * @returns d Seiten pro Tag, gemessen ja/nein, tage Spanne */
export function leseTempoAus(log: Record<string, number>, heute: string, monate = 6, minTage = 14) {
  const h = tagNr(heute),
    von = h - Math.round(monate * 30.44) + 1;
  let summe = 0,
    erster = Infinity;
  for (const k in log) {
    const t = tagNr(k);
    if (t < von || t > h) continue;
    summe += log[k] || 0;
    if (log[k] > 0) erster = Math.min(erster, t);
  }
  const tage = erster === Infinity ? 0 : h - erster + 1;
  return {d: tage ? summe / tage : 0, gemessen: tage >= minTage && summe > 0, tage};
}
/** Lesetage-Serie: Tage in Folge mit Einträgen; aktuell zählt auch, wenn heute noch nichts eingetragen ist (bis gestern) */
export function serieAus(log: Record<string, number>, heute: string) {
  const tage = Object.keys(log)
    .filter(k => log[k] > 0)
    .map(tagNr)
    .sort((x, y) => x - y);
  let beste = 0,
    lauf = 0,
    vor = -2;
  for (const t of tage) {
    lauf = t === vor + 1 ? lauf + 1 : 1;
    beste = Math.max(beste, lauf);
    vor = t;
  }
  const h = tagNr(heute),
    hat = new Set(tage);
  let aktuell = 0;
  for (let t = hat.has(h) ? h : h - 1; hat.has(t); t--) aktuell++;
  return {aktuell, beste};
}

/** Fachklasse Statistik (Etappe 22): bündelt die Rechen-Bausteine oben für eine Bücherliste.
 * Die Oberfläche fragt nur noch hier nach und zeichnet; gerechnet wird nicht in den Ansichten. */
/** was die Statistik von einem Buch braucht */
export type StBuch = {status?: string; done?: string; umfang?: number; medium?: string; reOf?: string};
export class Statistik<B extends StBuch = StBuch> {
  books: B[];
  /** @param books alle Bücher (wird nicht verändert) */
  constructor(books: B[]) {
    this.books = books;
  }
  /** Je Monat Menge und Bücher @param m Medium */
  monate(m: string = 'hoer') {
    return doneByMonth(this.books, m);
  }
  /** Rekorde @param m Medium */
  rekorde(m: string = 'hoer') {
    return records(this.books, m);
  }
  /** Summe aller abgeschlossenen Bücher (Minuten bzw. Seiten) @param m Medium */
  summe(m: string = 'hoer') {
    return totalDone(this.books, m);
  }
  /** abgeschlossene Bücher je Medium und zusammen */
  buecher() {
    return buecherZahl(this.books);
  }
  /** im Jahr y abgeschlossene Bücher (ohne Wiederholungen), optional nur Medium m */
  fertigImJahr(y: number, m?: string) {
    return this.books.filter(
      b => b.status === 'done' && !b.reOf && !!b.done && +b.done.slice(0, 4) === y && (!m || istMedium(b, m))
    );
  }
  /** im Monat (JJJJ-MM) abgeschlossene Bücher, neueste zuerst */
  fertigImMonat(ym: string) {
    return this.books
      .filter(b => b.status === 'done' && !!b.done && b.done.slice(0, 7) === ym)
      .sort((a, b) => ((a.done || '') < (b.done || '') ? 1 : -1));
  }
  /** Jahresziel (Etappe 22): ist (fertige Bücher ohne Wiederholungen), soll (bis heute anteilig), diff (+ vor / − hinter dem Plan)
   * @param y Jahr @param n Ziel in Büchern @param heute JJJJ-MM-TT */
  jahresziel(y: number, n: number, heute: string) {
    const ist = this.fertigImJahr(y).length,
      hy = +heute.slice(0, 4),
      tagNrJ = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)),
      anteil =
        hy > y
          ? 1
          : hy < y
            ? 0
            : (tagNrJ(heute) - Date.UTC(y, 0, 1) + 864e5) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)),
      soll = Math.floor(n * anteil);
    return {ist, n, soll, diff: ist - soll, geschafft: ist >= n, p: n ? Math.min(1, ist / n) : 0};
  }
  /* ---------- „Beides“ (Etappe 23, .35): Hören und Lesen als gemeinsame BuchZeit ----------
     Seiten werden nie zu Minuten addiert, sondern über das Lesetempo (Seiten pro Stunde) in Lesezeit umgerechnet. */
  /** Standard, solange kein Lesetempo gemessen ist */
  static SPH_STANDARD = 30;
  /** gemessenes Lesetempo aus den Lese-Timer-Sitzungen (Seiten pro Stunde) – null unter 60 Minuten Messung
   * @param sitz Sitzungen {s: Seiten, m: Minuten} */
  static seitenProStd(sitz: {s: number; m: number}[]) {
    const m = sitz.reduce((x, y) => x + (y.m || 0), 0),
      sz = sitz.reduce((x, y) => x + (y.s || 0), 0);
    return m >= 60 && sz > 0 ? (sz / m) * 60 : null;
  }
  /** Lesezeit in Minuten @param seiten @param sph Seiten pro Stunde */
  static lesezeit(seiten: number, sph: number) {
    return sph > 0 ? (seiten / sph) * 60 : 0;
  }
  /** Kacheln „Beides“: Bücher je Medium, Hörzeit, gelesene Seiten, Lesezeit, BuchZeit, Ø Bewertung
   * @param stand Menge (Minuten bzw. Seiten), die von einem Buch geschafft ist @param sph Seiten pro Stunde */
  beides(stand: (b: B) => number, sph: number) {
    const fertig = this.books.filter(b => b.status === 'done' && !b.reOf),
      hoer = this.books.filter(b => istMedium(b, 'hoer')),
      lese = this.books.filter(b => istMedium(b, 'lese')),
      hoerMin = hoer.reduce((x, b) => x + stand(b), 0),
      seiten = lese.reduce((x, b) => x + stand(b), 0),
      leseMin = Statistik.lesezeit(seiten, sph),
      bew = fertig.filter(b => (b as StBuch & {rating?: number}).rating),
      r = bew.reduce((x, b) => x + ((b as StBuch & {rating?: number}).rating || 0), 0);
    return {
      fertig: fertig.length,
      fertigH: fertig.filter(b => istMedium(b, 'hoer')).length,
      fertigL: fertig.filter(b => istMedium(b, 'lese')).length,
      alle: this.books.length,
      hoerMin,
      seiten,
      leseMin,
      buchMin: hoerMin + leseMin,
      bewertung: bew.length ? r / bew.length : 0,
      nBew: bew.length
    };
  }
  /** Je Monat (Schlüssel y*12+m-1) Hörzeit und Lesezeit in Minuten, aus fertigen Büchern verteilt
   * @param sph Seiten pro Stunde */
  monateBeides(sph: number) {
    const h = doneByMonth(this.books, 'hoer'),
      l = doneByMonth(this.books, 'lese'),
      o = {} as Record<number, {h: number; l: number; nH: number; nL: number}>;
    for (const k in h) o[+k] = {h: h[k].min, l: 0, nH: h[k].n, nL: 0};
    for (const k in l) {
      const x = o[+k] || (o[+k] = {h: 0, l: 0, nH: 0, nL: 0});
      x.l = Math.round(Statistik.lesezeit(l[k].min, sph));
      x.nL = l[k].n;
    }
    return o;
  }
  /** Buchkalender: je Tag (Tagesnummer) Hörminuten, gelesene Seiten und gemeinsame Minuten
   * @param hoer Hörminuten je Tagesnummer @param leseLog Seiten je Datum @param sph */
  static tageBeides(hoer: Record<string, number>, leseLog: Record<string, number>, sph: number) {
    const o = {} as Record<number, {h: number; s: number; sum: number}>;
    for (const k in hoer) if (hoer[k] > 0) o[+k] = {h: hoer[k], s: 0, sum: hoer[k]};
    for (const k in leseLog) {
      if (!(leseLog[k] > 0)) continue;
      const d = tagNr(k),
        x = o[d] || (o[d] = {h: 0, s: 0, sum: 0});
      x.s += leseLog[k];
      x.sum = x.h + Statistik.lesezeit(x.s, sph);
    }
    return o;
  }
  /** Bücher je Schlüssel zählen (z. B. Genre), meiste zuerst @param key */
  zaehlen(key: (b: B) => string) {
    const o = new Map<string, number>();
    for (const b of this.books) {
      const k = key(b);
      o.set(k, (o.get(k) || 0) + 1);
    }
    return [...o.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  /** .37: Start-Ansicht der Statistik – gemerkte Wahl, sonst „Beides“ bei Hören und Lesen, sonst das vorhandene Medium
   * @param gemerkt zuletzt am Schalter gewählt ('' = nie) */
  startMedium(gemerkt = ''): 'hoer' | 'lese' | 'beide' {
    const h = this.books.some(b => istMedium(b, 'hoer')),
      l = this.books.some(b => istMedium(b, 'lese'));
    if (!l) return 'hoer';
    if (!h) return 'lese';
    return gemerkt === 'hoer' || gemerkt === 'lese' || gemerkt === 'beide' ? gemerkt : 'beide';
  }
  /** Lesetempo aus dem Lesetagebuch */
  static leseTempo(log: Record<string, number>, heute: string, monate = 6, minTage = 14) {
    return leseTempoAus(log, heute, monate, minTage);
  }
  /** Lesetage-Serie */
  static serie(log: Record<string, number>, heute: string) {
    return serieAus(log, heute);
  }
  /** Hörkalender-Tage aus einem Datenexport: nur Tage im Bereich [von, bis] und nur, wenn größer als bisher
   * @param tage neue Werte je Tag @param log bisheriger Hörkalender */
  static neueTage(tage: Record<string, number>, log: Record<string, number>, von: string, bis: string) {
    return Object.entries(tage).filter(([k, v]) => k >= von && k <= bis && v > (log[k] || 0));
  }
}
