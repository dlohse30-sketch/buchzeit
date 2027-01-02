/* BuchZeit – aenderung (.46): was nach einer Änderung an Büchern fachlich passiert – getrennt vom Speicher.
   Start- und Pausentage, Hörprotokoll bzw. Lesetagebuch, neu fertige Bücher und die Meldung dazu
   (Erfolge, Aufgaben). Der Speicher ruft das nur auf; er selbst merkt sich, speichert und gleicht ab. */
import {drawSheet} from './anschluss.js';
import {achEvents} from './anschluss.js';
import {afterDone} from './anschluss.js';
import {okLogDay, logDelta} from './grundlagen.js';
import {t} from './sprache.js';
import {Book} from './modell.js';
import {$, S, dayNum, heardOf, today} from './grundlagen.js';
import {V} from './zustand.js';

/** Bücher mit ihrem Stand vor der Änderung vergleichen und die Folgen eintragen
 * @param before id → JSON des Buchs vorher @returns IDs der Bücher, die jetzt neu fertig sind */
export function buchAenderungen(before: Map<string, string>): string[] {
  const td = today(),
    newIds: string[] = [];
  let dl = 0;
  const dlx: Record<string, any> = {};
  for (const b of S.books) {
    const o = before.get(b.id),
      ob = o ? JSON.parse(o) : null;
    if (!ob || o === JSON.stringify(b)) continue;
    if (!b.start && b.status !== 'done' && heardOf(b) > 0) b.start = heardOf(ob) > 0 ? ob.upd || td : td;
    if (b.status === 'pause' && ob.status !== 'pause') b.pausedAt = td;
    if (ob.status === 'pause' && b.status !== 'pause') {
      if (b.pausedAt) b.pauseDays = (b.pauseDays || 0) + Math.max(0, dayNum(td) - dayNum(b.pausedAt));
      b.pausedAt = '';
    }
    {
      let dh = V.nolog && V.nolog.has(b.id) ? 0 : heardOf(b) - heardOf(ob);
      if (Book.kalenderUnveraendert(ob, b, td, dh)) dh = 0;
      if (dh) {
        let k = null;
        if (b.status === 'done' && b.done && (ob.status !== 'done' || b.done !== ob.done)) k = b.done;
        else if (b.upd) k = b.upd;
        else k = td;
        if (k && b.medium === 'lese') {
          /* Lesen: Seiten ins Lesetagebuch (nie ins Hörprotokoll) */
          const v = Math.max(0, (S.leseLog[k] || 0) + dh);
          if (v) S.leseLog[k] = v;
          else delete S.leseLog[k];
        } else if (k && okLogDay(k)) {
          if (k === td) dl += dh;
          else dlx[k] = (dlx[k] || 0) + dh;
        }
      }
    }
    if (b.status === 'done' && ob.status !== 'done') newIds.push(b.id);
  }
  if (dl) logDelta(dl);
  for (const k in dlx) logDelta(dlx[k], k);
  return newIds;
}
/** Zusatz zur Meldung nach einer Änderung: Glückwunsch zu fertigen Büchern bzw. erreichte Aufgaben
 * @param before @param newIds */
export function nachAenderungMeldung(before: Map<string, string>, newIds: string[]): string {
  let extra = '';
  if (newIds.length) {
    try {
      extra = afterDone(
        [...before.values()].map(x => JSON.parse(x)),
        newIds
      );
    } catch (e) {}
  } else {
    try {
      const q = achEvents();
      if (q.length)
        extra = q.map(e => (e.q ? t('sp2.aufgabe') + ' ' + e.x : e.draw != null ? e.t : e.t + ': ' + e.x)).join(' · ');
      const d = q.find(e => e.draw != null);
      if (d)
        setTimeout(() => {
          if ($('#ov2').classList.contains('hide')) drawSheet(d.draw);
        }, 500);
    } catch (e) {}
  }
  return extra;
}
