/* BuchZeit – Datenmodell (Etappe 1 der Objektorientierung).
   Ein Buch ist ein Objekt der Klasse Book. Die Felder sind dieselben wie bisher, das JSON für Speicher,
   Sicherung und Drive bleibt also gleich. Regeln, die vorher als einzelne Funktionen verstreut waren,
   sind Methoden. Die alten Funktionen (isWish, heardOf …) rufen diese Methoden auf und funktionieren
   auch für einfache Objekte (z. B. eine Kopie {...b} im Bearbeiten-Fenster). */
import {locale, t} from './sprache.js';
/** @returns */
export const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const str = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 500) : '');
export const int = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Math.round(+(v as number));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
/* Merkliste: Bücher ohne festen Monat liegen intern im Dezember 2199 */
export const WY = 2199,
  WM = 12;

/* ---------- Medium (Etappe 5): Hören oder Lesen ----------
   Jedes Medium weiß selbst, in welcher Einheit es zählt, wie es Mengen anzeigt und welches Tempo sinnvoll ist.
   Alle Bücher haben dieselben Felder: umfang (Länge) und stand (so weit gehört bzw. gelesen) –
   beim Hören in Minuten, beim Lesen in Seiten. Bis Format 3 hießen sie min und heard (wird beim Laden übernommen). */
export class Medium {
  id: string;
  name: string;
  icon: string;
  constructor(id: 'hoer' | 'lese', name: string, icon: string) {
    this.id = id;
    this.name = name;
    this.icon = icon;
  }
  /** Einheit, kurz („Min.“, „S.“) */
  get einheit() {
    return '';
  }
  /** Menge lesbar anzeigen @param x */
  menge(x: number) {
    return String(x);
  }
  /** geschätzte Zeit in Minuten für die Menge x
   * @param x @param _t Tempo (Hören: Geschwindigkeit, Lesen: Seiten pro Stunde) */
  minuten(x: number, _t?: {speed?: number; sph?: number}) {
    return x;
  }
  /** Tätigkeit („hören“, „lesen“) */
  get verb() {
    return '';
  }
  /** Länge eines Titels, wie sie in Listen steht @param x */
  laenge(x: number) {
    return this.menge(x);
  }
  /** sinnvolle Werte für „pro Tag“ (Einstellung Tempo) */
  get proTag() {
    return {min: 1, max: 1, step: 1, std: 1};
  }
}
export class Hoeren extends Medium {
  constructor() {
    super('hoer', 'Hören', '🎧');
  }
  get einheit() {
    return t('e.minP');
  }
  get verb() {
    return t('vb.hoeren');
  }
  /** Hörminuten bei der eingestellten Geschwindigkeit @param x @param t */
  minuten(x: number, t?: {speed?: number}) {
    const v = t && t.speed > 0 ? t.speed : 1;
    return Math.round((x || 0) / v);
  }
  /** Minuten → „45 Min.“ bzw. „12 Std.“ @param x */
  menge(x: number) {
    x = Math.max(0, Math.round(x || 0));
    if (x < 60) return x + ' ' + t('e.minP');
    return (x / 60).toLocaleString(locale(), {maximumFractionDigits: x < 600 ? 1 : 0}) + ' ' + t('e.std');
  }
  /** Länge als „12:30 Std.“ (wie bisher in Listen) @param x */
  laenge(x: number) {
    x = Math.round(x || 0);
    return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0') + ' ' + t('e.std');
  }
  get proTag() {
    return {min: 15, max: 300, step: 15, std: 90};
  }
}
export class Lesen extends Medium {
  constructor() {
    super('lese', 'Lesen', '📖');
  }
  get einheit() {
    return t('e.s');
  }
  get verb() {
    return t('vb.lesen');
  }
  /* übliches Lesetempo, solange keins gemessen oder eingestellt ist */
  get seitenProStunde() {
    return 40;
  }
  /** Lesezeit-Schätzung: Seiten ÷ Seiten pro Stunde @param x @param t */
  minuten(x: number, t?: {sph?: number}) {
    const s = t && t.sph > 0 ? t.sph : this.seitenProStunde;
    return Math.round(((x || 0) / s) * 60);
  }
  /** Seiten → „240 S.“ @param x */
  menge(x: number) {
    return Math.max(0, Math.round(x || 0)).toLocaleString(locale()) + ' ' + t('e.s');
  }
  get proTag() {
    return {min: 5, max: 300, step: 5, std: 30};
  }
}
export const MEDIEN = {hoer: new Hoeren(), lese: new Lesen()};

/* Quellen je Medium: Hören (Audible, Spotify, Andere) und Lesen (Kindle, Bücherei, gekauft, geliehen, Andere) */
export const QUELLEN_HOEREN = ['aud', 'spo', 'oth'];
export const QUELLEN_LESEN = ['kin', 'bib', 'kauf', 'leih', 'oth'];
export class Book {
  /** Stand */ status: 'open' | 'run' | 'pause' | 'done' | 'dnf';
  /** Quelle */ src: '' | 'aud' | 'spo' | 'oth' | 'kin' | 'bib' | 'kauf' | 'leih';
  /** Spotify-Art */ spoT: '' | 'album';
  /** Sprache */ lang: '' | 'en';
  /** Hören oder Lesen (alte Daten: Hören) */ medium: 'hoer' | 'lese';
  /** nur Lesen: E-Book */ fmt: '' | 'ebook' | undefined;
  /** nur Lesen: Stand in Prozent statt Seite anzeigen */ pct: boolean | undefined;
  /** nur Lesen: Übersetzer */ uebers: string | undefined;
  /** nur Lesen, Bücherei/geliehen: Rückgabe am (JJJJ-MM-TT) */ rueck: string | undefined;
  /** Erscheinungsdatum (z. B. Comic-Heft aus dem Import), nur wenn bekannt */ rel: string | undefined;
  /** ISBN bzw. UPC, nur wenn bekannt */ isbn: string | undefined;
  /** Preis in Cent (Etappe 18), nur wenn eingetragen */ preis: number | undefined;
  id: string;
  title: string;
  author: string;
  narrator: string;
  series: string;
  genre: string;
  pausedAt: string;
  thought: string;
  giftFrom: string;
  giftAt: string;
  thankAt: string;
  toldAt: string;
  note: string;
  done: string;
  upd: string;
  start: string;
  reOf: string;
  /** Länge: Minuten bzw. Seiten */ umfang: number;
  /** so weit gehört bzw. gelesen */ stand: number;
  pauseDays: number;
  giftOrd: number;
  rating: number;
  round: number;
  year: number;
  month: number;
  order: number;
  owned: boolean;
  pinned: boolean;
  gift: boolean;
  cid: string | undefined;
  ct: string | undefined;
  cof: string | undefined;
  rpl: string | undefined;
  ci: number | undefined;
  cn: number | undefined;
  /* prüft und vervollständigt alle Felder (vorher mk) */
  constructor(o?: Partial<Book> & Record<string, any>) {
    /* Felder (für die Typprüfung; die Werte setzt Object.assign unten) */

    /* nur bei Sammelbänden: cid ct ci cn, optional cof rpl */

    o = o || {};
    const t = new Date();
    Object.assign(this, {
      id: /^[A-Za-z0-9_\-]{1,60}$/.test(o.id || '') ? o.id : uid(),
      title: str(o.title),
      author: str(o.author),
      narrator: str(o.narrator),
      series: str(o.series),
      umfang: int(o.umfang ?? o.min, 0, 100000, 0) /* bis Format 3: min */,
      stand: int(o.stand ?? o.heard, 0, 100000, 0) /* bis Format 3: heard */,
      status: ['open', 'run', 'pause', 'done', 'dnf'].includes(o.status) ? o.status : 'open',
      genre: str(o.genre).slice(0, 60),
      src: (o.medium === 'lese' ? QUELLEN_LESEN : QUELLEN_HOEREN).includes(o.src) ? o.src : '',
      pausedAt: /^\d{4}-\d\d-\d\d$/.test(o.pausedAt || '') ? o.pausedAt : '',
      pauseDays: int(o.pauseDays, 0, 5000, 0),
      owned: !!o.owned,
      spoT: o.spoT === 'album' ? 'album' : '',
      pinned: !!o.pinned,
      thought: str(o.thought).slice(0, 2000),
      gift: !!o.gift && !o.owned /* auf der Wunschliste */,
      giftOrd: Number.isFinite(+o.giftOrd) && +o.giftOrd > 0 ? +o.giftOrd : 0 /* eigene Reihenfolge beim Teilen */,
      giftFrom: str(o.giftFrom).slice(0, 80),
      giftAt: /^\d{4}-\d\d-\d\d$/.test(o.giftAt || '') ? o.giftAt : '',
      thankAt: /^\d{4}-\d\d-\d\d$/.test(o.thankAt || '') ? o.thankAt : '' /* Danke gesagt am */,
      toldAt: /^\d{4}-\d\d-\d\d$/.test(o.toldAt || '') ? o.toldAt : '' /* dem Schenkenden erzählt am */,
      rating: int(o.rating, 0, 5, 0),
      note: str(o.note),
      done: /^\d{4}-\d\d-\d\d$/.test(o.done || '') ? o.done : '',
      upd: /^\d{4}-\d\d-\d\d$/.test(o.upd || '') ? o.upd : '',
      start: /^\d{4}-\d\d-\d\d$/.test(o.start || '') ? o.start : '',
      reOf: /^[A-Za-z0-9_\-]{1,60}$/.test(o.reOf || '') ? o.reOf : '',
      round: int(o.round, 1, 99, 1),
      lang: o.lang === 'en' || (o.lang === undefined && /englische ausgabe/i.test(o.note || '')) ? 'en' : '',
      medium: o.medium === 'lese' ? 'lese' : 'hoer',
      /* Felder fürs Lesen nur bei Büchern zum Lesen – Hörbücher bleiben im JSON wie bisher */
      ...(o.medium === 'lese'
        ? {
            fmt: o.fmt === 'ebook' ? 'ebook' : '',
            pct: o.fmt === 'ebook' && !!o.pct,
            uebers: str(o.uebers).slice(0, 120),
            rueck: (o.src === 'bib' || o.src === 'leih') && /^\d{4}-\d\d-\d\d$/.test(o.rueck || '') ? o.rueck : ''
          }
        : {}),
      ...(/^\d{4}-\d\d-\d\d$/.test(o.rel || '') ? {rel: o.rel} : {}),
      ...(/^[0-9X]{8,18}$/.test(String(o.isbn || '')) ? {isbn: String(o.isbn)} : {}),
      ...(Number.isInteger(+o.preis) && +o.preis > 0 && +o.preis < 10000000 ? {preis: +o.preis} : {}),
      year: int(o.year, 2000, 2200, t.getFullYear()),
      month: int(o.month, 1, 12, t.getMonth() + 1),
      order: Number.isFinite(+o.order) ? +o.order : 0,
      ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.cid || '')
        ? {
            cid: o.cid,
            ct: str(o.ct),
            ci: int(o.ci, 1, 99, 1),
            cn: int(o.cn, 1, 99, 1),
            ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.cof || '') ? {cof: o.cof} : {}),
            ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.rpl || '') ? {rpl: o.rpl} : {})
          }
        : {})
    });
  }
  /* einfaches Objekt (z. B. aus JSON) zur Klasse machen, ohne Felder zu ändern */
  static adopt<T>(o: T): T & Book {
    if (o && typeof o === 'object' && !(o instanceof Book)) Object.setPrototypeOf(o, Book.prototype);
    return o as T & Book;
  }
  /* liegt auf der Merkliste */
  isWish() {
    return this.year === WY && this.month === WM;
  }
  /* offen im Plan: noch nicht gehört, nicht abgebrochen, nicht auf der Merkliste */
  isOpen() {
    return (
      (this.status === 'open' || this.status === 'run' || this.status === 'pause') && !Book.prototype.isWish.call(this)
    );
  }
  /* offen im Plan oder auf der Merkliste (z. B. für Hörstand und Import) */
  isOpenW() {
    return Book.prototype.isOpen.call(this) || (Book.prototype.isWish.call(this) && this.status === 'open');
  }
  /* gehörte Minuten */
  /* ---------- neutral für Hören und Lesen (Minuten bzw. Seiten) ---------- */
  /** das Medium-Objekt (Hören oder Lesen) */
  med() {
    return MEDIEN[this.medium] || MEDIEN.hoer;
  }
  /** schon gehört bzw. gelesen (fertig: der ganze Umfang) */
  fortschritt() {
    return this.status === 'done' ? this.umfang : Math.min(this.stand, this.umfang);
  }
  /** noch offen (fertig oder abgebrochen: nichts) */
  rest() {
    return this.status === 'done' || this.status === 'dnf' ? 0 : Math.max(0, this.umfang - this.stand);
  }
  /** was im Plan zählt (abgebrochen: nur das Gehörte bzw. Gelesene) */
  planUmfang() {
    return this.status === 'dnf' ? Math.min(this.stand, this.umfang) : this.umfang;
  }
  einheit() {
    return Book.prototype.med.call(this).einheit;
  }
  /** Menge in der Einheit dieses Buchs anzeigen @param x */
  menge(x: number) {
    return Book.prototype.med.call(this).menge(x);
  }
  /** geschätzte Zeit in Minuten für den ganzen Titel bzw. den Rest
   * @param t @param nurRest */
  dauer(t?: {speed?: number; sph?: number}, nurRest?: boolean) {
    const B = Book.prototype;
    return B.med.call(this).minuten(nurRest ? B.rest.call(this) : this.umfang, t);
  }
  /** Länge dieses Titels für Listen („12:30 Std.“ bzw. „240 S.“) */
  laenge() {
    return Book.prototype.med.call(this).laenge(this.umfang);
  }
  /* geschenkt bekommen */
  isGot() {
    return !!(this.giftAt || this.giftFrom);
  }
  /* gehörtes Geschenk mit Namen, noch nicht erzählt */
  canTell() {
    return Book.prototype.isGot.call(this) && !!(this.giftFrom || '').trim() && this.status === 'done' && !this.toldAt;
  }
}

/* ---------- Wunschliste (Etappe 2) ----------
   Eine benannte Liste für eine Person oder Runde. Felder wie bisher im JSON:
   n Name · o eigene Reihenfolge · i eingehakte Bücher · x (alt, leer) · sh zuletzt verschickt · t letzte Änderung · del gelöscht.
   Fehlt i, ist es eine Liste im alten Format – glMig in wunsch.js ergänzt sie. */
const ids = (a: unknown): string[] =>
  Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length <= 60).slice(0, 2000) : [];
export class Wunschliste {
  /** Name */ n: string;
  /** eigene Reihenfolge */ o: string[];
  /** alt, leer */ x: string[];
  /** eingehakte Bücher (fehlt im alten Format) */ i: string[];
  /** zuletzt verschickt */ sh: string;
  /** letzte Änderung */ t: number;
  /** gelöscht */ del: boolean | undefined;
  constructor(v?: Partial<Wunschliste> & Record<string, any>) {
    v = v || {};
    Object.assign(this, {
      n: str(v.n).slice(0, 40) || 'Liste',
      o: ids(v.o),
      x: ids(v.x),
      ...(Array.isArray(v.i) ? {i: ids(v.i)} : {}),
      sh: /^\d{4}-\d\d-\d\d$/.test(v.sh || '') ? v.sh : '',
      t: +v.t || 0,
      ...(v.del ? {del: true} : {})
    });
  }
  /* neue, leere Liste (optional schon mit eingehakten Büchern) */
  static neu(n: string, inc: string[] = []) {
    return new Wunschliste({n, i: inc, t: Date.now()});
  }
  /* gelöschte Liste: bleibt als Eintrag, damit der Drive-Abgleich die Löschung kennt */
  static geloescht(n: string) {
    return new Wunschliste({n, i: [], t: Date.now(), del: true});
  }
  static adopt<T>(o: T): T & Wunschliste {
    if (o && typeof o === 'object' && !(o instanceof Wunschliste)) Object.setPrototypeOf(o, Wunschliste.prototype);
    return o as T & Wunschliste;
  }
  touch() {
    this.t = Date.now();
    return this;
  }
  has(id: string) {
    return Array.isArray(this.i) && this.i.includes(id);
  }
  add(...a: string[]) {
    this.i = [...new Set([...(this.i || []), ...a])];
    return this.touch();
  }
  remove(...a: string[]) {
    const d = new Set(a);
    this.i = (this.i || []).filter(x => !d.has(x));
    return this.touch();
  }
  /* Auswahl ganz ersetzen (z. B. aus der Tabelle) */
  setItems(a: Iterable<string>) {
    this.i = [...new Set<string>(a)];
    return this.touch();
  }
  setIn(id: string, on: boolean) {
    return on ? this.add(id) : this.remove(id);
  }
  /* eigene Reihenfolge; leer = automatisch ordnen */
  setOrder(a: string[]) {
    this.o = [...a];
    return this.touch();
  }
  rename(n: string) {
    this.n = str(n).slice(0, 40) || this.n;
    return this.touch();
  }
  markSent(day: string) {
    this.sh = day;
    return this.touch();
  }
  isSent() {
    return !!this.sh;
  }
}
/** @param b – für filter() (liegt auf der Merkliste) */
export const isWishB = (b: Book) => Book.prototype.isWish.call(b);
