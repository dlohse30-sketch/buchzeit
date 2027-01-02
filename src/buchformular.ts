/* BuchZeit – buchformular: das Formular im Fenster „Buch“: zeichnen, Werte anzeigen, Stand und Länge abgleichen (Etappe 54) */
import {kaufZeile} from './buchungsfenster.js';
import {GERAET} from './ablage.js';
import {preisFeld} from './ausgaben.js';
import {genreList} from './auswertung.js';
import {BUCH} from './buchentwurf.js';
import {ausgabeHTML, eindrFreiChips, eindrFreiFeld, tagsHTML, zitateHTML} from './buchextras.js';
import {covOf, covSrc} from './cover.js';
import {
  $,
  MN,
  S,
  ST,
  esc,
  fdate,
  find,
  fmt,
  genreName,
  isWish,
  serKey,
  serNum,
  simple,
  srcListe,
  today
} from './grundlagen.js';
import type {Schluessel} from './lang/de.js';
import {Book, EINDRUECKE, WY, leitfrage} from './modell.js';
import {colKnown} from './sammelband.js';
import {locale, t, zahl} from './sprache.js';
import {buchTierZeile} from './tiers.js';
import type {Buchartig} from './typen.js';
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
/** eine aufklappbare Gruppe im Buch-Fenster: Schlüssel, Überschrift, Kurzfassung (zugeklappt zu sehen), Inhalt */
type Gruppe = {k: string; titel: string; kurz: string; html: string};
/** Gruppen, die auf diesem Gerät zuletzt offen waren */
const GRUPPEN_KEY = 'buchzeit.fg';
const offeneGruppen = () => {
  try {
    return (GERAET.text(GRUPPEN_KEY) || '').split(',').filter(Boolean);
  } catch (e) {
    return [];
  }
};
/** auf- oder zugeklappt merken */
export function gruppeMerken(k: string, offen: boolean) {
  const L = new Set(offeneGruppen());
  if (offen) L.add(k);
  else L.delete(k);
  try {
    GERAET.textSetzen(GRUPPEN_KEY, [...L].join(','));
  } catch (e) {}
}
const kurz = (L: (string | undefined | false)[]) => esc(L.filter(Boolean).join(' · '));
function gruppen(d: Book): Gruppe[] {
  const L = d.medium === 'lese',
    quelle = srcListe(d).find(([k]) => k === d.src);
  return [
    {
      k: 'angaben',
      titel: t('fg.angaben'),
      kurz: kurz([d.series, d.genre && genreName(d.genre), d.lang === 'en' && 'EN']),
      html: `<label class="f" for="f_s">${t('f.reihe')}</label><input type="text" id="f_s" value="${esc(d.series)}" placeholder="${t('f.reihePh')}" autocomplete="off">
  <label class="f" for="f_g">${t('f.genre')}</label><input type="text" id="f_g" list="f_gl" value="${esc(genreName(d.genre))}" autocomplete="off"><datalist id="f_gl">${genreList()
    .map(g => `<option value="${esc(g)}">`)
    .join('')}</datalist>
  <div><label class="f" for="f_rel">${t('f.rel')}</label><input type="date" id="f_rel" value="${esc(d.rel || '')}"></div>
  <label class="chk"><input type="checkbox" id="f_en"${d.lang === 'en' ? ' checked' : ''}> ${t('f.englisch')}</label>
  <div id="f_ausw">${ausgabeHTML(d)}</div>`
    },
    {
      k: 'quelle',
      titel: t('fg.quelle'),
      kurz: kurz([
        quelle && quelle[1],
        preisFeld(d.preis || 0) && preisFeld(d.preis || 0) + ' €',
        (d.gift || d.giftFrom) && '🎁'
      ]),
      html: `<span class="lbl">${t('f.quelle')}</span><div class="seg" id="f_src">${srcListe(d)
        .map(
          ([k, l]) => `<button type="button" class="chip" data-src="${k}" aria-pressed="${k === d.src}">${l}</button>`
        )
        .join('')}</div>
  ${L ? `<div id="f_rw"${d.src === 'bib' || d.src === 'leih' ? '' : ' class="hide"'}><label class="f" for="f_rk">${t('f.rueck')}</label><input type="date" id="f_rk" value="${esc(d.rueck || '')}"><button type="button" class="lnk" id="f_ics">${t('f.ics')}</button><p class="meta">${t('f.rueckInfo')}</p></div>` : ''}
  <div id="f_spw"${d.src === 'spo' ? '' : ' class="hide"'}><span class="lbl">${t('f.spoAls')}</span><div class="seg" id="f_spt">${SPT.map(([k, l]) => `<button type="button" class="chip" data-spt="${k}" aria-pressed="${k === sptOf(d)}">${t(l as Schluessel)}</button>`).join('')}</div><p class="meta">${t('f.spoInfo')}</p></div>
  <label class="chk${d.src === 'spo' || L ? ' hide' : ''}" id="f_ow"><input type="checkbox" id="f_o"${d.owned ? ' checked' : ''}> ${t('f.gekauft')}</label>
  <label class="chk${d.owned ? ' hide' : ''}" id="f_gw"><input type="checkbox" id="f_gift"${d.gift ? ' checked' : ''}> 🎁 ${t('f.wunsch')}</label>
  ${d.giftFrom || d.giftAt ? `<p class="meta">🎁 ${t('f.geschenk')}${d.giftFrom ? ' ' + t('f.von', {x: esc(d.giftFrom)}) : ''}${d.giftAt ? ', ' + fdate(d.giftAt) : ''}${d.id && find(d.id) ? ` · <button type="button" class="lnk" data-a="gifted">${t('f.aendern')}</button> · ${d.thankAt ? `💝 ${t('f.bedanktAm', {d: fdate(d.thankAt)})} <button type="button" class="lnk" data-a="thank">${t('f.zurueck')}</button>` : '<button type="button" class="lnk" data-a="thank">' + t('f.alsBedankt') + '</button>'}${d.status === 'done' ? ` · ${d.toldAt ? `💬 ${t('f.erzaehltAm', {d: fdate(d.toldAt)})} <button type="button" class="lnk" data-a="tell">${t('f.zurueck')}</button>` : `<button type="button" class="lnk" data-a="tellw">💬 ${t('f.erzaehlen')}</button> · <button type="button" class="lnk" data-a="tell">${t('f.alsErzaehlt')}</button>`}` : ''}` : ''}</p>` : ''}
  ${d.id && kaufZeile(d.id) ? `<p class="meta">${esc(kaufZeile(d.id))}</p>` : ''}
  <div><label class="f" for="f_pr">${t('f.preis')}</label><input type="text" id="f_pr" inputmode="decimal" autocomplete="off" placeholder="${t('f.preisPh')}" value="${preisFeld(d.preis || 0)}"></div>`
    },
    {
      k: 'meinung',
      titel: t('fg.meinung'),
      kurz: kurz([
        ...(d.eindr || []).slice(0, 2).map(k => (EINDRUECKE.includes(k) ? t(('ei.' + k) as Schluessel) : k)),
        d.thought && '💭',
        d.zitate && d.zitate.length > 0 && '❝ ' + d.zitate.length
      ]),
      html: `<span class="lbl">${t('f.eindruecke')}</span><div class="chips" id="f_ei">${EINDRUECKE.map(k => `<button type="button" class="chip" data-ei="${k}" aria-pressed="false">${t(('ei.' + k) as Schluessel)}</button>`).join('')}<span id="f_eif">${eindrFreiChips(d)}</span></div><div id="f_eiw">${eindrFreiFeld(d)}</div>
  <label class="f" for="f_th">${t('f.gedanken')}</label><p class="meta lf">💭 ${t(leitfrage(d.id || d.title || ''))}</p><textarea id="f_th" placeholder="${t('f.gedankenPh')}">${esc(d.thought)}</textarea>
  <div id="f_ztw">${zitateHTML(d)}</div>`
    },
    {
      k: 'ordnen',
      titel: t('fg.ordnen'),
      kurz: kurz([...(d.tags || []).slice(0, 2), d.pinned && '📌', d.note && '📝']),
      html: `<div id="f_tagw">${tagsHTML(d)}</div>
  <label class="f" for="f_x">${t('f.notiz')}</label><textarea id="f_x">${esc(d.note)}</textarea>
  <label class="chk"><input type="checkbox" id="f_pin"${d.pinned ? ' checked' : ''}> ${t('f.fest')}</label>`
    }
  ];
}
/* Bearbeiten-Fenster zeichnen (auch nach dem Umschalten Hören/Lesen). Etappe 54: oben, was man fast immer braucht,
   darunter vier Gruppen zum Aufklappen; im Einfach-Modus steht alles Weitere gesammelt unter „Mehr“ */
export function sheetZeichnen(b: Book | null) {
  const d = BUCH.entwurf,
    L = d.medium === 'lese',
    einfach = simple() && !S.hat('details'),
    qn = Math.ceil(d.month / 3),
    sprecher = `<div><label class="f" for="f_n">${t(L ? 'f.uebers' : 'f.sprecher')}</label><input type="text" id="f_n" value="${esc(L ? d.uebers || '' : d.narrator)}" autocomplete="off"></div>`,
    fortschritt = `<span class="lbl">${t('f.fortschritt')}</span>
  ${
    L
      ? `<div class="g2"><div><span class="meta">${t(d.pct ? 'f.gelProz' : 'f.gelSeite')}</span><div class="hm"><input type="number" id="f_sp" min="0" inputmode="numeric" aria-label="${t(d.pct ? 'f.gelProzAl' : 'f.gelSeite')}"></div></div><div><span class="meta">${t('f.nochSeiten')}</span><div class="hm"><input type="number" id="f_rp" min="0" inputmode="numeric" aria-label="${t('f.nochSeitenAl')}"></div></div></div>`
      : `<div class="g2"><div><span class="meta">${t('f.gehoertHM')}</span><div class="hm"><input type="number" id="f_hh" min="0" inputmode="numeric" aria-label="${t('f.gStd')}"> : <input type="number" id="f_hm" min="0" max="59" inputmode="numeric" aria-label="${t('f.gMin')}"></div></div><div><span class="meta">${t('f.rest')}</span><div class="hm"><input type="number" id="f_rh" min="0" inputmode="numeric" aria-label="${t('f.rStd')}"> : <input type="number" id="f_rm" min="0" max="59" inputmode="numeric" aria-label="${t('f.rMin')}"></div></div></div>`
  }
  <input type="range" id="f_p" min="0" max="100" step="1" aria-label="${t('f.fortProz')}"><span class="meta" id="f_pt" aria-live="polite"></span>
  <label class="f" for="f_d">${t(L ? 'f.fertigL' : 'f.fertigH')}</label><input type="date" id="f_d" value="${esc(d.done)}">`,
    G = gruppen(d),
    auf = offeneGruppen(),
    gefuellt = !!(
      d.narrator ||
      d.series ||
      d.note ||
      d.thought ||
      d.giftFrom ||
      d.stand ||
      d.lang ||
      d.pinned ||
      (d.eindr && d.eindr.length)
    ),
    mehr = einfach
      ? `<details class="fmore"${gefuellt ? ' open' : ''}><summary>${t('f.mehr')}</summary>${sprecher}${fortschritt}${G.map(g => `<h4 class="fgh">${g.titel}</h4>${g.html}`).join('')}</details>`
      : G.map(
          g =>
            `<details class="fmore fgr" data-fg="${g.k}"${auf.includes(g.k) ? ' open' : ''}><summary><span class="fgt">${g.titel}</span><span class="fgk">${g.kurz}</span></summary>${g.html}</details>`
        ).join('');
  const kauf =
    b && !b.owned && !b.reOf && b.src !== 'kauf'
      ? `<button class="btn" data-a="kauf">🛒 ${t('kf.knopf')}</button>`
      : '';
  $('#shc').innerHTML =
    `<div class="shxw"><button type="button" class="shx" id="f_close" aria-label="${t('allg.schliessen')}">✕</button></div><h3>${t(b ? 'f.bearbeiten' : BUCH.einfuegen ? (BUCH.einfuegen.after ? 'f.neuDanach' : 'f.neuDavor') : 'f.neu')}</h3>
  <div class="fcov">${d.id && covSrc(d.id) ? `<img src="${covSrc(d.id)}" alt="Cover" class="cv cvl" data-covimg="f">` : `<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">${L ? '📖' : '🎧'}</span>`}<span class="fcb"><span class="btn filebtn sm">${t('f.covShot')}<input type="file" id="f_covf" accept="image/*" aria-label="${t('f.covWahl')}"></span>${d.id && covOf(d.id) ? '<button type="button" class="btn sm" id="f_covdel">' + t('f.covDel') + '</button>' : ''}<button type="button" class="lnk hide" data-covadj="f" id="f_covadj">${t('f.covAdj')}</button></span></div><span class="covs hide" data-covsl="f"></span>
  <div class="seg" id="f_med" role="group" aria-label="${t('f.medium')}"><button type="button" class="chip" data-med="hoer" aria-pressed="${!L}">${t('h.hoeren')}</button><button type="button" class="chip" data-med="lese" aria-pressed="${L}">${t('h.lesen')}</button></div>
  ${reihenMerkerHTML(d)}
  <label class="f" for="f_t">${t('f.titel')}</label><input type="text" id="f_t" value="${esc(d.title)}" autocomplete="off">${b ? '' : '<div id="f_aehn" aria-live="polite"></div>'}
  <div class="g2"><div><label class="f" for="f_a">${t('f.autor')}</label><input type="text" id="f_a" value="${esc(d.author)}" autocomplete="off"></div>${einfach ? '' : sprecher}</div>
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
  ${einfach ? '' : fortschritt}
  <span class="lbl">${t('f.bewertung')}</span><div class="stars" id="f_r">${[1, 2, 3, 4, 5].map(i => `<button type="button" aria-label="${t('f.sterne', {i})}">★</button>`).join('')}<span class="sr" id="f_rv" aria-live="polite"></span></div><p class="meta stinfo">${t('f.sterneInfo')}</p>${d.id ? buchTierZeile(d.id) : ''}
  ${mehr}
  <div class="acts"><button class="btn pri" id="f_save">${t('allg.speichern')}</button><button class="btn" id="f_cancel">${t('allg.abbrechen')}</button></div>
  ${
    b
      ? isWish(b)
        ? `<div class="acts sep">${kauf}${b.gift ? '<button class="btn" data-a="gifted">🎁 ' + t('f.geschenkt') + '</button>' : ''}<button class="btn pri" data-a="plan">${t('f.einplanen')}</button><button class="btn del" data-a="del">${t('allg.loeschen')}</button></div>`
        : `<div class="acts sep">${kauf}${b.gift ? '<button class="btn pri" data-a="gifted">🎁 ' + t('f.geschenkt') + '</button>' : ''}${b.status === 'open' && !b.stand ? '<button class="btn" data-a="wish">🔖 ' + t('f.aufMerk') + '</button>' : ''}<button class="btn" data-a="before">${t('f.plusDavor')}</button><button class="btn" data-a="after">${t('f.plusDanach')}</button><button class="btn" data-a="up">${t('f.hoch')}</button><button class="btn" data-a="down">${t('f.runter')}</button><button class="btn del" data-a="del">${t('allg.loeschen')}</button></div>${b.status === 'done' ? `<div class="acts"><button class="btn pri" data-a="again">${t(L ? 'f.nochmalL' : 'f.nochmalH')}</button></div>` : ''}
  ${L ? '' : b.cid ? `<div class="box colinfo">${t('f.ausSammel', {i: b.ci, n: b.cn, t: esc(b.ct)})}<p class="meta">${t('f.sammelInfo')}</p><div class="acts"><button class="btn" data-a="join">${t('f.join')}</button></div></div>` : b.reOf ? '' : `<div class="acts"><button class="btn" data-a="split">${t(colKnown(b.title) ? 'f.aufteilen' : 'f.aufteilen2')}</button></div>`}`
      : ''
  }`;
  fillMonths(qn, d.month);
  wishUI();
  syncProg();
}
