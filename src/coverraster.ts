/* BuchZeit – coverraster (Etappe 63): Cover in Spalten und Reihen, wahlweise mit Titel und Autor darunter.
   CoverRaster rechnet nur (ohne Bild, ohne DOM) – CoverKachel zeichnet ein Cover mit Beschriftung auf eine Karte. */
import type {Karte} from './karte.js';

export interface RasterMasse {
  breite: number;
  /** Mindesthöhe des Bilds */ hoehe: number;
  /** Seitenrand, Beginn der Cover und Platz darunter (Fußzeile) */ seite: number;
  oben: number;
  unten: number;
}
export const COLLAGE_MASSE: RasterMasse = {breite: 1080, hoehe: 1350, seite: 72, oben: 320, unten: 130};
export class CoverRaster {
  static readonly LUECKE = 24;
  /** höchstens so viele Cover im Bild */ static readonly MAX = 16;
  readonly spalten: number;
  /** Breite einer Spalte */ readonly spalte: number;
  /** Kantenlänge eines Covers */ readonly cover: number;
  /** Höhe der Beschriftung (0 = keine) und Schriftgröße */ readonly text: number;
  readonly schrift: number;
  /** Autor nur, wenn die Spalte breit genug ist */ readonly mitAutor: boolean;
  /** Gesamthöhe des Bilds: wächst mit Beschriftung, damit die Cover nicht zu klein werden */ readonly hoehe: number;
  constructor(
    anzahl: number,
    readonly mitText: boolean,
    private m: RasterMasse = COLLAGE_MASSE
  ) {
    const n = Math.min(CoverRaster.MAX, Math.max(1, anzahl)),
      L = CoverRaster.LUECKE;
    this.spalten = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    this.mitAutor = mitText && this.spalten < 4;
    this.schrift = this.spalten < 4 ? 27 : 23;
    this.text = !mitText ? 0 : this.mitAutor ? 112 : 66;
    this.spalte = Math.floor((m.breite - 2 * m.seite - L * (this.spalten - 1)) / this.spalten);
    const reihen = Math.ceil(n / this.spalten),
      /* „und n weitere“ braucht eine Zeile */
      rand = m.oben + m.unten + (anzahl > CoverRaster.MAX ? 50 : 0),
      passt = Math.floor((m.hoehe - rand - L * (reihen - 1)) / reihen - this.text);
    this.cover = Math.min(this.spalte, mitText ? Math.max(passt, Math.floor(this.spalte * 0.76)) : passt);
    this.hoehe = Math.max(m.hoehe, rand + reihen * this.schritt - L);
    this.ende = m.oben + reihen * this.schritt;
  }
  /** Ende der letzten Reihe samt Lücke */ readonly ende: number;
  /** von einer Reihe zur nächsten */
  get schritt() {
    return this.cover + this.text + CoverRaster.LUECKE;
  }
  /** linke obere Ecke des Covers i */
  platz(i: number) {
    const s = (this.mitText ? this.spalte : this.cover) + CoverRaster.LUECKE;
    return {x: this.m.seite + (i % this.spalten) * s, y: this.m.oben + Math.floor(i / this.spalten) * this.schritt};
  }
}
export class CoverKachel {
  constructor(
    private K: Karte,
    private r: CoverRaster
  ) {}
  /** ein Buch zeichnen: Cover (ohne Bild eine Fläche mit dem Titel), darunter auf Wunsch Titel und Autor */
  zeichne(i: number, b: {title: string; author?: string}, bild: HTMLImageElement | null) {
    const {x, y} = this.r.platz(i);
    if (bild) this.K.cover(bild, x, y, this.r.cover);
    else this.ohneBild(b.title, x, y);
    if (this.r.mitText) this.beschriftung(b, x, y + this.r.cover);
  }
  private ohneBild(titel: string, x0: number, y0: number) {
    const {K} = this,
      {x} = K,
      g = this.r.cover;
    x.fillStyle = 'rgba(255,255,255,.12)';
    x.beginPath();
    x.roundRect(x0, y0, g, g, 24);
    x.fill();
    x.fillStyle = '#fff';
    K.schrift(Math.max(22, Math.round(g / 9)), 800);
    K.zeilen(titel, g - 32, 4).forEach((l, j) => x.fillText(l, x0 + 16, y0 + 16 + (j + 1) * Math.round(g / 7.5)));
  }
  private beschriftung(b: {title: string; author?: string}, x0: number, y0: number) {
    const {K, r} = this,
      {x} = K,
      zh = r.schrift + 5;
    x.fillStyle = '#fff';
    K.schrift(r.schrift, 700);
    const Z = K.zeilen(b.title, r.spalte, 2);
    Z.forEach((l, j) => x.fillText(l, x0, y0 + r.schrift + 8 + j * zh));
    if (!r.mitAutor || !b.author) return;
    x.fillStyle = 'rgba(255,255,255,.7)';
    K.schrift(r.schrift - 4, 600);
    x.fillText(K.fit(b.author, r.spalte), x0, y0 + r.schrift + 8 + Z.length * zh);
  }
}
