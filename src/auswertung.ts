import type {Schluessel} from './lang/de.js';
import {sterne} from './modell.js';
import {datum, t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
import type {Book} from './modell.js';
/* BuchZeit – auswertung */
import {okLogDay} from './erfolge.js';
import {persist} from './grundlagen.js';
import {TeilenFenster, closeSheet2} from './fenster.js';
import {render} from './ansichten.js';
import {V} from './zustand.js';
import {PF} from './plattform.js';
import {Karte} from './karte.js';
import {
  $,
  GENRE_KEYS,
  MN,
  MS,
  S,
  dayNum,
  genreName,
  dimK,
  esc,
  facK,
  fdate,
  hm,
  hrs,
  kOf,
  planOf,
  serKey,
  today,
  ymi
} from './grundlagen.js';
import {openSheet2, sheetOnly, toast} from './fenster.js';
import {ymStr} from './statistikansicht.js';
import {paceDay} from './tempo.js';
import {serStats} from './erfolge.js';
import {Statistik, spreadBook} from './statistik.js';
import {beideTag} from './beides.js';
import {lesetempo} from './praesenter.js';
/* ---------- Hörkalender ---------- */
export const dnDate = (d: number) => new Date(d * 864e5);
/** Datum eines Tags (Zahl) in der gewählten Sprache, z. B. „1.12.2026“ @param d */
export const dnDatum = (d: number) => datum(dnDate(d).toISOString().slice(0, 10));
export const dnLabel = (d: number) => `${t(('wk.' + dnDate(d).getUTCDay()) as Schluessel)} ${dnDatum(d)}`;
/* Ein Tag im Hörkalender: Wert und – für die letzten 60 Tage – „Korrigieren“ */
export const dnKey = (d: number) => dnDate(d).toISOString().slice(0, 10);
export function dayLine(d: number, v: number) {
  const k = dnKey(d);
  return `${esc(dnLabel(d))}: ${v ? hm(v) + ' ' + t('e.std') : t('au.nichts')}${okLogDay(k) ? ` <button type="button" class="lnk" data-dayfix="${d}">${t('au.korrigieren')}</button>` : ''}`;
}
export function dayFixSheet(d: number) {
  const k = dnKey(d),
    v = S.log[k] || 0;
  sheetOnly('');
  V.dayFix = d;
  openSheet2(`<h3>${t('au.korrT', {d: esc(dnLabel(d))})}</h3>
  <p class="meta">${t('au.korrInfo')}</p>
  <div class="hm"><input type="number" id="dfh" min="0" max="24" inputmode="numeric" value="${Math.floor(v / 60)}" aria-label="${t('hs.stunden')}"> ${t('e.std')} <input type="number" id="dfm" min="0" max="59" inputmode="numeric" value="${v % 60}" aria-label="${t('hs.minuten')}"> ${t('e.minP')}</div>
  ${(() => {
    const n = S.naechsterHoertag(k, today());
    return n
      ? `<label class="chk"><input type="checkbox" id="dfnext" checked> ${t('au.korrNehmen', {d: esc(dnLabel(dayNum(n))), x: hm(S.log[n]) + ' ' + t('e.std')})}</label>`
      : '';
  })()}
  <div class="acts"><button class="btn pri" id="dfok">${t('allg.speichern')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
}
export function dayMap() {
  const lk = Object.keys(S.log).sort(),
    first = lk.length ? dayNum(lk[0]) : Infinity,
    o: Record<string, any> = {};
  for (const b of S.books) {
    if (b.status !== 'done' || !b.done || b.medium === 'lese')
      continue; /* .35: Seiten gehören nicht in den Hörkalender */
    spreadBook(b, (k, v, d) => {
      if (d < first) o[d] = (o[d] || 0) + v;
    });
  }
  for (const k of lk) o[dayNum(k)] = (o[dayNum(k)] || 0) + S.log[k];
  return {o, first};
}
export const heatLv = () => {
  const d = paceDay().d || 60;
  return (v: number) => (!v ? 0 : v < d * 0.5 ? 1 : v < d ? 2 : v < d * 1.5 ? 3 : 4);
};
export const dnDay = (d: number) => dnDate(d).getUTCDate();
export function calCell(dd: number, v: number, lv: any, td: number, at: string) {
  if (dd > td) return '<i class="hx"></i>';
  const n = dnDay(dd);
  return `<i class="h${lv(v)}${dd === td ? ' tdy' : ''}" ${at}="${dd}" data-hv="${v}" role="button" tabindex="0" aria-label="${dnLabel(dd)}: ${v ? hm(v) + ' ' + t('e.std') : t('au.nichts')}">${n}</i>`;
}
export const calHeadHTML = () =>
  '<div class="cal calh">' +
  [1, 2, 3, 4, 5, 6, 0].map(i => `<span>${t(('wk.' + i) as Schluessel)}</span>`).join('') +
  '</div>';
/** Buchkalender „Beides“ (.35): Werte je Tag für die Zeile beim Antippen */
let bdTage: Record<number, {h: number; s: number; sum: number}> = {};
export function heatHTML(beide = false) {
  const dm = dayMap(),
    first = dm.first,
    o: Record<string, number> = beide ? {} : dm.o;
  if (beide) {
    bdTage = Statistik.tageBeides(dm.o, S.leseLog, lesetempo().sph);
    for (const k in bdTage) o[k] = bdTage[k].sum;
  }
  const td = dayNum(today()),
    dow = (dnDate(td).getUTCDay() + 6) % 7,
    end = td + (6 - dow),
    start = end - 6 * 7 + 1,
    lv = heatLv();
  let cells = '',
    days = 0,
    run = 0,
    best = 0,
    sum = 0;
  for (let dd = start; dd <= end; dd++) {
    const v = Math.round(o[dd] || 0);
    if (dd <= td) {
      if (v > 0) {
        days++;
        run++;
        best = Math.max(best, run);
        sum += v;
      } else run = 0;
    }
    cells += calCell(dd, v, lv, td, beide ? 'data-bd' : 'data-hd');
  }
  const tot = td - start + 1,
    m0 = dnDate(start).getUTCMonth(),
    m1 = dnDate(td).getUTCMonth();
  return `<h2>${t(beide ? 'bd.kal' : 'au.kal')}</h2>
  <p class="meta" style="margin:-4px 0 8px">${t('au.6w')} · ${MS[m0]}${m0 !== m1 ? ' – ' + MS[m1] : ''}</p>
  <div class="calw">${calHeadHTML()}<div class="cal">${cells}</div></div>
  <div class="hml"><span>${t('au.weniger')}</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>${t('au.mehr')}</span></div>
  <p class="meta" id="hmsel" aria-live="polite">${t('au.tippe')} ${t(beide ? 'bd.buchtage' : 'au.hoertage', {a: days, b: tot, x: hrs(sum)})} · ${tn('au.serie', best, {n: best})}</p>
  ${beide ? '' : `<div class="acts"><button class="btn" id="calall">${t('au.ganz')}</button></div>`}
  ${!beide && first > start ? `<p class="meta">${first === Infinity ? t('au.geschaetzt') : t('au.geschaetztVor', {d: dnDatum(first)})}</p>` : ''}`;
}

export function openCal() {
  const {o, first} = dayMap(),
    td = dayNum(today()),
    lv = heatLv(),
    ks = Object.keys(o)
      .map(Number)
      .filter(k => o[k] > 0);
  const tdd = dnDate(td),
    cy = tdd.getUTCFullYear(),
    cm = tdd.getUTCMonth();
  let k0 = ks.length ? Math.min(...ks) : td;
  const minK = Date.UTC(cy, cm - 23, 1) / 864e5;
  if (k0 < minK) k0 = minK;
  const s0 = dnDate(k0);
  let y = s0.getUTCFullYear(),
    m = s0.getUTCMonth(),
    html = '';
  while (y < cy || (y === cy && m <= cm)) {
    const d1 = Date.UTC(y, m, 1) / 864e5,
      dl = Date.UTC(y, m + 1, 0) / 864e5,
      off = (dnDate(d1).getUTCDay() + 6) % 7;
    let cells = '',
      sum = 0,
      days = 0;
    for (let i = 0; i < off; i++) cells += '<i class="hx"></i>';
    for (let dd = d1; dd <= dl; dd++) {
      const v = Math.round(o[dd] || 0);
      if (dd <= td && v > 0) {
        sum += v;
        days++;
      }
      cells += calCell(dd, v, lv, td, 'data-cd');
    }
    html += `<section class="calm"><h4>${MN[m]} ${y}</h4><p class="meta">${sum ? `${hrs(sum)} · ${tn('au.tag', days, {n: days})}` : t('au.nichtsErf')}</p>${calHeadHTML()}<div class="cal">${cells}</div></section>`;
    if (++m > 11) {
      m = 0;
      y++;
    }
  }
  sheetOnly('cal');
  V.calOpen = true;
  openSheet2(`<h3>${t('au.kal')}</h3><p class="meta" id="calsel" aria-live="polite" style="position:sticky;top:-20px;background:var(--bg);padding:22px 52px 6px 0;margin-top:-22px;z-index:1">${t('au.tippe')}</p>${html}
  <div class="hml"><span>${t('au.weniger')}</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>${t('au.mehr')}</span></div>
  ${first !== Infinity && first > k0 ? `<p class="meta">${t('au.geschaetztKurz', {d: dnDatum(first)})}</p>` : ''}`);
  setTimeout(() => {
    const last = [...document.querySelectorAll('#sh2 .calm')].pop();
    if (!last) return;
    let sc = last.parentElement;
    while (
      sc &&
      sc !== document.body &&
      !(sc.scrollHeight > sc.clientHeight + 4 && getComputedStyle(sc).overflowY !== 'visible')
    )
      sc = sc.parentElement;
    if (sc && sc !== document.body) sc.scrollTop = last.offsetTop - sc.offsetTop - 40;
    else last.scrollIntoView({block: 'start'});
  }, 80);
}

/* ---------- Genres ---------- */
/** vorgeschlagene Genres in der gewählten Sprache */
export const genres = () => GENRE_KEYS.map(k => t(k));
export const genreList = () => [
  ...new Set([
    ...GENRE_KEYS.map(k => t(k)),
    ...S.books
      .map(b => b.genre)
      .filter(Boolean)
      .map(genreName)
  ])
];
export const genreBars = (B: Book[], Bp: Book[]) =>
  keyBars(
    B,
    Bp,
    (x: any) => (x.genre ? genreName(x.genre) : t('au.ohneGenre')),
    (n: string) => (n === t('au.ohneGenre') ? '' : `data-q="${esc(n)}"`)
  );
export function keyBars(B: Book[], Bp: Book[], kf: any, lf: any) {
  const g: Record<string, any> = {},
    gp: Record<string, any> = {};
  for (const x of B) {
    const n = kf(x);
    g[n] = (g[n] || 0) + planOf(x);
  }
  if (Bp)
    for (const x of Bp) {
      const n = kf(x);
      gp[n] = (gp[n] || 0) + planOf(x);
    }
  const top = Object.entries(g)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 10),
    mx = top.length ? top[0][1] : 1;
  return top
    .map(([n, v]) => {
      const a = lf ? lf(n) : '',
        tg = a ? 'button' : 'div';
      return `<${tg} class="br wide" ${a}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} ${t('e.std')}${Bp ? ` <small>(${Math.round((gp[n] || 0) / 60)})</small>` : ''}</em></${tg}>`;
    })
    .join('');
}
/* ---------- Rückblick als Bild ---------- */
export async function drawCard(o: Record<string, any>): Promise<Blob> {
  await Karte.schrift();
  const K = new Karte().hintergrund().kopf(o.title, o.sub),
    {x, W, H, F} = K,
    fit = (t: any, max: number) => K.fit(t, max);
  const bw = (W - 144 - 28) / 2,
    bh = 170;
  o.kpis.slice(0, 4).forEach(([v, l]: any, i: number) => {
    const bx = 72 + (i % 2) * (bw + 28),
      by = 320 + Math.floor(i / 2) * (bh + 28);
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.beginPath();
    x.roundRect(bx, by, bw, bh, 28);
    x.fill();
    x.fillStyle = '#fff';
    x.font = `800 68px ${F}`;
    x.fillText(fit(v, bw - 56), bx + 28, by + 92);
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `600 30px ${F}`;
    x.fillText(fit(l, bw - 56), bx + 28, by + 140);
  });
  let y = 320 + 2 * (bh + 28) + 30;
  if (o.badge) {
    x.font = `800 34px ${F}`;
    const t = '★ ' + o.badge,
      w = x.measureText(t).width + 56;
    x.fillStyle = '#ff6a4d';
    x.beginPath();
    x.roundRect(72, y, w, 68, 34);
    x.fill();
    x.fillStyle = '#1b0b07';
    x.fillText(t, 100, y + 46);
    y += 110;
  }
  if (o.bars && o.bars.length) {
    const mx = Math.max(1, ...o.bars.map((b: Buchartig) => b[1])),
      bwid = (W - 144) / o.bars.length;
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `700 30px ${F}`;
    x.fillText(o.barsTitle || '', 72, y);
    y += 24;
    o.bars.forEach(([l, v]: any, i: number) => {
      const h = (v / mx) * 170,
        bx = 72 + i * bwid;
      x.fillStyle = v ? '#9a9cff' : 'rgba(255,255,255,.15)';
      x.beginPath();
      x.roundRect(bx + 8, y + 170 - Math.max(h, 6), bwid - 16, Math.max(h, 6), 8);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,.7)';
      x.font = `600 24px ${F}`;
      x.textAlign = 'center';
      x.fillText(l, bx + bwid / 2, y + 204);
      x.textAlign = 'left';
    });
    y += 250;
  }
  if (o.list && o.list.length) {
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `700 30px ${F}`;
    x.fillText(o.listTitle || t('au.gehoert'), 72, y);
    y += 52;
    const room = Math.max(1, Math.floor((H - 120 - y) / 50)),
      show = o.list.slice(0, o.list.length > room ? room - 1 : room);
    x.font = `600 36px ${F}`;
    for (const t of show) {
      x.fillStyle = '#ff6a4d';
      x.fillText('•', 72, y);
      x.fillStyle = '#fff';
      x.fillText(fit(t, W - 190), 110, y);
      y += 50;
    }
    if (o.list.length > show.length) {
      x.fillStyle = 'rgba(255,255,255,.7)';
      x.fillText(t('au.weitere', {n: o.list.length - show.length}), 110, y);
    }
  }
  x.fillStyle = 'rgba(255,255,255,.5)';
  x.font = `600 26px ${F}`;
  x.fillText(fit(o.foot || '', W - 144), 72, H - 60);
  return K.blob();
}
export function monthCard(k: number) {
  const bm = new Statistik(S.books).monate(),
    v = bm[k] || {min: 0, n: 0},
    d = paceDay().d,
    exp = d * dimK(k) * facK(k),
    rec = new Statistik(S.books).rekorde();
  const plan = S.books.filter(b => kOf(b) === k),
    pd = plan.filter(b => b.status === 'done').length;
  const list = S.books
    .filter(b => b.status === 'done' && b.done && ymi(+b.done.slice(0, 4), +b.done.slice(5, 7)) === k)
    .sort((a, b) => a.done.localeCompare(b.done))
    .map(b => b.title + (b.rating ? ' ' + sterne(b.rating) : ''));
  return {
    file: `buchzeit-${ymStr(k)}.png`,
    title: `${MN[k % 12]} ${Math.floor(k / 12)}`,
    sub: t('au.monat'),
    kpis: [
      [String(v.n), tn('au.fertig', v.n)],
      [hrs(v.min), t('stn.done')],
      [`${exp ? Math.round((v.min / exp) * 100) : 0} %`, t('au.vomTempo')],
      [`${pd} / ${plan.length}`, t('au.planGeschafft')]
    ],
    badge: rec.month && rec.month.k === k && v.min > 0 ? t('au.bester') : '',
    list,
    foot: `${t('dk.fuss')} · ${fdate(today())}`
  };
}
export function yearCard(y: any) {
  const a = ymi(y, 1),
    bm = new Statistik(S.books).monate(),
    yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + ''));
  let min = 0;
  const bars: any[] = [];
  for (let i = 0; i < 12; i++) {
    const v = (bm[a + i] || {min: 0}).min;
    min += v;
    bars.push([MS[i].slice(0, 1), v]);
  }
  const ser = Object.entries(serStats())
    .filter(
      ([s, v]) =>
        v.total > 1 &&
        v.done === v.total &&
        S.books.some(b => serKey(b) === s && b.status === 'done' && b.done.startsWith(y + ''))
    )
    .map(([s]) => s);
  const best: any = bars.reduce((m, b, i) => (b[1] > bars[m][1] ? i : m), 0),
    au: Record<string, any> = {};
  for (const b of yb) au[b.author] = (au[b.author] || 0) + b.umfang;
  const ta = Object.entries(au).sort((p, q) => q[1] - p[1])[0];
  return {
    file: `buchzeit-${y}.png`,
    title: t('au.jahr', {y}),
    sub: ta ? t('au.meist', {x: ta[0]}) : t('au.rueckblick'),
    kpis: [
      [String(yb.length), tn('au.fertig', yb.length)],
      [hrs(min), t('stn.done')],
      [bars[best][1] ? MN[best] : '–', t('au.besterM')],
      [String(ser.length), tn('au.reihe', ser.length)]
    ],
    bars,
    barsTitle: t('au.stdMonat'),
    list: ser.length
      ? ser
      : yb
          .slice()
          .sort((p, q) => (q.rating || 0) - (p.rating || 0))
          .map(b => b.title),
    listTitle: ser.length ? t('au.reihenAb') : t('au.gehoert'),
    foot: `${t('dk.fuss')} · ${fdate(today())}`
  };
}

export async function showCard(o: Record<string, any>) {
  openSheet2(`<h3>${t('au.bild')}</h3><p><span class="spin"></span></p>`);
  let blob;
  try {
    blob = await drawCard(o);
  } catch (e) {
    blob = null;
  }
  if (!blob) {
    openSheet2(
      `<h3>${t('au.bildNicht')}</h3><p>${t('au.bildNichtT')}</p><div class="acts"><button class="btn" data-close>${t('sh.schliessen')}</button></div>`
    );
    return;
  }
  const f = new TeilenFenster('card');
  f.setzeBilder([{blob, file: o.file}]);
  const url = f.url;
  const canShare = PF.kannDateienTeilen([PF.bildDatei(blob, o.file)]);
  f.oeffnen(`<h3>${esc(o.title)}</h3><img src="${url}" alt="${t('au.bildAl')}" class="cardimg">
  <p class="meta">${t('au.tipp')}</p>
  <div class="acts">${canShare ? `<button class="btn pri" id="cdshare">${t('sh.teilen')}</button>` : ''}<button class="btn${canShare ? '' : ' pri'}" id="cdsave">${t('allg.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>`);
}

export function init() {
  $('#vstats').addEventListener('click', (e: any) => {
    if (e.target.id === 'calall') {
      openCal();
      return;
    }
    if (e.target.closest('[data-dayfix]')) {
      dayFixSheet(+e.target.closest('[data-dayfix]').dataset.dayfix);
      return;
    }
    const bd = e.target.closest('[data-bd]');
    if (bd) {
      $('#hmsel').innerHTML = `${esc(dnLabel(+bd.dataset.bd))}: ${esc(beideTag(bdTage[+bd.dataset.bd]))}`;
      return;
    }
    const c = e.target.closest('[data-hd]');
    if (!c) return;
    $('#hmsel').innerHTML = dayLine(+c.dataset.hd, +c.dataset.hv);
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (!V.calOpen) return;
    if (e.target.closest('[data-dayfix]')) {
      dayFixSheet(+e.target.closest('[data-dayfix]').dataset.dayfix);
      return;
    }
    const c = e.target.closest('[data-cd]');
    if (!c) return;
    $('#calsel').innerHTML = dayLine(+c.dataset.cd, +c.dataset.hv);
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (e.target.id !== 'dfok' || V.dayFix == null) return;
    const d = V.dayFix,
      k = dnKey(d),
      v = Math.max(0, (Math.floor(+$('#dfh').value) || 0) * 60 + (Math.floor(+$('#dfm').value) || 0));
    V.dayFix = null;
    S.tagKorrigieren(k, v, !!($('#dfnext') as HTMLInputElement | null)?.checked, today());
    persist();
    closeSheet2();
    render();
    toast(t('au.gesp', {d: dnLabel(d), x: v ? hm(v) + ' ' + t('e.std') : t('au.nichts')}));
  });
  for (const id of ['#vstats', '#sh2'])
    $(id).addEventListener('keydown', (e: any) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-hd],[data-cd]')) {
        e.preventDefault();
        e.target.click();
      }
    });
  $('#sh2').addEventListener('click', async (e: any) => {
    if (!V.card) return;
    if (e.target.id === 'cdshare') await V.card.aktion('teilen', '');
    if (e.target.id === 'cdsave') {
      try {
        await PF.speichern(V.card.file, V.card.blob);
        toast(t('au.bildGesp'));
      } catch (err) {
        toast(err && err.code === 'declined' ? t('au.nichtGesp') : t('au.lange'));
      }
    }
  });
  $('#vstats').addEventListener('click', (e: any) => {
    const y = e.target.closest('[data-ycard]');
    if (y) showCard(yearCard(+y.dataset.ycard));
    const m = e.target.closest('[data-mcard]');
    if (m) showCard(monthCard(+m.dataset.mcard));
  });
  $('#sh2').addEventListener('click', (e: any) => {
    const m = e.target.closest('[data-mcard]');
    if (m) showCard(monthCard(+m.dataset.mcard));
  });
}
