/* BuchZeit – schutz: Drive-Schutz gegen alte App-Versionen (Etappe 51). Fachlogik ohne DOM und ohne Texte.
   Beide Drive-Dateien (Plan und Cover) tragen eine Kennung `k`. Fehlt sie oder ist sie kleiner, hat zuletzt ein Gerät
   mit einer älteren Version geschrieben – und dabei Angaben verworfen, die es nicht kennt. Dann holt dieses Gerät sie
   aus dem eigenen Stand zurück und schreibt die Datei gleich wieder vollständig.
   Kommen neue abgeglichene Felder dazu: KENNUNG erhöhen und hier ergänzen, was bei einer kleineren zu retten ist. */
import {eindrAus} from './eindruecke.js';
import {felderRetten} from './fortschrittsfelder.js';
import type {FortschrittsFelder} from './fortschrittsfelder.js';

/** 1: Etappe 51 (freie Eindrücke, Listen mit früheren Namen, Cover-Zusätze) · 2: Etappe 52 (feste Auswahl der Tier-Listen)
 * 3: Etappe 55 (Kapitel/Track, Merkhilfe) · 4: Etappe 61 (weitere Ausgaben; fehlen sie in der Datei, bleiben die
 * eigenen stehen und werden gleich wieder geschrieben) · 5: Etappe 64 (Zeitraum der Tier-Listen) */
export const KENNUNG = 5;

type Datei = {k?: unknown; settings?: unknown} | null | undefined;
type SchutzBuch = {eindr?: string[]; stand?: number} & FortschrittsFelder;
type SchutzTier = {
  id: string;
  weg?: boolean;
  nur?: {an: string[]; aus: string[]};
  filter?: {jahr?: number; von?: string; bis?: string};
};
/** Angaben einer Tier-Liste vor dem Abgleich */
export type TierVorher = Pick<SchutzTier, 'nur' | 'filter'>;

export class DriveSchutz {
  /** Kennung der gelesenen Datei (0 = ohne) */ readonly k: number;
  /** kennt freie Eindrücke (ab 2026.12.30.8; erkennbar am Listenverzeichnis, das es seitdem gibt) */
  private readonly freieWoerter: boolean;
  constructor(datei: Datei) {
    this.k = datei && Number.isFinite(+(datei.k as number)) ? +(datei.k as number) : 0;
    const st = datei && datei.settings;
    this.freieWoerter = this.k >= 1 || !!(st && typeof st === 'object' && (st as {ls?: unknown}).ls);
  }
  /** zuletzt hat eine ältere Version geschrieben */
  get alt() {
    return this.k < KENNUNG;
  }
  /** verworfene Angaben eines Buchs zurückholen @param fern aus Drive (wird ergänzt) @param hier eigener Stand
   * @param feste feste Eindruck-Schlüssel */
  buch<T extends SchutzBuch>(fern: T, hier: SchutzBuch | undefined, feste: readonly string[]): T {
    if (!hier) return fern;
    if (this.k < 3) felderRetten<SchutzBuch>(fern, hier);
    if (this.freieWoerter) return fern;
    const frei = (hier.eindr || []).filter(x => !feste.includes(x));
    if (frei.length) fern.eindr = eindrAus([...(fern.eindr || []), ...frei], feste);
    return fern;
  }
  /** Angaben der Tier-Listen zurückholen, die eine ältere Version verworfen hat: feste Auswahl (bis 1), Zeitraum (bis 4).
   * Hat das ältere Gerät selbst ein Jahr gewählt, gilt das.
   * @param nachher zusammengeführte Listen (werden ergänzt) @param vorher Angaben je Liste vor dem Abgleich */
  tiers(nachher: SchutzTier[], vorher: Map<string, TierVorher>) {
    for (const T of nachher) {
      const h = vorher.get(T.id);
      if (!h || T.weg) continue;
      if (this.k < 2 && h.nur && !T.nur) T.nur = h.nur;
      const z = h.filter,
        f = T.filter;
      if (this.k < 5 && z && f && (z.von || z.bis) && !f.jahr && !f.von && !f.bis) {
        if (z.von) f.von = z.von;
        if (z.bis) f.bis = z.bis;
      }
    }
  }
}

/** Zusatzangaben eines Covers (z. B. später „Buchausgabe“, „Platzhalter“): alles außer Bild und Zeit, nur kurze einfache
 * Werte – auch solche, die diese Version noch nicht kennt @param v gespeicherter oder gelesener Eintrag */
export function coverZusatz(v: Record<string, unknown> | null | undefined) {
  const o: Record<string, string | number | boolean> = {};
  let n = 0;
  for (const [k, x] of Object.entries(v || {})) {
    if (k === 'd' || k === 't' || !/^[a-z]{1,12}$/.test(k) || n >= 8) continue;
    if (
      (typeof x === 'string' && x.length <= 40) ||
      typeof x === 'boolean' ||
      (typeof x === 'number' && Number.isFinite(x))
    ) {
      o[k] = x;
      n++;
    }
  }
  return o;
}
