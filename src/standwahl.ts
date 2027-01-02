/* BuchZeit – standwahl: welche Bücher „Stand aktualisieren“ anbietet und der Umschalter Hören/Lesen (Etappe 54) */
import type {Buchartig} from './typen.js';
import {S, curK, kOf, isWish, isOpen} from './grundlagen.js';
import {Book} from './modell.js';
import {t} from './sprache.js';

/** Bücher zum Lesen, die gerade gelesen werden können (läuft, pausiert oder offen im Plan) – Laufende zuerst */
export function leseBuecher(): Book[] {
  return S.books
    .filter(b => b.medium === 'lese' && isOpen(b) && !b.reOf)
    .sort((a, b) => (a.status === 'run' ? 0 : 1) - (b.status === 'run' ? 0 : 1) || b.stand - a.stand);
}
export function standCands() {
  const cur = curK(),
    k = (b: Book | Buchartig) => kOf(b);
  const open = S.books.filter(b => isOpen(b) && b.medium !== 'lese');
  const run = open.filter(b => b.status === 'run').sort((a, b) => k(a) - k(b) || a.order - b.order);
  const now = open.filter(b => b.status === 'open' && k(b) <= cur).sort((a, b) => k(a) - k(b) || a.order - b.order);
  const rest = open
    .concat(S.books.filter(b => isWish(b) && b.status === 'open' && b.medium !== 'lese'))
    .filter(b => !run.includes(b) && !now.includes(b))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  return {run, now, rest};
}
export const hatHoer = () => S.books.some(b => b.medium !== 'lese' && isOpen(b) && !b.reOf);
export const hatLese = () => leseBuecher().length > 0;
/** Umschalter „🎧 Hören | 📖 Lesen“ – nur, wenn es beides gibt @param aktiv */
export function umschalterHTML(aktiv: 'hoer' | 'lese') {
  if (!hatHoer() || !hatLese()) return '';
  return `<div class="seg stmed" role="group" aria-label="${t('f.medium')}"><button type="button" class="chip" data-stmed="hoer" aria-pressed="${aktiv === 'hoer'}">${t('h.hoeren')}</button><button type="button" class="chip" data-stmed="lese" aria-pressed="${aktiv === 'lese'}">${t('h.lesen')}</button></div>`;
}
