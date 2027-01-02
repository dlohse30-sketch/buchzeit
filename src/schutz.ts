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
 * eigenen stehen und werden gleich wieder geschrieben) */
export const KENNUNG = 4;

type Datei = {k?: unknown; settings?: unknown} | null | undefined;
type SchutzBuch = {eindr?: string[]; stand?: number} & FortschrittsFelder;
type SchutzTier = {id: string; weg?: boolean; nur?: {an: string[]; aus: string[]}};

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
  /** feste Auswahl der Tier-Listen zurückholen, die eine ältere Version verworfen hat
   * @param nachher zusammengeführte Listen (werden ergänzt) @param vorher Auswahl je Liste vor dem Abgleich */
  tiers(nachher: SchutzTier[], vorher: Map<string, SchutzTier['nur']>) {
    if (this.k >= 2) return;
    for (const T of nachher) {
      const n = vorher.get(T.id);
      if (n && !T.nur && !T.weg) T.nur = n;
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
