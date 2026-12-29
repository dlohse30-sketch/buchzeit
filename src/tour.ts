/* BuchZeit – tour (.39, .42): geführte Tour durch die eingeschalteten Bereiche und Mini-Touren je Bereich.
   Startet einmal von selbst (nach „Was ist neu“ bzw. nach der Einrichtung, wenn kein Fenster offen ist),
   lässt sich überspringen und unter Mehr → Hilfe wiederholen. Gemerkt über S.hint.tour (mit Drive abgeglichen). */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {V} from './zustand.js';
import {$, DEMO, S, persist, simple, store} from './grundlagen.js';
import {setTab} from './bearbeiten.js';
import {render, statSub} from './ansichten.js';
import {ask, toast} from './fenster.js';

/** .42: Fassung der großen Tour – höher setzen, damit sie nach einem Update einmal für alle kommt */
export const TOUR_FASSUNG = 2;
/** Stichtag für bestehende Nutzer: Mini-Touren nur für Funktionen, die danach dazukamen */
const STICHTAG = '2026.12.29.40';
type Schritt = {id: string; el: string; k?: string};
/** Mini-Touren: Reiter (und Unterpunkt), Schritte, neu seit Version. Neue Funktionen bekommen hier einen Eintrag. */
export const MINIS: {id: string; tab: string; sub?: string; seit: string; s: Schritt[]}[] = [
  {
    id: 'tier',
    tab: 'stats',
    sub: 'tier',
    seit: '2026.12.29.41',
    s: [
      {id: 'tier0', el: '#vstats .tvl', k: 'tier0'},
      {id: 'tier1', el: '#vstats .tlists', k: 'tier1'},
      {id: 'tier2', el: '#vstats .tiers', k: 'tier2'},
      {id: 'tier3', el: '#vstats [data-tedit]', k: 'tier3'}
    ]
  },
  {
    id: 'stats',
    tab: 'stats',
    seit: '2026.12.29.38',
    s: [
      {id: 'stats1', el: '#vstats .asub', k: 'stats1'},
      {id: 'stats2', el: '#vstats #smode', k: 'stats2'}
    ]
  },
  {
    id: 'wish',
    tab: 'wish',
    seit: '2026.12.29.38',
    s: [
      {id: 'wish1', el: '#wmode', k: 'wish1'},
      {id: 'wish2', el: '#vwish .btn.pri', k: 'wish2'}
    ]
  },
  {id: 'series', tab: 'series', seit: '2026.12.29.38', s: [{id: 'series1', el: '#vser h2', k: 'series1'}]},
  {id: 'ach', tab: 'ach', seit: '2026.12.29.38', s: [{id: 'ach1', el: '#vach .asub', k: 'ach1'}]},
  {
    id: 'set',
    tab: 'set',
    seit: '2026.12.29.38',
    s: [
      {id: 'set1', el: '#setq', k: 'set1'},
      {id: 'set2', el: '#profd', k: 'set2'},
      {id: 'set3', el: '#hilfd', k: 'set3'}
    ]
  }
];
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
let T: {L: Schritt[]; i: number; vorher: HTMLElement | null; mini?: string} | null = null;
const offen = () => !!T;
export {offen as tourOffen};

export function tourStart() {
  tourEnde(false);
  if (V.tab !== 'plan') {
    V.tab = 'plan';
    setTab();
    render();
  }
  S.hint.tour = TOUR_FASSUNG;
  persist();
  T = {L: tourSchritte(), i: 0, vorher: document.activeElement as HTMLElement | null};
  blase();
}
/** Mini-Tour starten (gilt sofort als gesehen) */
export function miniStart(id: string) {
  const m = MINIS.find(x => x.id === id);
  if (!m) return;
  tourEnde(false);
  S.miniGesehen(id);
  persist();
  T = {L: m.s.map(x => ({...x})), i: 0, vorher: document.activeElement as HTMLElement | null, mini: id};
  blase();
}
function blase() {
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
  const kb = s.k ? 'mt.' + s.k : 'tour.' + s.id;
  b.innerHTML = `<p class="tourn">${n > 1 ? t('tour.schritt', {i: T.i + 1, n}) : t('mt.kurz')}</p><h3 id="tourt">${t((kb + 'T') as Schluessel)}</h3><p>${t(kb as Schluessel)}${!T.mini && s.id === 'stats' && S.hat('entdecken') ? ' ' + t('tour.statsTier') : ''}</p>${letzter ? `<p class="meta">${t(T.mini ? 'mt.wieder' : 'tour.wieder')}</p>` : ''}
  <div class="acts"><button type="button" class="btn pri" id="tourw">${t(letzter ? 'tour.fertig' : 'allg.weiter')}</button>${T.i ? `<button type="button" class="btn" id="tourz">${t('allg.zurueck')}</button>` : ''}${letzter ? '' : `<button type="button" class="lnk" id="tourx">${t('tour.ueberspringen')}</button>`}</div>`;
  platzieren(b, r, pad);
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
  platzieren(b, r, pad);
}
/** Blase unter das Ziel, sonst darüber – nie über dem Ziel; reicht der Platz nicht, scrollt sie in sich */
function platzieren(b: HTMLElement, r: DOMRect, pad: number) {
  b.style.maxHeight = '';
  const unten = r.bottom + pad + 10,
    obenPlatz = r.top - pad - 10 - 8,
    untenPlatz = innerHeight - 8 - unten,
    bh = b.offsetHeight;
  if (bh <= untenPlatz) b.style.top = unten + 'px';
  else if (bh <= obenPlatz) b.style.top = r.top - pad - 10 - bh + 'px';
  else if (untenPlatz >= obenPlatz) {
    b.style.maxHeight = Math.max(120, untenPlatz) + 'px';
    b.style.top = unten + 'px';
  } else {
    b.style.maxHeight = Math.max(120, obenPlatz) + 'px';
    b.style.top = r.top - pad - 10 - Math.min(bh, Math.max(120, obenPlatz)) + 'px';
  }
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
  if (window.__bzNoTour || T || !S.tourFaellig(TOUR_FASSUNG)) return;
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
/** .42: Mini-Tour für den gerade geöffneten Bereich, wenn sie noch nicht kam (höchstens eine je Öffnen) */
export function miniVielleicht() {
  clearTimeout(V.miniT);
  if (window.__bzNoTour || T || store.mode === 'loading') return;
  V.miniT = setTimeout(miniPruefen, 700);
}
function miniPruefen() {
  if (window.__bzNoTour || T || store.mode === 'loading' || fensterOffen()) return;
  if (S.minisVorbereiten(STICHTAG, DEMO)) persist();
  /* erst die große Tour, dann die kleinen */
  if (S.tourFaellig(TOUR_FASSUNG) || !S.minisAn) return;
  const wo = V.tab + (V.tab === 'stats' ? ':' + statSub : '');
  if (V.miniWo === wo) return;
  const m = MINIS.find(x => x.tab === V.tab && (x.sub ? x.sub === statSub : V.tab !== 'stats' || statSub !== 'tier'));
  if (!m || !S.miniErlaubt(m.id, m.seit)) return;
  if (!m.s.some(x => document.querySelector(x.el))) return;
  V.miniWo = wo;
  miniStart(m.id);
}
/** nach dem Umstellen von Einfach auf mehr: alle Bereiche sind neu */
export function minisNachUmstellen() {
  S.minisAlleFrei();
  persist();
  if (S.minisAn) setTimeout(() => toast(t('mt.neuBereiche')), 2600);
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
    else if (x.closest('[data-tourreset]')) tourenReset();
    else if (x.id === 'mtan') {
      S.minisSchalten((x as HTMLInputElement).checked);
      persist();
    }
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

async function tourenReset() {
  if (!(await ask(t('mt.resetFrage'), t('mt.resetText'), t('mt.reset'), t('allg.abbrechen')))) return;
  S.tourenZuruecksetzen();
  V.miniWo = '';
  persist();
  toast(t('mt.resetOk'));
  setTimeout(tourAuto, 800);
}
