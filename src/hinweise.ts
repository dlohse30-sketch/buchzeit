/* BuchZeit – hinweise (.44): alles, was die App sich über Hinweise, Touren und „Erste Schritte“ merkt.
   Früher lagen diese Werte und Regeln verstreut in der Bibliothek; jetzt bündelt sie diese Fachklasse.
   Gespeichert wird weiter dasselbe Objekt (S.hint), damit alte Sicherungen und Drive-Stände passen.
   Die Klasse hängt von nichts ab: Ob schon Bücher da sind, sagt die Bibliothek beim Aufruf. */

/** Gespeicherte Form (wie bisher in der Sicherung) */
export interface HinweisRoh {
  more?: unknown;
  ser?: unknown;
  drv?: unknown;
  bk?: unknown;
  vt?: unknown;
  fs?: unknown;
  tp?: unknown;
  tour?: unknown;
  tb?: unknown;
  mt?: unknown;
  mtT?: unknown;
  trT?: unknown;
  fh?: unknown;
}

export class Hinweise {
  /** „Mehr Funktionen?“ schon vorgeschlagen */ more = 0;
  /** Reihen-Hinweis gesehen */ ser = 0;
  /** Drive-Hinweis: '' | 'later' | 'done' */ drv = '';
  /** mindestens einmal gesichert */ bk = 0;
  /** zuletzt gefragte Hörzeit-Lücke („vor|heute“) */ vt?: string;
  /** „Erste Schritte“ ausgeblendet */ fs?: number;
  /** gesehene Mini-Touren und Fensterhinweise */ tp?: string[];
  /** Fassung der großen Tour, die gesehen wurde */ tour?: number;
  /** Stichtag: nur Mini-Touren neuer als diese Version ('-' = alle) */ tb?: string;
  /** Mini-Touren an (1) / aus (0) */ mt?: number;
  /** Zeitpunkt der Schalter-Wahl */ mtT?: number;
  /** Zeitpunkt des letzten Zurücksetzens aller Touren */ trT?: number;
  /** wie oft ein Fensterhinweis schon gezeigt wurde */ fh?: Record<string, number>;

  /** @param d gespeicherter Stand (optional) */
  constructor(d?: HinweisRoh) {
    if (d) this.zusammen(d);
  }

  /* ---------- Einmalige Hinweise und „Erste Schritte“ ---------- */
  sicherungGemacht() {
    this.bk = 1;
  }
  ersteSchritteAusblenden() {
    this.fs = 1;
  }
  get ersteSchritteAus() {
    return !!this.fs;
  }
  mehrVorgeschlagen() {
    this.more = 1;
  }
  /** Nach der Einrichtung: Mini-Touren beginnen leer, der Drive-Hinweis kommt später */
  nachEinrichtung() {
    if (!Array.isArray(this.tp)) this.tp = [];
    this.driveSpaeter();
  }
  /** Drive-Hinweis vormerken (falls noch nicht erledigt) */
  driveSpaeter() {
    if (this.drv !== 'done') this.drv = 'later';
  }
  driveErledigt() {
    this.drv = 'done';
  }
  /** Hörzeit-Lücke als gefragt merken */ lueckeGefragt(vor: string, heute: string) {
    this.vt = vor + '|' + heute;
  }
  lueckeSchonGefragt(vor: string, heute: string) {
    return this.vt === vor + '|' + heute;
  }

  /* ---------- Große Tour ---------- */
  /** .39/.42: Die große Tour startet einmal je Fassung von selbst – nach der Einrichtung bzw. für alle mit Büchern
   * @param fassung @param hatDaten Einrichtung gemacht oder Bücher vorhanden */
  tourFaellig(fassung: number, hatDaten: boolean) {
    return (+(this.tour || 0) || 0) < fassung && hatDaten;
  }
  tourGesehen(fassung: number) {
    this.tour = fassung;
  }

  /* ---------- Mini-Touren ---------- */
  /** .42: Mini-Touren vorbereiten (einmal): Wer schon Bücher hat, bekommt nur Neues ab dem Stichtag;
   * neue Nutzer und Beispieldaten bekommen alle. Wer die Tier-Listen schon nutzt, kennt sie.
   * @param stichtag @param alle @param hatDaten @param nutztTiers */
  minisVorbereiten(stichtag: string, alle: boolean, hatDaten: boolean, nutztTiers: boolean) {
    if (Array.isArray(this.tp)) return false;
    this.tp = nutztTiers ? ['tier'] : [];
    if (!alle && hatDaten) this.tb = stichtag;
    return true;
  }
  /** Darf die Mini-Tour id (neu seit Version seit) kommen? */
  miniErlaubt(id: string, seit: string) {
    if (!this.minisAn) return false;
    const tp = this.tp;
    if (!Array.isArray(tp) || tp.includes(id)) return false;
    const tb = this.tb;
    return !tb || tb === '-' || seit > tb;
  }
  miniGesehen(id: string) {
    this.tp = [...new Set([...(this.tp || []), id])];
  }
  istGesehen(id: string) {
    return (this.tp || []).includes(id);
  }
  /** Alle Bereiche sind neu (große Tour fertig, von Einfach umgestellt): alle Mini-Touren freigeben */
  minisAlleFrei() {
    if (this.tb && this.tb !== '-') this.tb = '-';
  }
  /** Mini-Touren an/aus */
  minisSchalten(an: boolean, jetzt = Date.now()) {
    this.mt = an ? 1 : 0;
    this.mtT = jetzt;
  }
  get minisAn() {
    return !(this.mt === 0 && this.mtT);
  }
  /** Alle Touren zurücksetzen: große Tour und alle Mini-Touren kommen wieder (Zeitpunkt gilt auch für Drive) */
  tourenZuruecksetzen(jetzt = Date.now()) {
    this.tour = 0;
    this.tp = [];
    this.tb = '-';
    this.fh = {};
    this.trT = jetzt;
  }
  /** .43: mit einem Update alle Touren einmal als „nicht gesehen“ setzen (fester Zeitpunkt, gleich auf allen Geräten) */
  tourenZwang(zeitpunkt: number) {
    if ((this.trT || 0) >= zeitpunkt) return false;
    this.tourenZuruecksetzen(zeitpunkt);
    return true;
  }

  /* ---------- Hinweise in Fenstern ---------- */
  /** .43: Hinweis „Zeig mir, wie es geht“ in einem Fenster – höchstens dreimal, bis er angetippt oder weggeklickt ist */
  fensterHinweis(id: string) {
    const tp = this.tp;
    return this.minisAn && Array.isArray(tp) && !tp.includes(id) && ((this.fh || {})[id] || 0) < 3;
  }
  fensterHinweisGezeigt(id: string) {
    this.fh = {...(this.fh || {}), [id]: ((this.fh || {})[id] || 0) + 1};
  }

  /* ---------- Zusammenführen (Gerät + Drive) ---------- */
  /** Einen fremden Stand übernehmen: Einmal-Hinweise bleiben erledigt, wenn sie irgendwo erledigt sind;
   * Touren nach tourenZusammen. @param h Stand von außen */
  zusammen(h: HinweisRoh) {
    const rk = (x: unknown) => ['', 'later', 'done'].indexOf(typeof x === 'string' ? x : '');
    this.more = h.more || this.more ? 1 : 0;
    this.ser = h.ser || this.ser ? 1 : 0;
    this.bk = h.bk || this.bk ? 1 : 0;
    if (rk(h.drv) > rk(this.drv)) this.drv = h.drv as string;
    if (typeof h.vt === 'string' && h.vt > (this.vt || '')) this.vt = h.vt;
    /* .38: „Erste Schritte“ ausgeblendet – geräteübergreifend vereinigt */
    if (h.fs || this.fs) this.fs = 1;
    const t = this.tourenZusammen(h);
    for (const k of ['tour', 'tp', 'tb', 'mt', 'mtT', 'trT', 'fh'] as const) delete this[k];
    Object.assign(this, t);
  }
  /** Touren-Stand zweier Geräte zusammenführen: Wurde irgendwo später zurückgesetzt, gilt dieser Stand;
   * sonst höchste Tour-Fassung, alle gesehenen Mini-Touren, kleinster Stichtag; beim Schalter die neuere Wahl.
   * @param h Stand von außen (Drive) @returns die Touren-Felder des Ergebnisses */
  tourenZusammen(h: HinweisRoh) {
    const ra = this.trT || 0,
      rb = +(h.trT as number) || 0,
      tpB = Array.isArray(h.tp) ? h.tp.filter((x: unknown): x is string => typeof x === 'string') : null;
    const o: Partial<Pick<Hinweise, 'tour' | 'tp' | 'tb' | 'mt' | 'mtT' | 'trT' | 'fh'>> = {};
    if (rb > ra) {
      o.trT = rb;
      if (+(h.tour as number)) o.tour = +(h.tour as number);
      o.tp = tpB || [];
      if (typeof h.tb === 'string') o.tb = h.tb;
    } else {
      if (ra) o.trT = ra;
      const tour = rb < ra ? +(this.tour || 0) : Math.max(+(h.tour as number) || 0, +(this.tour || 0));
      if (tour) o.tour = tour;
      if (rb < ra) {
        if (this.tp) o.tp = this.tp;
        if (this.tb) o.tb = this.tb;
      } else {
        if (Array.isArray(this.tp) || tpB) o.tp = [...new Set([...(this.tp || []), ...(tpB || [])])];
        const tb = [h.tb, this.tb].filter((x): x is string => typeof x === 'string').sort()[0];
        if (tb) o.tb = tb;
      }
    }
    const fhB = h.fh && typeof h.fh === 'object' ? (h.fh as Record<string, unknown>) : {},
      fh: Record<string, number> = rb > ra ? {} : {...(this.fh || {})};
    if (rb >= ra)
      for (const [k, v] of Object.entries(fhB))
        if (typeof v === 'number' && k.length < 40) fh[k] = Math.max(fh[k] || 0, Math.min(9, Math.round(v)));
    if (Object.keys(fh).length) o.fh = fh;
    const mtTB = +(h.mtT as number) || 0;
    if (mtTB > (this.mtT || 0)) {
      o.mt = h.mt ? 1 : 0;
      o.mtT = mtTB;
    } else if (this.mtT) {
      o.mt = this.mt ? 1 : 0;
      o.mtT = this.mtT;
    }
    return o;
  }
  /** Für die Sicherung: nur gesetzte Felder */
  toJSON() {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(this)) if (v !== undefined) o[k] = v;
    return o;
  }
}
