import type {Schluessel} from './lang/de.js';
import {datum, inAllenSprachen, locale, sprache, t, tn, zahl} from './sprache.js';
import {leseBuecher, leseSheet} from './lesetagebuch.js';
import {icsSpeichern} from './kalender.js';
import {fremdImport, quelleErkennen} from './fremdimport.js';
import {spotifyImport} from './spotifyexport.js';
import {preisAus, preisFeld} from './ausgaben.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – bearbeiten */
import {Book, EINDRUECKE, WM, WY, Wunschliste, isbnOk, leitfrage, sterne, uid} from './modell.js';
import {
  ausgabeHTML,
  extrasAufraeumen,
  extrasKlick,
  isbnAusFeld,
  isbnFoto,
  tagAusFeld,
  tagsHTML,
  zitatFenster,
  zitateHTML
} from './buchextras.js';
import {zitatKarteTeilen} from './zitatkarte.js';
import {covDirtySet, covMerge, covOut} from './cover.js';
import {covCut, covFromFile, covOf, covSet, covSliders, covSrc} from './cover.js';
import {fdate, genreName} from './grundlagen.js';
import {giftDetails, giftList, glGet, glLists, glNone, giftedSheet, tellShare} from './wunsch.js';
import {speedLog} from './verlauf.js';
import {toWish, wishEnd, wishPlanSheet} from './merkliste.js';
import {isWish, simple, wishList} from './grundlagen.js';
import {V, PLAN_Z} from './zustand.js';
import {ANSICHTEN} from './ansicht.js';
import {PF} from './plattform.js';
import {
  $,
  MN,
  S,
  serKey,
  serNum,
  srcListe,
  ST,
  dupText,
  endOrder,
  esc,
  extraOut,
  find,
  findDup,
  fmt,
  hm,
  inMonth,
  kOf,
  loadExtra,
  loadPace,
  mk,
  paceOut,
  persist,
  spT,
  today,
  view,
  ymi
} from './grundlagen.js';
import {Fenster, ask, closeSheet2, toast} from './fenster.js';
import {SP, bkCheck, change, saveLocal, schedule, undo} from './speichern.js';
import {buchTierZeile} from './tiers.js';
import {EREIGNISSE} from './ereignisse.js';
import {sym} from './symbole.js';
import {ansichtenAnmelden, goMonth, placeNear, render, renderHero, showMonth} from './ansichten.js';
import {renderList} from './planansicht.js';
import {runImport} from './import.js';
import {openAgain} from './erfolge.js';
import {genreList} from './auswertung.js';
import {openStand, standShot} from './hoerstand.js';
import {colJoin, colKnown, colOwned, openSplit} from './sammelband.js';
/* ---------- Bearbeiten ---------- */
export function yearRange(y: any) {
  const t = new Date().getFullYear(),
    ys = S.books.filter(b => !isWish(b)).map(b => b.year);
  if (y === WY) y = t;
  const lo = Math.min(t, y, ...ys),
    hi = Math.max(t + 3, y, ...ys) + 1;
  const a = [];
  for (let i = lo; i <= hi; i++) a.push(i);
  return a;
}
/* Spotify: Hörbuch+ (zählt ins Kontingent), Album (frei) oder gekauft */
export const SPT = [
  ['plus', 'spt.plus'],
  ['album', 'spt.album'],
  ['own', 'spt.own']
];
export const sptOf = (d: any) => (d.owned ? 'own' : d.spoT === 'album' ? 'album' : 'plus');
/* Merkliste gewählt: Quartal und Monat ausgrauen */
export function wishUI() {
  const w = +$('#f_y').value === WY;
  for (const id of ['#f_q', '#f_m']) $(id).disabled = w;
}
export function fillMonths(q: any, sel: any) {
  const o = [];
  for (let m = (q - 1) * 3 + 1; m <= q * 3; m++)
    o.push(`<option value="${m}"${m === sel ? ' selected' : ''}>${MN[m - 1]}</option>`);
  $('#f_m').innerHTML = o.join('');
}
export const readHM = (a: any, b: any) =>
  Math.max(0, (Math.floor(+$(a).value) || 0) * 60 + (Math.floor(+$(b).value) || 0));
export function paint() {
  for (const c of document.querySelectorAll('#f_st [data-st]'))
    c.setAttribute('aria-pressed', String(c.dataset.st === BUCH.entwurf.status));
  const r = BUCH.entwurf.rating || 0;
  document.querySelectorAll('#f_r button').forEach((b, i) => {
    b.classList.toggle('on', i + 1 <= r);
    b.classList.toggle('half', i + 0.5 === r);
    b.setAttribute('aria-pressed', String(i + 1 <= r || i + 0.5 === r));
  });
  const rv = $('#f_rv');
  if (rv) rv.textContent = r ? t('f.sterneHalbAl', {i: r.toLocaleString(locale())}) : '';
  for (const c of document.querySelectorAll('#f_ei [data-ei]'))
    c.setAttribute('aria-pressed', String((BUCH.entwurf.eindr || []).includes((c as HTMLElement).dataset.ei)));
}
/** Tags, Zitate und Ausgabe im Buch-Fenster neu zeichnen (Etappe 22, .34) */
export function extrasNeu() {
  if (!BUCH.entwurf) return;
  const offen = !!($('#f_ausg') as HTMLDetailsElement | null)?.open,
    tg = $('#f_tagw'),
    zt = $('#f_ztw'),
    au = $('#f_ausw');
  if (au) {
    const isbn = ($('#f_isbn') as HTMLInputElement | null)?.value;
    if (isbn !== undefined) BUCH.entwurf.isbn = isbn;
  }
  if (tg) tg.innerHTML = tagsHTML(BUCH.entwurf);
  if (zt) zt.innerHTML = zitateHTML(BUCH.entwurf);
  if (au) au.innerHTML = ausgabeHTML(BUCH.entwurf);
  const det = $('#f_ausg') as HTMLDetailsElement | null;
  if (det && offen) det.open = true;
}
export function syncProg(src?: string) {
  const d = BUCH.entwurf,
    L = d.medium === 'lese',
    num = (s: string) => Math.max(0, Math.floor(+$(s).value) || 0);
  d.umfang = L ? num('#f_dp') : readHM('#f_dh', '#f_dm');
  if (src === 'h')
    d.stand = L
      ? d.pct
        ? Math.round((d.umfang * Math.min(100, num('#f_sp'))) / 100)
        : num('#f_sp')
      : readHM('#f_hh', '#f_hm');
  if (src === 'r') d.stand = Math.max(0, d.umfang - (L ? num('#f_rp') : readHM('#f_rh', '#f_rm')));
  if (src === 'p') d.stand = Math.round((d.umfang * $('#f_p').value) / 100);
  d.stand = Math.min(d.stand, d.umfang);
  if (src && src !== 'd') {
    if (d.stand > 0 && d.stand < d.umfang && (d.status === 'open' || d.status === 'done')) d.status = 'run';
    if (d.umfang && d.stand >= d.umfang && d.status !== 'done') {
      d.status = 'done';
      if (!$('#f_d').value) $('#f_d').value = today();
    }
    if (d.stand === 0 && d.status === 'run') d.status = 'open';
  }
  if (src !== 'h') {
    if (L) $('#f_sp').value = d.pct ? (d.umfang ? Math.round((d.stand / d.umfang) * 100) : 0) : d.stand;
    else {
      $('#f_hh').value = Math.floor(d.stand / 60);
      $('#f_hm').value = d.stand % 60;
    }
  }
  if (src !== 'r') {
    const r = d.umfang - d.stand;
    if (L) $('#f_rp').value = r;
    else {
      $('#f_rh').value = Math.floor(r / 60);
      $('#f_rm').value = r % 60;
    }
  }
  if (src !== 'p') $('#f_p').value = d.umfang ? Math.round((d.stand / d.umfang) * 100) : 0;
  $('#f_pt').textContent =
    `${d.umfang ? Math.round((d.stand / d.umfang) * 100) : 0} % · ${L ? t('f.ptL', {a: d.stand, b: d.umfang}) : t('f.ptH', {a: fmt(d.stand), b: fmt(d.umfang)})}`;
  paint();
}
/** .46: das Fenster „＋ Hinzufügen“ – zuerst die Wege, die immer gehen; Audible ehrlich benannt; darunter „Fortschritt“ */
export class HinzufuegenFenster extends Fenster {
  constructor() {
    super('fab');
  }
  html() {
    return `<h3>${t('fab.titel')}</h3>
  <div class="fabm">
    <button type="button" class="btn pri" id="fabsuch">${sym('suche')}<span>${t('fab.suche')}</span></button>
    <button type="button" class="btn" id="fabnew">${sym('stift')}<span>${t('fab.tippen')}</span></button>
    <label class="btn filebtn fab-audible">${sym('kopfhoerer')}<span>${t('fab.shot')}<small>${t('fab.shotU')}</small></span><input type="file" id="fabimp" accept="image/*" multiple aria-label="${t('fab.shotAl')}"></label>
  </div>
  <h4 class="sh fab-trenn">${t('fab.fortschritt')}</h4>
  <div class="fabm">
    <label class="btn filebtn">${sym('stoppuhr')}<span>${t('fab.stand')}<small>${t('fab.standU')}</small></span><input type="file" id="fabst" accept="image/*" aria-label="${t('fab.standAl')}"></label>
    ${leseBuecher().length ? `<button type="button" class="btn" id="fablese">${sym('buch')}<span>${t('fab.heute')}</span></button>` : ''}
  </div>`;
  }
  zeigen() {
    return this.oeffnen(this.html());
  }
}
export const HINZU = new HinzufuegenFenster();
/** .46: das Fenster „Buch“ (Anlegen/Bearbeiten) – der Entwurf und wohin ein neues Buch kommt.
 * Liegt im großen Fenster (#ov), nicht im Zusatzfenster; Schließen verwirft den Entwurf. */
export class BuchFenster {
  /** Kopie der Felder des Buchs, die bearbeitet wird (null = zu); Methoden hat nur ein neues Buch */
  entwurf: Book | null = null;
  /** neues Buch neben einem anderen einfügen */ einfuegen: {ref: string; after: boolean} | null = null;
  get offen() {
    return !!this.entwurf;
  }
  /** Entwurf anlegen @param b vorhandenes Buch oder null @param preset Vorgaben für ein neues Buch */
  beginnen(b: Book | null, preset?: any) {
    V.fcov = null;
    V.fcovD = null;
    this.entwurf = b ? ({...b} as Book) : mk({year: view.y, month: view.m, src: S.defSrc, ...(preset || {})});
    this.einfuegen = preset && preset.ref ? {ref: preset.ref, after: preset.after} : null;
  }
  verwerfen() {
    this.entwurf = null;
    this.einfuegen = null;
  }
}
export const BUCH = new BuchFenster();
export function openSheet(id: string, preset?: any) {
  const b = id ? find(id) : null;
  BUCH.beginnen(b, preset);
  if (!b && !(preset && preset.medium) && S.defMed === 'lese') BUCH.entwurf.medium = 'lese';
  if (BUCH.entwurf.medium === 'lese' && !b && !(preset && preset.src)) BUCH.entwurf.src = '';
  sheetZeichnen(b);
  $('#ov').classList.remove('hide');
  document.body.style.overflow = 'hidden';
  /* Titel fokussieren – aber nicht, wenn inzwischen schon ein anderes Feld gewählt ist (sonst landet Getipptes im Titel) */
  if (!b)
    setTimeout(() => {
      const a = document.activeElement as HTMLElement | null,
        sh = $('#shc');
      if (!a || a === document.body || !sh || !sh.contains(a)) ($('#f_t') as HTMLElement | null)?.focus();
    }, 60);
}
/** Reihen-Merker (Etappe 14c): Notiz des vorigen Bandes beim nächsten Band zeigen */
export function vorigerBand(b: Buchartig): Buchartig | null {
  const n = serNum(b);
  if (!(n > 1)) return null;
  const k = serKey(b);
  let best: Buchartig | null = null;
  for (const x of S.books)
    if (x !== b && x.id !== b.id && !x.reOf && serKey(x) === k && serNum(x) < n && (!best || serNum(x) > serNum(best)))
      best = x;
  return best;
}
export function reihenMerkerHTML(b: Buchartig) {
  const v = vorigerBand(b);
  if (!v || !(v.note || '').trim()) return '';
  return `<div class="box merker">📝 ${t('f.merker', {n: zahl(serNum(v)), t: esc(v.title), x: esc(v.note.trim())})}</div>`;
}
/* Bearbeiten-Fenster zeichnen (auch nach dem Umschalten Hören/Lesen) */
export function sheetZeichnen(b: Book | null) {
  const d = BUCH.entwurf,
    L = d.medium === 'lese',
    qn = Math.ceil(d.month / 3);
  $('#shc').innerHTML =
    `<div class="shxw"><button type="button" class="shx" id="f_close" aria-label="${t('allg.schliessen')}">✕</button></div><h3>${t(b ? 'f.bearbeiten' : BUCH.einfuegen ? (BUCH.einfuegen.after ? 'f.neuDanach' : 'f.neuDavor') : 'f.neu')}</h3>
  <div class="fcov">${d.id && covSrc(d.id) ? `<img src="${covSrc(d.id)}" alt="Cover" class="cv cvl" data-covimg="f">` : `<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">${L ? '📖' : '🎧'}</span>`}<span class="fcb"><span class="btn filebtn sm">${t('f.covShot')}<input type="file" id="f_covf" accept="image/*" aria-label="${t('f.covWahl')}"></span>${d.id && covOf(d.id) ? '<button type="button" class="btn sm" id="f_covdel">' + t('f.covDel') + '</button>' : ''}<button type="button" class="lnk hide" data-covadj="f" id="f_covadj">${t('f.covAdj')}</button></span></div><span class="covs hide" data-covsl="f"></span>
  <div class="seg" id="f_med" role="group" aria-label="${t('f.medium')}"><button type="button" class="chip" data-med="hoer" aria-pressed="${!L}">${t('h.hoeren')}</button><button type="button" class="chip" data-med="lese" aria-pressed="${L}">${t('h.lesen')}</button></div>
  ${reihenMerkerHTML(d)}
  <label class="f" for="f_t">${t('f.titel')}</label><input type="text" id="f_t" value="${esc(d.title)}" autocomplete="off">
  <div class="g2"><div><label class="f" for="f_a">${t('f.autor')}</label><input type="text" id="f_a" value="${esc(d.author)}" autocomplete="off"></div><!--mv--><div><label class="f" for="f_n">${t(L ? 'f.uebers' : 'f.sprecher')}</label><input type="text" id="f_n" value="${esc(L ? d.uebers || '' : d.narrator)}" autocomplete="off"></div><!--/mv--></div>
  <!--mv--><label class="f" for="f_s">${t('f.reihe')}</label><input type="text" id="f_s" value="${esc(d.series)}" placeholder="${t('f.reihePh')}" autocomplete="off">
  <div class="g2"><div><label class="f" for="f_rel">${t('f.rel')}</label><input type="date" id="f_rel" value="${esc(d.rel || '')}"></div>
  <div><label class="f" for="f_pr">${t('f.preis')}</label><input type="text" id="f_pr" inputmode="decimal" autocomplete="off" placeholder="${t('f.preisPh')}" value="${preisFeld(d.preis || 0)}"></div></div>
  <label class="f" for="f_g">${t('f.genre')}</label><input type="text" id="f_g" list="f_gl" value="${esc(genreName(d.genre))}" autocomplete="off"><datalist id="f_gl">${genreList()
    .map(g => `<option value="${esc(g)}">`)
    .join('')}</datalist><!--/mv-->
  ${
    L
      ? `<span class="lbl">${t('f.laenge')}</span><div class="hm"><input type="number" id="f_dp" min="0" inputmode="numeric" aria-label="${t('f.seitenzahl')}" value="${d.umfang || ''}"> ${t('e.seiten')}</div>
  <label class="chk"><input type="checkbox" id="f_eb"${d.fmt === 'ebook' ? ' checked' : ''}> ${t('f.ebook')}</label>
  <label class="chk${d.fmt === 'ebook' ? '' : ' hide'}" id="f_pcw"><input type="checkbox" id="f_pc"${d.pct ? ' checked' : ''}> ${t('f.prozent')}</label>`
      : `<span class="lbl">${t('f.laenge')}</span><div class="hm"><input type="number" id="f_dh" min="0" inputmode="numeric" aria-label="${t('f.lStd')}" value="${Math.floor(d.umfang / 60)}"> ${t('e.std')} <input type="number" id="f_dm" min="0" max="59" inputmode="numeric" aria-label="${t('f.lMin')}" value="${d.umfang % 60}"> ${t('e.minP')}</div>`
  }
  <div class="g3"><div><label class="f" for="f_y">${t('stat.jahr')}</label><select id="f_y">${yearRange(d.year)
    .map(y => `<option${y === d.year ? ' selected' : ''}>${y}</option>`)
    .join(
      ''
    )}<option value="${WY}"${d.year === WY ? ' selected' : ''}>🔖 ${t('f.merkliste')}</option></select></div><div><label class="f" for="f_q">${t('stat.quartal')}</label><select id="f_q">${[1, 2, 3, 4].map(q => `<option value="${q}"${q === qn ? ' selected' : ''}>Q${q}</option>`).join('')}</select></div><div><label class="f" for="f_m">${t('stat.monat')}</label><select id="f_m"></select></div></div>
  <span class="lbl">${t('f.status')}</span><div class="seg" id="f_st">${ST.map(([k, l]) => `<button type="button" class="chip" data-st="${k}">${t(L && k === 'done' ? 'st.doneL' : (l as Schluessel))}</button>`).join('')}</div>
  <!--mv--><span class="lbl">${t('f.fortschritt')}</span>
  ${
    L
      ? `<div class="g2"><div><span class="meta">${t(d.pct ? 'f.gelProz' : 'f.gelSeite')}</span><div class="hm"><input type="number" id="f_sp" min="0" inputmode="numeric" aria-label="${t(d.pct ? 'f.gelProzAl' : 'f.gelSeite')}"></div></div><div><span class="meta">${t('f.nochSeiten')}</span><div class="hm"><input type="number" id="f_rp" min="0" inputmode="numeric" aria-label="${t('f.nochSeitenAl')}"></div></div></div>`
      : `<div class="g2"><div><span class="meta">${t('f.gehoertHM')}</span><div class="hm"><input type="number" id="f_hh" min="0" inputmode="numeric" aria-label="${t('f.gStd')}"> : <input type="number" id="f_hm" min="0" max="59" inputmode="numeric" aria-label="${t('f.gMin')}"></div></div><div><span class="meta">${t('f.rest')}</span><div class="hm"><input type="number" id="f_rh" min="0" inputmode="numeric" aria-label="${t('f.rStd')}"> : <input type="number" id="f_rm" min="0" max="59" inputmode="numeric" aria-label="${t('f.rMin')}"></div></div></div>`
  }
  <input type="range" id="f_p" min="0" max="100" step="1" aria-label="${t('f.fortProz')}"><span class="meta" id="f_pt" aria-live="polite"></span>
  <span class="lbl">${t('f.quelle')}</span><div class="seg" id="f_src">${srcListe(d)
    .map(([k, l]) => `<button type="button" class="chip" data-src="${k}" aria-pressed="${k === d.src}">${l}</button>`)
    .join('')}</div>
  ${L ? `<div id="f_rw"${d.src === 'bib' || d.src === 'leih' ? '' : ' class="hide"'}><label class="f" for="f_rk">${t('f.rueck')}</label><input type="date" id="f_rk" value="${esc(d.rueck || '')}"><button type="button" class="lnk" id="f_ics">${t('f.ics')}</button><p class="meta">${t('f.rueckInfo')}</p></div>` : ''}
  <div id="f_spw"${d.src === 'spo' ? '' : ' class="hide"'}><span class="lbl">${t('f.spoAls')}</span><div class="seg" id="f_spt">${SPT.map(([k, l]) => `<button type="button" class="chip" data-spt="${k}" aria-pressed="${k === sptOf(d)}">${t(l as Schluessel)}</button>`).join('')}</div><p class="meta">${t('f.spoInfo')}</p></div>
  <label class="chk${d.src === 'spo' || L ? ' hide' : ''}" id="f_ow"><input type="checkbox" id="f_o"${d.owned ? ' checked' : ''}> ${t('f.gekauft')}</label>
  <label class="chk${d.owned ? ' hide' : ''}" id="f_gw"><input type="checkbox" id="f_gift"${d.gift ? ' checked' : ''}> 🎁 ${t('f.wunsch')}</label>
  ${d.giftFrom || d.giftAt ? `<p class="meta">🎁 ${t('f.geschenk')}${d.giftFrom ? ' ' + t('f.von', {x: esc(d.giftFrom)}) : ''}${d.giftAt ? ', ' + fdate(d.giftAt) : ''}${d.id && find(d.id) ? ` · <button type="button" class="lnk" data-a="gifted">${t('f.aendern')}</button> · ${d.thankAt ? `💝 ${t('f.bedanktAm', {d: fdate(d.thankAt)})} <button type="button" class="lnk" data-a="thank">${t('f.zurueck')}</button>` : '<button type="button" class="lnk" data-a="thank">' + t('f.alsBedankt') + '</button>'}${d.status === 'done' ? ` · ${d.toldAt ? `💬 ${t('f.erzaehltAm', {d: fdate(d.toldAt)})} <button type="button" class="lnk" data-a="tell">${t('f.zurueck')}</button>` : `<button type="button" class="lnk" data-a="tellw">💬 ${t('f.erzaehlen')}</button> · <button type="button" class="lnk" data-a="tell">${t('f.alsErzaehlt')}</button>`}` : ''}` : ''}</p>` : ''}
  <label class="chk"><input type="checkbox" id="f_en"${d.lang === 'en' ? ' checked' : ''}> ${t('f.englisch')}</label>
  <label class="chk"><input type="checkbox" id="f_pin"${d.pinned ? ' checked' : ''}> ${t('f.fest')}</label><!--/mv-->
  <span class="lbl">${t('f.bewertung')}</span><div class="stars" id="f_r">${[1, 2, 3, 4, 5].map(i => `<button type="button" aria-label="${t('f.sterne', {i})}">★</button>`).join('')}<span class="sr" id="f_rv" aria-live="polite"></span></div>${d.id ? buchTierZeile(d.id) : ''}<!--mv--><p class="meta">${t('f.sterneInfo')}</p>
  <span class="lbl">${t('f.eindruecke')}</span><div class="chips" id="f_ei">${EINDRUECKE.map(k => `<button type="button" class="chip" data-ei="${k}" aria-pressed="false">${t(('ei.' + k) as Schluessel)}</button>`).join('')}</div><!--/mv-->
  <!--more--><!--mv--><label class="f" for="f_d">${t(L ? 'f.fertigL' : 'f.fertigH')}</label><input type="date" id="f_d" value="${esc(d.done)}">
  <label class="f" for="f_th">${t('f.gedanken')}</label><p class="meta lf">💭 ${t(leitfrage(d.id || d.title || ''))}</p><textarea id="f_th" placeholder="${t('f.gedankenPh')}">${esc(d.thought)}</textarea>
  <div id="f_tagw">${tagsHTML(d)}</div><div id="f_ztw">${zitateHTML(d)}</div><div id="f_ausw">${ausgabeHTML(d)}</div>
  <label class="f" for="f_x">${t('f.notiz')}</label><textarea id="f_x">${esc(d.note)}</textarea><!--/mv-->
  <div class="acts"><button class="btn pri" id="f_save">${t('allg.speichern')}</button><button class="btn" id="f_cancel">${t('allg.abbrechen')}</button></div>
  ${
    b
      ? isWish(b)
        ? `<div class="acts sep">${b.gift ? '<button class="btn" data-a="gifted">🎁 ' + t('f.geschenkt') + '</button>' : ''}<button class="btn pri" data-a="plan">${t('f.einplanen')}</button><button class="btn del" data-a="del">${t('allg.loeschen')}</button></div>`
        : `<div class="acts sep">${b.gift ? '<button class="btn pri" data-a="gifted">🎁 ' + t('f.geschenkt') + '</button>' : ''}${b.status === 'open' && !b.stand ? '<button class="btn" data-a="wish">🔖 ' + t('f.aufMerk') + '</button>' : ''}<button class="btn" data-a="before">${t('f.plusDavor')}</button><button class="btn" data-a="after">${t('f.plusDanach')}</button><button class="btn" data-a="up">${t('f.hoch')}</button><button class="btn" data-a="down">${t('f.runter')}</button><button class="btn del" data-a="del">${t('allg.loeschen')}</button></div>${b.status === 'done' ? `<div class="acts"><button class="btn pri" data-a="again">${t(L ? 'f.nochmalL' : 'f.nochmalH')}</button></div>` : ''}
  ${L ? '' : b.cid ? `<div class="box colinfo">${t('f.ausSammel', {i: b.ci, n: b.cn, t: esc(b.ct)})}<p class="meta">${t('f.sammelInfo')}</p><div class="acts"><button class="btn" data-a="join">${t('f.join')}</button></div></div>` : b.reOf ? '' : `<div class="acts"><button class="btn" data-a="split">${t(colKnown(b.title) ? 'f.aufteilen' : 'f.aufteilen2')}</button></div>`}`
      : ''
  }`;
  if (simple() && !S.hat('details')) {
    const sh = $('#shc'),
      mv: any[] = [];
    let h = sh.innerHTML.replace(/<!--mv-->([\s\S]*?)<!--\/mv-->/g, (_: any, x: any) => (mv.push(x), ''));
    const open = !!(
      d.narrator ||
      d.series ||
      d.note ||
      d.thought ||
      d.giftFrom ||
      d.stand ||
      d.lang ||
      d.pinned ||
      (d.eindr && d.eindr.length)
    );
    h = h.replace(
      '<!--more-->',
      `<details class="fmore"${open ? ' open' : ''}><summary>${t('f.mehr')}</summary>${mv.join('')}</details>`
    );
    sh.innerHTML = h;
  }
  fillMonths(qn, d.month);
  wishUI();
  syncProg();
}
export function closeSheet() {
  $('#ov').classList.add('hide');
  document.body.style.overflow = '';
  BUCH.verwerfen();
}
/* Eingaben ins Bearbeiten-Fenster übernehmen (ohne zu prüfen) – beim Speichern und beim Umschalten Hören/Lesen */
export function formNachEntwurf() {
  const d = BUCH.entwurf,
    L = d.medium === 'lese';
  d.title = $('#f_t').value.trim();
  d.author = $('#f_a').value.trim();
  if (L) d.uebers = $('#f_n').value.trim();
  else d.narrator = $('#f_n').value.trim();
  if (L) {
    d.fmt = $('#f_eb').checked ? 'ebook' : '';
    d.pct = d.fmt === 'ebook' && $('#f_pc').checked;
    d.rueck = (d.src === 'bib' || d.src === 'leih') && $('#f_rk') ? $('#f_rk').value : '';
  }
}
/* Hören ↔ Lesen: Länge und Stand passen nicht zueinander (Minuten/Seiten) und werden geleert */
export function mediumWechseln(m: 'hoer' | 'lese') {
  const d = BUCH.entwurf;
  if (!d || d.medium === m) return;
  formNachEntwurf();
  d.series = $('#f_s') ? $('#f_s').value.trim() : d.series;
  d.genre = $('#f_g') ? $('#f_g').value.trim().slice(0, 60) : d.genre;
  d.medium = m;
  d.umfang = 0;
  d.stand = 0;
  if (!srcListe(d).some(x => x[0] === d.src)) d.src = '';
  if (m === 'lese') {
    d.fmt = d.fmt || '';
    d.pct = !!d.pct;
    d.uebers = d.uebers || '';
  }
  sheetZeichnen(find(d.id) || null);
}
export async function saveSheet() {
  const d = BUCH.entwurf;
  d.title = $('#f_t').value.trim();
  if (!d.title) {
    $('#f_t').setAttribute('aria-invalid', 'true');
    $('#f_t').focus();
    return;
  }
  formNachEntwurf();
  tagAusFeld(d);
  if (!isbnAusFeld(d)) return;
  extrasAufraeumen(d);
  d.series = $('#f_s').value.trim();
  d.rel = $('#f_rel') && /^\d{4}-\d\d-\d\d$/.test($('#f_rel').value) ? $('#f_rel').value : '';
  if ($('#f_pr')) d.preis = preisAus($('#f_pr').value);
  d.genre = $('#f_g').value.trim().slice(0, 60);
  syncProg();
  d.year = +$('#f_y').value;
  d.month = d.year === WY ? WM : +$('#f_m').value;
  if (d.year === WY && d.status !== 'open') {
    /* begonnene oder fertige Bücher gehören in einen Monat */
    toast(t('m.merkNurOffen'));
    return;
  }
  if (d.src === 'spo') {
    const t = sptOf(d);
    d.owned = t === 'own';
    d.spoT = t === 'album' ? 'album' : '';
  } else d.owned = $('#f_o').checked;
  d.gift = !d.owned && $('#f_gift').checked;
  d.thought = $('#f_th').value.trim();
  if (V.fcovD != null) covSet(d.id, V.fcovD);
  d.lang = $('#f_en').checked ? 'en' : '';
  d.pinned = $('#f_pin').checked;
  d.note = $('#f_x').value.trim();
  d.done = d.status === 'done' || d.status === 'dnf' ? $('#f_d').value : '';
  if (d.status === 'done') d.stand = d.umfang;
  if (!find(d.id) || find(d.id).stand !== d.stand) d.upd = today();
  const ex = find(d.id),
    c = {...d} as Book,
    ii = BUCH.einfuegen;
  if (!ex) {
    const dup = findDup(c);
    if (dup && !(await ask(t('m.doppelt'), `${dupText(dup)}. ${t('m.doppeltText')}`, t('m.doppeltOk')))) return;
  }
  change(
    () => {
      if (ex) {
        const moved = ex.year !== c.year || ex.month !== c.month,
          ow = ex.owned !== c.owned;
        Object.assign(ex, c);
        if (moved) ex.order = endOrder(c.year, c.month, ex.id);
        if (ow) colOwned(ex);
      } else {
        const r = ii && find(ii.ref);
        if (r && r.year === c.year && r.month === c.month) placeNear(c, r, ii.after);
        else c.order = endOrder(c.year, c.month);
        S.books.push(mk(c));
      }
    },
    ex ? t('m.gespeichert') : t('m.hinzu', {t: c.title})
  );
  closeSheet();
}
/* Ansage nach dem Verschieben: welches Buch, welcher Platz in welchem Monat (Bildschirmleser lesen die Meldung vor) */
export function moveMsg(b: Book) {
  const mb = inMonth(b.year, b.month);
  return t('m.platz', {
    t: b.title || t('allg.buch'),
    i: mb.indexOf(b) + 1,
    n: mb.length,
    m: MN[b.month - 1],
    y: b.year
  });
}
export function moveStep(b: any, dir: number) {
  const mb = inMonth(b.year, b.month),
    i = mb.indexOf(b),
    nb = mb[i + dir];
  change(
    () => {
      if (nb) {
        const o = b.order;
        b.order = nb.order;
        nb.order = o;
      } else {
        let k = kOf(b) + dir;
        b.year = Math.floor(k / 12);
        b.month = (k % 12) + 1;
        const o = inMonth(b.year, b.month).map(x => x.order);
        b.order = dir < 0 ? (o.length ? Math.max(...o) : 0) + 1000 : (o.length ? Math.min(...o) : 0) - 1000;
      }
    },
    () => moveMsg(b)
  );
}

/* ---------- Liste: Tippen, Abhaken, Ziehen ---------- */
export let list: any;

export let drag: any = null;
export const clearMarks = () => document.querySelectorAll('.db,.da').forEach(x => x.classList.remove('db', 'da'));

export function endDrag(e: any) {
  if (!drag || e.pointerId !== drag.pid) return;
  const {row, id, tgt, after} = drag;
  drag = null;
  row.classList.remove('dragging');
  row.style.transform = '';
  clearMarks();
  const b = find(id);
  if (!tgt || !b) return;
  if (tgt.classList.contains('add')) {
    const [y, m] = tgt.dataset.ym.split('-').map(Number);
    change(
      () => {
        b.order = endOrder(y, m, b.id);
        b.year = y;
        b.month = m;
      },
      () => moveMsg(b)
    );
  } else {
    const t = find(tgt.dataset.id);
    if (!t || t.id === id) return;
    change(
      () => placeNear(b, t, after),
      () => moveMsg(b)
    );
  }
}

/* ---------- Bedienelemente ---------- */
export function setTab() {
  for (const b of document.querySelectorAll('[data-tab]'))
    b.setAttribute('aria-selected', String(b.dataset.tab === V.tab));
  ansichtenAnmelden();
  for (const a of ANSICHTEN.values()) a.umschalten();
  $('#fab').classList.toggle('hide', V.tab !== 'plan');
  /* .46: für die Gestaltung je Reiter (z. B. schmaler Kopf in der Statistik) */
  for (const c of [...document.body.classList]) if (c.startsWith('reiter-')) document.body.classList.remove(c);
  document.body.classList.add('reiter-' + V.tab);
}

/* ＋: Auswahl, wie ein Buch oder der Hörstand dazukommt */

/* ---------- Sicherung ---------- */
export const exportText = (cov?: boolean) =>
  JSON.stringify(
    {
      app: 'buchzeit',
      v: 2,
      exported: today(),
      speed: S.speed,
      set: {...paceOut(), ...extraOut(), col: S.col},
      books: S.books,
      ...(cov ? {covers: covOut()} : {})
    },
    null,
    1
  );
const withCov = () => !!($('#dlcov') && $('#dlcov').checked);
export function showText() {
  const t = $('#tx');
  t.value = exportText();
  t.classList.remove('hide');
  t.select();
}

export async function importText(txt: string) {
  let d;
  try {
    d = JSON.parse(txt);
  } catch (e) {
    toast(t('m.keineSicherung'));
    return;
  }
  /* Cover-Datei (nur Cover, keine Bücher): ergänzt Cover, ändert nichts am Plan */
  if (d && !Array.isArray(d) && !Array.isArray(d.books) && d.covers && typeof d.covers === 'object') {
    const ids = new Set(S.books.map(b => b.id)),
      c: Record<string, any> = {};
    let skip = 0;
    for (const id in d.covers) {
      if (!ids.has(id)) continue;
      if (covOf(id) && !d.replace) {
        skip++;
        continue;
      }
      c[id] = {d: String(d.covers[id].d || d.covers[id] || ''), t: Date.now()};
    }
    const n = Object.keys(c).length;
    if (!n) {
      toast(skip ? t('m.covSchon') : t('m.covKeine'));
      return;
    }
    if (
      !(await ask(
        t('m.covFrage'),
        `${tn('m.cov', n, {n})}${skip ? `, ${t('m.covSkip', {n: skip})}` : ''}. ${t('m.covRest')}`,
        t('allg.uebernehmen')
      ))
    )
      return;
    await covMerge(c);
    covDirtySet();
    persist();
    render();
    toast(t('m.covOk', {n}));
    return;
  }
  const arr = Array.isArray(d) ? d : d && Array.isArray(d.books) ? d.books : null;
  if (!arr) {
    toast(t('m.sichKeine'));
    return;
  }
  const set = d && d.set && typeof d.set === 'object' && !Array.isArray(d.set) ? d.set : null;
  if (
    !(await ask(
      t('m.sichFrage'),
      `${t('m.sichText', {n: arr.length})}${set ? t('m.sichSet') : ''}. ${t('m.undo')}`,
      t('m.ersetzen')
    ))
  )
    return;
  const seen = new Set();
  change(() => {
    S.books = arr
      .slice(0, 2000)
      .map(mk)
      .map((b: Buchartig) => {
        if (seen.has(b.id)) b.id = uid();
        seen.add(b.id);
        return b;
      });
    if (set) {
      loadPace(set);
      loadExtra(set);
      if (set.col && typeof set.col === 'object') S.col = set.col;
      V.setDirty = true;
    }
  }, t('m.sichOk'));
  if (set) {
    const L = S.log;
    loadExtra({log: set.log});
    if (!set.log || typeof set.log !== 'object') S.log = L;
    V.setDirty = true;
    try {
      saveLocal();
    } catch (e) {}
    schedule && schedule();
  }
  if (d && d.covers && typeof d.covers === 'object') {
    await covMerge(d.covers);
    covDirtySet();
  }
  if (d && +d.speed >= 0.5 && +d.speed <= 4) {
    S.speed = +d.speed;
    persist();
    render();
  }
}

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
  const nUpd = plan.filter(p => p.b).length,
    nNew = plan.length - nUpd,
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
    V.setDirty = true;
    try {
      saveLocal();
    } catch (e) {}
  }
}

/* Tastatur: Griff mit Pfeiltasten verschieben */

/* Offene Fenster: Hintergrund sperren (inert) und Fokus zurückgeben */

/* Android-Zurück: schließt zuerst das oberste offene Fenster */

/* Sicherungsdatei speichern (⚙ → Sicherung, Hinweis „noch nicht gesichert“) */
export async function bkDownload() {
  try {
    await PF.speichern(`buchzeit-${today()}.json`, exportText(withCov()));
    S.hint.sicherungGemacht();
    persist();
    SP.gesichert();
    bkCheck();
    toast(t('m.sichGesp'));
  } catch (e) {
    showText();
    toast(t('m.dateiNicht'));
  }
}
export function init() {
  $('#shc').addEventListener('click', (e: any) => {
    if (BUCH.entwurf && extrasKlick(e.target, BUCH.entwurf, extrasNeu)) return;
    if (e.target.closest('#f_ztneu')) return zitatFenster(BUCH.entwurf, extrasNeu);
    const zk = e.target.closest('[data-ztkarte]');
    if (zk) return zitatKarteTeilen(BUCH.entwurf, +zk.dataset.ztkarte);
    if (e.target.id === 'f_ics') {
      const dt = $('#f_rk') && $('#f_rk').value,
        ti = $('#f_t').value.trim() || t('allg.buch');
      if (!dt) {
        toast(t('m.rueckErst'));
        $('#f_rk') && $('#f_rk').focus();
        return;
      }
      icsSpeichern(`rueckgabe-${ti}`, {
        titel: `📚 ${t('m.rueckTitel', {t: ti})}`,
        datum: dt,
        text: t('m.rueckText', {t: ti, q: t(BUCH.entwurf.src === 'bib' ? 'src.bib' : 'src.leih')}),
        vorher: 2,
        uid: 'bz-rueck-' + BUCH.entwurf.id
      });
      return;
    }
    const md = e.target.closest('[data-med]');
    if (md) {
      mediumWechseln(md.dataset.med === 'lese' ? 'lese' : 'hoer');
      return;
    }
    const sr = e.target.closest('[data-src]');
    if (sr) {
      BUCH.entwurf.src = BUCH.entwurf.src === sr.dataset.src ? '' : sr.dataset.src;
      for (const c of document.querySelectorAll('#f_src [data-src]'))
        c.setAttribute('aria-pressed', String(c.dataset.src === BUCH.entwurf.src));
      $('#f_spw').classList.toggle('hide', BUCH.entwurf.src !== 'spo');
      $('#f_ow').classList.toggle('hide', BUCH.entwurf.src === 'spo' || BUCH.entwurf.medium === 'lese');
      /* Lesen: „gekauft“ heißt vorhanden; Bücherei/geliehen: Rückgabedatum */
      if (BUCH.entwurf.medium === 'lese') {
        BUCH.entwurf.owned = BUCH.entwurf.src === 'kauf';
        if ($('#f_rw'))
          $('#f_rw').classList.toggle('hide', !(BUCH.entwurf.src === 'bib' || BUCH.entwurf.src === 'leih'));
      }
      return;
    }
    if (e.target.id === 'f_covdel') {
      V.fcovD = '';
      $('[data-covimg="f"]').outerHTML =
        `<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">${BUCH.entwurf.medium === 'lese' ? '📖' : '🎧'}</span>`;
      e.target.remove();
      return;
    }
    const spt = e.target.closest('[data-spt]');
    if (spt) {
      BUCH.entwurf.owned = spt.dataset.spt === 'own';
      BUCH.entwurf.spoT = spt.dataset.spt === 'album' ? 'album' : '';
      $('#f_o').checked = BUCH.entwurf.owned;
      $('#f_gw').classList.toggle('hide', BUCH.entwurf.owned);
      for (const c of document.querySelectorAll('#f_spt [data-spt]'))
        c.setAttribute('aria-pressed', String(c.dataset.spt === sptOf(BUCH.entwurf)));
      return;
    }
    const st = e.target.closest('[data-st]');
    if (st) {
      BUCH.entwurf.status = st.dataset.st;
      if (BUCH.entwurf.status === 'done') {
        BUCH.entwurf.stand = readHM('#f_dh', '#f_dm');
        if (!$('#f_d').value) $('#f_d').value = today();
      }
      syncProg();
      return;
    }
    const r = e.target.closest('#f_r button');
    if (r) {
      const i = [...r.parentNode.children].indexOf(r) + 1;
      /* Etappe 22: tippen = ganzer Stern, nochmal = halber, nochmal = keiner */
      BUCH.entwurf.rating = BUCH.entwurf.rating === i ? i - 0.5 : BUCH.entwurf.rating === i - 0.5 ? 0 : i;
      paint();
      return;
    }
    const ei = e.target.closest('#f_ei [data-ei]');
    if (ei) {
      const k = ei.dataset.ei,
        a = new Set(BUCH.entwurf.eindr || []);
      if (a.has(k)) a.delete(k);
      else a.add(k);
      BUCH.entwurf.eindr = EINDRUECKE.filter(x => a.has(x));
      paint();
      return;
    }
    if (e.target.id === 'f_save') return saveSheet();
    if (e.target.id === 'f_cancel' || e.target.id === 'f_close') return closeSheet();
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const b = find(BUCH.entwurf.id);
    if (!b) return;
    const act = a.dataset.a;
    closeSheet();
    if (act === 'before' || act === 'after')
      openSheet(null, {year: b.year, month: b.month, ref: b.id, after: act === 'after'});
    else if (act === 'up') moveStep(b, -1);
    else if (act === 'down') moveStep(b, 1);
    else if (act === 'again') openAgain(b);
    else if (act === 'del')
      change(
        () => {
          S.entfernen(x => x.id === b.id);
        },
        t('m.geloescht', {t: b.title})
      );
    else if (act === 'split') openSplit(b);
    else if (act === 'wish') change(() => toWish(b), t('m.aufMerk', {t: b.title}));
    else if (act === 'plan') wishPlanSheet(b);
    else if (act === 'gifted') giftedSheet(b);
    else if (act === 'thank')
      change(
        () => (b.thankAt = b.thankAt ? '' : today()),
        b.thankAt ? t('m.dankeZur', {t: b.title}) : `💝 ${t('m.dankeOk', {t: b.title})}`
      );
    else if (act === 'tell')
      change(
        () => (b.toldAt = b.toldAt ? '' : today()),
        b.toldAt ? t('m.erzZur', {t: b.title}) : `💬 ${t('m.erzOk', {t: b.title})}`
      );
    else if (act === 'tellw') tellShare(b.giftFrom, b.id);
    else if (act === 'join') colJoin(b);
  });
  $('#shc').addEventListener('input', (e: any) => {
    const id = e.target.id;
    if (id === 'f_isbn') {
      const x = e.target.value.replace(/[\s-]/g, '');
      const w = $('#f_isbnw');
      if (w) w.classList.toggle('hide', !(x.length >= 10 && !isbnOk(x)));
    }
    if (id === 'f_t') e.target.removeAttribute('aria-invalid');
    if (id === 'f_dh' || id === 'f_dm' || id === 'f_dp') syncProg('d');
    if (id === 'f_sp') syncProg('h');
    if (id === 'f_rp') syncProg('r');
    if (id === 'f_hh' || id === 'f_hm') syncProg('h');
    if (id === 'f_rh' || id === 'f_rm') syncProg('r');
    if (id === 'f_p') syncProg('p');
  });
  $('#shc').addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).id === 'f_tagi' && (e.key === 'Enter' || e.key === ',')) {
      e.preventDefault();
      tagAusFeld(BUCH.entwurf);
      extrasNeu();
      ($('#f_tagi') as HTMLInputElement | null)?.focus();
    }
  });
  $('#shc').addEventListener('change', (e: any) => {
    if (e.target.id === 'f_isbnf' && e.target.files && e.target.files[0]) {
      isbnFoto(e.target.files[0]);
      e.target.value = '';
      return;
    }
    if (e.target.id === 'f_eb') {
      if (BUCH.entwurf) BUCH.entwurf.fmt = e.target.checked ? 'ebook' : '';
      $('#f_platw')?.classList.toggle('hide', !e.target.checked);
      $('#f_druckw')?.classList.toggle('hide', e.target.checked);
      $('#f_pcw').classList.toggle('hide', !e.target.checked);
      if (!e.target.checked && $('#f_pc').checked) {
        $('#f_pc').checked = false;
        BUCH.entwurf.pct = false;
        syncProg();
      }
    }
    if (e.target.id === 'f_pc') {
      BUCH.entwurf.pct = e.target.checked;
      const l = $('#f_sp').parentNode.previousElementSibling;
      if (l) l.textContent = t(BUCH.entwurf.pct ? 'f.gelProz' : 'f.gelSeite');
      $('#f_sp').setAttribute('aria-label', t(BUCH.entwurf.pct ? 'f.gelProzAl' : 'f.gelSeite'));
      syncProg();
    }
    if (e.target.id === 'f_q') fillMonths(+e.target.value, 0);
    if (e.target.id === 'f_y') wishUI();
    if (e.target.id === 'f_covf' && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      covFromFile(f).then(c => {
        V.fcov = c;
        V.fcovD = covCut(c.img, c.r);
        $('[data-covimg="f"]').outerHTML = `<img src="${V.fcovD}" alt="Cover" class="cv cvl" data-covimg="f">`;
        $('[data-covsl="f"]').innerHTML = covSliders(c, 'f');
        $('#f_covadj').classList.remove('hide');
        if (!c.auto) {
          $('[data-covsl="f"]').classList.remove('hide');
          toast(t('m.covUnsicher'));
        }
      });
    }
    if (e.target.id === 'f_o') $('#f_gw').classList.toggle('hide', e.target.checked);
  });
  $('#ov').addEventListener('click', (e: any) => {
    if (e.target.id === 'ov') closeSheet();
  });

  list = $('#list');
  list.addEventListener('click', (e: any) => {
    if (e.target.closest('#past')) {
      PLAN_Z.showPast = !PLAN_Z.showPast;
      renderList();
      return;
    }
    if (e.target.closest('#qwish')) {
      V.wq = PLAN_Z.query;
      V.wmode = 'list';
      V.wf = 'all';
      V.tab = 'wish';
      setTab();
      render();
      window.scrollTo({top: document.querySelector('nav.tabs').offsetTop});
      return;
    }
    const q = e.target.closest('[data-q]');
    if (q) {
      S.col[q.dataset.q] = !S.col[q.dataset.q];
      saveLocal();
      renderList();
      return;
    }
    const add = e.target.closest('.add');
    if (add) {
      const [y, m] = add.dataset.ym.split('-').map(Number);
      openSheet(null, {year: y, month: m});
      return;
    }
    const row = e.target.closest('.row');
    if (!row) return;
    const b = find(row.dataset.id);
    if (!b) return;
    if (e.target.closest('[data-stand]')) {
      if (b.medium === 'lese') leseSheet(b.id);
      else openStand(b.id);
      return;
    }
    if (e.target.closest('[data-ck]')) {
      const was = b.status === 'done';
      change(
        () => {
          if (was) {
            b.status = 'open';
            b.stand = 0;
            b.done = '';
          } else {
            b.status = 'done';
            b.stand = b.umfang;
            b.done = today();
            b.upd = today();
          }
        },
        was ? t('m.wiederOffen', {t: b.title}) : t('m.abgehakt', {t: b.title})
      );
      /* .41/.44: abgehakt melden (die Tier-Listen bieten dann „Einordnen“ an) */
      if (!was) EREIGNISSE.melden('buch:abgehakt', {id: b.id, meldung: t('m.abgehakt', {t: b.title})});
      return;
    }
    if (e.target.closest('[data-ed]')) openSheet(b.id);
  });
  list.addEventListener('pointerdown', (e: any) => {
    const g = e.target.closest('[data-grip]');
    if (!g) return;
    e.preventDefault();
    const row = g.closest('.row');
    drag = {row, id: row.dataset.id, y0: e.pageY, pid: e.pointerId, tgt: null, after: false};
    try {
      g.setPointerCapture(e.pointerId);
    } catch (x) {}
    row.classList.add('dragging');
  });
  list.addEventListener('pointermove', (e: any) => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (e.clientY < 90) scrollBy(0, -14);
    else if (e.clientY > innerHeight - 90) scrollBy(0, 14);
    drag.row.style.transform = `translateY(${e.pageY - drag.y0}px)`;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const t = el && (el.closest('.row:not(.dragging)') || el.closest('.add'));
    clearMarks();
    drag.tgt = t || null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    drag.after = t.classList.contains('row') && e.clientY > r.top + r.height / 2;
    t.classList.add(drag.after ? 'da' : 'db');
  });
  list.addEventListener('pointerup', endDrag);
  list.addEventListener('pointercancel', endDrag);
  document.querySelector('nav.tabs').addEventListener('click', (e: any) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    V.tab = b.dataset.tab;
    setTab();
    render();
  });
  /* Reiter mit Pfeiltasten wechseln (Tastatur, Bildschirmleser) */
  document.querySelector('nav.tabs').addEventListener('keydown', (e: any) => {
    const T = [...document.querySelectorAll('nav.tabs [data-tab]')],
      i = T.indexOf(e.target);
    if (i < 0) return;
    const j = ({ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: T.length - 1} as any)[e.key];
    if (j == null) return;
    e.preventDefault();
    const n = T[(j + T.length) % T.length];
    n.focus();
    n.click();
  });
  $('#chips').addEventListener('click', (e: any) => {
    const c = e.target.closest('[data-f]');
    if (!c) return;
    PLAN_Z.filter = c.dataset.f;
    for (const x of document.querySelectorAll('#chips [data-f]'))
      x.setAttribute('aria-pressed', String(x.dataset.f === PLAN_Z.filter));
    renderList();
  });
  $('#q').addEventListener('input', (e: any) => {
    PLAN_Z.query = e.target.value;
    renderList();
  });
  $('#prev').addEventListener('click', () => goMonth(ymi(view.y, view.m) - 1));
  $('#next').addEventListener('click', () => goMonth(ymi(view.y, view.m) + 1));
  $('#mname').addEventListener('click', showMonth);
  /* Etappe 19: „Details“ startet immer zugeklappt (weniger Scrollen) */
  $('#hdet').addEventListener('toggle', () => {
    try {
      localStorage.setItem('buchzeit.det', $('#hdet').open ? '1' : '0');
    } catch (e) {}
  });
  $('#pace').addEventListener('click', (e: any) => {
    const g = e.target.closest('[data-go]');
    if (g) {
      goMonth(+g.dataset.go);
      showMonth();
    }
  });
  $('#undo').addEventListener('click', undo);
  $('#tundo').addEventListener('click', () => {
    $('#toast').classList.add('hide');
    undo();
  });
  $('#fab').addEventListener('click', () => HINZU.zeigen());
  document.addEventListener('change', e => {
    if (e.target.id === 'fabimp') {
      const f = [...e.target.files];
      e.target.value = '';
      if (!f.length) return;
      closeSheet2();
      runImport(f);
    } else if (e.target.id === 'fabst') {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      closeSheet2();
      openStand();
      setTimeout(() => standShot(f), 50);
    }
  });
  document.addEventListener('click', e => {
    if (e.target.id === 'fabnew') {
      closeSheet2();
      openSheet(null, {year: view.y, month: view.m});
    }
  });
  $('#tellask').addEventListener('change', (e: any) => {
    S.tellAsk = e.target.checked;
    persist();
  });
  $('#gedan').addEventListener('change', (e: any) => {
    S.gedAn = e.target.checked;
    persist();
    renderList();
  });
  $('#pcov').addEventListener('change', (e: any) => {
    S.pcov = e.target.checked;
    persist();
    render();
  });
  $('#spd').addEventListener('input', (e: any) => {
    S.speed = Math.round(+e.target.value * 100) / 100;
    speedLog();
    $('#spdv').textContent = spT();
    persist();
    renderHero();
  });
  $('#dl').addEventListener('click', () => bkDownload());
  $('#cp').addEventListener('click', async () => {
    try {
      await PF.kopierenOderFehler(exportText(withCov()));
      toast(t('m.sichKopiert'));
    } catch (e) {
      showText();
      toast(t('m.textMarkiert'));
    }
  });
  $('#fi').addEventListener('change', async (e: any) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importText(await f.text());
  });
  $('#txload').addEventListener('click', () => {
    const el = $('#tx');
    if (el.classList.contains('hide') || !el.value.trim()) {
      el.value = '';
      el.classList.remove('hide');
      el.focus();
      toast(t('m.sichEinfuegen'));
      return;
    }
    importText(el.value);
  });
  const OWN: Record<string, string> = {plan: 'plan', wish: 'merkliste', gift: 'wuensche', all: 'alles'};
  $('#outw').addEventListener('click', (e: any) => {
    const x = e.target.closest('[data-ow]');
    if (!x) return;
    for (const c of document.querySelectorAll('#outw [data-ow]')) c.setAttribute('aria-pressed', String(c === x));
    outUI();
  });
  $('#outd').addEventListener('toggle', outUI);
  $('#outl').addEventListener('click', () =>
    outSave(`buchzeit-${OWN[outSel().w]}-liste-${today()}.html`, outList(outSel()))
  );
  $('#outc').addEventListener('click', () =>
    outSave(`buchzeit-${OWN[outSel().w]}-tabelle-${today()}.csv`, outCsv(outSel()))
  );
  $('#spoexp').addEventListener('change', (e: Event) => {
    const el = e.target as HTMLInputElement,
      F = [...(el.files || [])];
    el.value = '';
    if (F.length) spotifyImport(F);
  });
  $('#inc').addEventListener('change', async (e: any) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importCsv(await f.text());
  });
  list.addEventListener('keydown', (e: any) => {
    const g = e.target.closest('[data-grip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.closest('.row').dataset.id,
      b = find(id);
    if (!b) return;
    moveStep(b, e.key === 'ArrowUp' ? -1 : 1);
    requestAnimationFrame(() => {
      const n = document.querySelector(`.row[data-id="${CSS.escape(id)}"] [data-grip]`);
      if (n) n.focus();
    });
  });
  (() => {
    const ovs = [...document.querySelectorAll('.ov')],
      /* alles außer den Fenstern und der Meldungszeile (Probemodus-Leiste, Hinweisbanner …) */
      bg = () =>
        [...document.body.children].filter(
          el =>
            !el.classList.contains('ov') &&
            !['toast', 'tourb', 'tourhl'].includes(el.id) /* .43: Tour im Fenster bleibt bedienbar */
        );
    const back = new Map();
    let lastOpen = new Set<Element>();
    const sync = () => {
      const open = ovs.filter(o => !o.classList.contains('hide'));
      for (const o of open) if (!lastOpen.has(o)) back.set(o, document.activeElement);
      const any = open.length > 0;
      for (const el of bg()) el.inert = any;
      for (const o of lastOpen)
        if (!open.includes(o)) {
          const el = back.get(o);
          back.delete(o);
          if (el && el.isConnected && !el.closest('.ov.hide')) {
            try {
              el.focus({preventScroll: true});
            } catch (x) {}
          }
        }
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      for (const o of ovs) o.inert = !!top && o !== top && !o.classList.contains('hide');
      if (top && !top.contains(document.activeElement)) {
        const f = top.querySelector('.sh');
        if (f) {
          f.tabIndex = -1;
          try {
            f.focus({preventScroll: true});
          } catch (x) {}
        }
      }
      /* Fenster nach seiner Überschrift benennen (statt „Vorschau“/„Buch“) */
      for (const o of open) {
        const sh = o.querySelector('.sh'),
          h = sh && sh.querySelector('h2, h3');
        if (!h || !h.textContent.trim()) continue;
        if (!h.id) h.id = (sh.id || o.id) + '_t';
        sh.setAttribute('aria-labelledby', h.id);
        sh.removeAttribute('aria-label');
      }
      lastOpen = new Set(open);
    };
    /* Tab am Ende des Fensters springt wieder an den Anfang (und umgekehrt) */
    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const open = ovs.filter(o => !o.classList.contains('hide'));
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      if (!top) return;
      const F = [
        ...top.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')
      ].filter(x => !x.disabled && x.getClientRects().length && !x.closest('[inert]'));
      if (!F.length) return;
      const i = F.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        F[F.length - 1].focus();
      } else if (!e.shiftKey && (i === F.length - 1 || i < 0)) {
        e.preventDefault();
        F[0].focus();
      }
    });
    const mo = new MutationObserver(sync);
    ovs.forEach(o => {
      mo.observe(o, {attributes: true, attributeFilter: ['class']});
      const sh = o.querySelector('.sh');
      if (sh) mo.observe(sh, {childList: true});
    });
  })();
  (() => {
    let pushed = false,
      skip = false;
    const ovs = () => [...document.querySelectorAll('.ov')].filter(o => !o.classList.contains('hide'));
    const closeTop = () => {
      const o = ovs();
      if (!o.length) return;
      const t = o.includes($('#cf')) ? $('#cf') : o[o.length - 1];
      if (t.id === 'cf') $('#cfno').click();
      else if (t.id === 'ov') closeSheet();
      else {
        const x = t.querySelector('[data-close]');
        if (x) x.click();
        else closeSheet2();
      }
    };
    const sync = () => {
      const open = ovs().length > 0;
      if (open && !pushed) {
        try {
          history.pushState({bzSheet: 1}, '');
          pushed = true;
        } catch (e) {}
      } else if (!open && pushed) {
        pushed = false;
        skip = true;
        try {
          history.back();
        } catch (e) {
          skip = false;
        }
      }
    };
    window.addEventListener('popstate', () => {
      if (skip) {
        skip = false;
        return;
      }
      if (!pushed) return;
      pushed = false;
      closeTop();
      setTimeout(sync, 350);
    });
    /* Escape schließt das oberste Fenster */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && ovs().length) {
        e.preventDefault();
        closeTop();
      }
    });
    const mo = new MutationObserver(() => setTimeout(sync, 0));
    document.querySelectorAll('.ov').forEach(o => mo.observe(o, {attributes: true, attributeFilter: ['class']}));
  })();
}
