/* BuchZeit – bibliothek: alles, was die App über dich speichert (Bücher, Tempo, Einstellungen, Listen …).
   Etappe 3 der Objektorientierung: Der frühere Zustand S ist jetzt ein Objekt der Klasse Bibliothek.
   Die Felder heißen wie bisher (S.books, S.speed …), Laden und Zusammenführen sind Methoden.
   Dieses Modul hängt nur von modell.js ab, damit es keine Kreis-Abhängigkeiten gibt. */
import {Book, MEDIEN, Wunschliste, int, isWishB} from './modell.js';
import {TierListe} from './tierliste.js';

/** Tageswerte prüfen: nur JJJJ-MM-TT, ganze Zahlen über 0 */
export function tagesWerte(x: Record<string, unknown>): Record<string, number> {
  const o: Record<string, number> = {};
  for (const k in x)
    if (/^\d{4}-\d\d-\d\d$/.test(k)) {
      const v = Math.round(+(x[k] as number));
      if (v > 0 && v < 100000) o[k] = v;
    }
  return o;
}
/** Funktionsgruppen für den Modus „Benutzerdefiniert“ (.36); die Grundansicht ist immer da */
export const GRUPPEN = [
  'reihen',
  'erfolge',
  'geschenke',
  'statistik',
  'abos',
  'details',
  'entdecken',
  'profi',
  'erinnerung'
] as const;
export type Gruppe = (typeof GRUPPEN)[number];
/** Reihe und Band eines Buchs (für das Zufallsbuch) */
export type ZufallsRegeln = {reihe: (b: Book) => string; band: (b: Book) => number};
export class Bibliothek {
  books: Book[];
  speed: number;
  col: Record<string, any>;
  paceWin: number;
  dismissed: number;
  pm: string;
  corr: number;
  perDay: number;
  goal: number;
  seas: Record<number, number>;
  log: Record<string, number>;
  /** Lesetagebuch: Datum → gelesene Seiten (alle Bücher zusammen) */ leseLog: Record<string, number>;
  recap: number;
  spoQ: number;
  defSrc: string;
  cred: {n: number; per: number; k: number; tag?: number};
  srcMig: boolean;
  onb: boolean;
  ach: Record<string, string>;
  gam: boolean;
  qst: Record<string, any>;
  /** Monatsaufgaben für Hören, Lesen oder beides ('' = noch nicht gewählt) */ qMed: '' | 'hoer' | 'lese' | 'beide';
  /** Medium neuer Bücher aus der Einrichtung ('' = Hören) */ defMed: '' | 'hoer' | 'lese' | 'beide';
  /** Erinnerungen (Etappe 15): an, Leihfrist, Spotify, Audible */ erin: {
    an: boolean;
    rueck: boolean;
    spo: boolean;
    aud: boolean;
    abo: boolean;
  };
  gpz: {on: boolean; at: number; t: number};
  spoDay: number;
  serSt: Record<string, {st: string; t: number; abo?: '' | 'merk' | 'wunsch'}>;
  gap: number;
  fill: boolean;
  cpz: {a: number; b: number};
  spdH: [string, number][];
  gopt: {len: boolean; link: boolean; ed: boolean};
  ui: string;
  /** Modus „Benutzerdefiniert“ (.36): eingeschaltete Gruppen */ uiF: string[];
  uiT: number;
  uiAt: string;
  onbAt: string;
  hint: {
    more: number;
    ser: number;
    drv: string;
    bk: number;
    vt?: string;
    fs?: number;
    tp?: string[];
    tour?: number;
    tb?: string;
    mt?: number;
    mtT?: number;
    trT?: number;
    fh?: Record<string, number>;
  };
  thg: Record<string, string>;
  gl: Record<string, Wunschliste>;
  glCur: string;
  pcov: boolean;
  tellAsk: boolean;
  /** Jahresziele (Etappe 22): Jahr → Anzahl Bücher */ ziel: Record<string, number>;
  /** Erinnerung an alte Gedanken: an/aus und Tag, an dem sie zuletzt weggeklickt wurde */ gedAn: boolean;
  gedT: string;
  /** .37: zuletzt gewählte Statistik-Ansicht (hoer/lese/beide) */ statMed: string;
  /** Stapel-Quest (.34) */ stq: {ids: string[]; n: number; von: string; bis: string} | null;
  /** Tier-Listen (.41), gelöschte als weg: true (für Drive) */ tiers: TierListe[];
  logFix: Record<string, {v: number; t: number}>;
  /** Lese-Timer-Sitzungen (Etappe 17): Tag, Seiten, Minuten */ leseSitz: {d: string; s: number; m: number}[];
  /** Abo-Kosten pro Monat in Cent (Etappe 18) */ kosten: {aud: number; spo: number; ku?: number};
  leseTempo: {
    paceWin: number;
    pm: 'meas' | 'own' | 'goal';
    corr: number;
    perDay: number;
    goal: number;
    seas: Record<number, number>;
    sph: number;
  };
  constructor() {
    this.books = [] as Book[];
    this.speed = 1;
    this.col = {} as Record<string, any>;
    this.paceWin = 6;
    this.dismissed = -1;
    this.pm = 'meas' as 'meas' | 'own' | 'goal';
    this.corr = 0;
    this.perDay = 90;
    this.goal = -1;
    this.seas = {} as Record<number, number>;
    this.log = {} as Record<string, number>;
    this.leseLog = {} as Record<string, number>;
    this.recap = -1;
    this.spoQ = 12;
    this.defSrc = 'aud' as 'aud' | 'spo' | 'oth';
    this.cred = {n: 0, per: 1, k: -1};
    this.srcMig = false;
    this.onb = false;
    this.ach = null as Record<string, string> | null;
    this.gam = true;
    this.qst = {} as Record<string, any>;
    this.qMed = '';
    this.defMed = '';
    this.erin = {an: false, rueck: true, spo: true, aud: true, abo: true};
    this.gpz = {on: false, at: 0, t: 0};
    /* Tag, an dem sich das Spotify-Kontingent erneuert (0 = nicht angegeben) */
    this.spoDay = 0;
    /* Reihe pausiert/beendet: {Reihe: {st: 'pause'|'end'|'', t}} */
    this.serSt = {} as Record<string, {st: string; t: number; abo?: '' | 'merk' | 'wunsch'}>;
    /* Umplanen: mindestens so viele andere Bücher zwischen zwei Bänden einer Reihe */
    this.gap = 0;
    /* Umplanen: Lücken aus der Merkliste füllen */
    this.fill = false;
    /* Audible-Abo pausiert von Monat a bis b */
    this.cpz = {a: -1, b: -1};
    /* Verlauf der Hörgeschwindigkeit: [[Datum, Wert], …] */
    this.spdH = [] as [string, number][];
    /* Wunschliste teilen: Längen, Links, „genau diese Ausgabe“ */
    this.gopt = {len: true, link: true, ed: true};
    /* Ansicht: 'simple' (einfach), 'all' (alle Funktionen), '' (noch nicht gewählt) */
    this.ui = '' as '' | 'simple' | 'all' | 'custom';
    this.uiF = [];
    this.uiT = 0;
    /* seit wann einfach */
    this.uiAt = '';
    /* Tag der Einrichtung */
    this.onbAt = '';
    /* einmalige Hinweise */
    this.hint = {more: 0, ser: 0, drv: '', bk: 0};
    /* Danke: eigene Anrede je Person {name klein: Anrede} */
    this.thg = {} as Record<string, string>;
    /* benannte Wunschlisten: {id: {n: Name, o: [Reihenfolge], x: [nicht dabei], t, del}} */
    this.gl = {} as Record<string, Wunschliste>;
    this.glCur = '';
    /* Cover im Plan zeigen */
    this.pcov = true;
    /* nach einem geschenkten Buch ans Erzählen erinnern */
    this.tellAsk = true;
    this.ziel = {};
    this.gedAn = true;
    this.gedT = '';
    this.statMed = '';
    this.stq = null;
    this.tiers = [];
    /* von Hand korrigierte Hörtage: {Datum: {v: Minuten, t}} – haben beim Abgleich Vorrang */
    this.logFix = {} as Record<string, {v: number; t: number}>;
    /* Tempo fürs Lesen (vorbereitet; das Hör-Tempo sind die Felder oben: paceWin, pm, corr, perDay, goal, seas) */
    this.leseSitz = [];
    this.kosten = {aud: 0, spo: 0};
    this.leseTempo = {
      paceWin: 6,
      pm: 'meas' as 'meas' | 'own' | 'goal',
      corr: 0,
      perDay: MEDIEN.lese.proTag.std,
      goal: -1,
      seas: {} as Record<number, number>,
      /* Seiten pro Stunde für die Lesezeit-Schätzung */
      sph: MEDIEN.lese.seitenProStunde
    };
  }
  /** Tempo-Einstellungen eines Mediums (Hören: die bisherigen Felder) @param m */
  tempoVon(m: 'hoer' | 'lese' = 'hoer') {
    return m === 'lese' ? this.leseTempo : this;
  }
  /** geschätzte Zeit eines Buchs in Minuten (Hören: Geschwindigkeit, Lesen: Seiten pro Stunde) @param b @param nurRest */
  dauerVon(b: any, nurRest?: boolean) {
    return Book.prototype.dauer.call(b, {speed: this.speed, sph: this.leseTempo.sph}, nurRest);
  }
  /* alles auf den Anfang zurücksetzen (Probemodus „alles löschen“) */
  zuruecksetzen() {
    Object.assign(this, new Bibliothek());
  }
  /** Was ein erkanntes Audible-Guthaben ändern würde: n (neue Zahl) bzw. tag (Tag der nächsten Gutschrift), sonst null/0
   * @param cr aus parseCredits: {n, next: JJJJ-MM-TT} */
  guthabenAenderung(cr: {n?: number | null; next?: string | null}) {
    const n = cr.n != null && cr.n !== this.cred.n ? cr.n : null,
      t = cr.next ? +cr.next.slice(8, 10) : 0;
    return {n, tag: t && t !== this.cred.tag ? t : 0};
  }
  /** Guthaben übernehmen @param n Zahl (null = unverändert) @param tag Tag der Gutschrift (0 = unverändert) @param k aktueller Monatsschlüssel */
  guthabenSetzen(n: number | null | undefined, tag: number, k: number) {
    if (n != null) {
      this.cred.n = n;
      this.cred.k = k;
    }
    if (tag) this.cred.tag = tag;
  }
  /** Tageswerte in den Hörkalender schreiben @param tage [Tag, Minuten] */
  logEintragen(tage: [string, number][]) {
    for (const [k, v] of tage) this.log[k] = v;
  }
  /** Offene Bücher fürs Zufallsbuch (Etappe 22): nicht begonnen, nicht auf der Wunschliste
   * @param m 'alle', 'hoer' oder 'lese' */
  zufallsKandidaten(m: 'alle' | 'hoer' | 'lese' = 'alle', r?: ZufallsRegeln) {
    /* Reihen: nur der nächste Band – keins, vor dem ein früherer Band derselben Reihe noch nicht fertig ist */
    /* Ein Band gilt als erledigt, wenn er gehört ODER gelesen ist (auch in der anderen Ausgabe) */
    const fertig = new Set<string>();
    if (r)
      for (const x of this.books) if (x.status === 'done' && r.band(x) > 0) fertig.add(r.reihe(x) + '|' + r.band(x));
    const offenVor = (b: Book) => {
      if (!r) return false;
      const n = r.band(b);
      if (!(n > 0)) return false;
      const k = r.reihe(b);
      if (fertig.has(k + '|' + n)) return true; /* diesen Band schon gehört bzw. gelesen */
      return this.books.some(
        x =>
          x !== b &&
          !x.reOf &&
          x.status !== 'dnf' &&
          r.reihe(x) === k &&
          r.band(x) < n &&
          !fertig.has(k + '|' + r.band(x))
      );
    };
    return this.books.filter(
      b =>
        b.status === 'open' &&
        !b.gift &&
        (m === 'alle' || (b.medium === 'lese' ? 'lese' : 'hoer') === m) &&
        !offenVor(b)
    );
  }
  /** Ein Zufallsbuch; ohne: das gerade gezeigte nicht noch einmal (wenn es andere gibt) @param rnd Zufallszahl 0–1 */
  zufall(m: 'alle' | 'hoer' | 'lese' = 'alle', ohne = '', rnd = Math.random(), r?: ZufallsRegeln) {
    const L = this.zufallsKandidaten(m, r),
      A = L.length > 1 ? L.filter(b => b.id !== ohne) : L;
    return A.length ? A[Math.min(A.length - 1, Math.floor(rnd * A.length))] : null;
  }
  /** Erinnerung an einen alten Gedanken (Etappe 22): fertige Bücher mit Gedanken, mindestens 30 Tage her.
   * Je Tag immer dasselbe Buch; null, wenn ausgeschaltet, heute schon weggeklickt oder nichts da. @param heute JJJJ-MM-TT */
  erinnerung(heute: string) {
    if (!this.gedAn || this.gedT === heute) return null;
    const tag = (s: string) => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5),
      h = tag(heute),
      L: {b: Book; text: string; zitat: boolean}[] = [];
    for (const b of [...this.books].sort((a, c) => (a.id < c.id ? -1 : 1))) {
      if (b.status !== 'done' || !b.done || h - tag(b.done) < 30) continue;
      if ((b.thought || '').trim()) L.push({b, text: b.thought.trim(), zitat: false});
      for (const z of b.zitate || []) L.push({b, text: z.t, zitat: true}); /* .34: auch Lieblingszitate */
    }
    return L.length ? L[h % L.length] : null;
  }
  find(id: string) {
    return this.books.find(b => b.id === id);
  }
  /* Merkliste in ihrer Reihenfolge */
  wishList() {
    return this.books.filter(isWishB).sort((a, b) => a.order - b.order);
  }
  /** Bücher entfernen, auf die die Bedingung zutrifft
   * @param f */
  entfernen(f: (b: Book) => boolean) {
    this.books = this.books.filter(b => !f(b));
  }
  /** Reihen-Status: '' (aktiv), 'pause' oder 'end'
   * @param k */
  serState(k: string) {
    return (this.serSt[k] && this.serSt[k].st) || '';
  }
  /* Einfacher Modus: gewählt oder (ohne Wahl) eine ganz neue, leere App */
  /** schlanke Grundansicht: „Einfach“ und „Benutzerdefiniert“ (dort kommen nur die gewählten Gruppen dazu) */
  simple() {
    return this.ui === 'simple' || this.ui === 'custom' || (!this.ui && !this.onb && !this.books.length);
  }
  /** Ist diese Funktionsgruppe sichtbar? Einfach: nein · Alle Funktionen: ja · Benutzerdefiniert: nach Auswahl
   * @param g eine von GRUPPEN */
  hat(g: Gruppe) {
    if (this.ui === 'custom') return this.uiF.includes(g);
    return !this.simple();
  }

  /* ---------- Laden und Zusammenführen (Gerät, Sicherung, Drive) ----------
     Bei Listen, Reihen, Anrede usw. gilt je Eintrag die jüngere Änderung.
     Die Monatsaufgaben (qst) führt aufgaben.js zusammen (loadExtra in grundlagen.js). */
  laden(d: any) {
    if (!d) return;
    if (d.log && typeof d.log === 'object') {
      const o = {} as Record<string, number>;
      for (const k in d.log)
        if (/^\d{4}-\d\d-\d\d$/.test(k)) {
          const v = Math.round(+d.log[k]);
          if (v > 0 && v < 100000) o[k] = v;
        }
      this.log = o;
    }
    if (d.leseLog && typeof d.leseLog === 'object') this.leseLog = tagesWerte(d.leseLog);
    if (['hoer', 'lese', 'beide'].includes(d.qMed)) this.qMed = d.qMed;
    if (['hoer', 'lese', 'beide'].includes(d.defMed)) this.defMed = d.defMed;
    if (d.kosten && typeof d.kosten === 'object')
      this.kosten = {
        aud: int(d.kosten.aud, 0, 100000, 0),
        spo: int(d.kosten.spo, 0, 100000, 0),
        ...(int(d.kosten.ku, 0, 100000, 0) ? {ku: int(d.kosten.ku, 0, 100000, 0)} : {})
      };
    if (Array.isArray(d.leseSitz)) {
      /* Sitzungen beider Seiten zusammenführen (gleiche Sitzung nur einmal) */
      const ein = new Map(this.leseSitz.map(x => [x.d + '|' + x.s + '|' + x.m, x]));
      for (const x of d.leseSitz)
        if (x && /^\d{4}-\d\d-\d\d$/.test(x.d) && +x.m > 0 && +x.m < 1440 && +x.s >= 0 && +x.s < 5000)
          ein.set(x.d + '|' + Math.round(+x.s) + '|' + Math.round(+x.m), {
            d: x.d,
            s: Math.round(+x.s),
            m: Math.round(+x.m)
          });
      this.leseSitz = [...ein.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(-200);
    }
    if (d.erin && typeof d.erin === 'object')
      this.erin = {
        an: !!d.erin.an,
        rueck: d.erin.rueck !== false,
        spo: d.erin.spo !== false,
        aud: d.erin.aud !== false,
        abo: d.erin.abo !== false
      };
    if (Number.isInteger(+d.recap)) this.recap = +d.recap;
    const q = +d.spoQ;
    if (q >= 0 && q <= 200) this.spoQ = Math.round(q);
    if (['aud', 'spo', 'oth'].includes(d.defSrc)) this.defSrc = d.defSrc;
    if (d.cred && typeof d.cred === 'object')
      this.cred = {
        n: int(d.cred.n, 0, 99, 0),
        per: int(d.cred.per, 0, 12, 1),
        k: int(d.cred.k, -1, 1e6, -1),
        ...(int(d.cred.tag, 0, 31, 0) ? {tag: int(d.cred.tag, 0, 31, 0)} : {})
      };
    if (d.srcMig === true) this.srcMig = true;
    if (d.onb === true) this.onb = true;
    if (d.ach && typeof d.ach === 'object' && !Array.isArray(d.ach)) {
      const o: Record<string, any> = {};
      for (const k in d.ach) if (typeof d.ach[k] === 'string' && k.length < 200) o[k] = d.ach[k];
      this.ach = {...o, ...(this.ach || {})};
    }
    if (typeof d.gam === 'boolean') this.gam = d.gam;
    if (d.gpz && typeof d.gpz === 'object' && Number.isInteger(d.gpz.at) && (+d.gpz.t || 0) >= (this.gpz.t || 0))
      this.gpz = {on: !!d.gpz.on, at: d.gpz.at, t: +d.gpz.t || 0};
    if (d.spoDay != null) this.spoDay = int(d.spoDay, 0, 31, 0);
    if (d.gap != null) this.gap = int(d.gap, 0, 2, 0);
    /* Wunschlisten: je Liste gilt die jüngere Änderung (auch Löschungen) */
    if (d.gl && typeof d.gl === 'object' && !Array.isArray(d.gl)) {
      const o = {...this.gl};
      for (const k in d.gl) {
        const v = d.gl[k];
        if (!/^[a-z0-9]{1,20}$/.test(k) || !v || typeof v !== 'object') continue;
        const t = +v.t || 0;
        if (o[k] && (o[k].t || 0) > t) continue;
        o[k] = new Wunschliste(v);
      }
      this.gl = o;
    }
    if (typeof d.pcov === 'boolean') this.pcov = d.pcov;
    if (typeof d.tellAsk === 'boolean') this.tellAsk = d.tellAsk;
    if (d.ziel && typeof d.ziel === 'object' && !Array.isArray(d.ziel))
      for (const y in d.ziel) if (/^\d{4}$/.test(y)) this.ziel[y] = int(d.ziel[y], 1, 500, 12);
    if (typeof d.gedAn === 'boolean') this.gedAn = d.gedAn;
    if (['hoer', 'lese', 'beide'].includes(d.statMed)) this.statMed = d.statMed;
    /* .41: Tier-Listen – je Liste gewinnt die neuere (Gerät und Drive) */
    if (Array.isArray(d.tiers))
      this.tiers = TierListe.zusammen(
        this.tiers.map(x => x.json()),
        d.tiers
      );
    if (d.stq === null) this.stq = null;
    else if (
      d.stq &&
      Array.isArray(d.stq.ids) &&
      /^\d{4}-\d\d-\d\d$/.test(d.stq.von) &&
      /^\d{4}-\d\d-\d\d$/.test(d.stq.bis)
    )
      this.stq = {
        ids: d.stq.ids.filter((x: unknown) => typeof x === 'string').slice(0, 2000),
        n: int(d.stq.n, 1, 100, 3),
        von: d.stq.von,
        bis: d.stq.bis
      };
    if (/^\d{4}-\d\d-\d\d$/.test(d.gedT || '') && d.gedT > this.gedT) this.gedT = d.gedT;
    this.logFixMerge(d.logFix);
    if (typeof d.glCur === 'string' && /^[a-z0-9]{1,20}$/.test(d.glCur)) this.glCur = d.glCur;
    if (['simple', 'all', 'custom'].includes(d.ui) && (+d.uiT || 0) >= this.uiT) {
      this.ui = d.ui;
      this.uiT = +d.uiT || 0;
      if (Array.isArray(d.uiF)) this.uiF = GRUPPEN.filter(g => d.uiF.includes(g));
    }
    if (typeof d.onbAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.onbAt) && !this.onbAt) this.onbAt = d.onbAt;
    if (typeof d.uiAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.uiAt) && (!this.uiAt || d.uiAt < this.uiAt))
      this.uiAt = d.uiAt;
    if (d.hint && typeof d.hint === 'object') {
      const h = d.hint,
        rk = (x: string) => ['', 'later', 'done'].indexOf(x);
      this.hint = {
        more: h.more || this.hint.more ? 1 : 0,
        ser: h.ser || this.hint.ser ? 1 : 0,
        bk: h.bk || this.hint.bk ? 1 : 0,
        drv: rk(h.drv) > rk(this.hint.drv) ? h.drv : this.hint.drv,
        ...(typeof h.vt === 'string' && h.vt > (this.hint.vt || '')
          ? {vt: h.vt}
          : this.hint.vt
            ? {vt: this.hint.vt}
            : {}),
        /* .38: „Erste Schritte“ ausgeblendet, gesehene Reiter-Hinweise – beides geräteübergreifend vereinigt */
        ...(h.fs || this.hint.fs ? {fs: 1} : {}),
        ...this.tourenZusammen(h)
      };
    }
    if (d.thg && typeof d.thg === 'object' && !Array.isArray(d.thg)) {
      const o = {...this.thg};
      for (const k in d.thg) if (typeof d.thg[k] === 'string') o[String(k).slice(0, 80)] = d.thg[k].slice(0, 120);
      this.thg = o;
    }
    if (d.gopt && typeof d.gopt === 'object')
      this.gopt = {len: d.gopt.len !== false, link: d.gopt.link !== false, ed: d.gopt.ed !== false};
    if (typeof d.fill === 'boolean') this.fill = d.fill;
    if (d.cpz && typeof d.cpz === 'object') this.cpz = {a: int(d.cpz.a, -1, 1e6, -1), b: int(d.cpz.b, -1, 1e6, -1)};
    /* Reihen-Status: je Reihe gilt die jüngere Änderung */
    if (d.serSt && typeof d.serSt === 'object' && !Array.isArray(d.serSt)) {
      const o = {...this.serSt};
      for (const k in d.serSt) {
        const v = d.serSt[k];
        if (!v || typeof v !== 'object' || k.length > 200) continue;
        const st = ['pause', 'end'].includes(v.st) ? v.st : '',
          t = +v.t || 0,
          abo = v.abo === 'merk' || v.abo === 'wunsch' ? v.abo : '';
        if (!o[k] || t >= (o[k].t || 0)) o[k] = abo ? {st, t, abo} : {st, t};
      }
      this.serSt = o;
    }
    /* Geschwindigkeitsverlauf: Einträge beider Seiten zusammenführen */
    if (Array.isArray(d.spdH)) {
      const m = new Map(this.spdH.map(x => [x[0], x[1]]));
      for (const x of d.spdH)
        if (Array.isArray(x) && /^\d{4}-\d\d-\d\d$/.test(x[0]) && +x[1] >= 0.5 && +x[1] <= 4) m.set(x[0], +x[1]);
      this.spdH = [...m].sort((a, b) => a[0].localeCompare(b[0])).slice(-400);
    }
    if (d.leseTempo && typeof d.leseTempo === 'object') this.ladeTempo(d.leseTempo, 'lese');
  }
  /** Korrigierte Tage überschreiben den Hörkalender (auch nach dem Zusammenführen)
   * @param f */
  logFixMerge(f: any) {
    if (f && typeof f === 'object' && !Array.isArray(f)) {
      const o = {...this.logFix};
      for (const k in f) {
        const v = f[k];
        if (!/^\d{4}-\d\d-\d\d$/.test(k) || !v || typeof v !== 'object') continue;
        if (!o[k] || (+v.t || 0) > (o[k].t || 0)) o[k] = {v: int(v.v, 0, 1440, 0), t: +v.t || 0};
      }
      this.logFix = o;
    }
    this.logFixApply();
  }
  /** .39/.42: Die große Tour startet einmal je Fassung von selbst – nach der Einrichtung bzw. für alle mit Büchern */
  tourFaellig(fassung = 1) {
    return (+(this.hint.tour || 0) || 0) < fassung && (this.onb || this.books.some(b => !b.reOf));
  }
  /** .42: Mini-Touren vorbereiten (einmal): Wer schon Bücher hat, bekommt nur Neues ab dem Stichtag;
   * neue Nutzer und Beispieldaten bekommen alle. Wer die Tier-Listen schon nutzt, kennt sie. @param stichtag @param alle */
  minisVorbereiten(stichtag: string, alle: boolean) {
    if (Array.isArray(this.hint.tp)) return false;
    this.hint.tp = this.tiers.some(x => !x.weg) ? ['tier'] : [];
    if (!alle && (this.onb || this.books.some(b => !b.reOf))) this.hint.tb = stichtag;
    return true;
  }
  /** Darf die Mini-Tour id (neu seit Version seit) kommen? */
  miniErlaubt(id: string, seit: string) {
    if (this.hint.mt === 0 && this.hint.mtT) return false;
    const tp = this.hint.tp;
    if (!Array.isArray(tp) || tp.includes(id)) return false;
    const tb = this.hint.tb;
    return !tb || tb === '-' || seit > tb;
  }
  miniGesehen(id: string) {
    this.hint.tp = [...new Set([...(this.hint.tp || []), id])];
  }
  /** Von Einfach auf mehr umgestellt: alle Bereiche sind neu, also alle Mini-Touren freigeben */
  minisAlleFrei() {
    if (this.hint.tb && this.hint.tb !== '-') this.hint.tb = '-';
  }
  /** Mini-Touren an/aus */
  minisSchalten(an: boolean) {
    this.hint.mt = an ? 1 : 0;
    this.hint.mtT = Date.now();
  }
  get minisAn() {
    return !(this.hint.mt === 0 && this.hint.mtT);
  }
  /** Alle Touren zurücksetzen: große Tour und alle Mini-Touren kommen wieder (Zeitpunkt gilt auch für Drive) */
  tourenZuruecksetzen() {
    this.hint.tour = 0;
    this.hint.tp = [];
    this.hint.tb = '-';
    this.hint.fh = {};
    this.hint.trT = Date.now();
  }
  /** .43: mit einem Update alle Touren einmal als „nicht gesehen“ setzen (fester Zeitpunkt, gleich auf allen Geräten) */
  tourenZwang(zeitpunkt: number) {
    if ((this.hint.trT || 0) >= zeitpunkt) return false;
    this.tourenZuruecksetzen();
    this.hint.trT = zeitpunkt;
    return true;
  }
  /** .43: Hinweis „Zeig mir, wie es geht“ in einem Fenster – höchstens dreimal, bis er angetippt oder weggeklickt ist */
  fensterHinweis(id: string) {
    const tp = this.hint.tp;
    return this.minisAn && Array.isArray(tp) && !tp.includes(id) && ((this.hint.fh || {})[id] || 0) < 3;
  }
  fensterHinweisGezeigt(id: string) {
    this.hint.fh = {...(this.hint.fh || {}), [id]: ((this.hint.fh || {})[id] || 0) + 1};
  }
  /** Touren-Stand zweier Geräte zusammenführen: Wurde irgendwo später zurückgesetzt, gilt dieser Stand;
   * sonst höchste Tour-Fassung, alle gesehenen Mini-Touren, kleinster Stichtag; beim Schalter die neuere Wahl.
   * @param h Stand von außen (Drive) */
  tourenZusammen(h: {
    tour?: unknown;
    tp?: unknown;
    tb?: unknown;
    trT?: unknown;
    mt?: unknown;
    mtT?: unknown;
    fh?: unknown;
  }) {
    const a = this.hint,
      ra = a.trT || 0,
      rb = +h.trT || 0,
      tpB = Array.isArray(h.tp) ? h.tp.filter((x: unknown): x is string => typeof x === 'string') : null;
    const o: Partial<Bibliothek['hint']> = {};
    if (rb > ra) {
      o.trT = rb;
      if (+h.tour) o.tour = +h.tour;
      o.tp = tpB || [];
      if (typeof h.tb === 'string') o.tb = h.tb;
    } else {
      if (ra) o.trT = ra;
      const tour = rb < ra ? +(a.tour || 0) : Math.max(+h.tour || 0, +(a.tour || 0));
      if (tour) o.tour = tour;
      if (rb < ra) {
        if (a.tp) o.tp = a.tp;
        if (a.tb) o.tb = a.tb;
      } else {
        if (Array.isArray(a.tp) || tpB) o.tp = [...new Set([...(a.tp || []), ...(tpB || [])])];
        const tb = [h.tb, a.tb].filter((x): x is string => typeof x === 'string').sort()[0];
        if (tb) o.tb = tb;
      }
    }
    const fhB = h.fh && typeof h.fh === 'object' ? (h.fh as Record<string, unknown>) : {},
      fh: Record<string, number> = rb > ra ? {} : {...(a.fh || {})};
    if (rb >= ra)
      for (const [k, v] of Object.entries(fhB))
        if (typeof v === 'number' && k.length < 40) fh[k] = Math.max(fh[k] || 0, Math.min(9, Math.round(v)));
    if (Object.keys(fh).length) o.fh = fh;
    if ((+h.mtT || 0) > (a.mtT || 0)) {
      o.mt = h.mt ? 1 : 0;
      o.mtT = +h.mtT;
    } else if (a.mtT) {
      o.mt = a.mt ? 1 : 0;
      o.mtT = a.mtT;
    }
    return o;
  }
  /** .37: Lücke vor heute – Tage ohne Hörzeit zwischen dem letzten Hörtag und heute (1–6 Tage), sonst null.
   * Nur wenn heute schon Hörzeit eingetragen ist und für diese Lücke noch nicht gefragt wurde. @param heute */
  hoerLuecke(heute: string) {
    if (!(this.log[heute] > 0)) return null;
    const vor = Object.keys(this.log)
      .filter(x => x < heute && this.log[x] > 0)
      .sort()
      .pop();
    if (!vor) return null;
    const tage: string[] = [];
    for (let d = new Date(vor + 'T12:00:00Z'); ;) {
      d.setUTCDate(d.getUTCDate() + 1);
      const k = d.toISOString().slice(0, 10);
      if (k >= heute) break;
      tage.push(k);
    }
    if (!tage.length || tage.length > 6 || this.hint.vt === vor + '|' + heute) return null;
    return {vor, tage};
  }
  /** .37: Hörzeit von heute gleichmäßig auf die Lücke und heute verteilen (als Korrektur, damit Drive sie übernimmt)
   * @param heute @param tage Tage der Lücke @param jetzt Zeitstempel */
  hoerzeitVerteilen(heute: string, tage: string[], jetzt = Date.now()) {
    const alle = [...tage, heute],
      sum = this.log[heute] || 0,
      je = Math.floor(sum / alle.length);
    alle.forEach((k, i) => {
      this.logFix[k] = {v: i === alle.length - 1 ? sum - je * (alle.length - 1) : je, t: jetzt};
    });
    this.logFixApply();
  }
  /** .37: nächster Tag nach k mit Hörzeit (bis heute) @param k JJJJ-MM-TT @param heute */
  naechsterHoertag(k: string, heute: string) {
    return (
      Object.keys(this.log)
        .filter(x => x > k && x <= heute && this.log[x] > 0)
        .sort()[0] || null
    );
  }
  /** .37: einen Tag im Hörkalender korrigieren; mit nehmen wird ein Mehr vom nächsten Hörtag abgezogen
   * (Hörzeit, die erst beim nächsten Stand eingetragen wurde, wandert so an den richtigen Tag)
   * @param k Tag @param v neue Minuten @param nehmen vom nächsten Hörtag nehmen @param heute @param jetzt Zeitstempel */
  tagKorrigieren(k: string, v: number, nehmen: boolean, heute: string, jetzt = Date.now()) {
    const alt = this.log[k] || 0,
      n = nehmen ? this.naechsterHoertag(k, heute) : null;
    this.logFix[k] = {v, t: jetzt};
    if (n && v > alt) this.logFix[n] = {v: Math.max(0, (this.log[n] || 0) - (v - alt)), t: jetzt};
    this.logFixApply();
    return n;
  }
  logFixApply() {
    for (const k in this.logFix) {
      const v = this.logFix[k].v;
      if (v > 0) this.log[k] = v;
      else delete this.log[k];
    }
  }
  /** Tempo-Einstellungen übernehmen
   * @param d */
  ladeTempo(d: any, m = 'hoer' as 'hoer' | 'lese') {
    if (!d) return;
    const z = this.tempoVon(m),
      g = MEDIEN[m].proTag;
    const w = +d.paceWin;
    if (w >= 1 && w <= 12) z.paceWin = Math.round(w);
    if (['meas', 'own', 'goal'].includes(d.pm)) z.pm = d.pm;
    const c = +d.corr;
    if (c >= -20 && c <= 20) z.corr = Math.round(c / 5) * 5;
    const p = +d.perDay;
    if (p >= g.min && p <= g.max) z.perDay = Math.round(p / g.step) * g.step;
    if (Number.isInteger(+d.goal)) z.goal = +d.goal;
    if (m === 'lese' && +d.sph >= 5 && +d.sph <= 300) this.leseTempo.sph = Math.round(+d.sph);
    if (d.seas && typeof d.seas === 'object') {
      const o = {} as Record<number, number>;
      for (let i = 1; i <= 12; i++) {
        const v = +d.seas[i];
        if ([0.5, 0.75, 1.25, 1.5, 2].includes(v)) o[i] = v;
      }
      z.seas = o;
    }
  }
  /* was als Tempo-Einstellung gespeichert wird */
  tempo() {
    return {
      paceWin: this.paceWin,
      pm: this.pm,
      corr: this.corr,
      perDay: this.perDay,
      goal: this.goal,
      seas: this.seas
    };
  }
  /* was außer Büchern und Tempo gespeichert wird */
  extras() {
    return {
      log: this.log,
      ...(Object.keys(this.leseLog).length ? {leseLog: this.leseLog} : {}),
      ...(this.qMed ? {qMed: this.qMed} : {}),
      ...(this.defMed ? {defMed: this.defMed} : {}),
      ...(this.leseSitz.length ? {leseSitz: this.leseSitz} : {}),
      ...(this.kosten.aud || this.kosten.spo || this.kosten.ku ? {kosten: this.kosten} : {}),
      ...(this.erin.an ? {erin: this.erin} : {}),
      recap: this.recap,
      spoQ: this.spoQ,
      defSrc: this.defSrc,
      cred: this.cred,
      srcMig: this.srcMig,
      onb: this.onb,
      ui: this.ui,
      ...(this.uiF.length ? {uiF: this.uiF} : {}),
      uiT: this.uiT,
      uiAt: this.uiAt,
      onbAt: this.onbAt,
      hint: this.hint,
      ach: this.ach,
      gam: this.gam,
      qst: this.qst,
      gpz: this.gpz,
      spoDay: this.spoDay,
      serSt: this.serSt,
      gap: this.gap,
      fill: this.fill,
      cpz: this.cpz,
      spdH: this.spdH,
      gopt: this.gopt,
      thg: this.thg,
      gl: this.gl,
      glCur: this.glCur,
      pcov: this.pcov,
      tellAsk: this.tellAsk,
      ...(Object.keys(this.ziel).length ? {ziel: this.ziel} : {}),
      ...(this.gedAn ? {} : {gedAn: false}),
      ...(this.gedT ? {gedT: this.gedT} : {}),
      ...(this.statMed ? {statMed: this.statMed} : {}),
      ...(this.stq ? {stq: this.stq} : {}),
      ...(this.tiers.length ? {tiers: this.tiers.map(x => x.json())} : {}),
      logFix: this.logFix,
      leseTempo: this.leseTempo
    };
  }
}
