/* BuchZeit – entdecken (Etappe 22): Zufallsbuch, Erinnerung an alte Gedanken, Jahresziel.
   Nur Oberfläche: Auswahl und Rechnen stecken in den Fachklassen (Bibliothek.zufall, Bibliothek.erinnerung,
   Statistik.jahresziel); hier wird gezeichnet und auf Klicks reagiert. */
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import {locale, t, tn} from './sprache.js';
import {$, S, esc, fdate, find, persist, serKey, serNum, today} from './grundlagen.js';
import {StapelQuest} from './spiel.js';

/** Reihen-Regel fürs Zufallsbuch: nie ein Band, vor dem ein früherer noch offen ist */
const REIHE = {reihe: (b: Book) => serKey(b), band: (b: Book) => serNum(b)};
import {closeSheet2, openSheet2, toast} from './fenster.js';
import {covImg} from './cover.js';
import {Statistik} from './statistik.js';
import {Book} from './modell.js';

import {renderList} from './planansicht.js';
import {collageFenster} from './zitatkarte.js';

type Med = 'alle' | 'hoer' | 'lese';

/* ---------- Zufallsbuch ---------- */
const zf = {m: 'alle' as Med, id: ''};
/** beide Medien vorhanden? Dann gibt es die Auswahl Alle / Hören / Lesen */
const beideMedien = () => S.books.some(b => b.medium === 'lese') && S.books.some(b => b.medium !== 'lese');
export function zufallOeffnen() {
  zf.m = 'alle';
  zf.id = '';
  openSheet2(`<div id="zfw"></div>`);
  zufallWuerfeln();
}
export function zufallWuerfeln() {
  const b = S.zufall(zf.m, zf.id, Math.random(), REIHE);
  zf.id = b ? b.id : '';
  const n = S.zufallsKandidaten(zf.m, REIHE).length,
    chips = beideMedien()
      ? `<div class="chips">${(
          [
            ['alle', t('h.alle')],
            ['hoer', t('h.hoeren')],
            ['lese', t('h.lesen')]
          ] as [Med, string][]
        )
          .map(
            ([k, l]) => `<button type="button" class="chip" data-zfm="${k}" aria-pressed="${zf.m === k}">${l}</button>`
          )
          .join('')}</div>`
      : '';
  const el = $('#zfw');
  if (!el) return;
  el.innerHTML = `<h3>${t('zb.knopf')}</h3>${chips}
  ${
    b
      ? `<div class="zfk" aria-live="polite">${covImg(b.id, 'zfc')}<div><b>${esc(b.title)}</b>${b.author ? `<small class="meta">${esc(b.author)}</small>` : ''}<small class="meta">${esc(Book.prototype.laenge.call(b))}</small></div></div>
  <p class="meta">${t('zb.offen', {n})}</p>
  <div class="acts"><button type="button" class="btn pri" id="zfopen">${t('zb.ansehen')}</button>${n > 1 ? `<button type="button" class="btn" id="zfneu">🎲 ${t('zb.nochmal')}</button>` : ''}<button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>`
      : `<p class="meta">${t('zb.keins')}</p><div class="acts"><button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>`
  }`;
}

/* ---------- Erinnerung an alte Gedanken (oben im Plan) ---------- */
/** „vor 3 Monaten“ in der eingestellten Sprache @param von JJJJ-MM-TT @param heute JJJJ-MM-TT */
export function seitText(von: string, heute: string) {
  const tage = Math.round((Date.parse(heute) - Date.parse(von)) / 864e5),
    rtf = new Intl.RelativeTimeFormat(locale(), {numeric: 'always'}),
    mo = Math.round(tage / 30.44);
  return mo >= 12
    ? rtf.format(-Math.round(tage / 365.25), 'year')
    : mo >= 1
      ? rtf.format(-mo, 'month')
      : rtf.format(-tage, 'day');
}
export function erinnerungHTML() {
  const e = S.erinnerung(today());
  if (!e) return '';
  const b = e.b,
    tx = e.text;
  const r = seitText(b.done, today()),
    kopf = t('ge.zu', {r: r.charAt(0).toLocaleUpperCase(locale()) + r.slice(1), t: b.title});
  return `<div class="gedk" role="note"><div class="gedh"><b>${t('ge.kopf')}</b><button type="button" class="lnk" id="gedweg">${t('ge.weg')}</button></div>
  <button type="button" class="rb" data-gedopen="${esc(b.id)}"><small class="meta">${esc(kopf)}</small><q${e.zitat ? ' class="zit"' : ''}>${esc(tx.slice(0, 280))}${tx.length > 280 ? '…' : ''}</q></button></div>`;
}

/* ---------- Jahresziel / Challenge (Erfolge, Übersicht) ---------- */
export function jahreszielHTML() {
  const y = +today().slice(0, 4),
    n = S.ziel[y];
  if (!n)
    return `<div class="jz"><div class="lvlh"><span class="lvln">${t('jz.titel', {y})}</span></div><p class="meta">${t('jz.leer', {y})}</p><button type="button" class="btn sm" id="jzset">${t('jz.setzen')}</button></div>`;
  const z = new Statistik(S.books).jahresziel(y, n, today()),
    lage = z.geschafft
      ? t('jz.geschafft')
      : z.diff > 0
        ? t('jz.vor', {n: tn('allg.buch', z.diff, {n: z.diff})})
        : z.diff < 0
          ? t('jz.hinter', {n: tn('allg.buch', -z.diff, {n: -z.diff})})
          : t('jz.imPlan');
  return `<div class="jz lvl"><div class="lvlh"><span class="lvln">${t('jz.titel', {y})}</span><b>${tn('jz.stand', n, {a: z.ist, n})}</b></div>
    <div class="lvlt"><i style="width:${z.p * 100}%"></i></div>
    <p class="meta">${lage} · <button type="button" class="lnk" id="jzset">${t('jz.aendern')}</button></p></div>`;
}
/* ---------- Stapel-Quest (Erfolge, Übersicht) ---------- */
export function stapelHTML() {
  const h = today(),
    q = S.stq;
  if (!q) {
    const n = StapelQuest.stapel(S.books).length;
    if (n < 3) return '';
    return `<div class="jz stq"><div class="lvlh"><span class="lvln">📚 ${t('sq.titel')}</span></div><p class="meta">${tn('sq.leer', n, {n})}</p><div class="chips wrap">${[
      3, 5, 10
    ]
      .filter(k => k <= n)
      .map(k => `<button type="button" class="chip" data-stq="${k}">${tn('sq.ziel', k, {n: k})}</button>`)
      .join('')}</div></div>`;
  }
  const z = StapelQuest.stand(q, S.books, h);
  return `<div class="jz stq lvl"><div class="lvlh"><span class="lvln">📚 ${t('sq.titel')}</span><b>${t('sq.stand', {a: z.ist, n: z.n})}</b></div>
    <div class="lvlt"><i style="width:${z.p * 100}%"></i></div>
    <p class="meta">${z.geschafft ? t('jz.geschafft') : z.abgelaufen ? t('sq.vorbei') : t('sq.bis', {d: fdate(q.bis)})} · <button type="button" class="lnk" id="stqweg">${t(z.geschafft || z.abgelaufen ? 'sq.neu' : 'sq.aufgeben')}</button></p></div>`;
}
export function jahreszielFenster() {
  const y = +today().slice(0, 4),
    n = S.ziel[y];
  openSheet2(`<h3>${t('jz.titel', {y})}</h3>
  <label class="f" for="jzn">${t('jz.frage', {y})}</label><input type="number" id="jzn" min="1" max="500" inputmode="numeric" value="${n || 24}">
  <p class="meta">${t('jz.info')}</p>
  <div class="acts"><button type="button" class="btn pri" id="jzok">${t('jz.speichern')}</button>${n ? `<button type="button" class="btn" id="jzweg">${t('jz.entfernen')}</button>` : ''}<button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>`);
}
function jahreszielSpeichern(weg = false) {
  const y = String(today().slice(0, 4));
  if (weg) delete S.ziel[y];
  else {
    const n = Math.round(+(($('#jzn') as HTMLInputElement).value || 0));
    if (!(n >= 1 && n <= 500)) {
      toast(t('jz.ungueltig'));
      return;
    }
    S.ziel[y] = n;
  }
  persist();
  closeSheet2();
  render();
}

export function init() {
  document.addEventListener('click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement;
    if (!tg || !tg.closest) return;
    if (tg.closest('#zfknopf')) return zufallOeffnen();
    const zm = tg.closest('[data-zfm]') as HTMLElement | null;
    if (zm) {
      zf.m = zm.dataset.zfm as Med;
      zf.id = '';
      return zufallWuerfeln();
    }
    if (tg.closest('#zfneu')) return zufallWuerfeln();
    if (tg.closest('#zfopen')) {
      const id = zf.id;
      closeSheet2();
      if (find(id)) openSheet(id);
      return;
    }
    if (tg.closest('#gedweg')) {
      S.gedT = today();
      persist();
      renderList();
      return;
    }
    const go = tg.closest('[data-gedopen]') as HTMLElement | null;
    if (go) return openSheet(go.dataset.gedopen as string);
    const cl = tg.closest('[data-collage]') as HTMLElement | null;
    if (cl) return void collageFenster(cl.dataset.collage);
    const sq = tg.closest('[data-stq]') as HTMLElement | null;
    if (sq) {
      S.stq = StapelQuest.neu(S.books, +(sq.dataset.stq as string), today());
      persist();
      return render();
    }
    if (tg.closest('#stqweg')) {
      S.stq = null;
      persist();
      return render();
    }
    if (tg.closest('#jzset')) return jahreszielFenster();
    if (tg.closest('#jzok')) return jahreszielSpeichern();
    if (tg.closest('#jzweg')) return jahreszielSpeichern(true);
  });
}
