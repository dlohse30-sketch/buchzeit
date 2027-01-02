import {toWish, fromWish} from './grundlagen.js';
import {mLabel} from './grundlagen.js';
import {openSheet} from './anschluss.js';
import type {Schluessel} from './lang/de.js';
import {locale, t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – merkliste: Bücher ohne Monat („irgendwann hören“).
   Sie liegen im Platzhalter-Monat WK, sind fest (pinned) und zählen nirgends als geplant. */
import {Book, WM, WY} from './modell.js';
import {ALLE_BUECHER} from './allebuecher.js';
import {erstelleFilterKontext} from './filterkontext.js';
import type {FilterbareAnsicht} from './filterkontext.js';
import {LISTEN_ANSICHT} from './listenansicht.js';
import {glLists, gotHTML, isGot, dankeHTML, dankeOffen, tellShare, thankShare} from './wunsch.js';
import {giftOrdered, glDup, glNone} from './wunsch.js';
import {fdate, laengeText} from './grundlagen.js';
import {covImg} from './cover.js';
import {giftDetails} from './wunsch.js';
import {giftList, giftShare, giftWhere} from './wunsch.js';
import {V} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {anteil} from './heroheader.js';
import type {HeroHeaderDaten} from './heroheader.js';
import type {SpeedDialAktion} from './speeddial.js';
import {zufallOeffnen} from './entdecken.js';
import {
  $,
  MN,
  S,
  srcVon,
  curK,
  dimK,
  esc,
  facK,
  find,
  hrs,
  isOpen,
  isWish,
  kOf,
  rem,
  sum,
  wishList
} from './grundlagen.js';
import {change} from './speichern.js';
import {ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';

import {lesePace, paceDay} from './tempo.js';

/* ---------- Verschieben ---------- */
/* Bücher, die ab Monat k noch nicht begonnen sind (laufende, pausierte und gehörte bleiben) */
export const wishMovable = (k: number) =>
  S.books
    .filter(b => !isWish(b) && kOf(b) >= k && b.status === 'open' && !b.stand)
    .sort((a, b) => kOf(a) - kOf(b) || a.order - b.order);

/* Vorschlag für „Einplanen“: erster Monat ab jetzt, in dem das Buch bei deinem Tempo noch Platz hat */
export function wishSuggest(b: Buchartig) {
  const cur = curK(),
    d = paceDay().d || 60,
    t = new Date(),
    need = rem(b);
  for (let k = cur; k < cur + 24; k++) {
    const days = k === cur ? dimK(k) - t.getDate() + 1 : dimK(k),
      cap = d * facK(k) * days,
      used = sum(
        S.books.filter(x => isOpen(x) && kOf(x) === k),
        rem
      );
    if (used + need <= cap * 1.1) return k;
  }
  const ks = S.books.filter(isOpen).map(kOf);
  return ks.length ? Math.max(...ks) : cur;
}

/* ---------- Ansicht ---------- */
export function wishRow(b: Book, i: number, nogrip: boolean) {
  const sc = srcVon(b),
    sub = [b.author, b.series].filter(Boolean).join(' · ');
  return `<div class="row wrow" data-wid="${esc(b.id)}">${nogrip ? '<span class="grip" aria-hidden="true"></span>' : `<button class="grip" data-wgrip aria-label="${t('w.grip')}">⋮⋮</button>`}<span class="wn" aria-hidden="true">${i + 1}</span>${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>${esc(b.title || t('w.ohneTitel'))}</b><small>${esc(sub)}${sub ? ' · ' : ''}${b.umfang ? Book.prototype.laenge.call(b) : t('est.fehlt')}${sc ? ` · ${sc[1]}` : ''}${b.src === 'spo' && b.spoT === 'album' ? ` (${t('spt.album')})` : ''}</small></button><span class="wakt"><button class="btn sm" data-wplan>${t('f.einplanen')}</button>${b.owned ? '' : `<button class="btn sm" data-wkauf="${esc(b.id)}">🛒 ${t('kf.knopf')}</button>`}</span></div>`;
}
/* ---------- Suche (ein Feld für Merkliste, Wünsche und Bekommen) ---------- */
export const WFI = [
  ['all', 'h.alle'],
  ['gift', 'w.fWunsch'],
  ['own', 'spt.own'],
  ['nown', 'w.fNicht']
];
/** Etappe 52: gemeinsame Filterleiste, kombinierbar mit den Chips oben (ein Filter für Leiste und Liste) */
export const MERK = erstelleFilterKontext({
  id: 'mf',
  qId: 'wq',
  felder: ['ei', 'format', 'laenge', 'genre', 'liste'],
  buecher: () => wishList(),
  beiAenderung: () => {
    V.wq = MERK.filter.auswahl.q || '';
    const el = $('#wres');
    if (el) el.innerHTML = wishRes();
  }
});
const wfOk = (b: Book) => {
  const f = V.wf || 'all';
  return (
    (f === 'all' || (f === 'gift' ? b.gift && !b.owned : f === 'own' ? b.owned : !b.owned)) && MERK.filter.passt(b)
  );
};
/** Wünsche und Geschenke mit derselben Filterleiste (Etappe 62); die Suche gilt für alle Listen gemeinsam */
const neuZeichnen = (k: FilterbareAnsicht) => {
  V.wq = k.filter.auswahl.q || '';
  const el = $('#wres');
  if (el) el.innerHTML = wishRes();
};
export const WUNSCH: FilterbareAnsicht = erstelleFilterKontext({
  id: 'wuf',
  qId: 'wq',
  felder: ['wl', 'format', 'laenge', 'genre'],
  buecher: () => giftOrdered(),
  beiAenderung: () => neuZeichnen(WUNSCH)
});
export const GESCHENK: FilterbareAnsicht = erstelleFilterKontext({
  id: 'gef',
  qId: 'wq',
  felder: ['von', 'gjahr', 'geschenk', 'format'],
  buecher: () => S.books.filter(isGot),
  beiAenderung: () => neuZeichnen(GESCHENK)
});
const leiste = (k: FilterbareAnsicht) => {
  k.filter.setzen('q', V.wq || '');
  return k.leiste.html();
};
/** Einfach-Modus: nur das Suchfeld, ohne Filter */
const sucheHTML = () =>
  `<div class="tools wtools"><input type="search" id="wq" placeholder="${t('w.suchePh')}" aria-label="${t('w.suchen')}" autocomplete="off" value="${esc(V.wq || '')}"></div>`;
const wCount = (n: number, all: number) => `<p class="meta wcnt">${tn('w.vonBuch', all, {n, m: all})}</p>`;
export function wishRes() {
  if (V.wmode === 'got' || V.wmode === 'tell') {
    GESCHENK.filter.setzen('q', V.wq || '');
    return V.wmode === 'got' ? gotHTML(GESCHENK.filter) : dankeHTML(GESCHENK.filter);
  }
  if (V.wmode === 'gift') {
    WUNSCH.filter.setzen('q', V.wq || '');
    const G = giftOrdered(),
      F = WUNSCH.filter.anwenden(G);
    return `${WUNSCH.filter.aktiv ? wCount(F.length, G.length) : ''}${F.length ? `<div class="wl">${F.map(b => `<div class="row wrow" data-wid="${esc(b.id)}"><span class="wn" aria-hidden="true">${G.indexOf(b) + 1}</span>${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>🎁 ${esc(b.title || t('w.ohneTitel'))}</b><small>${esc([b.author, ...giftDetails(b, {len: true}).filter(x => !/^(Audible|Spotify)$/.test(x)), giftWhere(b)].filter(Boolean).join(' · '))}</small></button></div>`).join('')}</div>` : `<p class="meta">${t('w.keine')}</p>`}`;
  }
  MERK.filter.setzen('q', V.wq || '');
  const L = wishList(),
    filt = (V.wf || 'all') !== 'all' || MERK.filter.aktiv,
    F = L.filter(wfOk);
  return `${filt ? wCount(F.length, L.length) : ''}${F.length ? `<div class="wl" id="wlist">${F.map(b => wishRow(b, L.indexOf(b), filt)).join('')}</div>` : `<p class="meta">${t('w.keine')}</p>`}`;
}
export function renderWish() {
  const el = $('#vwish');
  if (!el) return;
  const L = wishList(),
    tot = sum(
      L.filter(b => b.medium !== 'lese'),
      b => b.umfang
    ),
    d = paceDay().d || 60,
    mo =
      tot / (d * 30.44) +
      sum(
        L.filter(b => b.medium === 'lese'),
        b => b.umfang
      ) /
        ((lesePace().d || 30) * 30.44);
  const cur = curK(),
    G = giftOrdered();
  const nGot = S.books.filter(isGot).length;
  const gesch = S.hat('geschenke'),
    alle = S.hat('details'); /* Etappe 52: „Alle Bücher“ gehört zu den Buch-Details */
  if ((!gesch && V.wmode !== 'all') || (!alle && V.wmode === 'all'))
    V.wmode = 'list'; /* .34: Einfach = nur Merkliste, keine Wünsche/Geschenke */
  /* Etappe 62: drei Zeilen – Alle Bücher, Merkliste, dann Wünsche, Bekommen, Danke (Symbol über dem Wort) */
  const offen = dankeOffen().length,
    modus = ['gift', 'got', 'tell', 'all'].includes(V.wmode) ? V.wmode : 'list';
  const knopf = (k: string, symbol: string, wort: string, zahl = 0) =>
    `<button type="button" class="chip${symbol ? ' wk' : ' wz'}" data-wm="${k}" aria-pressed="${modus === k}">${symbol ? `<span aria-hidden="true">${symbol}</span>` : ''}<span>${wort}${zahl ? ` <small>(${zahl})</small>` : ''}</span></button>`;
  const seg =
    !gesch && !alle
      ? ''
      : `<div class="seg" id="wmode">${alle ? knopf('all', '', '📚 ' + t('ab.titel')) : ''}${knopf('list', '', '🔖 ' + t('f.merkliste'))}${!gesch ? '' : `<div class="wdrei">${knopf('gift', '🎁', t('m.wuensche'), G.length)}${knopf('got', '💝', t('w.bekommen'), nGot)}${nGot ? knopf('tell', '💬', t('w.danke'), offen) : ''}</div>`}</div>`;
  if (V.wmode === 'all') {
    el.innerHTML = `<h2 class="sr">${t('ab.titel')}</h2>${seg}${ALLE_BUECHER.html()}`;
    return;
  }
  if (V.wmode === 'tell') {
    el.innerHTML = `<h2 class="sr">${t('w.danke')}</h2>${seg}${S.books.some(isGot) ? leiste(GESCHENK) : ''}<div id="wres">${wishRes()}</div>`;
    return;
  }
  if (V.wmode === 'got') {
    el.innerHTML = `<h2 class="sr">${t('w.bekommen')}</h2>${seg}${S.books.some(isGot) ? leiste(GESCHENK) : ''}<div id="wres">${wishRes()}</div>`;
    return;
  }
  if (V.wmode === 'gift') {
    el.innerHTML = `<h2 class="sr">${t('m.wl1')}</h2>${seg}
    <p class="meta">${G.length ? tn('w.wuensche', G.length, {n: G.length}) : t('w.keineWuensche')}</p>
    ${
      G.length
        ? `<div class="acts"><button class="btn pri" id="gopen">${t(glLists().length ? 'w.teilen' : 'w.anlegenTeilen')}</button></div>
    <details class="bcd glov"${glLists().length ? ' open' : ''}><summary><span class="bcn">${t('w.deineListen')}</span><span class="meta">${glLists().length}</span></summary>
    ${glLists().length ? '' : `<p class="meta">${t('w.nochKeineListe')}</p>`}
    <ul class="dl">${glLists()
      .map(([k, l]) => {
        const nd = glDup(k).length;
        return `<li><span><b>${esc(l.n)}</b><small class="meta"> · ${t('w.vonWuenschen', {n: giftList(k).length, m: G.length})} · ${l.sh ? t('w.verschicktAm', {d: fdate(l.sh)}) : t('w.nichtVerschickt')}${nd ? ` · <span class="w2">⚠ ${t('w.doppelt', {n: nd})}</span>` : ''}</small></span><button type="button" class="lnk" data-glopen="${k}">${t('w.ansehen')}</button></li>`;
      })
      .join(
        ''
      )}</ul>${glLists().length && glNone().length ? `<p class="meta">${tn('w.keinerListe', glNone().length, {n: glNone().length})}</p>` : ''}
    <div class="acts"><button type="button" class="btn sm" data-glopen="__new">＋ ${t('w.neueListe')}</button></div></details>
    ${leiste(WUNSCH)}<div id="wres">${wishRes()}</div>`
        : ''
    }`;
    return;
  }
  MERK.filter.setzen('q', V.wq || ''); /* die Suche kann auch von außen kommen (Plan, Wünsche) */
  el.innerHTML = `<h2 class="sr">${t('f.merkliste')}</h2>${seg}
  <p class="meta">${L.length ? `${tn('allg.buch', L.length, {n: L.length})} · ${laengeText(L)} · ${t('w.beiTempo', {x: mo < 1 ? t('w.einMonat') : t('w.monate', {n: mo.toLocaleString(locale(), {maximumFractionDigits: 1})})})}` : t('w.leer')}</p>
  <div class="acts"><button class="btn pri" id="wadd">＋ ${t('w.add')}</button>${!S.hat('entdecken') ? '' : `<button type="button" class="btn" id="zfknopf">${t('zb.knopf')}</button>`}</div>
  ${L.length ? `${alle ? MERK.leiste.html() : sucheHTML()}<div class="chips" id="wfi">${WFI.map(([k, l]) => `<button class="chip" data-wf="${k}" aria-pressed="${k === (V.wf || 'all')}">${t(l as Schluessel)}</button>`).join('')}</div><div id="wres">${wishRes()}</div><p class="meta">${t('w.obenInfo')}</p>` : ''}
  <details class="bcd"><summary><span class="bcn">${t('w.ausPlan')}</span></summary>
  <p class="meta">${t('w.ausPlanInfo')}</p>
  <div class="g2"><div><label class="f" for="wfrom">${t('w.ab')}</label><select id="wfrom" class="sel">${Array.from(
    {length: 36},
    (_, i) => cur + 1 + i
  )
    .map(k => `<option value="${k}">${mLabel(k)}</option>`)
    .join(
      ''
    )}</select></div><div><span class="f">&nbsp;</span><button class="btn" id="wmove">${t('w.verschieben')}</button></div></div></details>
  ${LISTEN_ANSICHT.html()}`;
}

export function wishPlanSheet(b: Book) {
  sheetOnly('');
  const cur = curK(),
    sg = wishSuggest(b);
  V.wplan = b.id;
  openSheet2(`<h3>${t('w.einplanenT', {t: esc(b.title)})}</h3>
  <label class="f" for="wpk">${t('stat.monat')}</label><select id="wpk" class="sel">${Array.from(
    {length: 36},
    (_, i) => cur + i
  )
    .map(k => `<option value="${k}"${k === sg ? ' selected' : ''}>${MN[k % 12]} ${Math.floor(k / 12)}</option>`)
    .join('')}</select>
  <p class="meta">${t('w.vorschlag')}</p>
  <div class="acts"><button class="btn pri" id="wpok">${t('w.einplanen')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
}

/* ---------- Reihenfolge ändern ---------- */
export function wishMove(id: string, to: number) {
  const L = wishList(),
    i = L.findIndex(b => b.id === id);
  if (i < 0 || to < 0 || to >= L.length || to === i) return;
  const [b] = L.splice(i, 1);
  L.splice(to, 0, b);
  change(
    () => L.forEach((x, j) => (x.order = (j + 1) * 1000)),
    () => t('w.platz', {t: b.title, i: to + 1, n: L.length})
  );
}

/* Ansicht „Merkliste“ (Etappe 8): zeichnet sich selbst und nimmt ihre Klicks entgegen */
export class MerklisteAnsicht extends Ansicht {
  constructor() {
    super('wish', 'vwish');
  }
  get buchZiel(): 'monat' | 'merk' {
    return 'merk';
  }
  kopf(): HeroHeaderDaten {
    const d = (titel: string, wert: string, a: number, n: number) => ({
      ort: t('h.tab_wish'),
      titel,
      wert,
      teil: anteil(a, n)
    });
    const got = S.books.filter(isGot).length;
    if (V.wmode === 'all') {
      const L = S.books.filter(b => !b.gift),
        a = L.filter(b => b.status === 'done').length;
      return d(t('ab.titel'), t('kopf.beendet', {a, n: L.length}), a, L.length);
    }
    if (V.wmode === 'gift') {
      const n = giftOrdered().length;
      return d(t('m.wuensche'), t('kopf.wuensche', {n, m: got}), got, n + got);
    }
    if (V.wmode === 'got' || V.wmode === 'tell') {
      const offen = dankeOffen().length;
      return d(
        t(V.wmode === 'got' ? 'w.bekommen' : 'w.danke'),
        t('kopf.bekommen', {n: got, m: offen}),
        got - offen,
        got
      );
    }
    const L = wishList(),
      da = L.filter(b => b.owned).length;
    return d(t('f.merkliste'), t('kopf.gemerkt', {n: L.length, m: da}), da, L.length);
  }
  aktionen(): SpeedDialAktion[] {
    return S.hat('entdecken')
      ? [{id: 'zufall', text: t('sd.zufall'), symbol: 'wuerfel', tun: () => zufallOeffnen()}]
      : [];
  }
  zeichnen() {
    renderWish();
  }
  async klick(e: any) {
    const el = this.el as HTMLElement;
    const wf = e.target.closest('[data-wf]');
    if (wf) {
      V.wf = wf.dataset.wf;
      for (const x of el.querySelectorAll('#wfi [data-wf]')) x.setAttribute('aria-pressed', String(x === wf));
      $('#wres').innerHTML = wishRes();
      return;
    }
    const auf = V.wmode === 'all' ? ALLE_BUECHER.klick(e.target) : '';
    if (auf) {
      openSheet(auf);
      return;
    }
    const wm = e.target.closest('[data-wm]');
    if (wm) {
      V.wmode = wm.dataset.wm;
      renderWish();
      return;
    }
    const ge = e.target.closest('[data-gtell]');
    if (ge) {
      tellShare(ge.dataset.gtell);
      return;
    }
    const gt = e.target.closest('[data-gthank]');
    if (gt) {
      thankShare(gt.dataset.gthank);
      return;
    }
    if (e.target.id === 'gopen') {
      giftShare();
      return;
    }
    const gl = e.target.closest('[data-glopen]');
    if (gl) {
      giftShare(gl.dataset.glopen);
      return;
    }
    if (e.target.id === 'wadd') {
      openSheet(null, {year: WY, month: WM});
      return;
    }
    if (e.target.id === 'wmove') {
      const k = +$('#wfrom').value,
        L = wishMovable(k);
      if (!L.length) {
        toast(t('w.keineAb', {m: mLabel(k)}));
        return;
      }
      if (
        !(await ask(
          t('w.frage'),
          `${t('w.frageText', {x: tn('allg.buch', L.length, {n: L.length}), m: mLabel(k), h: hrs(sum(L, b => b.umfang))})} ${t('m.undo')}`,
          t('w.verschieben')
        ))
      )
        return;
      change(() => L.forEach(toWish), t('w.nAufMerk', {x: tn('allg.buch', L.length, {n: L.length})}));
      return;
    }
    const row = e.target.closest('[data-wid]');
    if (!row) return;
    const b = find(row.dataset.wid);
    if (!b) return;
    if (e.target.closest('[data-wplan]')) wishPlanSheet(b);
    else if (e.target.closest('[data-wopen]')) openSheet(b.id);
  }
}

export function init() {
  const el = $('#vwish');
  el.addEventListener('input', (e: any) => {
    if (e.target.id !== 'wq' || e.target.dataset.flq !== undefined) return; /* in der Filterleiste: MERK */
    V.wq = e.target.value;
    $('#wres').innerHTML = wishRes();
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (e.target.id !== 'wpok' || !V.wplan) return;
    const b = find(V.wplan),
      k = +$('#wpk').value;
    V.wplan = null;
    closeSheet2();
    if (!b) return;
    change(() => fromWish(b, k), t('w.eingeplant', {t: b.title, m: MN[k % 12], y: Math.floor(k / 12)}));
  });
  /* Pfeiltasten auf dem Griff */
  el.addEventListener('keydown', (e: any) => {
    const g = e.target.closest('[data-wgrip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.closest('[data-wid]').dataset.wid,
      i = wishList().findIndex(b => b.id === id);
    wishMove(id, i + (e.key === 'ArrowUp' ? -1 : 1));
    requestAnimationFrame(() => {
      const n = document.querySelector(`[data-wid="${CSS.escape(id)}"] [data-wgrip]`);
      if (n) n.focus();
    });
  });
  /* Ziehen am Griff */
  let dr: any = null;
  el.addEventListener('pointerdown', (e: any) => {
    const g = e.target.closest('[data-wgrip]');
    if (!g) return;
    e.preventDefault();
    const row = g.closest('[data-wid]');
    dr = {id: row.dataset.wid, row, y0: e.clientY, pid: e.pointerId, to: null};
    try {
      g.setPointerCapture(e.pointerId);
    } catch (x) {}
    row.classList.add('dragging');
  });
  el.addEventListener('pointermove', (e: any) => {
    if (!dr || e.pointerId !== dr.pid) return;
    dr.row.style.transform = `translateY(${e.clientY - dr.y0}px)`;
    const rows: any = [...el.querySelectorAll('[data-wid]')].filter(r => r !== dr.row);
    let to = rows.length;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        to = i;
        break;
      }
    }
    dr.to = to;
  });
  const end: any = (e: any) => {
    if (!dr || e.pointerId !== dr.pid) return;
    const {id, row, to} = dr;
    dr = null;
    row.classList.remove('dragging');
    row.style.transform = '';
    if (to != null) wishMove(id, to);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
