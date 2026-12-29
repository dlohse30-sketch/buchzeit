/* BuchZeit – planer: reiner Rechen-Baustein fürs Umplanen (Etappe 10).
   Kennt weder Bildschirm noch Speicher: Bücher, Kapazität je Monat und die Regeln kommen von außen.
   Damit lässt er sich ohne Browser prüfen (tests/rechnen.test.mjs).
   Eine Spur ist eine Warteschlange eines Mediums (Hören oder Lesen) mit eigener Kapazität. */

/** Regeln von außen: rest = was noch offen ist (Minuten bzw. Seiten), reihe = Schlüssel der Reihe, band = Bandnummer (NaN: keine) */
export type Regeln = {
  rest: (b: any) => number;
  reihe: (b: any) => string;
  band: (b: any) => number;
};

export class Planer {
  r: Regeln;
  constructor(regeln: Regeln) {
    this.r = regeln;
  }
  /** Bände einer Reihe in Bandfolge bringen; die Plätze der Reihe in der Schlange bleiben
   * @param queue (wird verändert) */
  reihenSortieren(queue: any[]) {
    const {reihe, band} = this.r,
      g = {} as Record<string, number[]>;
    queue.forEach((b, i) => {
      if (b.status === 'run' || b.reOf) return;
      if (!(band(b) >= 1)) return;
      const s = reihe(b);
      (g[s] = g[s] || []).push(i);
    });
    for (const s in g) {
      const ix = g[s];
      if (ix.length < 2) continue;
      const bs = ix.map(i => queue[i]).sort((a, b) => band(a) - band(b) || a.order - b.order);
      ix.forEach((i, j) => (queue[i] = bs[j]));
    }
    return queue;
  }
  /** Reihen-Abstand: mindestens G andere Bücher zwischen zwei Bänden derselben Reihe (Reihenfolge bleibt)
   * @param queue @param G */
  abstand(queue: any[], G: number) {
    const {reihe, band} = this.r,
      out = [] as any[],
      wait = [] as any[],
      last = {} as Record<string, number>;
    let miss = 0;
    const sk = (b: any) => (b.reOf || b.status === 'run' || !(band(b) >= 1) ? '' : reihe(b));
    const take = (b: any) => {
      out.push(b);
      const s = sk(b);
      if (s) last[s] = out.length - 1;
    };
    const ok = (s: string) => last[s] == null || out.length - 1 - last[s] >= G;
    const flush = () => {
      let again = true;
      while (again) {
        again = false;
        const seen = new Set();
        for (let i = 0; i < wait.length; i++) {
          const s = sk(wait[i]);
          if (seen.has(s)) continue;
          seen.add(s);
          if (ok(s)) {
            take(wait.splice(i, 1)[0]);
            again = true;
            break;
          }
        }
      }
    };
    for (const b of queue) {
      flush();
      const s = sk(b);
      if (s && (!ok(s) || wait.some(w => sk(w) === s))) wait.push(b);
      else take(b);
    }
    flush();
    /* was nicht aufgeht, kommt ans Ende (in Reihenfolge) */
    for (const b of wait) {
      miss++;
      out.push(b);
    }
    return {out, miss};
  }
  /** Bücher der Reihe nach auf Monate verteilen. Ein Buch kommt in einen Monat, wenn dort noch mindestens
   * die Hälfte davon Platz hat; im laufenden Monat (start) muss die Hälfte ganz hineinpassen.
   * @param queue @param cap freie Menge im Monat k @param start laufender Monat
   * @returns */
  verteilen(queue: any[], cap: (k: number) => number, start: number) {
    const res = [];
    let k = start,
      used = 0;
    for (const b of queue) {
      const r = Math.max(this.r.rest(b), 1);
      let guard = 0;
      while (guard++ < 1200) {
        const c = cap(k);
        if (used > 0 ? used + r / 2 <= c : c > 0 && !(k === start && r / 2 > c)) break;
        k++;
        used = 0;
      }
      res.push({b, k});
      used += r;
    }
    return res;
  }
  /** eine ganze Spur: sortieren, Abstand halten, verteilen
   * @param queue @param cap @param start @param G Reihen-Abstand */
  spur(queue: any[], cap: (k: number) => number, start: number, G: number = 0) {
    this.reihenSortieren(queue);
    let miss = 0;
    if (G > 0) {
      const g = this.abstand(queue, G);
      queue.splice(0, queue.length, ...g.out);
      miss = g.miss;
    }
    return {res: this.verteilen(queue, cap, start), miss};
  }
}
/* ---------- .46: der ganze Plan und das Lücken-Füllen als Methoden ---------- */
/** Was der Planer von einem Buch braucht */
export interface PlanBuch {
  status: string;
  order: number;
  pinned?: boolean;
  medium?: string;
  /** Rückgabedatum (geliehen) */ rueck?: string;
  umfang: number;
}
/** Regeln für den ganzen Plan: zusätzlich zu rest/reihe/band */
export interface PlanRegeln<B> {
  offen: (b: B) => boolean;
  /** Monatsschlüssel (Jahr·12 + Monat−1) */ monat: (b: B) => number;
}
/** Ergebnis von plan(): Monat je Buch, verschobene Bücher, altes und neues Planende */
export interface PlanKern<B> {
  res: {b: B; k: number}[];
  resM: Record<string, {b: B; k: number}[]>;
  moved: {b: B; from: number; to: number; o?: number; fill?: boolean}[];
  endOld: number;
  endNew: number;
  gapMiss: number;
  /** freie Menge im Monat k je Medium (ohne die festgehaltenen Bücher) */ kapazitaet: (
    m: string
  ) => (k: number) => number;
}
/** Regeln fürs Lücken-Füllen (Abo-Kontingente, Guthaben, Reihen kommen von außen) */
export interface LueckenRegeln<B> {
  /** alle Bücher, die schon einen Monat haben (für „wo liegt was“) */ imPlan: B[];
  /** Kandidaten in Reihenfolge (oben auf der Merkliste zuerst) */ kandidaten: B[];
  /** darf b in Monat k? at: Monat je Buch nach dem neuen Plan */ darf: (
    b: B,
    k: number,
    at: Map<B, number>
  ) => boolean;
  /** vor dem Füllen: eigene Zähler aus dem Plan aufbauen */ beginn?: (at: Map<B, number>) => void;
  /** b wurde in Monat k gelegt (für eigene Zähler) */ gelegt?: (b: B, k: number) => void;
}
export const FILL_MIN = 180,
  FILL_TOL = 1.1;

/** OOP 4: Reihenfolge innerhalb einer Spur als Strategie (z. B. Leihbücher nach Rückgabedatum) */
export interface SpurOrdnung {
  ordnen<B extends PlanBuch>(spur: B[]): B[];
}
/** Leihfrist-Priorisierung: frühestes Rückgabedatum zuerst, sonst die bisherige Reihenfolge (stabil) */
export class LeihfristZuerst implements SpurOrdnung {
  ordnen<B extends PlanBuch>(spur: B[]) {
    return spur
      .map((b, i) => ({b, i}))
      .sort((x, y) => (x.b.rueck || '9999').localeCompare(y.b.rueck || '9999') || x.i - y.i)
      .map(x => x.b);
  }
}
/** Planer mit den Regeln fürs Ganze (offene Bücher, Monat) */
export class PlanRechner<B extends PlanBuch> extends Planer {
  p: PlanRegeln<B>;
  /** Ordnung je Medium (Standard: Lesen nach Leihfrist) */ ordnung: Record<string, SpurOrdnung>;
  constructor(
    regeln: Regeln,
    plan: PlanRegeln<B>,
    ordnung: Record<string, SpurOrdnung> = {lese: new LeihfristZuerst()}
  ) {
    super(regeln);
    this.p = plan;
    this.ordnung = ordnung;
  }
  /** Den ganzen Plan rechnen: festgehaltene Bücher bleiben, laufende zuerst, je Medium eine Spur;
   * bei Leihbüchern das früheste Rückgabedatum zuerst.
   * @param books alle Bücher @param cur laufender Monat
   * @param basis Kapazität je Medium und Monat (ohne Abzug) @param G Reihen-Abstand */
  plan(books: B[], cur: number, basis: (m: string, k: number) => number, G = 0): PlanKern<B> {
    const {offen, monat} = this.p,
      pinRem: Record<number, number> = {},
      pinM: Record<string, Record<number, number>> = {},
      queue: B[] = [];
    for (const b of books) {
      if (!offen(b)) continue;
      const k = monat(b);
      if (b.pinned && k >= cur) {
        pinRem[k] = (pinRem[k] || 0) + this.r.rest(b);
        const pm = (pinM[b.medium === 'lese' ? 'lese' : 'hoer'] ||= {});
        pm[k] = (pm[k] || 0) + this.r.rest(b);
      } else queue.push(b);
    }
    queue.sort((a, b) => {
      const ra = a.status === 'run' && monat(a) <= cur,
        rb = b.status === 'run' && monat(b) <= cur;
      return Number(rb) - Number(ra) || monat(a) - monat(b) || a.order - b.order;
    });
    const spuren = nachMedium(queue) as Record<string, B[]>,
      kapazitaet = (m: string) => (k: number) => basis(m, k) - ((pinM[m] || {})[k] || 0);
    const res: {b: B; k: number}[] = [],
      resM: Record<string, {b: B; k: number}[]> = {};
    let gapMiss = 0;
    for (const m of Object.keys(spuren)) if (this.ordnung[m]) spuren[m] = this.ordnung[m].ordnen(spuren[m]);
    for (const m of Object.keys(spuren)) {
      if (!spuren[m].length) continue;
      const sp = this.spur(spuren[m], kapazitaet(m), cur, G);
      resM[m] = sp.res;
      res.push(...sp.res);
      gapMiss += sp.miss;
    }
    let endOld = -1,
      endNew = -1,
      seqE = 0,
      seqL = 0;
    const moved: PlanKern<B>['moved'] = [];
    for (const b of books) if (offen(b)) endOld = Math.max(endOld, monat(b));
    for (const k2 in pinRem) endNew = Math.max(endNew, +k2);
    for (const x of res) {
      endNew = Math.max(endNew, x.k);
      const old = monat(x.b);
      if (x.k !== old) moved.push({b: x.b, from: old, to: x.k, o: x.k > old ? -1e6 + ++seqL * 10 : 1e6 + ++seqE * 10});
    }
    return {res, resM, moved, endOld, endNew, gapMiss, kapazitaet};
  }
  /** Lücken füllen: freie Zeit je Monat (nach dem laufenden bis last) mit Kandidaten von oben füllen,
   * solange mindestens FILL_MIN frei ist; ein Buch darf bis FILL_TOL-mal so lang sein wie die Lücke.
   * @param res Ergebnis der Spur @param cap freie Menge je Monat @param cur @param last @param L Regeln */
  luecken(res: {b: B; k: number}[], cap: (k: number) => number, cur: number, last: number, L: LueckenRegeln<B>) {
    const used: Record<number, number> = {},
      at = new Map<B, number>();
    for (const x of res) at.set(x.b, x.k);
    for (const b of L.imPlan) if (!at.has(b)) at.set(b, this.p.monat(b));
    for (const x of res) used[x.k] = (used[x.k] || 0) + Math.max(this.r.rest(x.b), 1);
    if (L.beginn) L.beginn(at);
    const out: {b: B; k: number}[] = [];
    for (let k = cur + 1; k <= last; k++) {
      let free = cap(k) - (used[k] || 0);
      while (free >= FILL_MIN) {
        const b = L.kandidaten.find(x => !at.has(x) && x.umfang > 0 && x.umfang <= free * FILL_TOL && L.darf(x, k, at));
        if (!b) break;
        at.set(b, k);
        out.push({b, k});
        free -= b.umfang;
        used[k] = (used[k] || 0) + b.umfang;
        if (L.gelegt) L.gelegt(b, k);
      }
    }
    return out;
  }
}
/** Schlange nach Medium aufteilen (unbekannt: Hören) @param queue */
export function nachMedium(queue: any[]) {
  const o = {hoer: []} as Record<string, any[]>;
  for (const b of queue) (o[b.medium === 'lese' ? 'lese' : 'hoer'] ||= []).push(b);
  return o;
}
