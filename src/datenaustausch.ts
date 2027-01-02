/* BuchZeit – datenaustausch (.46): Importe und Exporte gebündelt (Druckliste, Tabelle/Excel, Screenshots,
   Goodreads/StoryGraph/ComicGeeks, Spotify-Datenexport). Früher lag das mitten in bearbeiten.ts. */
import {wishEnd, toWish} from './grundlagen.js';
import {saveLocal} from './anschluss.js';
import {ABGLEICH} from './ablage.js';
import type {Schluessel} from './lang/de.js';
import {datum, inAllenSprachen, sprache, t, tn} from './sprache.js';
import {fremdImport, quelleErkennen} from './fremdimport.js';
import {spotifyImport} from './spotifyexport.js';
/* BuchZeit – bearbeiten */
import {Book, WM, WY, Wunschliste, sterne} from './modell.js';
import {covSrc} from './cover.js';
import {genreName} from './grundlagen.js';
import {giftDetails, giftList, glGet, glLists, glNone} from './wunsch.js';

import {isWish, wishList} from './grundlagen.js';

import {PF} from './plattform.js';
import {$, MN, S, esc, hm, mk, persist, today} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {change} from './speichern.js';
import {runImport} from './import.js';
import {ImportVorschau} from './vorschau.js';

/* ---------- Ausgeben: Plan, Merkliste, Wunschliste oder alles ---------- */
export const STN: Record<string, string> = {
  open: 'offen',
  run: 'läuft',
  pause: 'pausiert',
  done: 'gehört',
  dnf: 'abgebrochen'
};
export const STI = {open: '☐', run: '▶', pause: '⏸', done: '✓', dnf: '✗'};
export const outBooks = () =>
  S.books.filter(b => !isWish(b)).sort((a, b) => a.year - b.year || a.month - b.month || a.order - b.order);
/* aktuelle Auswahl im Bereich „Ausgeben“ */
export function outSel() {
  const w = (document.querySelector('#outw [aria-pressed="true"]') || {}).dataset;
  return {
    w: (w && w.ow) || 'plan',
    gl: ($('#outgl') && $('#outgl').value) || '__all',
    cov: !!($('#outcov') && $('#outcov').checked)
  };
}
export function outUI() {
  const o = outSel(),
    L = glLists();
  const sel = $('#outgl');
  if (sel) {
    const cur = sel.value || '__all';
    sel.innerHTML =
      `<option value="__all">${t('ou.alleW')}</option>` +
      L.map(([id, l]) => `<option value="${id}">${esc(l.n)}</option>`).join('');
    sel.value = L.some(([id]) => id === cur) ? cur : '__all';
    $('#outglw').classList.toggle('hide', o.w !== 'gift' || !L.length);
  }
}
const covTag = (b: Book, o: Record<string, any>) => {
  if (!o.cov) return '';
  const d = covSrc(b.id);
  return d ? `<img class="cv" src="${d}" alt="">` : '<span class="cv"></span>';
};
const liRow = (b: Book, o: Record<string, any>, pre = '') => {
  const sub = [b.author, b.series].filter(Boolean).join(' · ');
  return `<li class="${b.status}">${pre || `<span class="i">${STI[b.status]}</span>`}${covTag(b, o)}<span class="t"><b>${esc(b.title)}</b>${sub ? `<br><small>${esc(sub)}</small>` : ''}</span><span class="l">${hm(b.umfang)}${b.rating ? `<br><small>${sterne(b.rating)}</small>` : ''}</span></li>`;
};
const sumH = (L: any) =>
  `${tn('allg.buch', L.length, {n: L.length})} · ${Math.round(L.reduce((s: any, x: any) => s + x.umfang, 0) / 60)} ${t('e.std')}`;
function outPlanHTML(o: Record<string, any>) {
  const bs = outBooks();
  let h = '',
    y = 0,
    m = 0;
  for (const b of bs) {
    if (b.year !== y) {
      if (y) h += '</ul>';
      y = b.year;
      m = 0;
      h += `<h2>${y} <small>${sumH(bs.filter(x => x.year === y))}</small></h2>`;
    }
    if (b.month !== m) {
      if (m) h += '</ul>';
      m = b.month;
      h += `<h3>${MN[m - 1]}</h3><ul>`;
    }
    h += liRow(b, o);
  }
  if (y) h += '</ul>';
  return h || `<p class="meta">${t('stat.keine')}</p>`;
}
/* Merkliste: in ihrer Reihenfolge, nach Reihen gruppiert (Einzelbücher zuletzt) */
function outWishHTML(o: Record<string, any>, top = 'h2') {
  const L = wishList();
  if (!L.length) return `<${top}>${t('f.merkliste')}</${top}><p class="meta">${t('ou.merkLeer')}</p>`;
  const g = new Map();
  for (const b of L) {
    const k = String(b.series || '')
      .replace(/\s*[\d.]+$/, '')
      .trim();
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(b);
  }
  const keys = [...g.keys()].filter(Boolean);
  if (g.has('')) keys.push('');
  let h = `<${top}>${t('f.merkliste')} <small>${sumH(L)}</small></${top}>`;
  for (const k of keys)
    h += `<h3>${k ? esc(k) : t('ou.einzel')}</h3><ul>${g
      .get(k)
      .map((b: Book) => liRow(b, o))
      .join('')}</ul>`;
  return h;
}
function outGiftHTML(o: Record<string, any>, top = 'h2') {
  const L = o.none ? glNone() : giftList(o.gl),
    n = o.none ? t('ou.keineListe') : (glGet(o.gl) || {}).n;
  let h = `<${top}>🎁 ${t('m.wl1')}${n ? (o.none ? ' – ' + n : ' „' + esc(n) + '“') : ''} <small>${sumH(L)}</small></${top}>`;
  if (!L.length) return h + `<p class="meta">${t('ou.keineW')}</p>`;
  h += '<ul>';
  L.forEach((b, i) => {
    const d = giftDetails(b, {len: false}),
      x = [b.author, b.series, ...d].filter(Boolean).join(' · ');
    h += `<li class="open"><span class="i">${i + 1}.</span>${covTag(b, o)}<span class="t"><b>${esc(b.title)}</b>${x ? `<br><small>${esc(x)}</small>` : ''}</span><span class="l">${b.umfang ? hm(b.umfang) : ''}</span></li>`;
  });
  return h + '</ul>';
}
export function outList(sel: any) {
  const o = {w: 'plan', gl: '__all', cov: false, ...(sel || {})};
  const T =
    (
      {
        plan: 'BuchZeit – ' + t('ou.plan'),
        wish: t('f.merkliste'),
        gift: t('m.wl1'),
        all: 'BuchZeit – ' + t('ou.alles')
      } as any
    )[o.w] || 'BuchZeit';
  let h = '';
  if (o.w === 'plan') h = outPlanHTML(o);
  else if (o.w === 'wish') h = outWishHTML(o);
  else if (o.w === 'gift') h = outGiftHTML(o);
  else
    h = `<h1 class="sec">${t('ou.plan')}</h1>${outPlanHTML(o)}<h1 class="sec">${t('f.merkliste')}</h1>${outWishHTML(o, 'h2')}<h1 class="sec">${t('m.wuensche')}</h1>${(glLists()
      .length
      ? [...glLists().map(([id]) => ({...o, gl: id})), ...(glNone().length ? [{...o, none: true}] : [])]
      : [{...o, gl: '__all'}]
    )
      .map(x => outGiftHTML(x, 'h2'))
      .join('')}`;
  const open = S.books.filter(b => !isWish(b) && (b.status === 'open' || b.status === 'run' || b.status === 'pause'));
  const meta =
    o.w === 'plan' || o.w === 'all'
      ? `${t('ou.offen', {n: open.length, x: Math.round(open.reduce((s, b) => s + Math.max(0, b.umfang - b.stand), 0) / 60)})} · ${t('ou.legende')}`
      : o.w === 'gift'
        ? t('ou.ed')
        : t('ou.legende');
  return `<!DOCTYPE html><html lang="${sprache()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${T} ${today()}</title><style>
body{font:15px/1.4 system-ui,sans-serif;color:#1d1a2e;max-width:760px;margin:0 auto;padding:16px}
h1{font-size:22px;margin:0 0 4px}h1.sec{margin-top:34px;font-size:24px;break-before:page}h1.sec:first-of-type{break-before:auto}
h2{font-size:19px;margin:26px 0 4px;border-bottom:2px solid #4b3fd6;padding-bottom:3px;break-after:avoid}h2 small{font-weight:400;color:#666;font-size:13px}
h3{font-size:14px;margin:12px 0 2px;color:#4b3fd6;text-transform:uppercase;letter-spacing:.04em;break-after:avoid}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid #eee;break-inside:avoid}
.i{width:22px;flex:none}.t{flex:1}.l{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}small{color:#666}
.cv{width:44px;height:44px;flex:none;border-radius:6px;object-fit:cover;background:#eee}
li.done .t,li.dnf .t{color:#777}li.dnf b{text-decoration:line-through}.meta{color:#666;font-size:13px}
button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#4b3fd6;color:#fff;margin:10px 0}
@media print{button{display:none}body{padding:0;font-size:12px}.cv{width:34px;height:34px}}
</style></head><body><h1>${T}</h1><p class="meta">${t('gl.stand', {d: datum(today(), {day: '2-digit', month: '2-digit', year: 'numeric'})})} · ${meta}</p><button onclick="print()">${t('ou.drucken')}</button>${h}</body></html>`;
}
/* Spalten der BuchZeit-Tabelle (Schlüssel csv.h.*); Überschriften, Trenner, Dezimalzeichen und Datum kommen aus der Sprachdatei */
const CSVSP = [
  'bereich',
  'liste',
  'jahr',
  'monat',
  'titel',
  'autor',
  'sprecher',
  'reihe',
  'laenge',
  'gehoert',
  'status',
  'vorhanden',
  'bewertung',
  'fertig',
  'notiz',
  'geschenkVon',
  'geschenktAm',
  'bedanktAm',
  'erzaehltAm',
  'medium',
  'format',
  'uebers',
  'rueck',
  'seiten',
  'beiSeite',
  'genre'
];
export function outCsv(sel: any) {
  const o = {w: 'plan', gl: '__all', ...(sel || {})};
  const sep = t('csv.sep');
  const q = (v: string) => {
    v = String(v ?? '');
    return v.includes(sep) || /["\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const dez = (x: number) => (x / 60).toFixed(2).replace('.', t('csv.dez'));
  const rows = [CSVSP.map(k => t(('csv.h.' + k) as Schluessel))];
  const d8 = (v: string) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || '');
    return m ? t('csv.datum', {y: m[1], m: m[2], d: m[3]}) : '';
  };
  const row = (area: string, list: string, b: any) =>
    rows.push([
      area,
      list,
      isWish(b) ? '' : b.year,
      isWish(b) ? '' : MN[b.month - 1],
      b.title,
      b.author,
      b.narrator,
      b.series,
      b.medium === 'lese' ? '' : dez(b.umfang),
      b.medium === 'lese' ? '' : dez(b.stand),
      b.medium === 'lese' && b.status === 'done'
        ? t('stn.doneL')
        : STN[b.status]
          ? t(('stn.' + b.status) as Schluessel)
          : '',
      b.owned ? t('csv.ja') : '',
      b.rating || '',
      d8(b.done),
      b.note,
      b.giftFrom || '',
      d8(b.giftAt),
      d8(b.thankAt),
      d8(b.toldAt),
      t(b.medium === 'lese' ? 'csv.lesen' : 'csv.hoeren'),
      t(b.medium === 'lese' ? (b.fmt === 'ebook' ? 'csv.ebook' : 'csv.gedruckt') : 'csv.hoerbuch'),
      b.medium === 'lese' ? b.uebers || '' : '',
      b.medium === 'lese' ? d8(b.rueck || '') : '',
      b.medium === 'lese' ? String(b.umfang || '') : '',
      b.medium === 'lese' ? String(b.stand || '') : '',
      genreName(b.genre || '')
    ]);
  const AP = t('csv.plan'),
    AM = t('csv.merk'),
    AW = t('csv.wunsch');
  if (o.w === 'plan' || o.w === 'all') outBooks().forEach(b => row(AP, '', b));
  if (o.w === 'wish' || o.w === 'all') wishList().forEach(b => row(AM, '', b));
  if (o.w === 'gift' || o.w === 'all') {
    if (o.w === 'gift' && glGet(o.gl)) giftList(o.gl).forEach(b => row(AW, glGet(o.gl).n, b));
    else {
      for (const [id, l] of glLists()) giftList(id).forEach(b => row(AW, l.n, b));
      glNone().forEach(b => row(AW, '', b));
    }
  }
  return '\ufeff' + rows.map(r => r.map(q).join(sep)).join('\r\n');
}
export async function outSave(name: string, data: any) {
  try {
    await PF.speichern(name, data);
    toast(t('m.dateiGesp'));
  } catch (e) {
    try {
      await PF.kopierenOderFehler(data);
      toast(t('m.speichKopiert'));
    } catch (e2) {
      toast(t('m.speichNicht'));
    }
  }
}

/* ---------- Tabelle laden (CSV) ---------- */
export function parseCsv(t: any) {
  t = t.replace(/^﻿/, '');
  const sep =
    (t.split(/\r?\n/)[0].match(/;/g) || []).length >= (t.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [],
    f = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
      continue;
    }
    if (c === '"') q = true;
    else if (c === sep) {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(f);
      f = '';
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
export async function importCsv(txt: string | string[]) {
  const rows = parseCsv(txt);
  if (rows.length < 2) {
    toast(t('m.tabKeineZeilen'));
    return;
  }
  /* Etappe 14c: Tabellen aus StoryGraph, Goodreads und League of Comic Geeks */
  const fq = quelleErkennen(rows[0]);
  if (fq) {
    await fremdImport(rows, fq);
    return;
  }
  /* Spaltenköpfe in jeder Sprache erkennen (Anfang der Überschrift, ohne „(Std.)“ o. Ä.) */
  const H = rows[0].map(h => h.trim().toLowerCase()),
    kopf = (k: string) =>
      inAllenSprachen(('csv.h.' + k) as Schluessel).map(x =>
        x
          .toLowerCase()
          .replace(/\s*\(.*$/, '')
          .trim()
      ),
    col = (k: string) => H.findIndex(h => kopf(k).some(n => h === n || h.startsWith(n + ' ') || h.startsWith(n + '(')));
  const c = {
    y: col('jahr'),
    m: col('monat'),
    t: col('titel'),
    a: col('autor'),
    n: col('sprecher'),
    s: col('reihe'),
    l: col('laenge'),
    h: col('gehoert'),
    st: col('status'),
    o: col('vorhanden'),
    r: col('bewertung'),
    d: col('fertig'),
    no: col('notiz'),
    gf: col('geschenkVon'),
    ga: col('geschenktAm'),
    ba: col('bedanktAm'),
    ea: col('erzaehltAm'),
    ar: col('bereich'),
    li: col('liste'),
    md: col('medium'),
    fo: col('format'),
    ue: col('uebers'),
    rk: col('rueck'),
    sz: col('seiten'),
    bs: col('beiSeite'),
    ge: col('genre')
  };
  if (c.t < 0) {
    toast(t('m.tabTitel'));
    return;
  }
  const RS: Record<string, string> = {};
  for (const k of ['open', 'run', 'pause', 'done', 'doneL', 'dnf'])
    for (const w of inAllenSprachen(('stn.' + k) as Schluessel)) RS[w.toLowerCase()] = k === 'doneL' ? 'done' : k;
  const ist = (v: string, k: Schluessel) => inAllenSprachen(k).some(x => x.toLowerCase() === v.toLowerCase()),
    datumAus = (v: string) => {
      const m = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
    },
    MALLE = Array.from({length: 12}, (_, i) =>
      inAllenSprachen(('m.' + (i + 1)) as Schluessel).map(x => x.toLowerCase())
    );
  const num = (v: string | number) => {
    v = String(v || '').trim();
    if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : NaN;
  };
  const norm = (s: string) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  const items = [];
  for (const r of rows.slice(1)) {
    const g = (i: any) => (i >= 0 ? String(r[i] ?? '').trim() : '');
    const title = g(c.t);
    if (!title) continue;
    const it: any = {title};
    const ar = g(c.ar);
    it.area = ist(ar, 'csv.wunsch') ? 'gift' : ist(ar, 'csv.merk') ? 'wish' : ist(ar, 'csv.plan') ? 'plan' : '';
    if (it.area === 'gift') it.list = /^standard$/i.test(g(c.li)) ? '' : g(c.li);
    const y = parseInt(g(c.y), 10);
    if (y >= 2000 && y <= 2200) it.year = y;
    const mv = g(c.m);
    if (mv) {
      const mi = MALLE.findIndex(x => x.includes(mv.toLowerCase())),
        mn = parseInt(mv, 10);
      if (mi >= 0) it.month = mi + 1;
      else if (mn >= 1 && mn <= 12) it.month = mn;
    }
    if (c.a >= 0) it.author = g(c.a);
    if (c.n >= 0) it.narrator = g(c.n);
    if (c.s >= 0) it.series = g(c.s);
    if (c.no >= 0) it.note = g(c.no);
    if (c.ge >= 0 && g(c.ge)) it.genre = g(c.ge).slice(0, 60);
    /* Tabellen bis Dez. 2026 hatten eine Nachkommastelle (6 Min.) – dort Rundung tolerieren */ const rough = (
      v: any
    ) => !/[.,]\d{2}/.test(v);
    const l = num(g(c.l));
    if (l >= 0) {
      it.umfang = Math.round(l * 60);
      it.umfangRough = rough(g(c.l));
    }
    const hh = num(g(c.h));
    if (hh >= 0) {
      it.stand = Math.round(hh * 60);
      it.standRough = rough(g(c.h));
    }
    const st = RS[g(c.st).toLowerCase()];
    if (st) it.status = st;
    /* Lesen: Medium, Format, Übersetzer, Rückgabe, Seiten (Tabellen ab .23) */
    if (ist(g(c.md), 'csv.lesen') || (c.md < 0 && c.sz >= 0 && g(c.sz) && !g(c.l))) {
      it.medium = 'lese';
      it.fmt = /e-?book|digital/i.test(g(c.fo)) ? 'ebook' : '';
      if (c.ue >= 0) it.uebers = g(c.ue);
      it.rueck = datumAus(g(c.rk));
      const sz = parseInt(g(c.sz), 10),
        bs = parseInt(g(c.bs), 10);
      delete it.umfang;
      delete it.stand;
      delete it.umfangRough;
      delete it.standRough;
      if (sz >= 0) it.umfang = sz;
      if (bs >= 0) it.stand = bs;
    } else if (ist(g(c.md), 'csv.hoeren')) it.medium = 'hoer';
    if (c.o >= 0) it.owned = ist(g(c.o), 'csv.ja') || /^(x|1|true)$/i.test(g(c.o));
    if (c.r >= 0) {
      const rv = Math.round(parseFloat(g(c.r).replace(',', '.')) * 2) / 2;
      it.rating = rv >= 0.5 && rv <= 5 ? rv : 0;
    }
    if (c.d >= 0) it.done = datumAus(g(c.d));
    if (c.gf >= 0) it.giftFrom = g(c.gf);
    if (c.ga >= 0) it.giftAt = datumAus(g(c.ga));
    if (c.ea >= 0) it.toldAt = datumAus(g(c.ea));
    if (c.ba >= 0) it.thankAt = datumAus(g(c.ba));
    items.push(it);
  }
  if (!items.length) {
    toast(t('m.tabKeine'));
    return;
  }
  const used = new Set(),
    plan: any[] = [],
    gifts: any[] = [];
  for (const it of items) {
    if (it.area === 'gift') {
      const b =
        S.books.find(
          x => norm(x.title) === norm(it.title) && (!it.author || !x.author || norm(x.author) === norm(it.author))
        ) || S.books.find(x => norm(x.title) === norm(it.title));
      gifts.push({it, b});
      continue;
    }
    let b = S.books.find(
      x =>
        !used.has(x.id) &&
        norm(x.title) === norm(it.title) &&
        (!it.author || !x.author || norm(x.author) === norm(it.author))
    );
    if (!b) b = S.books.find(x => !used.has(x.id) && norm(x.title) === norm(it.title));
    if (b) used.add(b.id);
    plan.push({it, b});
  }
  /* OOP 4: einheitliche Vorschau (die eigene Tabelle überschreibt vorhandene Bücher: zählen als „geändert“) */
  const VS = new ImportVorschau(0, plan.filter(p => !p.b).length, plan.filter(p => p.b).length),
    nUpd = VS.geaendert,
    nNew = VS.neu,
    gNames = [...new Set(gifts.map(g => g.it.list))].filter(Boolean);
  if (
    !(await ask(
      t('m.tabFrage'),
      `${plan.length ? `${t('m.tabUpd', {n: nUpd})}${nNew ? `, ${t('m.tabNeu', {n: nNew})}` : ''}. ` : ''}${gifts.length ? `${gNames.length ? `${tn('m.wlz', gNames.length, {n: gNames.length})} (${gNames.join(', ')})` : t('m.wuensche')}: ${t('m.wuenscheN', {n: gifts.length})}${gifts.some(g => !g.b) ? `, ${t('m.tabMerk', {n: gifts.filter(g => !g.b).length})}` : ''}. ` : ''}${t('m.tabRest')} ${t('m.undo')}`,
      t('allg.uebernehmen')
    ))
  )
    return;
  const L0 = JSON.stringify(S.log);
  change(() => {
    plan.forEach(({it, b}, i) => {
      const o = (i + 1) * 10;
      const toW = it.area === 'wish' || (!it.area && it.year === WY);
      if (!b) {
        const t = new Date();
        S.books.push(
          toW
            ? mk({...it, year: WY, month: WM, order: o, pinned: true, src: S.defSrc})
            : mk({
                ...it,
                year: it.year || t.getFullYear(),
                month: it.month || t.getMonth() + 1,
                order: o,
                src: S.defSrc
              })
        );
        return;
      }
      if (toW) {
        if (!isWish(b)) toWish(b);
        delete it.year;
        delete it.month;
      } else if (isWish(b) && it.year && it.year !== WY) b.pinned = false;
      for (const k of [
        'year',
        'month',
        'author',
        'narrator',
        'series',
        'note',
        'status',
        'owned',
        'rating',
        'done',
        'giftFrom',
        'giftAt',
        'thankAt',
        'toldAt',
        'medium',
        'fmt',
        'uebers',
        'rueck',
        'genre'
      ])
        if (it[k] !== undefined) b[k] = it[k];
      if (it.umfang !== undefined && Math.abs(it.umfang - b.umfang) > (it.umfangRough ? 6 : 1)) b.umfang = it.umfang;
      if (it.stand !== undefined && Math.abs(it.stand - b.stand) > (it.standRough ? 6 : 1))
        b.stand = Math.min(it.stand, b.umfang || it.stand);
      if (b.status === 'done' && b.umfang) b.stand = b.umfang;
      b.order = o;
    });
    /* Wunschlisten: Reihenfolge und Auswahl aus der Tabelle; fehlende Wünsche sind in dieser Liste nicht dabei */
    const inPlan: any = new Set(plan.filter(p => p.b).map(p => p.b.id)),
      LS2: [string, string[]][] = [];
    for (const name of ['', ...gNames]) {
      let id = name ? (glLists().find(([, l]) => l.n.toLowerCase() === name.toLowerCase()) || [])[0] : null;
      if (!id && name) {
        id = 'gl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        S.gl[id] = Wunschliste.neu(name);
      }
      const ids: any[] = [];
      for (const g of gifts.filter(g => g.it.list === name)) {
        let b = g.b;
        if (!b) {
          b = g.b = mk({...g.it, year: WY, month: WM, order: wishEnd(), pinned: true, owned: false, src: S.defSrc});
          S.books.push(b);
        } else if (!inPlan.has(b.id))
          for (const k of ['author', 'narrator', 'series', 'note'])
            if (g.it[k] !== undefined && g.it[k] !== '') b[k] = g.it[k];
        b.gift = true;
        b.owned = false;
        if (!ids.includes(b.id)) ids.push(b.id);
      }
      if (id) LS2.push([id, ids]);
    }
    /* erst nach allen neuen Wünschen: nicht genannte Wünsche sind in den genannten Listen nicht dabei */
    for (const [id, ids] of LS2) {
      const l = glGet(id);
      l.x = [];
      l.setOrder(ids).setItems(ids);
      persist();
    }
  }, t('m.tabOk'));
  if (JSON.stringify(S.log) !== L0) {
    S.log = JSON.parse(L0);
    ABGLEICH.offen = true;
    try {
      saveLocal();
    } catch (e) {}
  }
}

/* ---------- .46: Fachklasse DatenAustausch – alle Wege hinein und hinaus an einer Stelle ---------- */
/** Ein Weg hinein: woran die Datei zu erkennen ist und wie sie gelesen wird */
export interface ImportWeg {
  art: 'screenshot' | 'tabelle' | 'spotify-zip';
  /** passt diese Datei? (Endung bzw. Typ) */ passt: (f: File) => boolean;
  lesen: (F: File[]) => Promise<unknown>;
}
/** Ein Weg hinaus: Dateiname und Inhalt für die aktuelle Auswahl */
export interface ExportWeg {
  art: 'druckliste' | 'tabelle';
  name: (w: string) => string;
  inhalt: (sel: ReturnType<typeof outSel>) => string;
}
const OWN: Record<string, string> = {plan: 'plan', wish: 'merkliste', gift: 'wuensche', all: 'alles'};
export class DatenAustausch {
  /** Importe: Screenshots (Texterkennung), Tabellen (eigene BuchZeit-/Excel-Tabelle, Goodreads, StoryGraph,
   * League of Comic Geeks – die Quelle erkennt quelleErkennen am Kopf), Spotify-Datenexport (ZIP/JSON) */
  importe: ImportWeg[] = [
    {art: 'screenshot', passt: f => /^image\//.test(f.type), lesen: F => runImport(F)},
    {art: 'tabelle', passt: f => /\.(csv|tsv|txt)$/i.test(f.name), lesen: async F => importCsv(await F[0].text())},
    {art: 'spotify-zip', passt: f => /\.(zip|json)$/i.test(f.name), lesen: F => spotifyImport(F)}
  ];
  /** Exporte: Druckliste (HTML zum Drucken/Teilen) und Tabelle (CSV für Excel) */
  exporte: ExportWeg[] = [
    {art: 'druckliste', name: w => `buchzeit-${OWN[w]}-liste-${today()}.html`, inhalt: s => outList(s)},
    {art: 'tabelle', name: w => `buchzeit-${OWN[w]}-tabelle-${today()}.csv`, inhalt: s => outCsv(s)}
  ];
  /** Dateien auf einem bestimmten Weg einlesen (leere Auswahl: nichts) @param art @param F */
  async importieren(art: ImportWeg['art'], F: File[]) {
    if (!F.length) return false;
    const w = this.importe.find(x => x.art === art);
    return w ? w.lesen(F) : false;
  }
  /** passender Weg für eine Datei (oder null) @param f */
  wegFuer(f: File) {
    return this.importe.find(x => x.passt(f)) || null;
  }
  /** aktuelle Auswahl speichern bzw. teilen @param art */
  exportieren(art: ExportWeg['art']) {
    const w = this.exporte.find(x => x.art === art) as ExportWeg,
      sel = outSel();
    return outSave(w.name(sel.w), w.inhalt(sel));
  }
}
export const DATEN = new DatenAustausch();
