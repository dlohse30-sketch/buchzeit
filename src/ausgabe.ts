/* BuchZeit – ausgabe (OOP-Etappe 5): die Ausgabe eines Buchs als eigener Teil (Komposition statt Feld-Wildwuchs).
   Hörbuch, E-Book (mit Plattform) oder gedruckt (mit Einband und Besonderheiten), dazu ISBN. Die Regel „welche
   Angabe passt zu welchem Format“ steht nur hier. Gespeichert wird weiter flach im Buch (isbn, plat, einb, bes),
   damit alte Sicherungen und Drive-Stände unverändert passen. Kein Bildschirmtext. */
import {BESONDERHEITEN, EINBAENDE, PLATTFORMEN} from './modell.js';
import {Isbn} from './werte.js';

/** die Felder, die zur Ausgabe gehören */
export interface AusgabeFelder {
  medium?: string;
  fmt?: string;
  isbn?: string;
  plat?: string;
  einb?: string;
  bes?: string[];
}
export class Ausgabe {
  readonly art: 'hoerbuch' | 'ebook' | 'print';
  /** ISBN bzw. UPC wie gespeichert (gesäubert) */ readonly isbn: string;
  readonly plattform: string;
  readonly einband: string;
  readonly besonderheiten: readonly string[];
  private constructor(f: AusgabeFelder) {
    this.art = f.medium !== 'lese' ? 'hoerbuch' : f.fmt === 'ebook' ? 'ebook' : 'print';
    this.isbn = Isbn.normal(f.isbn || '');
    /* Plattform nur bei E-Books, Einband und Besonderheiten nur gedruckt – nur bekannte Werte */
    this.plattform = this.art === 'ebook' && PLATTFORMEN.includes(f.plat || '') ? (f.plat as string) : '';
    this.einband = this.art === 'print' && EINBAENDE.includes(f.einb || '') ? (f.einb as string) : '';
    this.besonderheiten = Object.freeze(
      this.art === 'print' && Array.isArray(f.bes) ? BESONDERHEITEN.filter(k => (f.bes as string[]).includes(k)) : []
    );
    Object.freeze(this);
  }
  /** Ausgabe aus den Feldern eines Buchs oder Entwurfs @param f */
  static von(f: AusgabeFelder) {
    return new Ausgabe(f);
  }
  /** ist die ISBN eine gültige ISBN-10/13? */
  get isbnGueltig() {
    return Isbn.gueltig(this.isbn);
  }
  /** passende Felder zurück in den Entwurf schreiben (unpassende werden entfernt) @param d */
  anwenden(d: AusgabeFelder) {
    for (const k of ['plat', 'einb', 'bes'] as const) delete d[k];
    if (this.plattform) d.plat = this.plattform;
    if (this.einband) d.einb = this.einband;
    if (this.besonderheiten.length) d.bes = [...this.besonderheiten];
    return d;
  }
}
