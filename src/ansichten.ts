/* BuchZeit – ansichten */
import {VERLAUF} from './ablage.js';
import {leseKnopf} from './lesetagebuch.js';
import {locale, t} from './sprache.js';
import type {Buchartig} from './typen.js';
import {Book} from './modell.js';
import {MerklisteAnsicht} from './merkliste.js';
import {isWish, qHit} from './grundlagen.js';
import {V, STAT_Z} from './zustand.js';
import {ANSICHTEN, Ansicht, aktiveAnsicht, anmelden} from './ansicht.js';
import {KOPF} from './heroheader.js';
import {PLAN, medFilterZeigen} from './planansicht.js';
import {STATISTIK} from './statistikansicht.js';
import {MEHR} from './mehransicht.js';
import {$, MN, S, esc, fdate, hrs, inMonth, sum, view} from './grundlagen.js';
import {SP, saveLocal} from './speichern.js';
import {closeSheet, setTab} from './bearbeiten.js';
import {maybeRecap, serStats} from './erfolge.js';
import {ReihenAnsicht, renderNext} from './reihen.js';
import {ErfolgeAnsicht, qMedZeigen, renderAchTeaser} from './spiel.js';
import {erinZeigen, spiegeln} from './erinnerung.js';
import {einstellungenZeigen} from './einstellungen.js';
import {setzeZeigeTiers} from './tiers.js';
import {uiRender} from './einfach.js';
import {qPlanSet} from './aufgaben.js';
/* ---------- Kopfbereich ---------- */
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
/** der Kopf der sichtbaren Ansicht; darunter im Plan die Zusätze, die nicht in den Kopf passen */
export function renderHero() {
  ansichtenAnmelden();
  const a = aktiveAnsicht();
  KOPF.zeigen(a ? a.kopf() : null, t('h.tab_set'));
  if (a) a.unterKopf();
}

/* ---------- Liste ---------- */

/* .41: Sprung zu Statistik → 🏅 Tiers (aus dem Buch-Fenster oder nach dem Anlegen einer Liste) */
setzeZeigeTiers((id: string) => {
  V.tierId = id;
  V.tab = 'stats';
  STAT_Z.sub = 'tier';
  closeSheet();
  setTab();
  render();
});
export let QPS = new Set();
/* Reiter als Ansicht-Objekte (Etappe 8); einmal beim ersten Zeichnen angemeldet */
export function ansichtenAnmelden() {
  if (ANSICHTEN.size) return;
  for (const a of [PLAN, new MerklisteAnsicht(), STATISTIK, new ReihenAnsicht(), new ErfolgeAnsicht(), MEHR])
    anmelden(a);
  Ansicht.nachEingabe = renderHero;
  for (const x of ANSICHTEN.values()) x.binden();
}
export function render() {
  SP.migrieren(); /* OOP 5: alle Migrationen an einer Stelle */
  V.pdCache = null;
  serStats.c = null;
  try {
    QPS = typeof qPlanSet === 'function' ? qPlanSet() : new Set();
  } catch (e) {
    QPS = new Set();
  }
  renderHero();
  try {
    renderNext();
  } catch (e) {}
  const a = aktiveAnsicht();
  if (a) {
    a.zeichnen();
    a.gezeichnet++;
  }
  try {
    renderAchTeaser();
  } catch (e) {}
  try {
    uiRender();
  } catch (e) {}
  try {
    leseKnopf();
    medFilterZeigen();
    qMedZeigen();
    erinZeigen();
    spiegeln();
    einstellungenZeigen();
  } catch (e) {}
  $('#undo').disabled = !VERLAUF.anzahl;
  try {
    maybeRecap();
  } catch (e) {}
}

/* ---------- Kleine Helfer ---------- */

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

export function init() {
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (d.tagName === 'DETAILS' && !d.open) {
        const v = d.querySelector('video');
        if (v) v.pause();
      }
    },
    true
  );
}
