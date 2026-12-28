/* Hörplan – Datenmodell (Etappe 1 der Objektorientierung).
   Ein Buch ist ein Objekt der Klasse Book. Die Felder sind dieselben wie bisher, das JSON für Speicher,
   Sicherung und Drive bleibt also gleich. Regeln, die vorher als einzelne Funktionen verstreut waren,
   sind Methoden. Die alten Funktionen (isWish, heardOf …) rufen diese Methoden auf und funktionieren
   auch für einfache Objekte (z. B. eine Kopie {...b} im Bearbeiten-Fenster). */
/** @returns {string} */
export const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const str = v => (typeof v === 'string' ? v.slice(0, 500) : '');
export const int = (v, lo, hi, d) => {
  v = Math.round(+v);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
};
/* Merkliste: Bücher ohne festen Monat liegen intern im Dezember 2199 */
export const WY = 2199,
  WM = 12;

export class Book {
  /* prüft und vervollständigt alle Felder (vorher mk) */
  /** @param {Partial<Book> & Record<string, any>} [o] */
  constructor(o) {
    /* Felder (für die Typprüfung; die Werte setzt Object.assign unten) */
    /** @type {'open'|'run'|'pause'|'done'|'dnf'} Stand */ this.status;
    /** @type {''|'aud'|'spo'|'oth'} Quelle */ this.src;
    /** @type {''|'album'} Spotify-Art */ this.spoT;
    /** @type {''|'en'} Sprache */ this.lang;
    /** @type {string} */ this.id;
    /** @type {string} */ this.title;
    /** @type {string} */ this.author;
    /** @type {string} */ this.narrator;
    /** @type {string} */ this.series;
    /** @type {string} */ this.genre;
    /** @type {string} */ this.pausedAt;
    /** @type {string} */ this.thought;
    /** @type {string} */ this.giftFrom;
    /** @type {string} */ this.giftAt;
    /** @type {string} */ this.thankAt;
    /** @type {string} */ this.toldAt;
    /** @type {string} */ this.note;
    /** @type {string} */ this.done;
    /** @type {string} */ this.upd;
    /** @type {string} */ this.start;
    /** @type {string} */ this.reOf;
    /** @type {number} */ this.min;
    /** @type {number} */ this.heard;
    /** @type {number} */ this.pauseDays;
    /** @type {number} */ this.giftOrd;
    /** @type {number} */ this.rating;
    /** @type {number} */ this.round;
    /** @type {number} */ this.year;
    /** @type {number} */ this.month;
    /** @type {number} */ this.order;
    /** @type {boolean} */ this.owned;
    /** @type {boolean} */ this.pinned;
    /** @type {boolean} */ this.gift;
    /* nur bei Sammelbänden: cid ct ci cn, optional cof rpl */
    /** @type {string|undefined} */ this.cid;
    /** @type {string|undefined} */ this.ct;
    /** @type {string|undefined} */ this.cof;
    /** @type {string|undefined} */ this.rpl;
    /** @type {number|undefined} */ this.ci;
    /** @type {number|undefined} */ this.cn;
    o = o || {};
    const t = new Date();
    Object.assign(this, {
      id: /^[A-Za-z0-9_\-]{1,60}$/.test(o.id || '') ? o.id : uid(),
      title: str(o.title),
      author: str(o.author),
      narrator: str(o.narrator),
      series: str(o.series),
      min: int(o.min, 0, 100000, 0),
      heard: int(o.heard, 0, 100000, 0),
      status: ['open', 'run', 'pause', 'done', 'dnf'].includes(o.status) ? o.status : 'open',
      genre: str(o.genre).slice(0, 60),
      src: ['aud', 'spo', 'oth'].includes(o.src) ? o.src : '',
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
  static adopt(o) {
    if (o && typeof o === 'object' && !(o instanceof Book)) Object.setPrototypeOf(o, Book.prototype);
    return o;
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
  heardMin() {
    return this.status === 'done' ? this.min : Math.min(this.heard, this.min);
  }
  /* Restminuten */
  remaining() {
    return this.status === 'done' || this.status === 'dnf' ? 0 : Math.max(0, this.min - this.heard);
  }
  /* Minuten, die im Plan zählen (abgebrochen: nur das Gehörte) */
  planMin() {
    return this.status === 'dnf' ? Math.min(this.heard, this.min) : this.min;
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
const ids = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length <= 60).slice(0, 2000) : []);
export class Wunschliste {
  /** @param {Partial<Wunschliste> & Record<string, any>} [v] */
  constructor(v) {
    /** @type {string} Name */ this.n;
    /** @type {string[]} eigene Reihenfolge */ this.o;
    /** @type {string[]} alt, leer */ this.x;
    /** @type {string[]} eingehakte Bücher (fehlt im alten Format) */ this.i;
    /** @type {string} zuletzt verschickt */ this.sh;
    /** @type {number} letzte Änderung */ this.t;
    /** @type {boolean|undefined} gelöscht */ this.del;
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
  static neu(n, inc = []) {
    return new Wunschliste({n, i: inc, t: Date.now()});
  }
  /* gelöschte Liste: bleibt als Eintrag, damit der Drive-Abgleich die Löschung kennt */
  static geloescht(n) {
    return new Wunschliste({n, i: [], t: Date.now(), del: true});
  }
  static adopt(o) {
    if (o && typeof o === 'object' && !(o instanceof Wunschliste)) Object.setPrototypeOf(o, Wunschliste.prototype);
    return o;
  }
  touch() {
    this.t = Date.now();
    return this;
  }
  has(id) {
    return Array.isArray(this.i) && this.i.includes(id);
  }
  add(...a) {
    this.i = [...new Set([...(this.i || []), ...a])];
    return this.touch();
  }
  remove(...a) {
    const d = new Set(a);
    this.i = (this.i || []).filter(x => !d.has(x));
    return this.touch();
  }
  /* Auswahl ganz ersetzen (z. B. aus der Tabelle) */
  setItems(a) {
    this.i = [...new Set(a)];
    return this.touch();
  }
  setIn(id, on) {
    return on ? this.add(id) : this.remove(id);
  }
  /* eigene Reihenfolge; leer = automatisch ordnen */
  setOrder(a) {
    this.o = [...a];
    return this.touch();
  }
  rename(n) {
    this.n = str(n).slice(0, 40) || this.n;
    return this.touch();
  }
  markSent(day) {
    this.sh = day;
    return this.touch();
  }
  isSent() {
    return !!this.sh;
  }
}
/** @param {Book} b – für filter() (liegt auf der Merkliste) */
export const isWishB = b => Book.prototype.isWish.call(b);
