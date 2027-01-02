/* BuchZeit – planhelfer: kleine Helfer rund um Plan und Monate (Etappe 54, vorher in ansichten.ts) */

import type {Buchartig} from './typen.js';
import {render, saveLocal} from './anschluss.js';
import {setTab} from './reiter.js';
import {esc, MN, S, qHit, view, isWish, sum, hrs, inMonth, fdate} from './grundlagen.js';
import {Book} from './modell.js';
import {locale, t} from './sprache.js';
import {V} from './zustand.js';
/** Menge einer Bücherliste: Stunden (Hören) und Seiten (Lesen) getrennt, z. B. „12 Std. + 340 S.“ */
export function mixText(L: Buchartig[], f: (b: Buchartig) => number) {
  const h = sum(
      L.filter(b => b.medium !== 'lese'),
      f
    ),
    p = sum(
      L.filter(b => b.medium === 'lese'),
      f
    );
  return p
    ? h || !L.some(b => b.medium !== 'lese')
      ? (h ? hrs(h) + ' + ' : '') + Math.round(p).toLocaleString(locale()) + ' ' + t('e.s')
      : Math.round(p) + ' ' + t('e.s')
    : hrs(h);
}
/** „Habe ich das schon?“: kurze Übersicht über alle Treffer (auch fertige, abgebrochene, Merkliste) */
export function schonHTML(q: string, isbn = '') {
  q = String(q || '')
    .trim()
    .toLowerCase();
  if (!q || q.length < 3) return '';
  const T = S.books.filter(b => !b.reOf && (qHit(b, q) || (isbn && b.isbn === isbn)));
  if (!T.length) return '';
  const zeile = (b: Buchartig) => {
    const L = b.medium === 'lese',
      re = S.books.filter(x => x.reOf === b.id && x.status === 'done').length,
      st =
        b.status === 'done'
          ? `${b.done ? t(L ? 'schon.gelesenAm' : 'schon.gehoertAm', {d: fdate(b.done)}) : t(L ? 'schon.gelesen' : 'schon.gehoert')}${re ? ` ${t('schon.erneut', {n: re})}` : ''}`
          : b.status === 'dnf'
            ? t('schon.abgebrochen')
            : isWish(b)
              ? t('schon.merkliste')
              : b.status === 'run'
                ? t('schon.laeuft', {m: MN[b.month - 1] + ' ' + b.year})
                : t('schon.plan', {m: MN[b.month - 1] + ' ' + b.year});
    return `<li><b>${b.medium === 'lese' ? '📖' : '🎧'} ${esc(b.title)}</b>${b.author ? ` <small>${esc(b.author)}</small>` : ''} – ${st}</li>`;
  };
  return `<div class="box schon"><b>${t('schon.titel')}</b><ul class="dl">${T.slice(0, 6).map(zeile).join('')}</ul>${T.length > 6 ? `<p class="meta">${t('schon.weitere', {n: T.length - 6})}</p>` : ''}</div>`;
}
export function goMonth(k: number) {
  view.y = Math.floor(k / 12);
  view.m = (k % 12) + 1;
  render();
}
export function showMonth() {
  V.tab = 'plan';
  setTab();
  S.col[view.y + '-' + Math.ceil(view.m / 3)] = false;
  saveLocal();
  render();
  const el = document.getElementById(`m-${view.y}-${view.m}`);
  if (el) el.scrollIntoView({block: 'start', behavior: 'smooth'});
}
export function placeNear(b: Book, t: Book, after: any) {
  const mb = inMonth(t.year, t.month).filter(x => x.id !== b.id);
  const i = mb.indexOf(t),
    nb = after ? mb[i + 1] : mb[i - 1];
  b.year = t.year;
  b.month = t.month;
  b.order = nb ? (t.order + nb.order) / 2 : t.order + (after ? 1000 : -1000);
  if (nb && Math.abs(b.order - t.order) < 0.001) {
    const all = inMonth(t.year, t.month).filter(x => x.id !== b.id);
    const i2 = all.indexOf(t);
    all.splice(after ? i2 + 1 : i2, 0, b);
    all.forEach((x, j) => (x.order = (j + 1) * 1000));
  }
}
/** Bücher, die für eine Monatsaufgabe zählen (setzt ansichten beim Zeichnen) */
export let QPS = new Set();
export const setzeQPS = (x: Set<unknown>) => (QPS = x);
