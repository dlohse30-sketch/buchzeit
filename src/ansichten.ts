/* BuchZeit – ansichten */
import {VERLAUF} from './ablage.js';
import {leseKnopf} from './lesetagebuch.js';
import {locale, t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
import {Book} from './modell.js';
import {MerklisteAnsicht} from './merkliste.js';
import {expFrac, isWish, qHit} from './grundlagen.js';
import {V, STAT_Z} from './zustand.js';
import {ANSICHTEN, aktiveAnsicht, anmelden} from './ansicht.js';
import {PLAN, medFilterZeigen} from './planansicht.js';
import {STATISTIK} from './statistikansicht.js';
import {MEHR} from './mehransicht.js';
import {
  $,
  MN,
  S,
  curK,
  esc,
  facK,
  fdate,
  fmt,
  heardOf,
  hm,
  hrs,
  inMonth,
  kOf,
  planOf,
  rem,
  spT,
  store,
  sum,
  today,
  view,
  ymi
} from './grundlagen.js';
import {SP, saveLocal} from './speichern.js';
import {closeSheet, setTab} from './bearbeiten.js';
import {paceDay, renderHint} from './tempo.js';
import {maybeRecap, serStats, weekInfo} from './erfolge.js';
import {ReihenAnsicht, renderNext} from './reihen.js';
import {ErfolgeAnsicht, qMedZeigen, renderAchTeaser} from './spiel.js';
import {erinZeigen, spiegeln} from './erinnerung.js';
import {einstellungenZeigen} from './einstellungen.js';
import {setzeZeigeTiers} from './tiers.js';
import {uiRender} from './einfach.js';
import {qPlanSet} from './aufgaben.js';
/* ---------- Kopfbereich ---------- */
export function rueckHinweise(): string[] {
  const td = today(),
    T = (x: string) =>
      Math.round(
        (Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) -
          Date.UTC(+td.slice(0, 4), +td.slice(5, 7) - 1, +td.slice(8, 10))) /
          864e5
      );
  return S.books
    .filter(
      b =>
        b.medium === 'lese' &&
        b.rueck &&
        b.status !== 'dnf' &&
        !(b.status === 'done' && b.done && b.done < td && T(b.rueck) < -14)
    )
    .map(b => ({b, n: T(b.rueck)}))
    .filter(x => x.n <= 3 && x.n >= -14)
    .sort((a, b) => a.n - b.n)
    .map(({b, n}) =>
      n < 0
        ? t('rueck.ueber', {t: b.title})
        : n === 0
          ? t('rueck.heute', {t: b.title})
          : tn('rueck.in', n, {n, t: b.title})
    );
}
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
export function renderHero() {
  const jetzt = new Date(),
    cur = curK(),
    v = ymi(view.y, view.m);
  let sp = S.speed;
  $('#mname').textContent = MN[view.m - 1] + ' ' + view.y;
  const alle = S.books.filter(b => b.year === view.y && b.month === view.m),
    bsL = alle.filter(b => b.medium === 'lese'),
    /* Hauptzahlen in Stunden für Hörbücher; ein Monat nur mit Büchern zum Lesen zeigt Seiten */
    nurLesen = bsL.length > 0 && bsL.length === alle.length,
    bs = nurLesen ? alle : alle.filter(b => b.medium !== 'lese'),
    F = nurLesen ? (x: number) => Math.round(x) + ' ' + t('e.s') : (x: number) => fmt(x),
    Fh = nurLesen ? (x: number) => Math.round(x) + ' ' + t('e.s') : (x: number) => hrs(x);
  if (nurLesen) sp = 1;
  const P = sum(bs, planOf),
    H = sum(bs, heardOf),
    R = sum(bs, rem),
    dim = new Date(view.y, view.m, 0).getDate();
  const pace = [];
  let sub;
  $('#rem').textContent =
    store.mode === 'loading' && !S.books.length
      ? '…'
      : !bs.length
        ? t('hero.nichts')
        : R
          ? nurLesen
            ? F(R)
            : fmt(R / sp)
          : nurLesen
            ? t('hero.allesGelesen')
            : t('hero.allesGehoert');
  if (!bs.length) {
    const nx = S.books
      .filter(b => !isWish(b))
      .map(b => kOf(b))
      .filter(k => k > v)
      .sort((a, b) => a - b)[0];
    sub = t('hero.inMonat');
    if (nx != null)
      pace.push(`<button data-go="${nx}">${t('hero.zu', {m: MN[nx % 12] + ' ' + Math.floor(nx / 12)})}</button>`);
  } else {
    const open = bs.filter(b => rem(b) > 0).length;
    sub = R
      ? `${nurLesen ? t('hero.nochLesen') : sp !== 1 ? t('hero.nochHoerenBei', {x: spT()}) : t('hero.nochHoeren')} · ${t('hero.offen', {a: open, n: bs.length})}`
      : t('hero.fertig', {n: bs.length});
  }
  $('#remsub').textContent = sub;
  $('#tfill').style.width = (P ? Math.min(100, (H / P) * 100) : 0) + '%';
  const mk2 = $('#tmark');
  mk2.classList.add('hide');
  const det = [];
  if (bs.length) {
    if (v === cur) {
      const day = jetzt.getDate(),
        left = dim - day + 1,
        exp = P * expFrac(cur, day, dim),
        d = H - exp;
      mk2.style.left = `calc(${(exp / P) * 100}% - 1px)`;
      mk2.classList.remove('hide');
      const back = sum(
        S.books.filter(b => kOf(b) < cur && (b.medium === 'lese') === nurLesen),
        rem
      );
      if (R)
        pace.push(
          `<span class="pill">${F(R / sp / left)} ${t('e.proTag')}</span><span>${t(left === 1 ? 'hero.tagUebrig' : 'hero.tageUebrig', {n: left})}</span>`
        );
      const diff =
        Math.abs(d) < (nurLesen ? 5 : 15)
          ? t('hero.imPlan')
          : t(d < 0 ? 'hero.hinter' : 'hero.vor', {x: F(Math.abs(d) / sp)});
      if (back) {
        pace.push(`<span class="pill warn">${t('hero.rueckstand', {x: F(back / sp)})}</span>`);
        if (R) det.push(`<span>${diff}</span>`);
      } else if (R) pace.push(`<span class="pill${d < -15 ? ' warn' : ''}">${diff}</span>`);
      if (!nurLesen)
        try {
          const pd = paceDay().d * facK(cur),
            can = pd * left;
          if (R) {
            const gap = R - can;
            det.push(
              `<span class="tp">${t('hero.tempo', {p: hm(pd / sp), x: hrs(can / sp)})}${gap > 30 ? t('hero.fehlen', {x: hrs(gap / sp)}) : t('hero.reicht')}.</span>`
            );
          }
        } catch (e) {}
    } else if (v > cur && R) pace.push(`<span class="pill">${F(R / sp / dim)} ${t('e.proTag')}</span>`);
    else if (v < cur && R) pace.push(`<span class="pill warn">${t('hero.vorbei')}</span>`);
    det.push(`<span class="tp">${t(nurLesen ? 'hero.vonGelesen' : 'hero.vonGehoert', {a: Fh(H), b: Fh(P)})}</span>`);
  }
  /* zweite Spur: Bücher zum Lesen neben Hörbüchern */
  if (bsL.length && !nurLesen) {
    const PL = sum(bsL, planOf),
      HL = sum(bsL, heardOf),
      RL = sum(bsL, rem),
      tageRest = v === cur ? dim - jetzt.getDate() + 1 : v > cur ? dim : 0;
    det.push(
      `<span class="tp lspur">${t('hero.lesen', {a: HL, b: PL})}${RL ? ` · ${t('hero.nochS', {n: RL})}${tageRest ? ` · ${t('hero.sProTag', {n: Math.ceil(RL / tageRest)})}` : ''}` : ` · ${t('hero.allesGelesenK')}`}</span>`
    );
  }
  if (v === cur && S.books.length) {
    try {
      const y = jetzt.getFullYear(),
        yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + '')),
        ybL = yb.filter(b => b.medium === 'lese'),
        w = weekInfo();
      det.push(
        `<span class="tp">${y}: ${t('hero.jahrBuecher', {n: yb.length})}${yb.filter(b => b.reOf).length ? ` ${t('hero.davonErneut', {n: yb.filter(b => b.reOf).length})}` : ''} · ${hrs(sum(yb, b => (b.medium === 'lese' ? 0 : b.umfang)))}${ybL.length ? ` · ${t('hero.sGelesen', {n: sum(ybL, b => b.umfang).toLocaleString(locale())})}` : ''}${w.has ? ` · ${t(w.streak === 1 ? 'hero.woche' : 'hero.wochen', {n: w.streak})}` : ''}</span>`
      );
    } catch (e) {}
  }
  if (v === cur) for (const h of rueckHinweise()) pace.push(`<span class="pill warn">${esc(h)}</span>`);
  $('#pace2').innerHTML = det.join('');
  $('#hdet').classList.toggle('hide', !det.length);
  $('#pace').innerHTML = pace.join('');
  renderHint();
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
  ansichtenAnmelden();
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
