/* BuchZeit – planer: reiner Rechen-Baustein fürs Umplanen (Etappe 10).
   Kennt weder Bildschirm noch Speicher: Bücher, Kapazität je Monat und die Regeln kommen von außen.
   Damit lässt er sich ohne Browser prüfen (tests/rechnen.test.mjs).
   Eine Spur ist eine Warteschlange eines Mediums (Hören oder Lesen) mit eigener Kapazität. */

/**
 * @typedef {{
 *   rest: (b: any) => number,
 *   reihe: (b: any) => string,
 *   band: (b: any) => number
 * }} Regeln  rest: was noch offen ist (Minuten bzw. Seiten); reihe: Schlüssel der Reihe; band: Bandnummer (NaN: keine)
 */

export class Planer {
  /** @param {Regeln} regeln */
  constructor(regeln) {
    this.r = regeln;
  }
  /** Bände einer Reihe in Bandfolge bringen; die Plätze der Reihe in der Schlange bleiben
   * @param {any[]} queue (wird verändert) */
  reihenSortieren(queue) {
    const {reihe, band} = this.r,
      g = /** @type {Record<string, number[]>} */ ({});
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
   * @param {any[]} queue @param {number} G */
  abstand(queue, G) {
    const {reihe, band} = this.r,
      out = /** @type {any[]} */ ([]),
      wait = /** @type {any[]} */ ([]),
      last = /** @type {Record<string, number>} */ ({});
    let miss = 0;
    const sk = (/** @type {any} */ b) => (b.reOf || b.status === 'run' || !(band(b) >= 1) ? '' : reihe(b));
    const take = (/** @type {any} */ b) => {
      out.push(b);
      const s = sk(b);
      if (s) last[s] = out.length - 1;
    };
    const ok = (/** @type {string} */ s) => last[s] == null || out.length - 1 - last[s] >= G;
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
   * @param {any[]} queue @param {(k: number) => number} cap freie Menge im Monat k @param {number} start laufender Monat
   * @returns {{b: any, k: number}[]} */
  verteilen(queue, cap, start) {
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
   * @param {any[]} queue @param {(k: number) => number} cap @param {number} start @param {number} [G] Reihen-Abstand */
  spur(queue, cap, start, G = 0) {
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
/** Schlange nach Medium aufteilen (unbekannt: Hören) @param {any[]} queue */
export function nachMedium(queue) {
  const o = /** @type {Record<string, any[]>} */ ({hoer: []});
  for (const b of queue) (o[b.medium === 'lese' ? 'lese' : 'hoer'] ||= []).push(b);
  return o;
}
