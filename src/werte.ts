/* BuchZeit – werte (OOP-Etappe 1): kleine, unveränderliche Werte mit ihren Regeln (Value Objects).
   Isbn, Fortschritt, MonatKey/Zeitraum und GeldBetrag prüfen sich selbst; ungültige Eingaben werden an den
   Rändern (Formular, Import, Laden/Drive) abgefangen. Kein Bildschirmtext – Beschriftungen macht die Oberfläche.
   Gespeichert wird weiter dasselbe wie vorher (ISBN als Text, Preis in Cent, Monat als Jahr + Monat). */

const PRUEF13 = (d12: string) => {
  let s = 0;
  for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1);
  return String((10 - (s % 10)) % 10);
};

/** ISBN-10, ISBN-13 oder UPC-12 (Comic-Hefte) mit gültiger Prüfziffer */
export class Isbn {
  /** nur Ziffern (bei ISBN-10 ggf. X am Ende) */ readonly text: string;
  readonly art: 'isbn10' | 'isbn13' | 'upc';
  private constructor(text: string, art: Isbn['art']) {
    this.text = text;
    this.art = art;
    Object.freeze(this);
  }
  /** Leerzeichen und Bindestriche weg, großes X @param s */
  static normal(s: unknown) {
    return String(s ?? '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
  }
  /** gültige Isbn oder null @param s mit oder ohne Bindestriche */
  static aus(s: unknown): Isbn | null {
    const x = Isbn.normal(s);
    if (/^\d{13}$/.test(x)) return PRUEF13(x) === x[12] ? new Isbn(x, 'isbn13') : null;
    if (/^\d{9}[\dX]$/.test(x)) {
      let sum = 0;
      for (let i = 0; i < 10; i++) sum += (x[i] === 'X' ? 10 : +x[i]) * (10 - i);
      return sum % 11 === 0 ? new Isbn(x, 'isbn10') : null;
    }
    if (/^\d{12}$/.test(x)) {
      let sum = 0;
      for (let i = 0; i < 11; i++) sum += +x[i] * (i % 2 ? 1 : 3);
      return (10 - (sum % 10)) % 10 === +x[11] ? new Isbn(x, 'upc') : null;
    }
    return null;
  }
  /** ist s eine gültige ISBN-10 oder ISBN-13? (UPC zählt hier nicht) @param s */
  static gueltig(s: unknown) {
    const i = Isbn.aus(s);
    return !!i && i.art !== 'upc';
  }
  /** als ISBN-13 (ISBN-10 wird umgerechnet; UPC: null) */
  get isbn13() {
    if (this.art === 'isbn13') return this.text;
    if (this.art === 'upc') return null;
    const d = '978' + this.text.slice(0, 9);
    return d + PRUEF13(d);
  }
  /** gleiche Ausgabe? (ISBN-10 und ISBN-13 derselben Nummer sind gleich) @param o */
  gleich(o: Isbn | null) {
    return !!o && (this.isbn13 || this.text) === (o.isbn13 || o.text);
  }
}

/** Code eines Comic-Hefts (League of Comic Geeks): eigene Regel statt ISBN-Prüfung.
 * upc = UPC-A (12 Ziffern, Prüfziffer) · upc-zusatz = UPC-A mit 2- oder 5-stelligem Heft-Zusatz (Prüfziffer
 * der ersten 12) · isbn = ISBN-10/13 · sonstig = andere 8–18 Ziffern (wie bisher übernommen, nur ungeprüft) */
export class HeftCode {
  readonly text: string;
  readonly art: 'upc' | 'upc-zusatz' | 'isbn' | 'sonstig';
  private constructor(text: string, art: HeftCode['art']) {
    this.text = text;
    this.art = art;
    Object.freeze(this);
  }
  /** Code oder null (keine 8–18 Ziffern) @param s */
  static aus(s: unknown): HeftCode | null {
    const x = Isbn.normal(s);
    if (!/^\d{8,18}$/.test(x)) return null;
    if (Isbn.gueltig(x)) return new HeftCode(x, 'isbn');
    const u = Isbn.aus(x.slice(0, 12));
    if (u && u.art === 'upc') {
      if (x.length === 12) return new HeftCode(x, 'upc');
      if (x.length === 14 || x.length === 17) return new HeftCode(x, 'upc-zusatz');
    }
    return new HeftCode(x, 'sonstig');
  }
  /** mit Prüfziffer bestätigt? */
  get geprueft() {
    return this.art !== 'sonstig';
  }
  /** der 12-stellige UPC ohne Zusatz ('' bei ISBN/sonstig) */
  get upc() {
    return this.art === 'upc' || this.art === 'upc-zusatz' ? this.text.slice(0, 12) : '';
  }
}

/** ganze Zahl in [min, max]; keine Zahl → fallback */
const ganz = (v: unknown, min: number, max: number, fallback = 0) => {
  const x = Math.round(+(v as number));
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
};

/** Fortschritt eines Buchs: Länge und Stand in Minuten (Hören) bzw. Seiten (Lesen) */
export class Fortschritt {
  readonly umfang: number;
  readonly stand: number;
  /** Stand wird auf 0 … Länge begrenzt; bei unbekannter Länge (0) bleibt er stehen @param umfang @param stand */
  constructor(umfang: unknown, stand: unknown) {
    this.umfang = ganz(umfang, 0, 100000);
    const s = ganz(stand, 0, 100000);
    this.stand = this.umfang > 0 ? Math.min(s, this.umfang) : s;
    Object.freeze(this);
  }
  get rest() {
    return Math.max(0, this.umfang - this.stand);
  }
  /** ganze Prozent (0 bei unbekannter Länge) */
  get prozent() {
    return this.umfang ? Math.round((this.stand / this.umfang) * 100) : 0;
  }
  get fertig() {
    return this.umfang > 0 && this.stand >= this.umfang;
  }
  /** neuer Stand aus Prozent @param p */
  mitProzent(p: unknown) {
    return new Fortschritt(this.umfang, (ganz(p, 0, 100) / 100) * this.umfang);
  }
  /** neuer Stand aus der Restzeit/-menge @param r */
  mitRest(r: unknown) {
    return new Fortschritt(this.umfang, this.umfang - ganz(r, 0, this.umfang || 100000));
  }
  /** neuer Stand @param s */
  mitStand(s: unknown) {
    return new Fortschritt(this.umfang, s);
  }
}

/** Monat als Schlüssel: Jahr · 12 + Monat − 1 (so rechnet die App seit jeher) */
export class MonatKey {
  readonly k: number;
  private constructor(k: number) {
    this.k = k;
    Object.freeze(this);
  }
  /** @param y Jahr @param m Monat 1–12 */
  static aus(y: number, m: number) {
    return new MonatKey(y * 12 + m - 1);
  }
  /** aus dem Schlüssel @param k */
  static von(k: number) {
    return new MonatKey(Math.round(k));
  }
  /** aus „JJJJ-MM“ (Monatsfeld); null, wenn ungültig @param s */
  static ausText(s: unknown) {
    const m = /^(\d{4})-(\d\d)$/.exec(String(s ?? ''));
    if (!m || +m[2] < 1 || +m[2] > 12) return null;
    return MonatKey.aus(+m[1], +m[2]);
  }
  get jahr() {
    return Math.floor(this.k / 12);
  }
  /** Monat 1–12 */
  get monat() {
    return (this.k % 12) + 1;
  }
  /** „JJJJ-MM“ */
  get text() {
    return `${this.jahr}-${String(this.monat).padStart(2, '0')}`;
  }
  /** n Monate weiter (negativ: zurück) @param n */
  plus(n: number) {
    return new MonatKey(this.k + n);
  }
}

/** Zeitraum von … bis (Monatsschlüssel, beide eingeschlossen); vertauschte Grenzen werden gedreht */
export class Zeitraum {
  readonly von: number;
  readonly bis: number;
  constructor(von: number, bis: number) {
    this.von = Math.min(von, bis);
    this.bis = Math.max(von, bis);
    Object.freeze(this);
  }
  /** Monat k im Zeitraum? @param k */
  enthaelt(k: number) {
    return k >= this.von && k <= this.bis;
  }
  /** Anzahl Monate */
  get laenge() {
    return this.bis - this.von + 1;
  }
  /** gleich langer Zeitraum direkt davor (für „mit vorherigem vergleichen“) */
  get davor() {
    return new Zeitraum(this.von - this.laenge, this.von - 1);
  }
}

/** Geldbetrag in Cent (ganze Zahl), nie negativ; Obergrenze 99.999,99 */
export class GeldBetrag {
  readonly cent: number;
  constructor(cent: unknown) {
    this.cent = ganz(cent, 0, 9999999);
    Object.freeze(this);
  }
  /** „12,99“, „12.99 €“, „€ 9“, „1.299,00“ → Betrag; leer oder ungültig: 0 @param v */
  static ausText(v: unknown) {
    const s = String(v ?? '')
      .replace(/[€\s]|EUR/gi, '')
      .replace(/\.(?=\d{3}(\D|$))/g, '')
      .replace(',', '.');
    const x = parseFloat(s);
    return new GeldBetrag(Number.isFinite(x) && x > 0 && x < 100000 ? Math.round(x * 100) : 0);
  }
  get leer() {
    return this.cent === 0;
  }
  plus(o: GeldBetrag) {
    return new GeldBetrag(this.cent + o.cent);
  }
  /** für ein Eingabefeld: „12,99“ (leer bei 0) */
  get feld() {
    return this.cent > 0 ? (this.cent / 100).toFixed(2).replace('.', ',') : '';
  }
  /** in Euro als Zahl (für die Anzeige mit Gebietsschema) */
  get euro() {
    return Math.round(this.cent) / 100;
  }
}
