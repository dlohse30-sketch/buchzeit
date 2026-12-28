/* BuchZeit – wunsch: Wunschliste (🎁) aus allen noch nicht vorhandenen Büchern, Teilen als Bild und Text,
   „Geschenkt bekommen“. Die Reihenfolge einer Liste gilt nur hier, Plan und Merkliste bleiben unberührt. */
import {datum, t} from './sprache.js';
import type {Buchartig} from './typen.js';
import {drawCard} from './auswertung.js';
import {covImg} from './cover.js';
import {ask} from './fenster.js';
import {covOf} from './cover.js';
import {openSheet} from './bearbeiten.js';
import {V} from './zustand.js';
import {
  $,
  MN,
  S,
  buchWort,
  esc,
  fdate,
  find,
  getan,
  isWish,
  kOf,
  laengeText,
  medienArt,
  persist,
  qHit,
  store,
  today
} from './grundlagen.js';
import {SP, change} from './speichern.js';
import {Book, Wunschliste} from './modell.js';
import {TeilenFenster, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {Karte} from './karte.js';
import {splitNar} from './reihen.js';
import {renderWish, wishPlanSheet} from './merkliste.js';

/* ---------- Liste ---------- */
export const giftOpen = (b: Book) => b.gift && !b.owned && b.status !== 'done' && b.status !== 'dnf';
/* Grundordnung: Merkliste in ihrer Reihenfolge, dann eingeplante nach Monat */
export const giftAuto = (a: Buchartig, b: Buchartig) =>
  Number(isWish(b)) - Number(isWish(a)) || (isWish(a) ? a.order - b.order : kOf(a) - kOf(b) || a.order - b.order);
/* ---------- Benannte Listen ----------
   Jede Liste enthält nur, was eingehakt ist (i), in eigener Reihenfolge (o). Neue Wünsche stehen auf keiner Liste.
   sh: Tag, an dem die Liste zuletzt verschickt wurde – nur dann warnt die App vor Doppelten. */
export function glMig() {
  if (store.mode === 'loading') return;
  const now = Date.now();
  if (S.gl.std && !S.gl.std.del) S.gl.std = Wunschliste.geloescht('Standard');
  let ch = false;
  for (const k in S.gl) {
    const l = Wunschliste.adopt(S.gl[k]);
    if (l.del || Array.isArray(l.i)) continue;
    const x = new Set(l.x || []);
    l.i = S.books.filter(b => giftOpen(b) && !x.has(b.id)).map(b => b.id);
    l.x = [];
    l.sh = l.sh || '';
    l.t = now;
    ch = true;
  }
  if (ch) persist();
}
export function glGet(id: any) {
  glMig();
  const l = S.gl[id];
  return l && !l.del && id !== 'std' ? l : null;
}
export const glLists = () => {
  glMig();
  return Object.entries(S.gl)
    .filter(([k, v]) => k !== 'std' && !v.del)
    .sort((a, b) => a[1].n.localeCompare(b[1].n, 'de'));
};
/* Wünsche in der Reihenfolge der Liste (ohne Liste: alle Wünsche, automatisch geordnet) */
export function giftOrdered(id?: string) {
  const l = id && glGet(id),
    L = S.books.filter(giftOpen),
    pos = new Map((l ? l.o : []).map((x, i) => [x, i])),
    own = L.filter(b => pos.has(b.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id)),
    rest = L.filter(b => !pos.has(b.id)).sort(giftAuto);
  return [...own, ...rest];
}
/* Wünsche, die auf dieser Liste stehen; ohne Liste: alle Wünsche */
export function giftList(id: string) {
  const l = id && id !== '__all' && glGet(id);
  if (!l) return id && id !== '__all' ? [] : giftOrdered();
  return giftOrdered(id).filter(b => l.has(b.id));
}
/* andere Listen, auf denen ein Wunsch steht ([id, Liste]); shared: nur verschickte */
export const glOthers = (b: Book, id: string, shared: boolean) =>
  glLists().filter(([k, l]) => k !== id && l.has(b.id) && (!shared || l.isSent()));
/* Bücher dieser Liste, die schon auf einer anderen verschickten Liste stehen */
export const glDup = (id: string) => giftList(id).filter(b => glOthers(b, id, true).length);
/* Wünsche, die auf keiner Liste stehen */
export const glNone = () => giftOrdered().filter(b => !glOthers(b, '', false).length);
export const giftWhere = (b: Book | Buchartig) => (isWish(b) ? t('f.merkliste') : `${MN[b.month - 1]} ${b.year}`);

/* ---------- Text ---------- */
export function giftLink(b: Book) {
  const q = [
    String(b.title)
      .replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ')
      .trim(),
    b.author
  ]
    .filter(Boolean)
    .join(' ');
  if (b.src === 'aud') return t('gl.audible') + encodeURIComponent(q).replace(/%20/g, '+');
  if (b.src === 'spo') return 'https://open.spotify.com/search/' + encodeURIComponent(q);
  return '';
}
export const SRCN: Record<string, string> = {aud: 'Audible', spo: 'Spotify'};
export function giftDetails(b: Book, o: Record<string, any>) {
  const nar = splitNar(b.narrator);
  return [
    nar.length ? t('gl.gelesenVon', {x: nar.join(', ')}) : '',
    b.lang === 'en' ? t('gl.englisch') : '',
    o.len && b.umfang
      ? `${Math.floor(b.umfang / 60)} ${t('e.std')}${b.umfang % 60 ? ' ' + (b.umfang % 60) + ' ' + t('e.minP') : ''}`
      : '',
    SRCN[b.src] || ''
  ].filter(Boolean);
}
export function giftText(L: Book[], o: Record<string, any>) {
  const d = datum(today(), {day: '2-digit', month: '2-digit'});
  let tt = `🎁 ${t(medienArt(L) === 'hoer' ? 'gl.kopfH' : 'gl.kopfB')} (${t('gl.stand', {d})})\n`;
  L.forEach((b: Book, i: number) => {
    tt += `\n${i + 1}. ${b.title}${b.author ? ' – ' + b.author : ''}`;
    const x = giftDetails(b, o);
    if (x.length) tt += `\n   ${x.join(' · ')}`;
    const l = o.link ? giftLink(b) : '';
    if (l) tt += `\n   ${l}`;
    tt += '\n';
  });
  if (o.ed) tt += '\n' + t('gl.edText');
  return tt.trim();
}

/* ---------- Bild ---------- */
/* Zeilenumbruch statt Abschneiden: höchstens max Zeilen, erst die letzte wird gekürzt */
export function wrap(x: CanvasRenderingContext2D, tt: string, w: number, max: number) {
  const words = String(tt).split(/\s+/).filter(Boolean),
    out = [];
  let line = '';
  for (const wd of words) {
    const tr = line ? line + ' ' + wd : wd;
    if (x.measureText(tr).width <= w || !line) line = tr;
    else {
      out.push(line);
      line = wd;
    }
  }
  if (line) out.push(line);
  if (out.length > max) {
    const keep = out.slice(0, max);
    let l = out.slice(max - 1).join(' ');
    while (l.length > 1 && x.measureText(l + '…').width > w) l = l.slice(0, -1);
    keep[max - 1] = l + '…';
    return keep;
  }
  return out;
}
const F = 'Manrope, system-ui, sans-serif',
  W = 1080,
  HMAX = 1920 /* Hochformat wie ein Handy-Bildschirm */,
  TXW = W - 240,
  CV = 112; /* Cover im Bild */
/* Zeilen eines Eintrags: Titel (fett, bis 3 Zeilen), Autor·in, Details (bis 2 Zeilen) */
export function giftRows(x: CanvasRenderingContext2D, b: Book, o: Record<string, any>, cv: any) {
  const tw = cv ? TXW - CV - 24 : TXW;
  x.font = `800 38px ${F}`;
  const t = wrap(x, b.title, tw, 3);
  x.font = `600 30px ${F}`;
  const a = b.author ? wrap(x, b.author, tw, 1) : [];
  x.font = `600 28px ${F}`;
  const d = wrap(x, giftDetails(b, o).join(' · '), tw, 2);
  return {t, a, d, cv, h: Math.max(cv ? CV + 36 : 0, 34 + t.length * 46 + a.length * 38 + d.length * 36 + 22)};
}
const loadImg = (src: string) =>
  new Promise(ok => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });
export async function giftImages(L: any, o: Record<string, any>) {
  try {
    await document.fonts.ready;
  } catch (e) {}
  const m = document.createElement('canvas').getContext('2d'),
    I = await Promise.all(L.map((b: Buchartig) => (covOf(b.id) ? loadImg(covOf(b.id)) : null))),
    R = L.map((b: Book, i: string | number) => giftRows(m, b, o, (I as any)[i])),
    foot = o.ed ? 190 : 120,
    pages = [];
  /* Seiten nach Platz füllen */
  let cur: any[] = [],
    h = 300;
  R.forEach((r: any, i: number) => {
    if (cur.length && h + r.h + 14 > HMAX - foot) {
      pages.push(cur);
      cur = [];
      h = 300;
    }
    cur.push(i);
    h += r.h + 14;
  });
  if (cur.length || !pages.length) pages.push(cur);
  const out = [];
  for (let p = 0; p < pages.length; p++)
    out.push(
      await giftPage(
        pages[p].map(i => [L[i], R[i], i]),
        p,
        pages.length,
        o,
        L.length,
        foot
      )
    );
  return out;
}
export function giftPage(B: any, p: number, np: number, o: Record<string, any>, n: number, foot: number) {
  const H = Math.max(760, 300 + B.reduce((s: any, [, r]: any) => s + r.h + 14, 0) + foot),
    K = new Karte(W, H)
      .hintergrund()
      .kopf(
        t(medienArt(B.map((x: [Buchartig, unknown]) => x[0])) === 'hoer' ? 'gl.kopfH' : 'gl.kopfB'),
        `${t('gl.stand', {d: fdate(today())})} · ${t(n === 1 ? 'allg.buch1' : 'allg.buchN', {n})}${np > 1 ? ` · ${t('gl.seite', {i: p + 1, n: np})}` : ''}`,
        {gross: 80, klein: 60}
      ),
    x = K.x;
  let y = 300;
  for (const [, r, i] of B) {
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.beginPath();
    x.roundRect(60, y, W - 120, r.h, 22);
    x.fill();
    let ly = y + 34 + 18;
    x.fillStyle = '#ff6a4d';
    x.font = `800 34px ${F}`;
    x.fillText(String(i + 1), 88, ly);
    const tx = r.cv ? 150 + CV + 24 : 150;
    if (r.cv) {
      x.save();
      x.beginPath();
      x.roundRect(150, y + 18, CV, CV, 12);
      x.clip();
      x.drawImage(r.cv, 150, y + 18, CV, CV);
      x.restore();
    }
    x.fillStyle = '#fff';
    x.font = `800 38px ${F}`;
    for (const l of r.t) {
      x.fillText(l, tx, ly);
      ly += 46;
    }
    x.fillStyle = 'rgba(255,255,255,.9)';
    x.font = `600 30px ${F}`;
    for (const l of r.a) {
      x.fillText(l, tx, ly - 4);
      ly += 38;
    }
    x.fillStyle = 'rgba(255,255,255,.7)';
    x.font = `600 28px ${F}`;
    for (const l of r.d) {
      x.fillText(l, tx, ly - 4);
      ly += 36;
    }
    y += r.h + 14;
  }
  if (o.ed) {
    x.fillStyle = '#ff6a4d';
    x.font = `700 30px ${F}`;
    x.fillText(t('gl.edBild'), 72, H - 110, W - 144);
  }
  K.fuss();
  return K.blob();
}

/* ---------- Teilen-Fenster ---------- */
export function giftShare(lid?: string) {
  const L = S.books.filter(giftOpen);
  if (!L.length) {
    toast(t('gl.keine'));
    return;
  }
  const f = new TeilenFenster('gsh');
  V.glEdit = lid === '__new' || !glLists().length ? 'new' : null;
  if (lid && glGet(lid)) {
    S.glCur = lid;
    persist();
  }
  f.oeffnen(`<h3>${t('w.teilen')}</h3>
  <div id="glbox"></div>
  <div id="gmain">
  <div id="gimgs" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="chk"><input type="checkbox" id="go_len"${S.gopt.len ? ' checked' : ''}> ${t('gl.optLen')}</label>
  <label class="chk"><input type="checkbox" id="go_link"${S.gopt.link ? ' checked' : ''}> ${t('gl.optLink')}</label>
  <label class="chk"><input type="checkbox" id="go_ed"${S.gopt.ed ? ' checked' : ''}> ${t('gl.optEd')}</label>
  <p class="meta w1" id="gmiss"></p>
  <span class="lbl">${t('gl.reihenfolge')}</span><ol class="gord" id="gord"></ol>
  <div class="acts"><button class="btn" id="gauto">${t('gl.auto')}</button></div>
  <div class="acts"><button class="btn pri" id="gshare">${t('sh.teilen')}</button><button class="btn" id="gcopy">${t('sh.kopieren')}</button><button class="btn" id="gsave">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>
  <p class="meta">${t('gl.teilenInfo')}</p></div>`);
  giftRefresh();
}
let gTimer = 0;
export const glCur = () => (glGet(S.glCur) ? S.glCur : (glLists()[0] || [''])[0]);
const shTxt = (l: any) => (l.sh ? t('w.verschicktAm', {d: fdate(l.sh)}) : t('w.nichtVerschickt'));
export function glBox() {
  const cur = glCur(),
    edit = V.glEdit,
    L = glLists();
  if (!cur) {
    $('#glbox').innerHTML = `<label class="f" for="glin">${t('gl.fuerWen')}</label>
  <div class="glrow"><input type="text" id="glin" maxlength="40" placeholder="${t('gl.namePh')}" aria-label="${t('gl.nameAl')}"><button type="button" class="btn sm pri" id="glok">${t('gl.anlegen')}</button></div>
  <p class="meta">${t('gl.jedeListe')}</p>`;
    setTimeout(() => $('#glin') && $('#glin').focus(), 30);
    return;
  }
  const l = glGet(cur);
  $('#glbox').innerHTML = `<label class="f" for="glsel">${t('csv.h.liste')}</label>
  <div class="glrow"><select id="glsel" class="sel">${L.map(([k, x]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(x.n)} (${giftList(k).length})</option>`).join('')}<option value="__new">＋ ${t('w.neueListe')} …</option></select><button type="button" class="btn sm" id="glren">${t('gl.umbenennen')}</button><button type="button" class="btn sm del" id="gldel">${t('allg.loeschen')}</button></div>
  ${edit ? `<div class="glrow"><input type="text" id="glin" maxlength="40" placeholder="${t('gl.namePh')}" value="${edit === 'ren' ? esc(l.n) : ''}" aria-label="${t('gl.nameAl')}"><button type="button" class="btn sm pri" id="glok">${t(edit === 'ren' ? 'gl.umbenennen' : 'gl.anlegen')}</button><button type="button" class="btn sm" id="glno">${t('allg.abbrechen')}</button></div>` : ''}
  <p class="meta">${t('gl.listeInfo', {n: esc(l.n), x: shTxt(l)})}</p>`;
  if (edit) setTimeout(() => $('#glin') && $('#glin').focus(), 30);
}
const othTxt = (b: Book, id: string) =>
  glOthers(b, id, false)
    .map(([, x]) => `„${esc(x.n)}“${x.sh ? ` (${t('w.verschicktAm', {d: fdate(x.sh)})})` : ''}`)
    .join(', ');
export function giftRefresh() {
  if (!V.gsh) return;
  /* „Deine Listen“ im Hintergrund gleich mitziehen: neue, umbenannte, gelöschte Listen und Zahl der Wünsche */
  if (V.tab === 'wish') renderWish();
  const id = glCur();
  glBox();
  $('#gmain').classList.toggle('hide', !id);
  if (!id) return;
  const inc = new Set(glGet(id).i),
    A = giftOrdered(id),
    L = A.filter(b => inc.has(b.id)),
    R = A.filter(b => !inc.has(b.id)),
    N = R.filter(b => !glOthers(b, id, false).length),
    O = R.filter(b => glOthers(b, id, false).length);
  const off = (b: Book) =>
    `<li data-gid="${esc(b.id)}" class="gx"><input type="checkbox" data-gx aria-label="${t('gl.aufDiese', {t: esc(b.title)})}"><span><b>${esc(b.title)}</b><small class="meta">${esc(giftWhere(b))}${glOthers(b, id, false).length ? ' · ' + t('gl.auf', {x: othTxt(b, id)}) : ''}</small></span></li>`;
  $('#gord').innerHTML =
    (L.length ? '' : `<li class="ghd meta">${t('gl.nochNichts')}</li>`) +
    L.map((b, i) => {
      const w = glOthers(b, id, true);
      return `<li data-gid="${esc(b.id)}"${w.length ? ' class="gdup"' : ''}><input type="checkbox" checked data-gx aria-label="${t('gl.aufDieser', {t: esc(b.title)})}"><span><b>${esc(b.title)}</b><small class="meta">${esc(giftWhere(b))}</small>${w.length ? `<small class="gw">⚠ ${t('gl.auchAuf', {x: w.map(([, x]) => `„${esc(x.n)}“ (${t('w.verschicktAm', {d: fdate(x.sh)})})`).join(', ')})}</small>` : ''}</span><button type="button" class="ib2" data-gup aria-label="${t('gl.hoch', {t: esc(b.title)})}"${i ? '' : ' disabled'}>↑</button><button type="button" class="ib2" data-gdn aria-label="${t('gl.runter', {t: esc(b.title)})}"${i < L.length - 1 ? '' : ' disabled'}>↓</button></li>`;
    }).join('') +
    (N.length
      ? `<li class="ghd"><b>${t('gl.neuKeine', {n: N.length})}</b> <button type="button" class="lnk" id="gall">${t('gl.alleEin')}</button></li>` +
        N.map(off).join('')
      : '') +
    (O.length ? `<li class="ghd"><b>${t('gl.andere', {n: O.length})}</b></li>` + O.map(off).join('') : '');
  $('#gshare').disabled = !L.length;
  {
    const nn = L.filter(b => !b.narrator.trim()),
      nl = L.filter(b => !b.umfang);
    $('#gmiss').innerHTML =
      nn.length || nl.length
        ? `${t('gl.fehlt')}${nn.length ? `<br>${t('gl.ohneSpr')} ${nn.map(b => `<button type="button" class="lnk" data-gfix="${esc(b.id)}">${esc(b.title)}</button>`).join(', ')}` : ''}${nl.length ? `<br>${t('gl.ohneLaenge')} ${nl.map(b => `<button type="button" class="lnk" data-gfix="${esc(b.id)}">${esc(b.title)}</button>`).join(', ')}` : ''}`
        : '';
    $('#gmiss').classList.toggle('hide', !nn.length && !nl.length);
  }
  clearTimeout(gTimer);
  gTimer = setTimeout(async () => {
    const bl = await giftImages(L, S.gopt);
    if (!V.gsh) return;
    V.gsh.setzeBilder(bl.map((b, i) => ({blob: b, file: `wunschliste${bl.length > 1 ? '-' + (i + 1) : ''}.png`})));
    const G = V.gsh.bilder;
    $('#gimgs').innerHTML = G.map(
      (g: any, i: number) =>
        `<img src="${g.url}" class="cardimg" alt="${t('gl.bildAl')}${G.length > 1 ? ', ' + t('gl.seite1', {i: i + 1}) : ''}">`
    ).join('');
  }, 250);
}
/* Reihenfolge fürs Teilen festhalten (alle aktuellen Wünsche nummeriert) */
export function giftMove(id: string, d: number) {
  const lid = glCur(),
    L = giftList(lid),
    i = L.findIndex(b => b.id === id),
    j = i + d;
  if (i < 0 || j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]];
  const l = glGet(lid),
    keep = new Set(L.map(b => b.id));
  l.setOrder([...L.map(b => b.id), ...l.o.filter((x: string) => !keep.has(x))]);
  persist();
  giftRefresh();
  const btn = document.querySelector(`[data-gid="${CSS.escape(id)}"] [data-g${d < 0 ? 'up' : 'dn'}]`);
  if (btn && !btn.disabled) btn.focus();
  toast(t('gl.platz', {t: L[j].title, i: j + 1, n: L.length}));
}

/* ---------- Geschenkt bekommen ---------- */
/* ---------- Bekommen: wer hat mir was geschenkt ---------- */
export const isGot = (b: Book) => !!b && Book.prototype.isGot.call(b);
export const GOT_NONE = t('got.ohne');
/* bisher verwendete Namen, häufigste zuerst (für Vorschläge) */
export function gotNames() {
  const n: Record<string, any> = {};
  for (const b of S.books) {
    const w = (b.giftFrom || '').trim();
    if (w) n[w] = (n[w] || 0) + 1;
  }
  return Object.entries(n)
    .sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0], 'de'))
    .map(x => x[0]);
}
export const gotYears = () =>
  [
    ...new Set(
      S.books
        .filter(isGot)
        .map(b => +(b.giftAt || '').slice(0, 4))
        .filter(Boolean)
    )
  ].sort((a, b) => b - a);
/* Gruppen nach Person (Groß-/Kleinschreibung egal), meiste Geschenke zuerst; y = 0: alle Jahre */
export function gotGroups(y = 0) {
  const g = new Map();
  for (const b of S.books) {
    if (!isGot(b) || (y && +(b.giftAt || '').slice(0, 4) !== y)) continue;
    const w = (b.giftFrom || '').trim() || GOT_NONE,
      k = w.toLowerCase();
    if (!g.has(k)) g.set(k, {n: w, L: []});
    g.get(k).L.push(b);
  }
  for (const v of g.values())
    v.L.sort(
      (p: any, q: any) => (q.giftAt || '').localeCompare(p.giftAt || '') || p.title.localeCompare(q.title, 'de')
    );
  return [...g.values()].sort(
    (p, q) =>
      Number(p.n === GOT_NONE) - Number(q.n === GOT_NONE) || q.L.length - p.L.length || p.n.localeCompare(q.n, 'de')
  );
}
const gotState = (b: Buchartig) =>
  b.status === 'done'
    ? '✓ ' + t('stn.done') + (b.rating ? ' · ' + '★'.repeat(b.rating) : '')
    : b.status === 'dnf'
      ? t('stn.dnf')
      : b.stand > 0 || b.status === 'run' || b.status === 'pause'
        ? t('stn.run')
        : t('got.nichtBegonnen');
export function gotHTML(q = '') {
  const ys = gotYears(),
    y = ys.includes(V.gotY) ? V.gotY : 0,
    G = gotGroups(y)
      .map(g => ({...g, all: g.L, L: g.L.filter((b: Buchartig) => qHit(b, q) || g.n.toLowerCase().includes(q))}))
      .filter(g => g.L.length),
    n = G.reduce((s, g) => s + g.L.length, 0);
  if (!S.books.some(isGot)) return `<p class="meta">${t('got.keine')}</p>`;
  return `<p class="meta">${t(n === 1 ? 'got.n1' : 'got.nN', {n})}${y ? ' ' + y : ''}${q ? ` – ${t('got.passend')} · <button type="button" class="lnk" data-wqclr>${t('w.leeren')}</button>` : ''}.</p>
  ${ys.length ? `<div class="chips">${[0, ...ys].map(v => `<button class="chip" data-gy="${v}" aria-pressed="${v === y}">${v || t('got.alleJahre')}</button>`).join('')}</div>` : ''}
  ${G.map(
    g => `<div class="gotg"><div class="gotn"><span><b>${esc(g.n)}</b><small class="meta"> · ${t(g.L.length === 1 ? 'allg.buch1' : 'allg.buchN', {n: g.L.length})} · ${Math.round(g.L.reduce((s: any, b: Buchartig) => s + (b.umfang || 0), 0) / 60)} ${t('e.std')}${g.n !== GOT_NONE && g.L.some((b: Buchartig) => !b.thankAt) ? ` · ${t('got.ohneDanke', {n: g.L.filter((b: Buchartig) => !b.thankAt).length})}` : ''}</small></span>${g.n === GOT_NONE ? '' : `<button type="button" class="btn sm" data-gthank="${esc(g.n)}">💝 ${t('got.danke')}</button>`}</div>
    <div class="wl">${g.L.map((b: Buchartig) => `<div class="row wrow" data-wid="${esc(b.id)}">${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>${esc(b.title || t('w.ohneTitel'))}</b><small>${esc([b.author, b.giftAt ? fdate(b.giftAt) : '', gotState(b), b.thankAt ? '💝 ' + t('got.bedankt') : '', b.toldAt ? '💬 ' + t('got.erzaehlt') : ''].filter(Boolean).join(' · '))}</small></button></div>`).join('')}</div></div>`
  ).join('')}
  <p class="meta">${t('got.aendernInfo')}</p>`;
}
export function thankCard(name: string, y = 0, ids: any = null) {
  const g = gotGroups(y).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  const L = ids ? ids.map(find).filter(Boolean) : g ? g.L : [],
    done = L.filter((b: Buchartig) => b.status === 'done'),
    best = Math.max(0, ...done.map((b: Buchartig) => b.rating || 0));
  return {
    file: `buchzeit-danke-${String(name).replace(/[^a-zA-Z0-9äöüÄÖÜß]+/g, '-')}${y ? '-' + y : ''}.png`,
    title: t('dk.titel', {n: g ? g.n : name}),
    sub: `${t('dk.sub', {x: buchWort(L, 2)})}${y ? ' · ' + y : ''}`,
    kpis: [
      [String(L.length), buchWort(L)],
      [laengeText(L), t(medienArt(L) === 'hoer' ? 'dk.zumH' : medienArt(L) === 'lese' ? 'dk.zumL' : 'dk.zumB')],
      [`${done.length} / ${L.length}`, t('dk.schon', {x: getan(L)})],
      [best ? '★'.repeat(best) : '–', t('dk.beste')]
    ],
    list: L.map((b: Buchartig) => `${b.title}${b.author ? ' – ' + b.author : ''}${b.status === 'done' ? '  ✓' : ''}`),
    listTitle: t('dk.liste'),
    foot: `${t('dk.fuss')} · ${fdate(today())}`
  };
}
/* ---------- Danke sagen: Auswahl, Bild und Text, gemerkt pro Buch ---------- */
const andList = (a: any) =>
  a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + t('dk.und') + ' ' + a[a.length - 1];
export const thankGreet = (name: string) => S.thg[String(name).toLowerCase()] || t('dk.hallo', {n: name});
export function thankText(name: string, L: any) {
  const tt = L.map((b: Buchartig) => `„${b.title}“`),
    heard = L.filter((b: Buchartig) => b.status === 'done');
  let s = `${thankGreet(name)}\n\n${t('dk.text', {x: andList(tt)})}`;
  if (heard.length)
    s += `\n\n${t('dk.schonGehoert')}: ${andList(heard.map((b: Buchartig) => `„${b.title}“${b.rating ? ' ' + '★'.repeat(b.rating) : ''}`))}.`;
  return s;
}
let tTimer = 0;
export function thankShare(name: string) {
  const g = gotGroups(0).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  if (!g) return;
  const open = g.L.filter((b: Buchartig) => !b.thankAt);
  const f = new TeilenFenster('tsh');
  Object.assign(f, {
    n: g.n,
    sel: new Set((open.length ? open : g.L).map((b: Buchartig) => b.id)),
    q: open.length ? 'open' : 'all'
  });
  f.oeffnen(`<h3>💝 ${t('dk.titel', {n: esc(g.n)})}</h3>
  <div id="timg" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="f" for="tgreet">${t('dk.anrede')}</label><input type="text" id="tgreet" maxlength="120" value="${esc(thankGreet(g.n))}">
  <pre class="ttext" id="ttext"></pre>
  <span class="lbl">${t('dk.welche')}</span><div class="chips" id="tq"></div>
  <ul class="dl tsel" id="tsel"></ul>
  <div class="acts"><button class="btn pri" id="tshare">${t('sh.teilen')}</button><button class="btn" id="tcopy">${t('sh.kopieren')}</button><button class="btn" id="tsave">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>
  <p class="meta">${t('dk.info')}</p>`);
  thankRefresh();
}
export function thankRefresh() {
  const tt = V.tsh;
  if (!tt) return;
  const g = gotGroups(0).find(x => x.n.toLowerCase() === tt.n.toLowerCase());
  if (!g) return;
  const dates = [...new Set<string>(g.L.map((b: Buchartig) => b.giftAt).filter(Boolean))].sort().reverse(),
    nOpen = g.L.filter((b: Buchartig) => !b.thankAt).length;
  $('#tq').innerHTML = [
    nOpen ? ['open', t('dk.nochOhne', {n: nOpen})] : null,
    ...dates.map(d => [d, `${fdate(d)} (${g.L.filter((b: Buchartig) => b.giftAt === d).length})`]),
    ['all', `${t('h.alle')} (${g.L.length})`]
  ]
    .filter(Boolean)
    .map(
      ([k, l]) => `<button type="button" class="chip" data-tq="${k}" aria-pressed="${tt.q === k}">${esc(l)}</button>`
    )
    .join('');
  $('#tsel').innerHTML = g.L.map(
    (b: Buchartig) =>
      `<li class="${tt.sel.has(b.id) ? '' : 'off'}"><label class="chk"><input type="checkbox" data-tx="${esc(b.id)}"${tt.sel.has(b.id) ? ' checked' : ''}> <span><b>${esc(b.title)}</b><small class="meta"> · ${b.giftAt ? fdate(b.giftAt) : t('dk.ohneDatum')}${b.thankAt ? ' · 💝 ' + t('f.bedanktAm', {d: fdate(b.thankAt)}) : ''}</small></span></label></li>`
  ).join('');
  const L = g.L.filter((b: Buchartig) => tt.sel.has(b.id));
  $('#ttext').textContent = L.length ? thankText(tt.n, L) : t('sh.keinBuch');
  clearTimeout(tTimer);
  tTimer = setTimeout(async () => {
    if (!V.tsh || !$('#timg')) return;
    if (!L.length) {
      V.tsh.setzeBilder([]);
      $('#timg').innerHTML = `<p class="meta">${t('sh.keinBuch')}</p>`;
      return;
    }
    const o = thankCard(
      tt.n,
      0,
      L.map((b: Buchartig) => b.id)
    );
    let blob = null;
    try {
      blob = await drawCard(o);
    } catch (e) {}
    if (!V.tsh || !$('#timg')) return;
    V.tsh.setzeBilder([{blob, file: o.file}]);
    $('#timg').innerHTML = blob
      ? `<img src="${V.tsh.url}" alt="${t('dk.bildAl')}" class="cardimg">`
      : `<p class="meta">${t('sh.keinBild')}</p>`;
  }, 120);
}
async function thankDone() {
  const tt = V.tsh;
  if (!tt) return;
  const L = [...tt.sel].map(find).filter(Boolean);
  if (!L.length) return;
  if (
    !(await ask(
      t('dk.frage'),
      t(L.length === 1 ? 'dk.frage1' : 'dk.frageN', {t: L.length === 1 ? L[0].title : '', n: L.length, w: tt.n}),
      t('dk.ja'),
      t('allg.spaeter')
    ))
  )
    return;
  const d = today();
  change(
    () => L.forEach(b => (b.thankAt = d)),
    `💝 ${t('dk.gemerkt', {x: t(L.length === 1 ? 'allg.buch1' : 'allg.buchN', {n: L.length})})}`
  );
  closeSheet2();
}
/* ---------- Erzählen: dem Schenkenden sagen, wie das Buch war ---------- */
const starStr = (r: number) => (r ? '★'.repeat(r) + '☆'.repeat(Math.max(0, 5 - r)) : '');
/* gehörte Geschenke dieser Person, die noch nicht erzählt sind (plus die gerade gewählten) */
export function tellCands(name: string, sel = new Set()) {
  const g = gotGroups(0).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  if (!g || g.n === GOT_NONE) return [];
  return g.L.filter((b: Buchartig) => b.status === 'done' && (!b.toldAt || sel.has(b.id))).sort(
    (p: any, q: any) => (q.done || '').localeCompare(p.done || '') || p.title.localeCompare(q.title, 'de')
  );
}
/* Ansicht „Erzählen“: gehörte Geschenke je Person, Offenes zuerst */
export const tellOpen = () => S.books.filter(b => Book.prototype.canTell.call(b));
export function tellHTML(q = '') {
  const all = gotGroups(0).filter(g => g.n !== GOT_NONE),
    G = all
      .map(g => {
        const H = g.L.filter((b: Buchartig) => b.status === 'done' && (qHit(b, q) || g.n.toLowerCase().includes(q)));
        const ord = (p: any, r: any) =>
          (r.done || '').localeCompare(p.done || '') || p.title.localeCompare(r.title, 'de');
        return {
          n: g.n,
          open: H.filter((b: Buchartig) => !b.toldAt).sort(ord),
          told: H.filter((b: Buchartig) => b.toldAt).sort(
            (p: any, r: any) => r.toldAt.localeCompare(p.toldAt) || ord(p, r)
          ),
          rest: g.L.length
        };
      })
      .filter(g => g.open.length || g.told.length)
      .sort((p, r) => r.open.length - p.open.length || p.n.localeCompare(r.n, 'de')),
    none = q ? [] : all.filter(g => !g.L.some((b: Buchartig) => b.status === 'done')),
    nOpen = tellOpen().length;
  if (!all.length) return `<p class="meta">${t('tl.keine')}</p>`;
  const row = (b: Buchartig) =>
    `<div class="row wrow" data-wid="${esc(b.id)}">${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>${esc(b.title || t('w.ohneTitel'))}</b><small>${esc([b.done ? t('tl.gehoertAm', {d: fdate(b.done)}) : t('stn.done'), b.rating ? '★'.repeat(b.rating) : '', b.toldAt ? '💬 ' + t('f.erzaehltAm', {d: fdate(b.toldAt)}) : t('tl.nochNicht')].filter(Boolean).join(' · '))}</small></button></div>`;
  return `<p class="meta">${nOpen ? t(nOpen === 1 ? 'tl.offen1' : 'tl.offenN', {n: nOpen}) : t('tl.alles')}${q ? ` · <button type="button" class="lnk" data-wqclr>${t('w.leeren')}</button>` : ''}</p>
  ${G.length ? '' : q ? `<p class="meta">${t('w.keine')}</p>` : ''}
  ${G.map(
    g => `<div class="gotg"><div class="gotn"><span><b>${esc(g.n)}</b><small class="meta"> · ${g.open.length ? t('tl.nOffen', {n: g.open.length}) : t('tl.allesErz')}${g.told.length ? ' · ' + t('tl.nErz', {n: g.told.length}) : ''}</small></span>${g.open.length ? `<button type="button" class="btn sm" data-gtell="${esc(g.n)}">💬 ${t('w.erzaehlen')}</button>` : ''}</div>
    <div class="wl">${[...g.open, ...g.told].map(row).join('')}</div></div>`
  ).join('')}
  ${none.length ? `<p class="meta">${t('tl.nochNichts', {x: getan(none.flatMap((g: {L: Buchartig[]}) => g.L))})}: ${none.map(g => `${esc(g.n)} (${t(g.L.length === 1 ? 'tl.geschenk1' : 'tl.geschenkN', {n: g.L.length})})`).join(', ')}.</p>` : ''}
  <p class="meta">${t('tl.info')}</p>`;
}
export function tellText(name: string, L: any, stars = true) {
  if (!L.length) return '';
  const tt = L.map(
    (b: Buchartig) => `„${b.title}“${stars && b.rating && L.length > 1 ? ' (' + starStr(b.rating) + ')' : ''}`
  );
  let s = `${thankGreet(name)}\n\n${t('tl.text', {x: andList(tt), g: getan(L)})}`;
  s += L.length === 1 && stars && L[0].rating ? ` – ${starStr(L[0].rating)}.` : '.';
  const th = L.filter((b: Buchartig) => (b.thought || '').trim());
  if (L.length === 1 && th.length) s += `\n\n${t('tl.gefallen')}: ${th[0].thought.trim()}`;
  else for (const b of th) s += `\n\n${t('tl.zu', {t: b.title})}: ${b.thought.trim()}`;
  s += `\n\n${t(L.length === 1 ? 'tl.danke1' : 'tl.dankeN')}`;
  return s;
}
/* eigenes Bild mit Cover, Titel und Sternen */
export async function tellCard(name: string, L: any, stars = true) {
  await Karte.schrift();
  const K = new Karte()
      .hintergrund()
      .kopf(
        L.length === 1 ? t('tl.kopf1', {g: getan(L)}) : t('tl.kopfN', {n: L.length, g: getan(L)}),
        t(L.length === 1 ? 'tl.fuer1' : 'tl.fuerN', {n: name, x: buchWort(L)}),
        {gross: 76, klein: 56}
      ),
    {x, W, F} = K,
    fit = (tt: any, max: number) => K.fit(tt, max),
    cover = (img: HTMLImageElement, cx: number, cy: number, sz: number) => K.cover(img, cx, cy, sz);
  const imgs = await Promise.all(L.slice(0, 4).map((b: Buchartig) => (covOf(b.id) ? loadImg(covOf(b.id)) : null)));
  if (L.length === 1) {
    const b = L[0],
      sz = 560;
    cover(imgs[0], (W - sz) / 2, 320, sz);
    x.textAlign = 'center';
    x.fillStyle = '#fff';
    let ts = 64;
    x.font = `800 ${ts}px ${F}`;
    while (ts > 44 && x.measureText(b.title).width > W - 144) x.font = `800 ${(ts -= 4)}px ${F}`;
    x.fillText(fit(b.title, W - 144), W / 2, 970);
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `600 38px ${F}`;
    if (b.author) x.fillText(fit(b.author, W - 144), W / 2, 1030);
    if (stars && b.rating) {
      x.fillStyle = '#ffc94d';
      x.font = `700 84px ${F}`;
      x.fillText(starStr(b.rating), W / 2, 1150);
    }
    x.textAlign = 'left';
  } else {
    const sz = 200,
      gap = 34;
    L.slice(0, 4).forEach((b: Buchartig, i: number) => {
      const y = 320 + ((4 - Math.min(4, L.length)) * (sz + gap)) / 2 + i * (sz + gap);
      cover(imgs[i], 72, y, sz);
      x.fillStyle = '#fff';
      x.font = `800 46px ${F}`;
      x.fillText(fit(b.title, W - 144 - sz - 40), 72 + sz + 40, y + 70);
      x.fillStyle = 'rgba(255,255,255,.75)';
      x.font = `600 32px ${F}`;
      if (b.author) x.fillText(fit(b.author, W - 144 - sz - 40), 72 + sz + 40, y + 118);
      if (stars && b.rating) {
        x.fillStyle = '#ffc94d';
        x.font = `700 46px ${F}`;
        x.fillText(starStr(b.rating), 72 + sz + 40, y + 180);
      }
    });
    if (L.length > 4) {
      x.fillStyle = 'rgba(255,255,255,.75)';
      x.font = `600 36px ${F}`;
      x.fillText(t('tl.weitere', {n: L.length - 4}), 72, 320 + 4 * (sz + gap) + 20);
    }
  }
  K.fuss(fdate(today()));
  return K.blob();
}
let elTimer = 0;
export function tellShare(name: string, id = '') {
  const first = id ? new Set([id]) : new Set(),
    C = tellCands(name, first);
  if (!C.length) return toast(t('tl.keinGehoert'));
  const g = gotGroups(0).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  const f = new TeilenFenster('tel');
  Object.assign(f, {
    n: g.n,
    sel: id && C.some((b: Buchartig) => b.id === id) ? first : new Set([C[0].id]),
    stars: true,
    ed: false
  });
  f.oeffnen(`<h3>💬 ${t('tl.titel', {n: esc(g.n)})}</h3>
  <div id="eimg" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="chk"><input type="checkbox" id="estars" checked> ${t('tl.sterne')}</label>
  <label class="f" for="etext">${t('tl.nachricht')} <button type="button" class="lnk hide" id="eredo">${t('tl.neu')}</button></label>
  <textarea id="etext" rows="7" maxlength="3000"></textarea>
  <span class="lbl" id="esl">${t('tl.welche')}</span>
  <ul class="dl tsel" id="esel"></ul>
  <div class="acts"><button class="btn pri" id="eshare">${t('sh.teilen')}</button><button class="btn" id="ecopy">${t('sh.kopieren')}</button><button class="btn" id="esave">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>
  <p class="meta">${t('tl.info2')}</p>`);
  tellRefresh();
}
export function tellRefresh(txt = true) {
  const tt = V.tel;
  if (!tt || !$('#esel')) return;
  const C = tellCands(tt.n, tt.sel),
    L = C.filter((b: Buchartig) => tt.sel.has(b.id));
  $('#esl').classList.toggle('hide', C.length < 2);
  $('#esel').classList.toggle('hide', C.length < 2);
  $('#esel').innerHTML = C.map(
    (b: Buchartig) =>
      `<li class="${tt.sel.has(b.id) ? '' : 'off'}"><label class="chk"><input type="checkbox" data-ex="${esc(b.id)}"${tt.sel.has(b.id) ? ' checked' : ''}> <span><b>${esc(b.title)}</b><small class="meta"> · ${b.done ? t('tl.gehoertAm', {d: fdate(b.done)}) : t('stn.done')}${b.rating ? ' · ' + '★'.repeat(b.rating) : ''}</small></span></label></li>`
  ).join('');
  if (txt || !tt.ed) {
    $('#etext').value = L.length ? tellText(tt.n, L, tt.stars) : '';
    tt.ed = false;
    $('#eredo').classList.add('hide');
  }
  clearTimeout(elTimer);
  elTimer = setTimeout(async () => {
    if (!V.tel || !$('#eimg')) return;
    if (!L.length) {
      V.tel.setzeBilder([]);
      $('#eimg').innerHTML = `<p class="meta">${t('sh.keinBuch')}</p>`;
      return;
    }
    let blob = null;
    try {
      blob = await tellCard(tt.n, L, tt.stars);
    } catch (e) {}
    if (!V.tel || !$('#eimg')) return;
    V.tel.setzeBilder([{blob, file: `buchzeit-erzaehlt-${String(tt.n).replace(/[^a-zA-Z0-9äöüÄÖÜß]+/g, '-')}.png`}]);
    $('#eimg').innerHTML = blob
      ? `<img src="${V.tel.url}" alt="${t('tl.bildAl', {g: V.tel && V.tel.L ? getan(V.tel.L) : t('stn.done')})}" class="cardimg">`
      : `<p class="meta">${t('sh.keinBild')}</p>`;
  }, 120);
}
async function tellDone() {
  const tt = V.tel;
  if (!tt) return;
  const L = [...tt.sel].map(find).filter(Boolean);
  if (!L.length) return;
  if (
    !(await ask(
      t('tl.frage'),
      t(L.length === 1 ? 'tl.frage1' : 'tl.frageN', {t: L.length === 1 ? L[0].title : '', n: L.length, w: tt.n}),
      t('tl.ja'),
      t('allg.spaeter')
    ))
  )
    return;
  const d = today();
  change(
    () => L.forEach(b => (b.toldAt = d)),
    `💬 ${t('tl.gemerkt', {x: t(L.length === 1 ? 'allg.buch1' : 'allg.buchN', {n: L.length})})}`
  );
  closeSheet2();
}
/* Erinnerung direkt nach dem Abhaken eines geschenkten Buchs */
export function tellRemind(ids: string[]) {
  if (S.tellAsk === false || ids.length > 3) return; /* nicht beim Laden einer Sicherung */
  const b = ids.map(find).find(b => b && Book.prototype.canTell.call(b));
  if (!b) return;
  /* erst nach einer Feier oder einem offenen Fenster fragen (höchstens 2 Minuten warten) */
  let n = 0;
  const go = async () => {
    if (find(b.id) !== b || b.status !== 'done' || b.toldAt) return;
    if (!$('#ov2').classList.contains('hide') || !$('#cf').classList.contains('hide')) {
      if (++n < 170) setTimeout(go, 700);
      return;
    }
    if (
      await ask(t('tl.remFrage'), t('tl.remText', {n: b.giftFrom.trim(), t: b.title}), t('tl.remOk'), t('allg.spaeter'))
    )
      tellShare(b.giftFrom.trim(), b.id);
  };
  setTimeout(go, 1400);
}
/* Geschenkt bekommen – auch zum Nachtragen oder Ändern von Name und Datum */
export function giftedSheet(b: Book) {
  sheetOnly('');
  V.gid = b.id;
  const ed = isGot(b) && !b.gift,
    names = gotNames();
  openSheet2(`<h3>🎁 ${t(ed ? 'gb.aendern' : 'gb.bekommen', {t: esc(b.title)})}</h3>
  <label class="f" for="gfrom">${t('gb.vonWem')}</label><input type="text" id="gfrom" autocomplete="off" maxlength="80" list="gfroml" value="${ed ? esc(b.giftFrom || '') : ''}">
  <datalist id="gfroml">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  ${
    names.length
      ? `<div class="chips gfc">${names
          .slice(0, 6)
          .map(n => `<button type="button" class="chip" data-gname="${esc(n)}">${esc(n)}</button>`)
          .join('')}</div>`
      : ''
  }
  <label class="f" for="gat">${t('gb.wann')}</label><input type="date" id="gat" value="${ed && b.giftAt ? b.giftAt : today()}">
  ${ed ? '' : `<p class="meta">${t(b.src === 'spo' ? 'gb.infoSpo' : 'gb.info')}</p>`}
  <div class="acts"><button class="btn pri" id="gok">${t(ed ? 'allg.speichern' : 'allg.uebernehmen')}</button>${ed ? `<button class="btn del" id="gdel">${t('gb.kein')}</button>` : ''}<button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  setTimeout(() => $('#gfrom') && !ed && $('#gfrom').focus(), 60);
}

export function init() {
  SP.on('fertig', tellRemind);
  $('#sh2').addEventListener('input', (e: any) => {
    if (e.target.id === 'etext' && V.tel) {
      V.tel.ed = true;
      $('#eredo').classList.remove('hide');
      return;
    }
    if (e.target.id !== 'tgreet' || !V.tsh) return;
    S.thg[V.tsh.n.toLowerCase()] = e.target.value.slice(0, 120);
    persist();
    $('#ttext').textContent = (() => {
      const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
        L = g ? g.L.filter((b: Buchartig) => V.tsh.sel.has(b.id)) : [];
      return L.length ? thankText(V.tsh.n, L) : t('sh.keinBuch');
    })();
  });
  $('#sh2').addEventListener('click', async (e: any) => {
    if (V.tel) {
      const tt = V.tel;
      if (e.target.id === 'estars') {
        tt.stars = e.target.checked;
        tellRefresh(!tt.ed);
        return;
      }
      if (e.target.id === 'eredo') {
        tellRefresh(true);
        return;
      }
      const ex = e.target.closest('[data-ex]');
      if (ex) {
        if (ex.checked) tt.sel.add(ex.dataset.ex);
        else tt.sel.delete(ex.dataset.ex);
        tellRefresh(!tt.ed);
        return;
      }
      if (e.target.id === 'ecopy' || e.target.id === 'eshare' || e.target.id === 'esave') {
        if (!tt.sel.size) return toast(t('sh.erstBuch'));
        const ok = await tt.aktion(
          ({ecopy: 'kopieren', esave: 'speichern', eshare: 'teilen'} as any)[e.target.id],
          $('#etext').value
        );
        if (ok) tellDone();
        return;
      }
    }
    if (V.tsh) {
      const q = e.target.closest('[data-tq]');
      if (q) {
        const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
          k = q.dataset.tq;
        V.tsh.q = k;
        V.tsh.sel = new Set(
          g.L.filter((b: Buchartig) => (k === 'all' ? true : k === 'open' ? !b.thankAt : b.giftAt === k)).map(
            (b: Buchartig) => b.id
          )
        );
        thankRefresh();
        return;
      }
      const tx = e.target.closest('[data-tx]');
      if (tx) {
        if (tx.checked) V.tsh.sel.add(tx.dataset.tx);
        else V.tsh.sel.delete(tx.dataset.tx);
        V.tsh.q = '';
        thankRefresh();
        return;
      }
      if (e.target.id === 'tcopy' || e.target.id === 'tshare' || e.target.id === 'tsave') {
        const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
          L = g ? g.L.filter((b: Buchartig) => V.tsh.sel.has(b.id)) : [];
        if (!L.length) return toast(t('sh.erstBuch'));
        const ok = await V.tsh.aktion(
          ({tcopy: 'kopieren', tsave: 'speichern', tshare: 'teilen'} as any)[e.target.id],
          thankText(V.tsh.n, L)
        );
        if (ok) thankDone();
        return;
      }
    }
    const gn = e.target.closest('[data-gname]');
    if (gn && $('#gfrom')) {
      $('#gfrom').value = gn.dataset.gname;
      return;
    }
    if (e.target.id === 'gdel' && V.gid) {
      const b = find(V.gid);
      V.gid = null;
      closeSheet2();
      if (b)
        change(
          () => {
            b.giftFrom = '';
            b.giftAt = '';
          },
          t('gb.entfernt', {t: b.title})
        );
      return;
    }
    if (e.target.id === 'gok' && V.gid) {
      const b = find(V.gid),
        typed = $('#gfrom').value.trim(),
        /* gleicher Name in anderer Schreibweise: den schon verwendeten nehmen */
        who = gotNames().find(n => n.toLowerCase() === typed.toLowerCase()) || typed,
        at = /^\d{4}-\d\d-\d\d$/.test($('#gat').value) ? $('#gat').value : today();
      V.gid = null;
      closeSheet2();
      if (!b) return;
      if (isGot(b) && !b.gift) {
        change(
          () => {
            b.giftFrom = who;
            b.giftAt = at;
          },
          `🎁 ${t('gb.geaendert')}${who ? ' – ' + t('f.von', {x: who}) : ''}`
        );
        return;
      }
      change(
        () => {
          b.owned = true;
          b.gift = false;
          b.giftOrd = 0;
          b.giftFrom = who;
          b.giftAt = at;
        },
        `🎁 ${t('gb.vorhanden', {t: b.title})}${who ? ' – ' + t('gb.geschenkVon', {x: who}) : ''}`
      );
      if (isWish(b)) setTimeout(() => wishPlanSheet(b), 400);
      return;
    }
    if (!V.gsh) return;
    const li = e.target.closest('[data-gid]');
    if (li && e.target.closest('[data-gup]')) return giftMove(li.dataset.gid, -1);
    if (li && e.target.closest('[data-gdn]')) return giftMove(li.dataset.gid, 1);
    const fx = e.target.closest('[data-gfix]');
    if (fx) {
      closeSheet2();
      openSheet(fx.dataset.gfix);
      return;
    }
    if (e.target.id === 'gall') {
      const l = glGet(glCur());
      l.add(...glNone().map(b => b.id));
      persist();
      giftRefresh();
      return;
    }
    if (e.target.id === 'gauto') {
      const l = glGet(glCur());
      l.setOrder([]);
      persist();
      giftRefresh();
      toast(t('gl.geordnet'));
      return;
    }
    if (e.target.id === 'glren') {
      V.glEdit = 'ren';
      glBox();
      return;
    }
    if (e.target.id === 'glno') {
      V.glEdit = null;
      if (!glCur()) closeSheet2();
      else glBox();
      return;
    }
    if (e.target.id === 'glok') {
      const n = $('#glin').value.trim().slice(0, 40);
      if (!n) return;
      if (V.glEdit === 'ren') {
        const l = glGet(glCur());
        l.rename(n);
        persist();
      } else {
        const id = 'l' + Date.now().toString(36),
          first = !glLists().length,
          nn = first ? glNone().map(b => b.id) : [];
        S.gl[id] = Wunschliste.neu(n, nn);
        S.glCur = id;
        persist();
        if (nn.length) toast(t('gl.uebernommen', {n: nn.length}));
      }
      V.glEdit = null;
      giftRefresh();
      return;
    }
    if (e.target.id === 'gldel') {
      const l = glGet(glCur());
      if (!(await ask(t('gl.loeschFrage'), t('gl.loeschText', {n: l.n}), t('allg.loeschen')))) return;
      S.gl[glCur()] = Wunschliste.geloescht(l.n);
      S.glCur = '';
      persist();
      giftRefresh();
      return;
    }
    if (!['gcopy', 'gsave', 'gshare'].includes(e.target.id)) return;
    const lid = glCur(),
      l = glGet(lid);
    if (!l) return;
    /* vorher: schon auf einer anderen verschickten Liste? */
    const D = glDup(lid);
    if (D.length) {
      const ok = await ask(
        t('gl.schonFrage'),
        t(D.length === 1 ? 'gl.schon1' : 'gl.schonN', {
          x: andList(D.map(b => `„${b.title}“`)),
          l: [...new Set(D.flatMap((b: Book) => glOthers(b, lid, true).map(([, x]) => x.n)))].join(', ')
        }),
        t('gl.trotzdem'),
        t('gl.heraus')
      );
      if (!ok) {
        const dx = new Set(D.map(b => b.id));
        l.remove(...dx);
        persist();
        giftRefresh();
        toast(t('gl.genommen', {x: t(D.length === 1 ? 'allg.buch1' : 'allg.buchN', {n: D.length}), l: l.n}));
        return;
      }
    }
    const L = giftList(lid),
      text = giftText(L, S.gopt);
    const done = await V.gsh.aktion(
      ({gcopy: 'kopieren', gsave: 'speichern', gshare: 'teilen'} as any)[e.target.id],
      text,
      {
        kopiert: t('gl.kopiert'),
        ohneTeilen: t('gl.ohneTeilen')
      }
    );
    if (done && (await ask(t('gl.verschFrage'), t('gl.verschText', {n: l.n}), t('gl.verschJa'), t('allg.spaeter')))) {
      l.markSent(today());
      persist();
      giftRefresh();
    }
  });
  $('#sh2').addEventListener('change', (e: any) => {
    if (!V.gsh) return;
    if (e.target.id === 'glsel') {
      if (e.target.value === '__new') V.glEdit = 'new';
      else {
        S.glCur = e.target.value;
        V.glEdit = null;
        persist();
      }
      giftRefresh();
      return;
    }
    if (e.target.dataset.gx != null) {
      const l = glGet(glCur()),
        id = e.target.closest('[data-gid]').dataset.gid;
      l.setIn(id, e.target.checked);
      persist();
      giftRefresh();
      return;
    }
    const k = ({go_len: 'len', go_link: 'link', go_ed: 'ed'} as any)[e.target.id];
    if (!k) return;
    (S.gopt as any)[k] = e.target.checked;
    persist();
    giftRefresh();
  });
}
