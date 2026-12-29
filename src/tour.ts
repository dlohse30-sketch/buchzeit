/* BuchZeit – tour (.39, .42): geführte Tour durch die eingeschalteten Bereiche und Mini-Touren je Bereich.
   Startet einmal von selbst (nach „Was ist neu“ bzw. nach der Einrichtung, wenn kein Fenster offen ist),
   lässt sich überspringen und unter Mehr → Hilfe wiederholen. Gemerkt über S.hint.tour (mit Drive abgeglichen). */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {STAT_Z, V} from './zustand.js';
import {$, DEMO, S, persist, simple, store} from './grundlagen.js';
import {setTab} from './bearbeiten.js';
import {render} from './ansichten.js';
import {ask, toast} from './fenster.js';
import {EREIGNISSE, AnsichtGezeigtEvent, EinrichtungFertigEvent, ModusErweitertEvent} from './ereignisse.js';

/** .42: Fassung der großen Tour – höher setzen, damit sie nach einem Update einmal für alle kommt */
export const TOUR_FASSUNG = 2;
/** Stichtag für bestehende Nutzer: Mini-Touren nur für Funktionen, die danach dazukamen */
const STICHTAG = '2026.12.29.40';
/** .43: einmal alle Touren als „nicht gesehen“ (mit dem Update auf .43; fester Zeitpunkt für alle Geräte) */
const TOUR_ZWANG = Date.UTC(2026, 11, 29, 10, 30);
type Schritt = {id: string; el: string; k?: string; tab?: string; auf?: string};
/** Mini-Touren: Reiter (und Unterpunkt), Schritte, neu seit Version. Neue Funktionen bekommen hier einen Eintrag. */
export const MINIS: {id: string; tab: string; sub?: string; seit: string; s: Schritt[]}[] = [
  {
    id: 'tier',
    tab: 'stats',
    sub: 'tier',
    seit: '2026.12.29.41',
    s: [
      {id: 'tier0', el: '#vstats .tier-vorlagen', k: 'tier0'},
      {id: 'tier1', el: '#vstats .tier-listen', k: 'tier1'},
      {id: 'tier2', el: '#vstats .tier-raster', k: 'tier2'},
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
    {id: 'rem', el: '#rem', tab: 'plan'},
    {id: 'stand', el: '#standb', tab: 'plan'}
  ];
  if (!simple() || S.ui === 'custom') L.push({id: 'fab', el: '#fab', tab: 'plan'});
  L.push({id: 'wish', el: '#tab-wish'}, {id: 'stats', el: '#tab-stats'});
  if (!simple() || S.ui === 'custom') {
    if (S.hat('reihen')) L.push({id: 'series', el: '#tab-series'});
    if (S.hat('erfolge')) L.push({id: 'ach', el: '#tab-ach'});
    L.push({id: 'set', el: '#tab-set'});
  }
  /* .43: zum Schluss zeigen, wo man Touren an- und ausschaltet und wiederholt */
  L.push({id: 'touren', el: '#vset .tour-box', tab: 'set', auf: '#hilfd'});
  return L;
}
/** .43: Hinweise „Zeig mir, wie es geht“ in Fenstern: woran das Fenster zu erkennen ist, wohin der Hinweis kommt, Schritte */
export const FENSTER: {id: string; da: string; in: string; s: Schritt[]}[] = [
  {
    id: 'f:fab',
    da: '#sh2 .fabm',
    in: '#sh2',
    s: [
      {id: 'ffab2', el: '#fabsuch', k: 'ffab2'},
      {id: 'ffab3', el: '#fabnew', k: 'ffab3'},
      {id: 'ffab1', el: '#sh2 .fab-audible', k: 'ffab1'}
    ]
  },
  {
    id: 'f:buch',
    da: '#shc #f_t',
    in: '#shc',
    s: [
      {id: 'fbuch1', el: '#f_t', k: 'fbuch1'},
      {id: 'fbuch2', el: '#shc .fmore', k: 'fbuch2'},
      {id: 'fbuch3', el: '#f_save', k: 'fbuch3'}
    ]
  },
  {
    id: 'f:stand',
    da: '#sh2 #hsb',
    in: '#sh2',
    s: [
      {id: 'fstand1', el: '#hsb', k: 'fstand1'},
      {id: 'fstand2', el: '#hsimg', k: 'fstand2'},
      {id: 'fstand3', el: '#hsmode', k: 'fstand3'},
      {id: 'fstand4', el: '#hsdone', k: 'fstand4'}
    ]
  },
  {
    id: 'f:umplanen',
    da: '#sh2 #rpmode',
    in: '#sh2',
    s: [
      {id: 'fplan1', el: '#rpmode', k: 'fplan1'},
      {id: 'fplan2', el: '#rpgo', k: 'fplan2'}
    ]
  },
  {
    id: 'f:import',
    da: '#sh2 #impgo',
    in: '#sh2',
    s: [
      {id: 'fimp1', el: '#sh2 .chg', k: 'fimp1'},
      {id: 'fimp2', el: '#impgo', k: 'fimp2'}
    ]
  }
];
/** Hinweis in ein gerade geöffnetes Fenster setzen (einmal je Öffnen gezählt) */
function fensterPruefen() {
  if (window.__bzNoTour || T) return;
  const sichtbar = (sel: string) => {
    const e = document.querySelector(sel),
      ov = e && e.closest('.ov');
    return !!e && !!ov && !ov.classList.contains('hide');
  };
  const F = FENSTER.find(f => sichtbar(f.da));
  if (!F) return;
  const box = document.querySelector(F.in) as HTMLElement | null;
  if (!box || box.querySelector('.tour-hinweis')) return;
  if (V.fhAuf !== F.id) {
    V.fhAuf = F.id;
    V.fhZeig = S.hint.fensterHinweis(F.id);
    if (!V.fhZeig) return;
    S.hint.fensterHinweisGezeigt(F.id);
    persist();
  } else if (!V.fhZeig || !S.hint.minisAn || S.hint.istGesehen(F.id)) return;
  const h = `<div class="tour-hinweis" role="note"><span aria-hidden="true">💡</span><button type="button" class="lnk" data-fhgo="${F.id}">${t('fh.zeig')}</button><button type="button" class="ib2" data-fhx="${F.id}" aria-label="${t('fh.weg')}">✕</button></div>`;
  /* unter die Überschrift (oben rechts sitzt das ✕ des Fensters) */
  const nach = box.querySelector('h3');
  if (nach) nach.insertAdjacentHTML('afterend', h);
  else box.insertAdjacentHTML('afterbegin', h);
}
/** Mini-Tour im Fenster starten */
export function fensterTour(id: string) {
  const F = FENSTER.find(f => f.id === id);
  if (!F) return;
  tourEnde(false);
  S.hint.miniGesehen(id);
  persist();
  for (const e of document.querySelectorAll('.tour-hinweis')) e.remove();
  T = {L: F.s.map(x => ({...x})), i: 0, vorher: document.activeElement as HTMLElement | null, mini: id, fenster: id};
  blase();
}
let T: {L: Schritt[]; i: number; vorher: HTMLElement | null; mini?: string; fenster?: string; weg?: boolean} | null =
  null;
const offen = () => !!T;
export {offen as tourOffen};

export function tourStart() {
  tourEnde(false);
  if (V.tab !== 'plan') {
    V.tab = 'plan';
    setTab();
    render();
  }
  S.hint.tourGesehen(TOUR_FASSUNG);
  /* .43: nach der großen Tour stellen sich alle Bereiche beim ersten Öffnen kurz vor */
  S.hint.minisAlleFrei();
  persist();
  T = {L: tourSchritte(), i: 0, vorher: document.activeElement as HTMLElement | null};
  blase();
}
/** Mini-Tour starten (gilt sofort als gesehen) */
export function miniStart(id: string) {
  const m = MINIS.find(x => x.id === id);
  if (!m) return;
  tourEnde(false);
  S.hint.miniGesehen(id);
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
  const v = T && T.vorher,
    weg = T && T.weg;
  T = null;
  /* hat die Tour den Reiter gewechselt (Schritt „Touren“), zurück zum Plan */
  if (weg) {
    V.tab = 'plan';
    setTab();
    render();
    window.scrollTo({top: 0});
    return;
  }
  if (fokus && v && document.contains(v)) v.focus();
}
function zeigen() {
  if (!T) return;
  const s = T.L[T.i];
  /* .43: Schritt in einem anderen Reiter (z. B. Mehr → Hilfe → Touren): erst hinwechseln und aufklappen */
  if (s.tab && V.tab !== s.tab) {
    V.tab = s.tab;
    if (s.tab !== 'plan') T.weg = true;
    setTab();
    render();
    if (s.auf) {
      const d = document.querySelector(s.auf) as HTMLDetailsElement | null;
      if (d) d.open = true;
    }
    setTimeout(zeigen, 120);
    return;
  }
  if (s.auf) {
    const d = document.querySelector(s.auf) as HTMLDetailsElement | null;
    if (d && !d.open) d.open = true;
  }
  const el = document.querySelector(s.el) as HTMLElement | null;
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
  b.innerHTML = `<p class="tour-nr">${n > 1 ? t('tour.schritt', {i: T.i + 1, n}) : t('mt.kurz')}</p><h3 id="tourt">${t((kb + 'T') as Schluessel)}</h3><p>${t(kb as Schluessel)}${!T.mini && s.id === 'stats' && S.hat('entdecken') ? ' ' + t('tour.statsTier') : ''}</p>${letzter && T.mini ? `<p class="meta">${t('mt.wieder')}</p>` : ''}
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
  if (window.__bzNoTour || T) return;
  if (store.mode === 'loading') {
    V.tourT = setTimeout(tourAuto, 1500);
    return;
  }
  if (S.hint.tourenZwang(TOUR_ZWANG)) persist();
  if (!S.hint.tourFaellig(TOUR_FASSUNG, S.hatDaten)) return;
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
  /* .43: Mini-Tour in einem Fenster: endet, wenn das Fenster zugeht; sonst nie pausieren */
  if (T.fenster) {
    if (!fensterOffen()) tourEnde(false);
    return;
  }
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
  if (S.hint.minisVorbereiten(STICHTAG, DEMO, S.hatDaten, S.nutztTiers) || S.hint.tourenZwang(TOUR_ZWANG)) persist();
  /* erst die große Tour, dann die kleinen */
  if (S.hint.tourFaellig(TOUR_FASSUNG, S.hatDaten) || !S.hint.minisAn) return;
  const wo = V.tab + (V.tab === 'stats' ? ':' + STAT_Z.sub : '');
  if (V.miniWo === wo) return;
  const m = MINIS.find(
    x => x.tab === V.tab && (x.sub ? x.sub === STAT_Z.sub : V.tab !== 'stats' || STAT_Z.sub !== 'tier')
  );
  if (!m || !S.hint.miniErlaubt(m.id, m.seit)) return;
  if (!m.s.some(x => document.querySelector(x.el))) return;
  V.miniWo = wo;
  miniStart(m.id);
}
/* .44: Zuhörer – die Touren reagieren auf Meldungen der anderen Bereiche */
EREIGNISSE.an(AnsichtGezeigtEvent, () => miniVielleicht());
EREIGNISSE.an(ModusErweitertEvent, () => minisNachUmstellen());
EREIGNISSE.an(EinrichtungFertigEvent, () => setTimeout(tourAuto, 800));
/** nach dem Umstellen von Einfach auf mehr: alle Bereiche sind neu */
export function minisNachUmstellen() {
  S.hint.minisAlleFrei();
  persist();
  if (S.hint.minisAn) setTimeout(() => toast(t('mt.neuBereiche')), 2600);
}
export function init() {
  const mo = new MutationObserver(() => {
    pauseCheck();
    /* Fenster zu: beim nächsten Öffnen zählt der Hinweis neu */
    if (!fensterOffen()) V.fhAuf = '';
    else setTimeout(fensterPruefen, 30);
  });
  for (const id of ['ov', 'ov2', 'cf']) {
    const e = document.getElementById(id);
    if (e) mo.observe(e, {attributes: true, attributeFilter: ['class']});
  }
  /* .43: Inhalt der Fenster beobachten (Hinweis „Zeig mir, wie es geht“) */
  const mf = new MutationObserver(() => fensterPruefen());
  for (const id of ['sh2', 'shc']) {
    const e = document.getElementById(id);
    if (e) mf.observe(e, {childList: true});
  }
  document.addEventListener('click', (e: MouseEvent) => {
    const x = e.target as HTMLElement;
    if (x.closest('#tourw')) weiter(1);
    else if (x.closest('#tourz')) weiter(-1);
    else if (x.closest('#tourx')) tourEnde();
    else if (x.closest('[data-tour]')) tourStart();
    else if (x.closest('[data-tourreset]')) tourenReset();
    else if (x.closest('[data-fhgo]')) fensterTour((x.closest('[data-fhgo]') as HTMLElement).dataset.fhgo as string);
    else if (x.closest('[data-fhx]')) {
      S.hint.miniGesehen((x.closest('[data-fhx]') as HTMLElement).dataset.fhx as string);
      persist();
      const h = x.closest('.tour-hinweis');
      if (h) h.remove();
    } else if (x.id === 'mtan') {
      S.hint.minisSchalten((x as HTMLInputElement).checked);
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
  /* auch Scrollen in einem Fenster (Mini-Tour im Fenster) */
  document.addEventListener('scroll', neu, {passive: true, capture: true});
  setTimeout(tourAuto, 3000);
}

async function tourenReset() {
  if (!(await ask(t('mt.resetFrage'), t('mt.resetText'), t('mt.reset'), t('allg.abbrechen')))) return;
  S.hint.tourenZuruecksetzen();
  V.miniWo = '';
  persist();
  toast(t('mt.resetOk'));
  setTimeout(tourAuto, 800);
}
