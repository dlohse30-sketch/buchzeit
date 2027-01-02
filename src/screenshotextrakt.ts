/* BuchZeit – screenshotextrakt (Etappe 57): Kapitel, Zeit im Track, Restzeit und Trackzahl aus dem erkannten Text eines
   Player-Screenshots (Audible, Spotify). Rechnet ohne KI, ohne DOM und ohne Texte; gespeichert wird hier nichts. */

/** was sich aus dem Bild lesen ließ – alles freiwillig */
export interface ScreenshotExtrakt {
  /** Nummer des Kapitels bzw. Tracks */ kapitel?: number;
  /** Anzahl der Kapitel bzw. Tracks („Kapitel 12 von 40“) */ tracksGesamt?: number;
  /** Minuten im Track */ trackMinuten?: number;
  /** Minuten bis zum Ende des Buchs */ restMinuten?: number;
}
/** Zeitangaben vereinheitlichen */
export const FortschrittNormalisierer = {
  /** „12:57“ (Minuten:Sekunden) oder „1:02:57“ → ganze Minuten, unlesbar null */
  uhr(s: string): number | null {
    const m = s.trim().match(/^[-–−]?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
    if (!m || +m[3] > 59 || (m[1] && +m[2] > 59)) return null;
    return (m[1] ? +m[1] * 60 : 0) + +m[2];
  },
  nummer(s: string | undefined): number | undefined {
    const n = s ? +s : 0;
    return Number.isInteger(n) && n > 0 && n < 10000 ? n : undefined;
  }
};
const KAP =
  /(?:^|[^\p{L}])(?:kapitel|chapter|track|titel|folge|глава|трек)\s*(\d{1,4})(?:\s*(?:\/|von|of|из)\s*(\d{1,4}))?(?!\d|\s*(?:min|std|h\b))/iu;
const ZEIT = /[-–−]?\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/g;
/** @param text erkannter Text @param rest Restzeit, die der Player-Parser schon gelesen hat (Minuten oder null) */
export function extrakt(text: string, rest: number | null = null): ScreenshotExtrakt {
  const e: ScreenshotExtrakt = {},
    L = String(text || '')
      .split(/\r?\n/)
      .map(x => x.trim());
  let wo = -1;
  for (let i = L.length - 1; i >= 0; i--) {
    const m = L[i].match(KAP);
    if (!m) continue;
    e.kapitel = FortschrittNormalisierer.nummer(m[1]);
    const g = FortschrittNormalisierer.nummer(m[2]);
    if (g) e.tracksGesamt = g;
    wo = i;
    break;
  }
  /* Zeit im Track: „12:57 … -12:21“ – erste Zeit ohne Minus in einer Zeile mit Gegenstück (sonst wäre es die Uhr oben) */
  for (let i = L.length - 1; i > Math.max(0, wo); i--) {
    const z = L[i].match(ZEIT) || [];
    if (z.length < 2 || !/[-–−]/.test(z[z.length - 1])) continue;
    const u = FortschrittNormalisierer.uhr(z[0]);
    if (u !== null) e.trackMinuten = u;
    break;
  }
  if (rest !== null && rest >= 0) e.restMinuten = rest;
  return e;
}
export type Auffaelligkeit = 'restZuLang' | 'rueckwaerts' | 'sprung' | 'kapitelZuHoch';
/** passt das Gelesene zum Buch? Liefert nur Hinweise, entscheidet nichts */
export const PlausibilitaetsPruefer = {
  /** ab so vielen Minuten auf einmal wird nachgefragt */ SPRUNG: 12 * 60,
  pruefen(e: ScreenshotExtrakt, b: {umfang: number; stand: number; tracksGesamt?: number}): Auffaelligkeit[] {
    const L: Auffaelligkeit[] = [],
      r = e.restMinuten;
    if (r !== undefined && b.umfang > 0) {
      if (r > b.umfang) L.push('restZuLang');
      else if (b.umfang - r < b.stand - 1) L.push('rueckwaerts');
      else if (b.umfang - r - b.stand > this.SPRUNG) L.push('sprung');
    }
    const g = e.tracksGesamt || b.tracksGesamt || 0;
    if (e.kapitel && g && e.kapitel > g) L.push('kapitelZuHoch');
    return L;
  }
};
