/* BuchZeit – tierzeitraum (Etappe 64): Zeitraum einer Tier-Liste. Fachlogik ohne DOM und ohne Texte.
   Gerechnet wird in ganzen Monaten nach dem Fertig-Datum. Ein volles Kalenderjahr bleibt als `jahr` gespeichert – so
   versteht es auch eine ältere App-Version; alles andere steht in `von` und `bis` (JJJJ-MM). */

export type TierZeitraum = {jahr?: number; von?: string; bis?: string};
/** Vorauswahl in Anzeige-Reihenfolge; dazu kommt „eigen“ */
export const ZEIT_WAHL = ['monat', 'vormonat', 'jahr', 'vorjahr', 'm12', 'alles'] as const;
export type ZeitWahl = (typeof ZEIT_WAHL)[number] | 'eigen';

const gueltig = (x: unknown): x is string => typeof x === 'string' && /^(19|2\d)\d\d-(0[1-9]|1[0-2])$/.test(x);
const plus = (m: string, n: number) => {
  const k = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};
/** nur Gültiges, von vor bis, volles Jahr als `jahr` @param o beliebige Eingabe (Formular, Datei, Drive) */
export function zeitraumAus(o: {jahr?: unknown; von?: unknown; bis?: unknown}): TierZeitraum {
  if (typeof o.jahr === 'number' && o.jahr > 1900 && o.jahr < 3000) return {jahr: Math.round(o.jahr)};
  let von = gueltig(o.von) ? o.von : '',
    bis = gueltig(o.bis) ? o.bis : '';
  if (von && bis && von > bis) [von, bis] = [bis, von];
  if (von.endsWith('-01') && bis === von.slice(0, 4) + '-12') return {jahr: +von.slice(0, 4)};
  return {...(von ? {von} : {}), ...(bis ? {bis} : {})};
}
/** Vorauswahl → feste Monate (wandert später nicht mit, sonst fielen eingeordnete Bücher heraus)
 * @param heute JJJJ-MM-TT */
export function zeitraumFuer(w: ZeitWahl, heute: string): TierZeitraum {
  const m = heute.slice(0, 7),
    y = +heute.slice(0, 4);
  if (w === 'monat') return {von: m, bis: m};
  if (w === 'vormonat') return {von: plus(m, -1), bis: plus(m, -1)};
  if (w === 'jahr') return {jahr: y};
  if (w === 'vorjahr') return {jahr: y - 1};
  if (w === 'm12') return zeitraumAus({von: plus(m, -11), bis: m});
  return {};
}
/** welche Vorauswahl passt zu einem gespeicherten Zeitraum? */
export function wahlVon(z: TierZeitraum, heute: string): ZeitWahl {
  const s = (x: TierZeitraum) => [x.jahr || '', x.von || '', x.bis || ''].join('|');
  return ZEIT_WAHL.find(w => s(zeitraumFuer(w, heute)) === s(z)) || 'eigen';
}
/** Fertig-Datum im Zeitraum? */
export function imZeitraum(z: TierZeitraum, done = '') {
  const m = done.slice(0, 7);
  if (z.jahr && m.slice(0, 4) !== String(z.jahr)) return false;
  if (z.von && m < z.von) return false;
  return !(z.bis && (!m || m > z.bis));
}
