/* BuchZeit – buchungen (Etappe 61): weitere Ausgaben neben Abos und Buchpreisen – Nachkauf-Guthaben, Audible-Direktkauf,
   externe Käufe. Fachlogik ohne DOM und Texte. Abgleich je Eintrag nach Zeitstempel, Gelöschtes bleibt als „weg“.
   Keine Doppelzählung: Gehört eine Buchung zu einem Buch, das selbst einen Preis hat, zählt nur der Buchpreis. */
export type BuchungsArt = 'guthaben' | 'audible' | 'extern' | 'eingeloest';
/** Arten mit Geldbetrag */
export const BUCHUNGS_ARTEN: readonly BuchungsArt[] = ['guthaben', 'audible', 'extern'];
/** dazu „eingeloest“ (Etappe 63): Buch mit Guthaben gekauft – kostet nichts extra, das Guthaben ist schon bezahlt */
const ALLE_ARTEN: readonly BuchungsArt[] = [...BUCHUNGS_ARTEN, 'eingeloest'];
export interface Buchung {
  id: string;
  art: BuchungsArt;
  /** Kaufdatum JJJJ-MM-TT */ d: string;
  /** Betrag in Cent */ c: number;
  /** Anzahl Guthaben (nur guthaben) */ n?: number;
  /** wofür, Händler */ text?: string;
  /** zugehöriges Buch */ buch?: string;
  /** über „Gekauft“ entstanden: ↶ nimmt den Eintrag mit zurück */ kauf?: boolean;
  /** zuletzt geändert */ t: number;
  weg?: boolean;
}
const ganz = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
/** geprüfter Eintrag oder null */
export function buchungAus(o: unknown): Buchung | null {
  const v = (o || {}) as Record<string, unknown>,
    id = String(v.id || ''),
    t = ganz(v.t, 0, 9e15) || 0;
  if (!/^[\w-]{1,40}$/.test(id)) return null;
  if (v.weg === true) return {id, art: 'extern', d: '', c: 0, t, weg: true};
  const c = v.art === 'eingeloest' ? 0 : ganz(v.c, 1, 10000000);
  if (c === null || !ALLE_ARTEN.includes(v.art as BuchungsArt) || !/^\d{4}-\d\d-\d\d$/.test(String(v.d || '')))
    return null;
  const n = v.art === 'guthaben' ? ganz(v.n, 1, 99) : null,
    text = String(v.text || '')
      .trim()
      .slice(0, 80),
    buch = v.art !== 'guthaben' && /^[\w-]{1,60}$/.test(String(v.buch || '')) ? String(v.buch) : '';
  return {
    id,
    art: v.art as BuchungsArt,
    d: String(v.d),
    c,
    ...(n ? {n} : {}),
    ...(text ? {text} : {}),
    ...(buch ? {buch} : {}),
    ...(v.kauf === true ? {kauf: true} : {}),
    t
  };
}
/** zwei Stände zusammenführen: je ID gewinnt der neuere, bei Gleichstand das Löschen */
export function buchungenZusammen(hier: readonly unknown[], fern: readonly unknown[]): Buchung[] {
  const m = new Map<string, Buchung>();
  for (const o of [...hier, ...fern]) {
    const b = buchungAus(o);
    if (!b) continue;
    const a = m.get(b.id);
    if (!a || b.t > a.t || (b.t === a.t && b.weg)) m.set(b.id, b);
  }
  return [...m.values()].sort((a, b) => b.d.localeCompare(a.d) || a.id.localeCompare(b.id)).slice(0, 2000);
}
export interface BuchungsSumme {
  summe: number;
  /** c Cent, n Einträge, s Stück (Guthaben) */ jeArt: Record<BuchungsArt, {c: number; n: number; s: number}>;
  /** nicht gezählt, weil der Preis schon beim Buch steht */ beimBuch: number;
}
/** Summe im Zeitraum @param L @param a @param b Monatsschlüssel @param preisBeimBuch hat das Buch selbst einen Preis? */
export function buchungsSumme(
  L: readonly Buchung[],
  a: number,
  b: number,
  preisBeimBuch: (id: string) => boolean,
  passt: (x: Buchung) => boolean = () => true
): BuchungsSumme {
  const null3 = () => ({c: 0, n: 0, s: 0}),
    jeArt = {guthaben: null3(), audible: null3(), extern: null3(), eingeloest: null3()};
  let summe = 0,
    beimBuch = 0;
  for (const x of L) {
    if (x.weg) continue;
    const k = +x.d.slice(0, 4) * 12 + +x.d.slice(5, 7) - 1;
    if (k < a || k > b || !passt(x)) continue;
    if (x.buch && preisBeimBuch(x.buch)) {
      beimBuch++;
      continue;
    }
    jeArt[x.art].c += x.c;
    jeArt[x.art].n++;
    jeArt[x.art].s += x.n || 0;
    summe += x.c;
  }
  return {summe, jeArt, beimBuch};
}
/** Käufe zurücknehmen, deren Buch nach ↶ wieder „nicht vorhanden“ ist @returns neue Liste und Zahl der Guthaben, die
 * damit wieder frei sind */
export function kaeufeZurueck(L: readonly Buchung[], vorhanden: (id: string) => boolean, jetzt: number) {
  let guthaben = 0;
  const neu = L.map(x => {
    if (x.weg || !x.kauf || !x.buch || vorhanden(x.buch)) return x;
    if (x.art === 'eingeloest') guthaben++;
    return {...x, weg: true, t: Math.max(jetzt, x.t + 1)};
  });
  return {neu, guthaben, geaendert: neu.some((x, i) => x !== L[i])};
}
