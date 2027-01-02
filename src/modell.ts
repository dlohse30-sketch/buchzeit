/* BuchZeit – Datenmodell (Etappe 1 der Objektorientierung).
   Ein Buch ist ein Objekt der Klasse Book. Die Felder sind dieselben wie bisher, das JSON für Speicher,
   Sicherung und Drive bleibt also gleich. Regeln, die vorher als einzelne Funktionen verstreut waren,
   sind Methoden. Die alten Funktionen (isWish, heardOf …) rufen diese Methoden auf und funktionieren
   auch für einfache Objekte (z. B. eine Kopie {...b} im Bearbeiten-Fenster). */
import {felderAus} from './fortschrittsfelder.js';
import {locale, t, tn} from './sprache.js';
import {Fortschritt, GeldBetrag, Isbn} from './werte.js';
import {Ausgabe} from './ausgabe.js';
import {eindrAus} from './eindruecke.js';
/** @returns */
export const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const str = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 500) : '');
export const int = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Math.round(+(v as number));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
/** Eindrücke zum Antippen (Etappe 22); Anzeige über t('ei.<schlüssel>') */
export const EINDRUECKE = [
  'spannend',
  'beruehrend',
  'lustig',
  'lehrreich',
  'ueberraschend',
  'duester',
  'gemuetlich',
  'langatmig'
];
/** Leitfragen fürs Nachdenken nach dem Buch: je Buch immer dieselbe (Schlüssel lf.1 … lf.5) @param id Buch-ID */
export const leitfrage = (id: string) => {
  let h = 0;
  for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ('lf.' + ((h % 5) + 1)) as 'lf.1';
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
/* Etappe 22 (.34): „Kindle“ ist eine Plattform, kein Bezug – alte Daten mit src 'kin' werden zu E-Book + Plattform Kindle + Gekauft */
export const QUELLEN_LESEN = ['kauf', 'ku', 'abo', 'bib', 'leih', 'oth'];
/** E-Book-Plattformen (Anzeige t('pf.<k>')) */ export const PLATTFORMEN = ['kin', 'tol', 'apl', 'gpl', 'kob', 'oth'];
/** Einband gedruckter Bücher (t('eb.<k>')) */ export const EINBAENDE = ['tb', 'sc', 'hc'];
/** Besonderheiten gedruckter Ausgaben (t('bs.<k>')) */ export const BESONDERHEITEN = [
  'farb',
  'samm',
  'schu',
  'sign',
  'erst',
  'illu'
];
/** Eigene Tags säubern: getrimmt, höchstens 30 Zeichen, ohne Doppelte (Groß/klein egal), höchstens 20 */
export function tagsAus(v: unknown): string[] {
  const o: string[] = [],
    seen = new Set<string>();
  if (Array.isArray(v))
    for (const x of v) {
      const s = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, 30) : '';
      if (s && !seen.has(s.toLowerCase()) && o.length < 20) {
        seen.add(s.toLowerCase());
        o.push(s);
      }
    }
  return o;
}
/** Lieblingszitate säubern: Text (≤ 600), Stelle (≤ 20), Datum; höchstens 100 */
export type Zitat = {t: string; s?: string; d: string};
export function zitateAus(v: unknown): Zitat[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(z => z && typeof z.t === 'string' && z.t.trim())
    .slice(0, 100)
    .map(z => ({
      t: z.t.trim().slice(0, 600),
      ...(typeof z.s === 'string' && z.s.trim() ? {s: z.s.trim().slice(0, 20)} : {}),
      d: /^\d{4}-\d\d-\d\d$/.test(z.d || '') ? z.d : ''
    }));
}
/** gültige ISBN-10 oder ISBN-13 (Prüfziffer)? @param s mit oder ohne Bindestriche (OOP 1: rechnet Isbn) */
export const isbnOk = (s: string) => Isbn.gueltig(s);
export class Book {
  /** OOP 5: die Ausgabe (Hörbuch / E-Book mit Plattform / gedruckt mit Einband …) als eigener Teil */
  get ausgabe() {
    return Ausgabe.von(this);
  }
  /** Stand */ status: 'open' | 'run' | 'pause' | 'done' | 'dnf';
  /** Quelle */ src: '' | 'aud' | 'spo' | 'oth' | 'bib' | 'kauf' | 'leih' | 'ku' | 'abo';
  /** eigene Tags/Regale (Etappe 22) */ tags?: string[];
  /** Lieblingszitate (Etappe 22) */ zitate?: Zitat[];
  /** E-Book-Plattform */ plat?: string;
  /** Einband */ einb?: string;
  /** Besonderheiten der Ausgabe */ bes?: string[];
  /** Spotify-Art */ spoT: '' | 'album';
  /** Sprache */ lang: '' | 'en';
  /** Hören oder Lesen (alte Daten: Hören) */ medium: 'hoer' | 'lese';
  /** nur Lesen: E-Book */ fmt: '' | 'ebook' | undefined;
  /** nur Lesen: Stand in Prozent statt Seite anzeigen */ pct: boolean | undefined;
  /** nur Lesen: Übersetzer */ uebers: string | undefined;
  /** nur Lesen, Bücherei/geliehen: Rückgabe am (JJJJ-MM-TT) */ rueck: string | undefined;
  /** Erscheinungsdatum (z. B. Comic-Heft aus dem Import), nur wenn bekannt */ rel: string | undefined;
  /* Etappe 55: freiwillig, nur wenn ausgefüllt (fortschrittsfelder.ts) */
  trackFreitext?: string;
  trackPosition?: number;
  tracksGesamt?: number;
  zuletztAktualisiert?: number;
  merkhilfe?: string;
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
  /** Eindrücke (Etappe 22): Schlüssel aus EINDRUECKE, nur wenn gesetzt */ eindr?: string[];
  giftFrom: string;
  giftAt: string;
  thankAt: string;
  toldAt: string;
  note: string;
  done: string;
  /** .37: Fertig-Datum vor dem Zurücksetzen – kommt beim erneuten Abhaken zurück */ doneVor?: string;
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
    const altKin = String(o.src) === 'kin'; /* bis .33: Quelle „Kindle“ */
    const t = new Date();
    Object.assign(this, {
      id: /^[A-Za-z0-9_\-]{1,60}$/.test(o.id || '') ? o.id : uid(),
      title: str(o.title),
      author: str(o.author),
      narrator: str(o.narrator),
      series: str(o.series),
      umfang: int(o.umfang ?? o.min, 0, 100000, 0) /* bis Format 3: min */,
      /* bis Format 3: heard; OOP 1: über Fortschritt höchstens die Länge (bei bekannter Länge) */
      stand: new Fortschritt(int(o.umfang ?? o.min, 0, 100000, 0), int(o.stand ?? o.heard, 0, 100000, 0)).stand,
      status: ['open', 'run', 'pause', 'done', 'dnf'].includes(o.status) ? o.status : 'open',
      genre: str(o.genre).slice(0, 60),
      src:
        o.medium === 'lese' && altKin
          ? 'kauf'
          : (o.medium === 'lese' ? QUELLEN_LESEN : QUELLEN_HOEREN).includes(o.src)
            ? o.src
            : '',
      pausedAt: /^\d{4}-\d\d-\d\d$/.test(o.pausedAt || '') ? o.pausedAt : '',
      pauseDays: int(o.pauseDays, 0, 5000, 0),
      owned: !!o.owned,
      spoT: o.spoT === 'album' ? 'album' : '',
      pinned: !!o.pinned,
      thought: str(o.thought).slice(0, 2000),
      /* hardcover-ideen 2b: feste Schlüssel und freie Eindrücke (eindruecke.ts) */
      ...(eindrAus(o.eindr, EINDRUECKE).length ? {eindr: eindrAus(o.eindr, EINDRUECKE)} : {}),
      gift: !!o.gift && !o.owned /* auf der Wunschliste */,
      giftOrd: Number.isFinite(+o.giftOrd) && +o.giftOrd > 0 ? +o.giftOrd : 0 /* eigene Reihenfolge beim Teilen */,
      giftFrom: str(o.giftFrom).slice(0, 80),
      giftAt: /^\d{4}-\d\d-\d\d$/.test(o.giftAt || '') ? o.giftAt : '',
      thankAt: /^\d{4}-\d\d-\d\d$/.test(o.thankAt || '') ? o.thankAt : '' /* Danke gesagt am */,
      toldAt: /^\d{4}-\d\d-\d\d$/.test(o.toldAt || '') ? o.toldAt : '' /* dem Schenkenden erzählt am */,
      rating: Math.round(Math.min(5, Math.max(0, +o.rating || 0)) * 2) / 2 /* Etappe 22: halbe Sterne */,
      note: str(o.note),
      done: /^\d{4}-\d\d-\d\d$/.test(o.done || '') ? o.done : '',
      ...(o.status !== 'done' && /^\d{4}-\d\d-\d\d$/.test(o.doneVor || '') ? {doneVor: o.doneVor} : {}),
      upd: /^\d{4}-\d\d-\d\d$/.test(o.upd || '') ? o.upd : '',
      start: /^\d{4}-\d\d-\d\d$/.test(o.start || '') ? o.start : '',
      reOf: /^[A-Za-z0-9_\-]{1,60}$/.test(o.reOf || '') ? o.reOf : '',
      round: int(o.round, 1, 99, 1),
      lang: o.lang === 'en' || (o.lang === undefined && /englische ausgabe/i.test(o.note || '')) ? 'en' : '',
      medium: o.medium === 'lese' ? 'lese' : 'hoer',
      /* Felder fürs Lesen nur bei Büchern zum Lesen – Hörbücher bleiben im JSON wie bisher */
      ...(o.medium === 'lese'
        ? {
            fmt: o.fmt === 'ebook' || altKin ? 'ebook' : '',
            pct: o.fmt === 'ebook' && !!o.pct,
            uebers: str(o.uebers).slice(0, 120),
            rueck: (o.src === 'bib' || o.src === 'leih') && /^\d{4}-\d\d-\d\d$/.test(o.rueck || '') ? o.rueck : '',
            /* Ausgabe (Etappe 22): Plattform nur bei E-Books, Einband und Besonderheiten nur gedruckt */
            ...(o.fmt === 'ebook' || altKin
              ? PLATTFORMEN.includes(o.plat)
                ? {plat: o.plat}
                : altKin
                  ? {plat: 'kin'}
                  : {}
              : {
                  ...(EINBAENDE.includes(o.einb) ? {einb: o.einb} : {}),
                  ...(Array.isArray(o.bes) && o.bes.some((k: string) => BESONDERHEITEN.includes(k))
                    ? {bes: BESONDERHEITEN.filter(k => o.bes.includes(k))}
                    : {})
                })
          }
        : {}),
      ...(tagsAus(o.tags).length ? {tags: tagsAus(o.tags)} : {}),
      ...(zitateAus(o.zitate).length ? {zitate: zitateAus(o.zitate)} : {}),
      ...(/^\d{4}-\d\d-\d\d$/.test(o.rel || '') ? {rel: o.rel} : {}),
      /* OOP 1: beim Laden nur säubern (Leerzeichen/Bindestriche), nichts Gespeichertes verwerfen */
      ...(/^[0-9X]{8,18}$/.test(Isbn.normal(o.isbn)) ? {isbn: Isbn.normal(o.isbn)} : {}),
      ...(Number.isInteger(+o.preis) && new GeldBetrag(o.preis).cent === +o.preis && +o.preis > 0
        ? {preis: +o.preis}
        : {}),
      ...felderAus(o),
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
  /** Als fertig abhaken. Ein schon fertiges Buch behält sein Fertig-Datum (erneutes Abhaken,
   * z. B. durch einen weiteren Screenshot, überschreibt es nicht). @param tag JJJJ-MM-TT */
  fertigAm(tag: string) {
    if (!(this.status === 'done' && this.done)) this.done = this.doneVor || tag;
    delete this.doneVor;
    this.status = 'done';
    this.stand = this.umfang;
  }
  /** .37: Regel für den Hörkalender beim Speichern einer Änderung. Ein Buch, das an einem früheren Tag fertig wurde
   * und zurückgesetzt wird, nimmt dem Kalender keine Hörzeit weg (gehört ist gehört) und merkt sich sein Fertig-Datum;
   * beim erneuten Abhaken bekommt es das Datum zurück und zählt nicht doppelt. Nur ein heute abgehaktes Buch nimmt
   * beim Zurücksetzen seine Minuten von heute wieder mit.
   * @param vorher das Buch vor der Änderung @param nachher danach (wird ggf. angepasst) @param heute JJJJ-MM-TT
   * @returns true, wenn die Änderung der Hörmenge NICHT in den Kalender soll */
  static kalenderUnveraendert(vorher: Partial<Book>, nachher: Partial<Book>, heute: string, dh: number) {
    if (vorher.status === 'done' && vorher.done && nachher.status !== 'done') {
      nachher.doneVor = vorher.done;
      return dh < 0 && vorher.done < heute;
    }
    if (nachher.status === 'done' && vorher.status !== 'done' && vorher.doneVor) {
      nachher.done = vorher.doneVor;
      delete nachher.doneVor;
      return dh > 0;
    }
    return false;
  }
}

/** Sterne als Text, auch halbe (Etappe 22): 3.5 → „★★★½“ @param r Bewertung 0–5 in halben Schritten */
export const sterne = (r: number) => (r > 0 ? '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '') : '');
/** Datum kurz: im Jahr von heute ohne Jahr (29.12.), sonst mit Jahr @param s JJJJ-MM-TT @param heute JJJJ-MM-TT */
export function kurzDatum(s: string, heute: string) {
  const [y, m, d] = s.split('-').map(Number),
    x = new Date(y, m - 1, d);
  return s.slice(0, 4) === heute.slice(0, 4)
    ? x.toLocaleDateString(locale(), {day: 'numeric', month: 'numeric'})
    : x.toLocaleDateString(locale());
}

/* ---------- Geschenke (Etappe 22): einheitliche Texte für „Bekommen“ und „Erzählen“ ----------
   Beide Ansichten zeichnen denselben Gruppenkopf und dieselbe Buchkarte; die Texte entstehen nur hier. */
type GBuch = {
  title?: string;
  author?: string;
  status?: string;
  stand?: number;
  medium?: string;
  done?: string;
  rating?: number;
  giftAt?: string;
  thankAt?: string;
  toldAt?: string;
  umfang?: number;
};
export const Geschenke = {
  /** Stand eines Geschenks: „✓ gehört 29.12. · ★★★★“ bzw. „noch nicht begonnen“ */
  stand(b: GBuch, heute: string) {
    if (b.status === 'done')
      return [
        `✓ ${t(b.medium === 'lese' ? 'stn.doneL' : 'stn.done')}${b.done ? ' ' + kurzDatum(b.done, heute) : ''}`,
        sterne(b.rating || 0)
      ]
        .filter(Boolean)
        .join(' · ');
    if (b.status === 'dnf') return t('stn.dnf');
    if ((b.stand || 0) > 0 || b.status === 'run' || b.status === 'pause') return t('stn.run');
    return t('got.nichtBegonnen');
  },
  /** Buchkarte: zweite Zeile (Autor · Stand) und dritte Zeile (geschenkt · bedankt · erzählt) */
  karte(b: GBuch, heute: string) {
    return {
      z2: [b.author || '', Geschenke.stand(b, heute)].filter(Boolean).join(' · '),
      z3: [
        b.giftAt ? '🎁 ' + kurzDatum(b.giftAt, heute) : '',
        b.thankAt ? '💝 ' + t('got.bedankt') : '',
        b.toldAt
          ? '💬 ' + t('got.erzaehlt') + ' ' + kurzDatum(b.toldAt, heute)
          : b.status === 'done'
            ? '💬 ' + t('tl.nochNicht')
            : ''
      ]
        .filter(Boolean)
        .join(' · ')
    };
  },
  /** Gruppenkopf „Bekommen“: „8 Bücher · 51 Std. · 2 noch ohne Danke“ (ohne Punkt am Anfang)
   * @param laenge fertiger Längentext der Bücher @param mitDanke Danke-Hinweis zeigen */
  kopfBekommen(L: GBuch[], laenge: string, mitDanke = true) {
    const oD = L.filter(b => !b.thankAt).length;
    return [tn('allg.buch', L.length, {n: L.length}), laenge, mitDanke && oD ? t('got.ohneDanke', {n: oD}) : '']
      .filter(Boolean)
      .join(' · ');
  },
  /** Gruppenkopf „Erzählen“: „3 von 4 erzählt“ @param L gehörte Geschenke der Person */
  kopfErzaehlen(L: GBuch[]) {
    return t('tl.vonErz', {a: L.filter(b => b.toldAt).length, n: L.length});
  }
};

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
