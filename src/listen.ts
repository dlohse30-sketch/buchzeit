/* BuchZeit – listen: eigene Listen (hardcover-ideen, Teil 1b). Fachlogik ohne DOM und ohne Texte.
   Die Zuordnung bleibt am Buch (Feld `tags`, wie bisher die „Tags / Regale“) – so bleiben alte Sicherungen, alte
   App-Versionen, Plan- und Tier-Listen-Filter unverändert gültig. Neu ist nur das Verzeichnis S.ls: Name, Position,
   Zeitstempel, Lösch-Markierung (wie bei Wunsch- und Tier-Listen).
   Regeln (abgleichen, läuft bei jedem Zeichnen und ist idempotent):
   1. Tag an einem Buch ohne Eintrag im Verzeichnis → Liste anlegen (feste ID aus dem Namen, t = 0). Zwei Geräte legen
      so dieselbe Liste an – keine Duplikate.
   2. Gelöschte Liste gewinnt: Ist eine Liste gelöscht und gibt es keine aktive mit gleichem Namen, wird der Tag von
      allen Büchern entfernt – auch wenn er von einem anderen Gerät mit altem Stand zurückkommt. Eine gelöschte Liste
      wird so nie von selbst wiederbelebt; nur „Anlegen“ mit demselben Namen holt sie bewusst zurück.
   3. Zwei aktive Listen mit gleichem Namen (z. B. auf zwei Geräten neu angelegt) → die mit der kleineren ID bleibt,
      die andere wird gelöscht markiert (die Bücher tragen ja denselben Namen).
   4. Umbenennung gewinnt (Etappe 51): Jede Liste merkt sich ihre früheren Namen (a). Bringt ein anderes Gerät ein Buch
      mit einem früheren Namen, wandert es in die umbenannte Liste – außer es gibt inzwischen eine Liste mit dem Namen.
   Zusammenführen (Drive, Import): je Liste gewinnt die jüngere Änderung, Löschen aber immer, unabhängig von der Zeit.
   Nur bewusstes Neuanlegen oder ↶ (neu) nach dem Löschen holt eine Liste zurück. */

export interface ListenBuch {
  id: string;
  tags?: string[];
}

const NAME_MAX = 30;
/** Namen säubern: Leerraum zusammenfassen, höchstens 30 Zeichen (wie tagsAus) */
export const listenName = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';
/** Vergleichsschlüssel: Groß/klein egal */
export const listenSchluessel = (n: string) => listenName(n).toLowerCase();

/** frühere Namen säubern: ohne den heutigen, ohne Doppelte, die letzten zehn */
function fruehere(a: unknown[], heute: string) {
  const o = new Map<string, string>();
  for (const x of a) {
    const n = listenName(x),
      k = listenSchluessel(n);
    if (k && k !== listenSchluessel(heute)) o.set(k, n);
  }
  return [...o.values()].slice(-10);
}

export class EigeneListe {
  /** Name */ n: string;
  /** Position (kleiner = weiter oben) */ p: number;
  /** letzte Änderung (0 = nur aus vorhandenen Tags angelegt) */ t: number;
  /** gelöscht */ del?: boolean;
  /** frühere Namen (Umbenennungen) */ a?: string[];
  /** Zeit des letzten bewussten Anlegens bzw. Zurückholens */ neu?: number;
  /** nur als Doppel gelöscht: die Bücher gehören zur gleichnamigen Liste */ dop?: boolean;
  constructor(v?: Partial<EigeneListe> & Record<string, any>) {
    v = v || {};
    this.n = listenName(v.n) || '?';
    this.p = Number.isFinite(+(v.p as number)) ? Math.round(+(v.p as number)) : 0;
    this.t = +(v.t as number) > 0 ? +(v.t as number) : 0;
    if (v.del) this.del = true;
    const a = fruehere(Array.isArray(v.a) ? v.a : [], this.n);
    if (a.length) this.a = a;
    if (+(v.neu as number) > 0) this.neu = +(v.neu as number);
    if (v.del && v.dop) this.dop = true;
  }
  json() {
    return {
      n: this.n,
      p: this.p,
      t: this.t,
      ...(this.del ? {del: true} : {}),
      ...(this.a ? {a: this.a} : {}),
      ...(this.neu ? {neu: this.neu} : {}),
      ...(this.dop ? {dop: true} : {})
    };
  }
}

/** feste ID aus dem Namen (FNV-1a), damit zwei Geräte dieselbe Liste gleich benennen */
export function listenId(n: string) {
  let h = 0x811c9dc5;
  for (const c of listenSchluessel(n)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 'l' + h.toString(36);
}

export class Listenverzeichnis {
  /**
   * @param ls Verzeichnis (wird verändert)
   * @param buecher alle Bücher (Tags werden beim Umbenennen/Löschen verändert)
   * @param jetzt Uhr (für Tests)
   */
  constructor(
    public ls: Record<string, EigeneListe>,
    private buecher: ListenBuch[],
    private jetzt: () => number = () => Date.now()
  ) {}
  /** Verzeichnis aus gespeicherten Daten (unbekanntes wird verworfen) */
  static aus(v: unknown): Record<string, EigeneListe> {
    const o: Record<string, EigeneListe> = {};
    if (v && typeof v === 'object' && !Array.isArray(v))
      for (const [k, x] of Object.entries(v as Record<string, any>))
        if (/^[a-z0-9-]{1,24}$/.test(k) && x && typeof x === 'object' && listenName(x.n)) o[k] = new EigeneListe(x);
    return o;
  }
  /** zwei Stände derselben Liste: Löschen gewinnt, außer sie wurde danach bewusst neu angelegt; sonst die jüngere.
   * Der Name der unterlegenen Fassung und alle früheren Namen bleiben gemerkt. @param y hier @param x dort */
  static eine(y: EigeneListe, x: EigeneListe) {
    let w = x.t > y.t ? x : y;
    if (!x.del !== !y.del) {
      const tot = x.del ? x : y,
        lebt = x.del ? y : x;
      w = (lebt.neu || 0) > tot.t ? lebt : tot;
    }
    const v = w === x ? y : x,
      neu = Math.max(x.neu || 0, y.neu || 0);
    return new EigeneListe({...w.json(), a: [...(v.a || []), v.n, ...(w.a || [])], ...(neu ? {neu} : {})});
  }
  /** zwei Stände zusammenführen (Regeln oben) */
  static zusammen(a: unknown, b: unknown) {
    const A = Listenverzeichnis.aus(a),
      B = Listenverzeichnis.aus(b);
    for (const [k, x] of Object.entries(B)) {
      const y = A[k];
      A[k] = y ? Listenverzeichnis.eine(y, x) : x;
    }
    return A;
  }
  static json(ls: Record<string, EigeneListe>) {
    return Object.fromEntries(Object.entries(ls).map(([k, l]) => [k, l.json()]));
  }
  /** aktive Listen in eigener Reihenfolge */
  aktive(): [string, EigeneListe][] {
    return Object.entries(this.ls)
      .filter(([, l]) => !l.del)
      .sort((a, b) => a[1].p - b[1].p || a[1].n.localeCompare(b[1].n, 'de') || (a[0] < b[0] ? -1 : 1));
  }
  private aktivVon(n: string) {
    const k = listenSchluessel(n);
    return this.aktive().find(([, l]) => listenSchluessel(l.n) === k);
  }
  /** gibt es eine aktive Liste mit diesem (oder früherem) Namen? */
  gibtEs(n: string) {
    return !!this.aktivVon(n) || this.umbenannt().has(listenSchluessel(n));
  }
  private naechstePos() {
    return Object.values(this.ls).reduce((m, l) => Math.max(m, l.p), -1) + 1;
  }
  private freieId(n: string) {
    let id = listenId(n),
      i = 2;
    while (this.ls[id] && listenSchluessel(this.ls[id].n) !== listenSchluessel(n)) id = listenId(n) + '-' + i++;
    return id;
  }
  /** Bücher einer Liste (Reihenfolge wie in den Daten) @param id */
  buecherVon(id: string) {
    const l = this.ls[id];
    if (!l || l.del) return [];
    const k = listenSchluessel(l.n);
    return this.buecher.filter(b => (b.tags || []).some(x => listenSchluessel(x) === k));
  }
  /** Tags an Büchern umschreiben; gibt die geänderten Bücher zurück */
  private tagsAendern(alt: string, neu: string | null) {
    const k = listenSchluessel(alt),
      geaendert: ListenBuch[] = [];
    for (const b of this.buecher) {
      const T = b.tags || [];
      if (!T.some(x => listenSchluessel(x) === k)) continue;
      const R: string[] = [];
      for (const x of T) {
        const y = listenSchluessel(x) === k ? neu : x;
        if (y && !R.some(z => listenSchluessel(z) === listenSchluessel(y))) R.push(y);
      }
      if (R.length) b.tags = R;
      else delete b.tags;
      geaendert.push(b);
    }
    return geaendert;
  }
  /**
   * Verzeichnis und Bücher in Einklang bringen (Regeln oben). Idempotent: ein zweiter Lauf ändert nichts.
   * @returns neu angelegte Listen, Bücher mit entferntem Tag, als Doppel gelöschte Listen
   */
  abgleichen() {
    const out = {neu: 0, buecher: [] as ListenBuch[], doppelt: 0};
    /* 3. aktive Doppel */
    const erst = new Map<string, string>();
    for (const [id, l] of Object.entries(this.ls).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (l.del) continue;
      const k = listenSchluessel(l.n),
        e = erst.get(k);
      if (e === undefined) erst.set(k, id);
      else {
        this.ls[id] = new EigeneListe({...l.json(), del: true, dop: true, t: Math.max(this.jetzt(), l.t + 1)});
        out.doppelt++;
      }
    }
    /* 2. gelöschte Liste gewinnt (sofern es keine aktive mit gleichem Namen gibt) */
    const tot = new Set<string>();
    const um = this.umbenannt();
    for (const l of Object.values(this.ls)) {
      if (!l.del) continue;
      const k = listenSchluessel(l.n);
      if (!erst.has(k) && !(l.dop && um.has(k))) tot.add(k);
      for (const x of (l.a || []).map(listenSchluessel)) if (!erst.has(x) && !um.has(x)) tot.add(x);
    }
    for (const k of tot) {
      const name = this.buecher.flatMap(b => b.tags || []).find(x => listenSchluessel(x) === k);
      if (name) for (const b of this.tagsAendern(name, null)) if (!out.buecher.includes(b)) out.buecher.push(b);
    }
    /* 4. früherer Name → umbenannte Liste */
    for (const [k, n] of um)
      if (!tot.has(k)) for (const b of this.tagsAendern(k, n)) if (!out.buecher.includes(b)) out.buecher.push(b);
    /* 1. Tags ohne Eintrag → Liste (t = 0) */
    const bekannt = new Set(Object.values(this.ls).map(l => listenSchluessel(l.n)));
    for (const b of this.buecher)
      for (const x of b.tags || []) {
        const k = listenSchluessel(x);
        if (!k || bekannt.has(k)) continue;
        bekannt.add(k);
        this.ls[this.freieId(x)] = new EigeneListe({n: x, p: this.naechstePos(), t: 0});
        out.neu++;
      }
    return out;
  }
  /** Namen gelöschter Listen (Schlüssel klein), die keine aktive Liste mehr trägt oder trug */
  geloescht() {
    const o = new Set<string>();
    for (const l of Object.values(this.ls))
      if (l.del && !l.dop) for (const x of [l.n, ...(l.a || [])]) o.add(listenSchluessel(x));
    for (const [, l] of this.aktive()) for (const x of [l.n, ...(l.a || [])]) o.delete(listenSchluessel(x));
    return o;
  }
  /** frühere Namen aktiver Listen → heutiger Name (Schlüssel klein; nicht, wenn eine aktive Liste so heißt) */
  umbenannt() {
    const o = new Map<string, string>();
    const L = this.aktive().sort((a, b) => a[1].t - b[1].t);
    for (const [, l] of L) for (const x of l.a || []) o.set(listenSchluessel(x), l.n);
    for (const [, l] of L) o.delete(listenSchluessel(l.n));
    return o;
  }
  /** Liste anlegen; gibt es sie schon, wird sie zurückgegeben, ist sie gelöscht, bewusst zurückgeholt @param name */
  anlegen(name: string): string | null {
    const n = listenName(name);
    if (!n) return null;
    const a = this.aktivVon(n);
    if (a) return a[0];
    const tot = Object.entries(this.ls).find(([, l]) => l.del && listenSchluessel(l.n) === listenSchluessel(n));
    const id = tot ? tot[0] : this.freieId(n);
    const t = this.jetzt();
    this.ls[id] = new EigeneListe({n, p: this.naechstePos(), t, neu: t});
    return id;
  }
  /** wie anlegen, aber nur, wenn es keine aktive Liste mit dem Namen gibt (Zuordnung im Buch) @param name */
  anlegenFallsNeu(name: string) {
    return this.aktivVon(name) ? null : this.anlegen(name);
  }
  /** umbenennen; 'doppelt', wenn es den Namen schon gibt @returns geänderte Bücher oder Fehler */
  umbenennen(id: string, name: string): ListenBuch[] | 'doppelt' | 'leer' {
    const l = this.ls[id],
      n = listenName(name);
    if (!l || l.del) return [];
    if (!n) return 'leer';
    const a = this.aktivVon(n);
    if (a && a[0] !== id) return 'doppelt';
    const B = this.tagsAendern(l.n, n);
    this.ls[id] = new EigeneListe({...l.json(), n, a: [...(l.a || []), l.n], t: this.jetzt()});
    return B;
  }
  /** löschen: Eintrag bleibt als gelöscht (für den Abgleich), der Tag verschwindet von allen Büchern */
  loeschen(id: string): ListenBuch[] {
    const l = this.ls[id];
    if (!l || l.del) return [];
    const B = this.tagsAendern(l.n, null);
    this.ls[id] = new EigeneListe({...l.json(), del: true, t: this.jetzt()});
    return B;
  }
  /** eine Stelle nach oben (-1) oder unten (+1) @returns true, wenn verschoben */
  verschieben(id: string, r: -1 | 1) {
    const L = this.aktive(),
      i = L.findIndex(([k]) => k === id),
      j = i + r;
    if (i < 0 || j < 0 || j >= L.length) return false;
    L.forEach(([k, l], x) => {
      if (l.p !== x) this.ls[k] = new EigeneListe({...l.json(), p: x, t: this.jetzt()});
    });
    const a = this.ls[L[i][0]],
      b = this.ls[L[j][0]],
      t = this.jetzt();
    this.ls[L[i][0]] = new EigeneListe({...a.json(), p: j, t});
    this.ls[L[j][0]] = new EigeneListe({...b.json(), p: i, t});
    return true;
  }
  /** Buch in eine Liste legen oder herausnehmen (mehrere Listen je Buch möglich) @returns true, wenn geändert */
  zuordnen(b: ListenBuch, id: string, an: boolean) {
    const l = this.ls[id];
    if (!l || l.del) return false;
    const k = listenSchluessel(l.n),
      T = b.tags || [],
      drin = T.some(x => listenSchluessel(x) === k);
    if (drin === an || (an && T.length >= 20)) return false;
    const R = an ? [...T, l.n] : T.filter(x => listenSchluessel(x) !== k);
    if (R.length) b.tags = R;
    else delete b.tags;
    return true;
  }
}
