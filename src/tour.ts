/* BuchZeit – tour (.39): geführte Tour durch die eingeschalteten Bereiche.
   Startet einmal von selbst (nach „Was ist neu“ bzw. nach der Einrichtung, wenn kein Fenster offen ist),
   lässt sich überspringen und unter Mehr → Hilfe wiederholen. Gemerkt über S.hint.tour (mit Drive abgeglichen). */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {V} from './zustand.js';
import {$, S, persist, simple} from './grundlagen.js';
import {setTab} from './bearbeiten.js';
import {render} from './ansichten.js';

type Schritt = {id: string; el: string};
/** Schritte je Ansicht: im Einfach-Modus vier, sonst kommen die eingeschalteten Bereiche dazu */
export function tourSchritte(): Schritt[] {
  const L: Schritt[] = [
    {id: 'rem', el: '#rem'},
    {id: 'stand', el: '#standb'}
  ];
  if (!simple() || S.ui === 'custom') L.push({id: 'fab', el: '#fab'});
  L.push({id: 'wish', el: '#tab-wish'}, {id: 'stats', el: '#tab-stats'});
  if (!simple() || S.ui === 'custom') {
    if (S.hat('reihen')) L.push({id: 'series', el: '#tab-series'});
    if (S.hat('erfolge')) L.push({id: 'ach', el: '#tab-ach'});
    L.push({id: 'set', el: '#tab-set'});
  }
  return L;
}
let T: {L: Schritt[]; i: number; vorher: HTMLElement | null} | null = null;
const offen = () => !!T;
export {offen as tourOffen};

export function tourStart() {
  tourEnde(false);
  if (V.tab !== 'plan') {
    V.tab = 'plan';
    setTab();
    render();
  }
  S.hint.tour = 1;
  persist();
  T = {L: tourSchritte(), i: 0, vorher: document.activeElement as HTMLElement | null};
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div id="tourhl" aria-hidden="true"></div><div id="tourb" role="dialog" aria-modal="true" aria-labelledby="tourt" tabindex="-1"></div>`
  );
  zeigen();
  pauseCheck();
}
export function tourEnde(fokus = true) {
  for (const id of ['tourhl', 'tourb']) {
    const e = document.getElementById(id);
    if (e) e.remove();
  }
  const v = T && T.vorher;
  T = null;
  if (fokus && v && document.contains(v)) v.focus();
}
function zeigen() {
  if (!T) return;
  const s = T.L[T.i],
    el = document.querySelector(s.el) as HTMLElement | null;
  /* sichtbar? (offsetParent ist bei festen Elementen wie ＋ immer null) */
  if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') {
    /* Ziel gerade nicht sichtbar: überspringen */
    if (T.i < T.L.length - 1) {
      T.L.splice(T.i, 1);
      return zeigen();
    }
    return tourEnde();
  }
  el.scrollIntoView({block: 'center', behavior: 'auto'});
  const r = el.getBoundingClientRect(),
    hl = $('#tourhl'),
    b = $('#tourb'),
    n = T.L.length,
    letzter = T.i === n - 1,
    pad = 6;
  Object.assign(hl.style, {
    left: r.left - pad + 'px',
    top: r.top - pad + 'px',
    width: r.width + pad * 2 + 'px',
    height: r.height + pad * 2 + 'px'
  });
  b.innerHTML = `<p class="tourn">${t('tour.schritt', {i: T.i + 1, n})}</p><h3 id="tourt">${t(('tour.' + s.id + 'T') as Schluessel)}</h3><p>${t(('tour.' + s.id) as Schluessel)}</p>${letzter ? `<p class="meta">${t('tour.wieder')}</p>` : ''}
  <div class="acts"><button type="button" class="btn pri" id="tourw">${t(letzter ? 'tour.fertig' : 'allg.weiter')}</button>${T.i ? `<button type="button" class="btn" id="tourz">${t('allg.zurueck')}</button>` : ''}${letzter ? '' : `<button type="button" class="lnk" id="tourx">${t('tour.ueberspringen')}</button>`}</div>`;
  /* Blase unter das Ziel, sonst darüber; immer ganz im Bild */
  const bh = b.offsetHeight,
    unten = r.bottom + pad + 10,
    top = unten + bh <= innerHeight - 8 ? unten : Math.max(8, r.top - pad - 10 - bh);
  b.style.top = top + 'px';
  (($('#tourw') as HTMLElement) || b).focus();
}
/** nur Rahmen und Blase nachführen (Scrollen, Drehen) */
function lage() {
  if (!T) return;
  const el = document.querySelector(T.L[T.i].el) as HTMLElement | null;
  if (!el) return;
  const r = el.getBoundingClientRect(),
    hl = $('#tourhl'),
    b = $('#tourb'),
    pad = 6;
  Object.assign(hl.style, {
    left: r.left - pad + 'px',
    top: r.top - pad + 'px',
    width: r.width + pad * 2 + 'px',
    height: r.height + pad * 2 + 'px'
  });
  const bh = b.offsetHeight,
    unten = r.bottom + pad + 10;
  b.style.top = (unten + bh <= innerHeight - 8 ? unten : Math.max(8, r.top - pad - 10 - bh)) + 'px';
}
function weiter(d: number) {
  if (!T) return;
  const j = T.i + d;
  if (j < 0) return;
  if (j >= T.L.length) return tourEnde();
  T.i = j;
  zeigen();
}
/** einmal von selbst: wartet, bis kein Fenster offen ist (z. B. „Was ist neu“ oder die Einrichtung) */
export function tourAuto() {
  /* .41: auch mit Beispieldaten (eigener Speicher, nichts geht nach Drive) */
  if (window.__bzNoTour || T || !S.tourFaellig()) return;
  if (fensterOffen()) {
    V.tourT = setTimeout(tourAuto, 1500);
    return;
  }
  tourStart();
}
/* Öffnet sich während der Tour ein Fenster (z. B. die Monatsaufgaben-Wahl), wartet die Tour dahinter
   und geht danach beim selben Schritt weiter */
const fensterOffen = () => ['#ov', '#ov2', '#cf'].some(x => $(x) && !$(x).classList.contains('hide'));
function pauseCheck() {
  if (!T) return;
  const p = fensterOffen();
  for (const id of ['tourhl', 'tourb']) {
    const e = document.getElementById(id);
    if (e) e.classList.toggle('hide', p);
  }
  if (!p) zeigen();
}
export function init() {
  const mo = new MutationObserver(pauseCheck);
  for (const id of ['ov', 'ov2', 'cf']) {
    const e = document.getElementById(id);
    if (e) mo.observe(e, {attributes: true, attributeFilter: ['class']});
  }
  document.addEventListener('click', (e: MouseEvent) => {
    const x = e.target as HTMLElement;
    if (x.closest('#tourw')) weiter(1);
    else if (x.closest('#tourz')) weiter(-1);
    else if (x.closest('#tourx')) tourEnde();
    else if (x.closest('[data-tour]')) tourStart();
  });
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!T || fensterOffen()) return;
    if (e.key === 'Escape') tourEnde();
    else if (e.key === 'Tab') {
      /* Fokus bleibt in der Blase */
      const f = [...document.querySelectorAll('#tourb button')] as HTMLElement[];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  let raf = 0;
  const neu = () => {
    if (!T || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (T) lage();
    });
  };
  window.addEventListener('resize', neu);
  window.addEventListener('scroll', neu, {passive: true});
  setTimeout(tourAuto, 3000);
}
