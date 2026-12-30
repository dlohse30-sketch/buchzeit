/* BuchZeit – eindruecke: Eindrücke als freie Tags (hardcover-ideen, Teil 2b). Fachlogik ohne DOM und ohne Texte.
   Ein Buch trägt in `eindr` weiter die festen Schlüssel (spannend, düster …) und zusätzlich freie Wörter für Tempo,
   Stimmung und Ton (z. B. „schnell“, „episch“). Alte Sicherungen (nur Schlüssel) bleiben gültig; ältere App-Versionen
   übernehmen beim Laden nur die festen Schlüssel. Getrennt vom Genre und von den eigenen Listen. */

/** höchstens so viele freie Eindrücke je Buch und so lang */
export const EINDR_FREI_MAX = 10,
  EINDR_LAENGE = 24;
/** ein freies Wort säubern: Leerraum zusammenfassen, kürzen */
export const eindrName = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, EINDR_LAENGE) : '';

/**
 * Eindrücke säubern: feste Schlüssel in fester Reihenfolge, danach freie Wörter (ohne Doppelte, Groß/klein egal,
 * keine, die wie ein fester Schlüssel heißen)
 * @param v gespeicherter Wert @param feste die festen Schlüssel (EINDRUECKE)
 */
export function eindrAus(v: unknown, feste: readonly string[]): string[] {
  if (!Array.isArray(v)) return [];
  const fest = feste.filter(k => v.includes(k)),
    gesehen = new Set(feste.map(k => k.toLowerCase())),
    frei: string[] = [];
  for (const x of v) {
    if (feste.includes(x)) continue;
    const s = eindrName(x),
      k = s.toLowerCase();
    if (!s || gesehen.has(k) || frei.length >= EINDR_FREI_MAX) continue;
    gesehen.add(k);
    frei.push(s);
  }
  return [...fest, ...frei];
}

export interface EindruckBuch {
  eindr?: string[];
  medium?: string;
  fmt?: string;
  umfang?: number;
}
/** Merkliste-Filter: Eindruck, Format, Länge – alle drei kombinierbar ('' = egal) */
export interface EindruckAuswahl {
  /** fester Schlüssel oder freies Wort */ ei?: string;
  /** 'hoer' | 'lese' | 'ebook' */ format?: string;
  /** 'kurz' | 'lang' */ laenge?: string;
}
/** Grenze „kurz“: Hörbuch unter 6 Std., Buch unter 250 Seiten */
export const KURZ_MIN = 360,
  KURZ_SEITEN = 250;

export class EindruckFilter {
  constructor(public auswahl: EindruckAuswahl = {}) {}
  get aktiv() {
    const a = this.auswahl;
    return !!(a.ei || a.format || a.laenge);
  }
  static kurz(b: EindruckBuch) {
    const u = +(b.umfang || 0);
    return u > 0 && u < (b.medium === 'lese' ? KURZ_SEITEN : KURZ_MIN);
  }
  passt(b: EindruckBuch) {
    const a = this.auswahl;
    if (a.ei) {
      const k = a.ei.toLowerCase();
      if (!(b.eindr || []).some(x => x.toLowerCase() === k)) return false;
    }
    if (a.format === 'hoer' && b.medium === 'lese') return false;
    if (a.format === 'lese' && b.medium !== 'lese') return false;
    if (a.format === 'ebook' && !(b.medium === 'lese' && b.fmt === 'ebook')) return false;
    if (a.laenge === 'kurz' && !EindruckFilter.kurz(b)) return false;
    if (a.laenge === 'lang' && (EindruckFilter.kurz(b) || !(b.umfang || 0))) return false;
    return true;
  }
  /** freie Eindrücke aller Bücher, häufigste zuerst (für Vorschläge und Filter) @param B @param feste */
  static freie(B: EindruckBuch[], feste: readonly string[]) {
    const n = new Map<string, {t: string; n: number}>();
    for (const b of B)
      for (const x of b.eindr || []) {
        if (feste.includes(x)) continue;
        const k = x.toLowerCase(),
          e = n.get(k);
        if (e) e.n++;
        else n.set(k, {t: x, n: 1});
      }
    return [...n.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'de')).map(x => x.t);
  }
}
