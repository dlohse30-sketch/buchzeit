/* BuchZeit – planfilter (Etappe 62): der Plan nutzt dieselbe Filterleiste wie die Listen. Ein BuchFilter mit den Feldern
   Format, Status, Liste, Quelle und „Nur“ (vorhanden, zu prüfen); alles lässt sich kombinieren.
   PLAN_Z.filter, medF und query bleiben als Kurzform erhalten (andere Ansichten springen damit in den Plan):
   Lesen und Schreiben gehen an den BuchFilter. */
import {renderList} from './anschluss.js';
import {S, isWish} from './grundlagen.js';
import {PLAN_Z} from './zustand.js';
import {erstelleFilterKontext} from './filterkontext.js';
import type {FilterFeld} from './buchfilter.js';
import {sprache} from './sprache.js';

const STAND = ['open', 'run', 'pause', 'done', 'dnf'],
  QUELLE = ['aud', 'spo', 'ku'];
/** welche Werte es gibt, hängt von Modus und Büchern ab: Grundstatus immer, der Rest gehört zu seinen Gruppen */
function werte(f: FilterFeld): string[] | undefined {
  if (f === 'format') return S.books.some(b => b.medium === 'lese') ? ['hoer', 'lese', 'ebook'] : [];
  if (f === 'stand') return S.hat('profi') ? STAND : ['open', 'run', 'done'];
  if (f === 'nur') return S.hat('profi') ? ['owned', 'chk'] : [];
  if (f === 'liste') return S.hat('details') ? undefined : [];
  if (f === 'quelle' && !S.hat('abos')) return [];
  return undefined;
}
export const PLANF = erstelleFilterKontext({
  id: 'pf',
  qId: 'q',
  felder: ['format', 'stand', 'liste', 'quelle', 'nur'],
  buecher: () => S.books.filter(b => !isWish(b)),
  beiAenderung: () => renderList(),
  werte
});
const F = PLANF.filter;
/** Kurzform lesen: '' → all, ein Feld → sein Wert */
function kurz() {
  const a = F.auswahl;
  return a.stand || a.quelle || a.nur || (a.liste ? 'tag:' + a.liste : '') || 'all';
}
function kurzSetzen(w: string) {
  for (const f of ['stand', 'quelle', 'nur', 'liste'] as const) F.setzen(f, '');
  if (STAND.includes(w)) F.setzen('stand', w);
  else if (w.startsWith('tag:')) F.setzen('liste', w.slice(4));
  else if (w === 'owned' || w === 'chk') F.setzen('nur', w);
  else if (QUELLE.includes(w)) F.setzen('quelle', w);
}
Object.defineProperties(PLAN_Z, {
  filter: {get: kurz, set: kurzSetzen, enumerable: true},
  medF: {
    get: () => F.auswahl.format || 'all',
    set: (w: string) => F.setzen('format', w === 'all' ? '' : w),
    enumerable: true
  },
  query: {get: () => F.auswahl.q || '', set: (w: string) => F.setzen('q', w), enumerable: true},
  filterOffen: {
    get: () => PLANF.leiste.steuerung.offen,
    set: (an: boolean) => (PLANF.leiste.steuerung.offen = an),
    enumerable: true
  }
});
/** Leiste über dem Plan: einmal gezeichnet, danach nur aufgefrischt (Suchfeld behält den Cursor) */
export function planLeisteZeigen() {
  const w = document.getElementById('planfl');
  if (!w) return;
  /* kein Buch zum Lesen mehr da: der Format-Filter hätte keinen Knopf mehr */
  if (F.auswahl.format && !S.books.some(b => b.medium === 'lese')) F.setzen('format', '');
  if (w.dataset.l !== sprache()) {
    w.dataset.l = sprache();
    PLANF.leiste.render(w);
  } else PLANF.leiste.auffrischen();
}
