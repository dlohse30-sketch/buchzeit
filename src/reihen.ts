import {t, tn, zahl} from './sprache.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – reihen */
import {ABGLEICH} from './ablage.js';
import {aboHTML, baldHTML} from './pullliste.js';
import {serState} from './grundlagen.js';
import {closeSheet2, openSheet2} from './fenster.js';
import {change} from './speichern.js';
import {toWish} from './merkliste.js';
import {isWish} from './grundlagen.js';
import {renderStats, setColSel} from './statistikansicht.js';
import {V, PLAN_Z} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {anteil} from './heroheader.js';
import type {HeroHeaderDaten} from './heroheader.js';
import {Reihe} from './reihe.js';
import type {ReihenRegeln} from './reihe.js';
import {Book} from './modell.js';
import {
  $,
  MN,
  MS,
  S,
  curK,
  esc,
  find,
  heardOf,
  hrs,
  isOpen,
  issues,
  kOf,
  planOf,
  rem,
  serKey,
  serNum,
  store,
  view
} from './grundlagen.js';
import {render, showMonth} from './ansichten.js';
import {setTab} from './bearbeiten.js';
/* ---------- Sprecher-Statistik ---------- */
export const splitNar = (s: string) =>
  String(s || '')
    .split(/\s*(?:,|;|&|\bund\b|\/)\s*/)
    .map(x => x.trim())
    .filter(x => x && x.length > 1);
export function narHTML(B: Buchartig[]) {
  const H = B.some((x: Buchartig) => heardOf(x) > 0),
    val = H ? heardOf : planOf,
    o: Record<string, any> = {};
  let none = 0;
  for (const x of B) {
    const v = val(x);
    if (!v) continue;
    const ns = splitNar(x.narrator);
    if (!ns.length) {
      none++;
      continue;
    }
    for (const n of ns) {
      const r = o[n] || (o[n] = {m: 0, c: 0});
      r.m += v;
      r.c++;
    }
  }
  const top = Object.entries(o)
      .sort((a, b) => b[1].m - a[1].m)
      .slice(0, 8),
    mx = top.length ? top[0][1].m || 1 : 1;
  const ttl = `<h2>${t(H ? 'rh.sprH' : 'rh.sprP')}</h2>`;
  if (!top.length) return `${ttl}<p class="meta">${t('rh.keinSpr')}</p>`;
  return `${ttl}${top.map(([n, v]) => `<button class="br wide" data-nar="${esc(n)}" aria-label="${esc(n)}: ${t('rh.alleZeigen')}"><span>${esc(n)} <small class="meta">(${v.c})</small></span><span class="t"><i style="width:${(v.m / mx) * 100}%"></i></span><em>${Math.round(v.m / 60)} ${t('e.std')}</em></button>`).join('')}
  <p class="meta">${t('rh.sprInfo')}${none ? ` ${t('rh.ohneSpr', {x: tn('allg.buch', none, {n: none})})}` : ''}</p>`;
}
export function showInPlan(q: any) {
  V.tab = 'plan';
  PLAN_Z.filter = 'all';
  PLAN_Z.query = q;
  $('#q').value = q;
  for (const x of document.querySelectorAll('#chips [data-f]'))
    x.setAttribute('aria-pressed', String(x.dataset.f === 'all'));
  setTab();
  render();
  window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
}
export function planReset(f?: string) {
  V.tab = 'plan';
  PLAN_Z.filter = f || 'all';
  PLAN_Z.query = '';
  $('#q').value = '';
  for (const x of document.querySelectorAll('#chips [data-f]'))
    x.setAttribute('aria-pressed', String(x.dataset.f === PLAN_Z.filter));
}
export function goBook(id: string) {
  const b = find(id);
  if (!b) return;
  planReset();
  if (kOf(b) < curK()) PLAN_Z.showPast = true;
  S.col[b.year + '-' + Math.ceil(b.month / 3)] = false;
  setTab();
  render();
  requestAnimationFrame(() => {
    const r = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
    if (!r) return;
    r.scrollIntoView({block: 'center', behavior: 'smooth'});
    r.classList.remove('pop');
    void r.offsetWidth;
    r.classList.add('pop');
  });
}

/* ---------- Reihen ---------- */
/** Regeln der App für das Aggregat Reihe (OOP 5) */
export const REIHEN_REGELN: ReihenRegeln<Book> = {
  schluessel: b => serKey(b),
  band: b => serNum(b),
  monat: b => kOf(b),
  offen: b => isOpen(b),
  merk: b => isWish(b),
  rest: b => rem(b),
  falscheFolge: b => issues(b).seq !== null,
  stand: k => serState(k)
};
/** Erweiterung einer Reihen-Zeile (30.12.): andere Module hängen Knöpfe und Zeilen über einen Rückruf ein, statt dass
 * diese Datei sie importiert (z. B. „Nächster Band im Katalog suchen“) – so entsteht kein Import-Kreis */
export interface ReihenZeilenZusatz {
  /** Knöpfe in der Zeile @param k Reihe @param n nächste Bandnummer @param st Stand ('' aktiv, 'pause', 'end') */
  knoepfe(k: string, n: number, st: string): string;
  /** Zeile unter den Knöpfen @param k */
  zeile(k: string): string;
}
export class ReihenZusaetze {
  private L: ReihenZeilenZusatz[] = [];
  anmelden(z: ReihenZeilenZusatz) {
    if (!this.L.includes(z)) this.L.push(z);
  }
  knoepfe(k: string, n: number, st: string) {
    return this.L.map(z => z.knoepfe(k, n, st)).join('');
  }
  zeile(k: string) {
    return this.L.map(z => z.zeile(k)).join('');
  }
}
export const REIHEN_ZUSAETZE = new ReihenZusaetze();
/** Reihen für die Ansicht (Zeilen wie bisher, gerechnet im Aggregat Reihe) */
export function seriesList() {
  const out = Reihe.alle(S.books, REIHEN_REGELN).map(R => {
    const st = R.stand;
    return {
      k: R.k,
      bs: [...R.baende],
      total: R.baende.length,
      done: R.fertig.length,
      open: R.offen.length,
      rem: R.rest,
      owned: R.baende.filter(b => b.owned).length,
      nn: R.hoechsterBand + 1,
      wish: R.merk.length,
      st,
      gaps: R.luecken,
      nextB: R.naechster,
      seq: R.falscheFolge,
      lastDone: R.zuletztFertig,
      grp: R.gruppe
    };
  });
  return out.sort(
    (a, b) =>
      a.grp - b.grp ||
      (a.grp < 2 && a.nextB && b.nextB
        ? kOf(a.nextB) - kOf(b.nextB) || a.nextB.order - b.nextB.order
        : b.lastDone.localeCompare(a.lastDone)) ||
      a.k.localeCompare(b.k)
  );
}
export let serSub: number = null;
export function serRow(s: any) {
  const pct = s.total ? (s.done / s.total) * 100 : 0,
    nb = s.nextB,
    n = nb && serNum(nb),
    warn = [
      s.gaps.length ? t('rh.fehlt', {x: `${s.gaps.slice(0, 3).join(', ')}${s.gaps.length > 3 ? ' …' : ''}`}) : '',
      s.seq ? t('rh.reihenfolge', {x: s.seq}) : ''
    ].filter(Boolean);
  const sh = s.st
    ? s.st === 'pause'
      ? t('stn.pause')
      : t('rh.beendet')
    : nb
      ? isWish(nb)
        ? t('f.merkliste')
        : `${t(nb.status === 'run' ? 'stn.run' : 'rh.weiter')} ${MS[nb.month - 1]} ${String(nb.year).slice(2)}`
      : s.lastDone
        ? t('rh.fertig', {x: s.lastDone.slice(5, 7) + '/' + s.lastDone.slice(2, 4)})
        : '';
  return `<details class="srow"><summary><span class="sn">${esc(s.k)}${warn.length ? ` <span class="w2" aria-label="${t('rh.mitHinweis')}">!</span>` : ''}</span><span class="t"><i style="width:${pct}%"></i></span><span class="ss">${s.done}/${s.total}${sh ? ' · ' + sh : ''}</span></summary>
  <div class="sd"><span class="meta">${t('rh.gehoert', {a: s.done, b: s.total})}${s.open ? ` · ${t('rh.noch', {x: hrs(s.rem)})}` : ''}${s.wish ? ` · ${t('rh.aufMerk', {n: s.wish})}` : ''} · ${t('rh.vorhanden', {a: s.owned, b: s.total})}</span>
  ${nb ? `<span class="nx">${t(nb.status === 'run' ? 'st.run' : 'rh.alsNaechstes')}: <b>${n >= 0 && !isNaN(n) ? t('rh.band', {n: zahl(n)}) + ' – ' : ''}${esc(nb.title)}</b> · ${isWish(nb) ? t('rh.aufDerMerk') : MN[nb.month - 1] + ' ' + nb.year}</span>` : ''}
  ${s.st ? `<span class="meta">${t(s.st === 'pause' ? 'rh.pausiertInfo' : 'rh.beendetInfo')}</span>` : ''}
  ${warn.length ? `<span class="meta w2">${warn.join(' · ')}</span>` : ''}
  <div class="acts">${aboHTML(s.k)}${REIHEN_ZUSAETZE.knoepfe(s.k, s.nn, s.st)}</div>${REIHEN_ZUSAETZE.zeile(s.k)}
  <div class="acts"><button class="lnk" data-ser="${esc(s.k)}">${t('rh.imPlan')}</button>${
    s.st
      ? `<button class="lnk" data-sst="" data-sk="${esc(s.k)}">${t(s.st === 'pause' ? 'rh.fortsetzen' : 'rh.wieder')}</button>`
      : s.open + s.wish
        ? `<button class="lnk" data-sst="pause" data-sk="${esc(s.k)}">${t('rh.pausieren')}</button><button class="lnk" data-sst="end" data-sk="${esc(s.k)}">${t('rh.beenden')}</button>`
        : ''
  }</div></div></details>`;
}
export function renderSeries() {
  const L = seriesList(),
    G = [0, 1, 2, 3].map(g => L.filter(s => s.grp === g));
  if (serSub === null || serSub > 3) serSub = G[0].length ? 0 : G[1].length ? 1 : 3;
  const warns = L.filter(s => s.gaps.length || s.seq).length,
    names = [t('rh.g0'), t('rh.g1'), t('rh.g2'), t('rh.g3')];
  $('#vser').innerHTML =
    `<h2>${t('cat.Reihen')}</h2><p class="meta">${t('rh.nReihen', {n: L.length})}${warns ? ` · <span class="w2">${t('rh.nHinweis', {n: warns})}</span>` : ''}. ${t('rh.antippen')}</p>${baldHTML()}
  ${
    L.length
      ? `<div class="asub" role="tablist">${names.map((nm, i) => (i === 2 && !G[2].length && serSub !== 2 ? '' : `<button role="tab" aria-selected="${serSub === i}" class="${serSub === i ? 'on' : ''}" data-rsub="${i}">${nm} ${G[i].length}</button>`)).join('')}</div>
  ${G[serSub].length ? G[serSub].map(serRow).join('') : `<p class="meta">${t('rh.keineGruppe')}</p>`}`
      : `<div class="leer"><span class="leeri" aria-hidden="true">📚</span><p class="meta">${t('rh.keine')}</p><p class="meta">${t('leer.seriesBsp')}</p></div>`
  }`;
}

/* ---------- Reihe pausieren / beenden ---------- */
export let serPend: any = null;
/* noch nicht begonnene, eingeplante Bände einer Reihe */
/** geplante, noch nicht begonnene Bände einer Reihe (OOP 5: aus dem Aggregat) @param k */
export const serPlanned = (k: string) => {
  const G = new Set(
    new Reihe(
      k,
      S.books.filter(b => !b.reOf && serKey(b) === k),
      REIHEN_REGELN
    ).geplant
  );
  return S.books.filter(b => G.has(b)); /* in der Reihenfolge des Plans */
};
export function serAsk(k: string, st: string) {
  const P = serPlanned(k);
  if (!st || !P.length) {
    serSet(k, st, 'keep');
    return;
  }
  serPend = {k, st};
  openSheet2(`<h3>${t(st === 'pause' ? 'rh.pausierenT' : 'rh.beendenT', {k: esc(k)})}</h3>
  <p class="meta">${tn('rh.eingeplant', P.length, {n: P.length})} (${esc(
    P.map(b => b.title)
      .slice(0, 3)
      .join(', ')
  )}${P.length > 3 ? ' …' : ''}). ${t('rh.wasDamit')}</p>
  <div class="acts col"><button class="btn pri" data-ssa="wish">🔖 ${t('f.aufMerk')}</button><button class="btn" data-ssa="keep">${t('rh.lassen')}</button><button class="btn del" data-ssa="del">${t('rh.loeschen')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
}
export function serSet(k: any, st: string, what: string) {
  const P = serPlanned(k);
  change(
    () => {
      S.serSt[k] = {...(S.serSt[k] || {}), st: st || '', t: Date.now()};
      ABGLEICH.offen = true;
      if (st && what === 'wish') for (const b of P) toWish(b);
      if (st && what === 'del') {
        const ids = new Set(P.map(b => b.id));
        S.entfernen(b => ids.has(b.id));
      }
    },
    `${t(!st ? 'rh.tAktiv' : st === 'pause' ? 'rh.tPause' : 'rh.tEnde', {k})}${st && what === 'wish' ? ' · ' + t('rh.tMerk') : st && what === 'del' ? ' · ' + t('rh.tDel') : ''}`
  );
}

/* ---------- Als Nächstes ---------- */
export function nextUp() {
  return (
    S.books.filter(b => b.status === 'open' && !isWish(b)).sort((a, b) => kOf(a) - kOf(b) || a.order - b.order)[0] ||
    null
  );
}
export function renderNext() {
  const el = $('#nextb');
  if (!el) return;
  const b = store.mode === 'loading' ? null : nextUp();
  if (!b) {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  el.dataset.id = b.id;
  el.innerHTML = `${t('rh.alsNaechstes')}: <b>${esc(b.title)}</b> · ${MS[b.month - 1]} ${b.year}<span class="sr"> – ${t('rh.imPlanZeigen')}</span>`;
}

/* Ansicht „Reihen“ (Etappe 8): zeichnet sich selbst und nimmt ihre Klicks entgegen */
export class ReihenAnsicht extends Ansicht {
  constructor() {
    super('series', 'vser');
  }
  kopf(): HeroHeaderDaten {
    const L = seriesList(),
      a = L.filter(s => s.grp === 3).length,
      bd = L.reduce((n, s) => n + s.total, 0),
      bf = L.reduce((n, s) => n + s.done, 0);
    return {
      ort: t('h.tab_series'),
      titel: t('rh.nReihen', {n: L.length}),
      wert: t('kopf.reihen', {a, n: L.length}),
      unter: t('kopf.baende', {a: bf, n: bd}),
      teil: anteil(a, L.length)
    };
  }
  zeichnen() {
    renderSeries();
  }
  klick(e: MouseEvent) {
    const t = e.target as any;
    const r = t.closest('[data-rsub]');
    if (r) {
      serSub = +r.dataset.rsub;
      renderSeries();
      return;
    }
    const st = t.closest('[data-sst]');
    if (st) {
      serAsk(st.dataset.sk, st.dataset.sst);
      return;
    }
    const s = t.closest('[data-ser]');
    if (s) showInPlan(s.dataset.ser);
  }
}
export function init() {
  $('#vstats').addEventListener('click', (e: any) => {
    const n = e.target.closest('[data-nar],[data-q]');
    if (n) {
      showInPlan(n.dataset.nar || n.dataset.q);
      return;
    }
    const s = e.target.closest('[data-src]');
    if (s) {
      planReset(s.dataset.src);
      setTab();
      render();
      window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
      return;
    }
    const ck = e.target.closest('[data-colk]');
    if (ck) {
      setColSel(+ck.dataset.colk);
      renderStats();
      const n = document.querySelector(`[data-colk="${ck.dataset.colk}"]`);
      if (n) n.focus({preventScroll: true});
      return;
    }
    const m = e.target.closest('[data-ym]');
    if (m) {
      const k = +m.dataset.ym;
      planReset();
      if (k < curK()) PLAN_Z.showPast = true;
      view.y = Math.floor(k / 12);
      view.m = (k % 12) + 1;
      showMonth();
      return;
    }
    const b = e.target.closest('[data-bid]');
    if (b) goBook(b.dataset.bid);
  });
  $('#sh2').addEventListener('click', (e: any) => {
    const a = e.target.closest('[data-ssa]');
    if (!a || !serPend) return;
    const {k, st} = serPend;
    serPend = null;
    closeSheet2();
    serSet(k, st, a.dataset.ssa);
  });
  $('#nextb').addEventListener('click', () => {
    const id = $('#nextb').dataset.id;
    if (!id) return;
    if (V.tab !== 'plan' || PLAN_Z.filter !== 'all' || PLAN_Z.query) {
      V.tab = 'plan';
      PLAN_Z.filter = 'all';
      PLAN_Z.query = '';
      $('#q').value = '';
      for (const x of document.querySelectorAll('#chips [data-f]'))
        x.setAttribute('aria-pressed', String(x.dataset.f === 'all'));
      setTab();
      render();
    }
    requestAnimationFrame(() => {
      const r = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
      if (!r) return;
      r.scrollIntoView({block: 'center', behavior: 'smooth'});
      r.classList.remove('pop');
      void r.offsetWidth;
      r.classList.add('pop');
    });
  });
}
