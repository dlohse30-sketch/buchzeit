/* BuchZeit – fortschrittsfelder (Etappe 55): Fachlogik zu Kapitel/Track und Restzeit, ohne DOM und ohne Texte.
   Alle Felder sind freiwillig; leere Felder werden nicht gespeichert und zählen nie als „Fehlende Angaben“. */

/** freiwillige Angaben am Buch: wo man gerade ist */
export interface FortschrittsFelder {
  /** Kapitel oder Track, frei eingetragen (z. B. „12“ oder „Kapitel 12 – Der Turm“) */ trackFreitext?: string;
  /** Minuten innerhalb des Tracks */ trackPosition?: number;
  /** Anzahl der Kapitel bzw. Tracks */ tracksGesamt?: number;
  /** Zeitpunkt der letzten Aktualisierung (ms) – für die Vorauswahl */ zuletztAktualisiert?: number;
  /** Notiz „wo war ich?“ */ merkhilfe?: string;
}
export const FELDER = ['trackFreitext', 'trackPosition', 'tracksGesamt', 'zuletztAktualisiert', 'merkhilfe'] as const;

const ganz = (x: unknown, min: number, max: number) => {
  const n = Math.round(+(x as number));
  return Number.isFinite(n) && n >= min && n <= max ? n : 0;
};
/** nur gültige, ausgefüllte Felder @param o beliebige Eingabe (Formular, Datei, Drive) */
export function felderAus(o: Record<string, unknown> | FortschrittsFelder): FortschrittsFelder {
  const r = o as Record<string, unknown>,
    f: FortschrittsFelder = {},
    text = (x: unknown, n: number) =>
      typeof x === 'string' || typeof x === 'number' ? String(x).trim().slice(0, n) : '';
  const tr = text(r.trackFreitext, 80),
    mh = text(r.merkhilfe, 500),
    po = ganz(r.trackPosition, 1, 6000),
    ge = ganz(r.tracksGesamt, 1, 9999),
    za = ganz(r.zuletztAktualisiert, 1, 9e15);
  if (tr) f.trackFreitext = tr;
  if (po) f.trackPosition = po;
  if (ge) f.tracksGesamt = ge;
  if (za) f.zuletztAktualisiert = za;
  if (mh) f.merkhilfe = mh;
  return f;
}
/** Nummer, wenn dort eine reine Zahl steht (sonst 0) */
export const trackNummer = (s: string | undefined) => (/^\d{1,4}$/.test((s || '').trim()) ? +(s as string) : 0);
/** „+1 Kapitel“: nur bei einer reinen Zahl und höchstens bis zur Gesamtzahl; sonst null */
export function naechsterTrack(s: string | undefined, gesamt = 0): string | null {
  const n = trackNummer(s);
  return n && (!gesamt || n < gesamt) ? String(n + 1) : null;
}
/** Restzeit und wie sicher sie ist */
export interface RestzeitErgebnis {
  art: 'exakt' | 'geschaetzt' | 'unbekannt';
  /** Minuten bis zum Ende (unbekannt: 0) */ minuten: number;
}
/** Restzeit aus Länge und Stand */
export const restzeit = (b: {umfang: number; stand: number}): RestzeitErgebnis =>
  b.umfang > 0 ? {art: 'exakt', minuten: Math.max(0, b.umfang - b.stand)} : {art: 'unbekannt', minuten: 0};
/** Restzeit aus der Kapitelzahl – immer nur geschätzt (Kapitel sind verschieden lang) */
export function restzeitAusTrack(b: {umfang: number} & FortschrittsFelder): RestzeitErgebnis {
  const n = trackNummer(b.trackFreitext),
    g = b.tracksGesamt || 0;
  if (!(b.umfang > 0) || !n || !g || n > g) return {art: 'unbekannt', minuten: 0};
  const gehoert = Math.min(b.umfang, Math.round(((n - 1) / g) * b.umfang) + (b.trackPosition || 0));
  return {art: 'geschaetzt', minuten: b.umfang - gehoert};
}
/** zuletzt gehörtes bzw. gelesenes Buch einer Liste (ohne Zeitpunkt: null) */
export function zuletztAktualisiert<T extends FortschrittsFelder>(L: T[]): T | null {
  return L.reduce<T | null>(
    (a, b) => ((b.zuletztAktualisiert || 0) > ((a && a.zuletztAktualisiert) || 0) ? b : a),
    null
  );
}
/** Felder, die eine ältere App-Version verworfen hat, zurückholen. Hat das ältere Gerät den Stand verändert, passt das
 * gemerkte Kapitel nicht mehr – dann bleiben nur Merkhilfe und Kapitelzahl. */
export function felderRetten<T extends FortschrittsFelder & {stand?: number}>(fern: T, hier: T): T {
  const nur = fern.stand === hier.stand ? FELDER : (['tracksGesamt', 'merkhilfe'] as const);
  for (const f of nur)
    if (fern[f] === undefined && hier[f] !== undefined) (fern as Record<string, unknown>)[f] = hier[f];
  return fern;
}
