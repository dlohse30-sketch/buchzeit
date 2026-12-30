/* BuchZeit – reihe (OOP-Etappe 5): die Reihe als Aggregat. Alles, was eine Reihe ausmacht – Bände in Bandfolge,
   nächster offener Band, Lücken, Stand (laufend/geplant/pausiert/abgeschlossen), nächster Band zum Anlegen –
   wird hier aus ihren Büchern berechnet. Die Ansicht „Reihen“ und die Pull-List fragen nur noch hier nach.
   Kein Bildschirmtext; was „offen“, „Merkliste“ usw. heißt, kommt über die Regeln von außen. */
import {ReihenAnfrage} from './naechsterband.js';

/** was eine Reihe von einem Buch braucht */
export interface ReihenBuch {
  id: string;
  series?: string;
  status: string;
  order: number;
  done?: string;
  owned?: boolean;
  author?: string;
  medium?: string;
  reOf?: string;
  title?: string;
  isbn?: string;
  lang?: string;
}
/** Regeln der App (Reihen-Schlüssel, Bandnummer, Monat, offen, Merkliste, Rest, Reihenfolge-Hinweis, Reihen-Stand) */
export interface ReihenRegeln<B> {
  schluessel: (b: B) => string;
  band: (b: B) => number;
  monat: (b: B) => number;
  offen: (b: B) => boolean;
  merk: (b: B) => boolean;
  rest: (b: B) => number;
  /** steht der Band vor einem früheren? (Hinweis „Reihenfolge“) */ falscheFolge: (b: B) => boolean;
  /** Stand der Reihe: '' aktiv, 'pause', 'end' */ stand: (k: string) => string;
}

export class Reihe<B extends ReihenBuch> {
  readonly k: string;
  /** Bände in Bandfolge (dann Monat, dann Reihenfolge im Monat) */ readonly baende: readonly B[];
  private r: ReihenRegeln<B>;
  constructor(k: string, baende: B[], r: ReihenRegeln<B>) {
    this.k = k;
    this.r = r;
    this.baende = Object.freeze(baende.slice().sort((a, b) => this.folge(a, b)));
  }
  private folge(a: B, b: B) {
    return (this.r.band(a) || 0) - (this.r.band(b) || 0) || this.r.monat(a) - this.r.monat(b) || a.order - b.order;
  }
  /** alle Reihen mit mindestens zwei Büchern (Wiederholungen zählen nicht) @param books @param r */
  static alle<B extends ReihenBuch>(books: readonly B[], r: ReihenRegeln<B>) {
    const g: Record<string, B[]> = {};
    for (const b of books) {
      if (b.reOf || !b.series || !b.series.trim()) continue;
      (g[r.schluessel(b)] ||= []).push(b);
    }
    return Object.keys(g)
      .filter(k => g[k].length >= 2)
      .map(k => new Reihe(k, g[k], r));
  }
  get stand() {
    return this.r.stand(this.k);
  }
  get fertig() {
    return this.baende.filter(b => b.status === 'done');
  }
  get offen() {
    return this.baende.filter(b => this.r.offen(b));
  }
  get merk() {
    return this.baende.filter(b => this.r.merk(b));
  }
  get laufend() {
    return this.baende.filter(b => (b.status === 'run' || b.status === 'pause') && !this.r.merk(b));
  }
  /** geplante, noch nicht begonnene Bände (für „pausieren/beenden: was damit?“) */
  get geplant() {
    return this.baende.filter(b => b.status === 'open' && !this.r.merk(b));
  }
  /** fehlende Bandnummern zwischen dem ersten und letzten (nur bei aktiver Reihe) */
  get luecken() {
    if (this.stand) return [];
    const nums = this.baende.map(this.r.band).filter(n => n >= 1),
      ints = new Set(nums.map(Math.floor)),
      gaps: number[] = [];
    if (nums.length >= 2) for (let i = Math.min(...ints); i <= Math.max(...ints); i++) if (!ints.has(i)) gaps.push(i);
    return gaps;
  }
  /** als Nächstes: laufend, sonst der erste offene, sonst der erste auf der Merkliste (aktive Reihe) */
  get naechster(): B | null {
    if (this.stand) return null;
    return (
      this.laufend[0] ||
      this.offen[0] ||
      this.merk.slice().sort((a, b) => (this.r.band(a) || 0) - (this.r.band(b) || 0) || a.order - b.order)[0] ||
      null
    );
  }
  /** offene Bände mit Hinweis „Reihenfolge“ (aktive Reihe) */
  get falscheFolge() {
    return this.stand ? 0 : this.offen.filter(this.r.falscheFolge).length;
  }
  /** Tag des zuletzt fertigen Bands ('' = keiner) */
  get zuletztFertig() {
    return (
      this.baende
        .map(b => b.done || '')
        .filter(Boolean)
        .sort()
        .pop() || ''
    );
  }
  /** 0 laufend · 1 geplant · 2 pausiert · 3 abgeschlossen (alles gehört oder beendet) */
  get gruppe() {
    const st = this.stand;
    if (st === 'end' || (this.offen.length === 0 && this.merk.length === 0)) return 3;
    if (st === 'pause') return 2;
    return this.fertig.length > 0 || this.laufend.length ? 0 : 1;
  }
  /** offene Menge (Minuten bzw. Seiten) */
  get rest() {
    return this.offen.reduce((s, b) => s + this.r.rest(b), 0);
  }
  /** höchste Bandnummer (0 = keine) */
  get hoechsterBand() {
    return Math.max(0, ...this.baende.map(b => Math.floor(this.r.band(b) || 0)));
  }
  /** Katalog-Anfrage für den nächsten Band (30.12.): Nummer, Autor/Medium vom letzten Band, Sprache und
   * vorhandene Bände (ISBN, Titel) zum Ausschließen */
  anfrage() {
    const v = this.naechsterBand();
    return new ReihenAnfrage(
      this.k,
      this.hoechsterBand + 1,
      v.author || '',
      v.medium || '',
      ReihenAnfrage.spracheAus(this.baende),
      this.baende.map(b => b.isbn || '').filter(Boolean),
      this.baende.map(b => b.title || '').filter(Boolean)
    );
  }
  /** Vorlage für den nächsten Band: Nummer nach dem höchsten, Autor und Medium vom letzten */
  naechsterBand() {
    const n = this.hoechsterBand,
      letzter = this.baende.slice().sort((a, b) => (this.r.band(b) || 0) - (this.r.band(a) || 0))[0];
    return {
      series: `${this.k} ${n + 1}`,
      author: letzter ? letzter.author : '',
      medium: letzter ? letzter.medium : 'hoer'
    };
  }
}
