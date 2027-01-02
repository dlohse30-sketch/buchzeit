/* BuchZeit – coverfenster: Fenster „Cover suchen“ (Etappe 52) – Vorschau-Kacheln, ein Tipp übernimmt. Gesucht wird in
   freien Katalogen; nur wenn nichts passt, auf Tipp die KI nach anderen Auflagen; zuletzt ein Platzhalter ohne KI. */
import {render} from './anschluss.js';
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {$, esc} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';

import {KiFehler} from './kientwurf.js';
import {COVER_SERVICE} from './coverservice.js';
import type {CoverKandidat} from './coverservice.js';
import type {Book} from './modell.js';

let buch: Book | null = null,
  funde: CoverKandidat[] = [],
  lauf = 0;

/** eine Kachel @param k Fund @param i Platz @param hoer Hörbuch (Cover der Buchausgabe) */
export function kachelHTML(k: CoverKandidat, i: number, hoer: boolean) {
  const marken = [hoer ? t('cs.buchausgabe') : '', k.bild ? '' : t('cs.nurOnline')].filter(Boolean);
  return `<button type="button" class="cs-k" data-csk="${i}" aria-label="${esc([t('cs.nehmen'), k.titel, k.jahr, ...marken].filter(Boolean).join(', '))}"><img src="${esc(k.bild || k.url)}" alt="" referrerpolicy="no-referrer"><small>${esc([k.titel, k.jahr].filter(Boolean).join(' · '))}</small>${marken.map(m => `<i>${m}</i>`).join('')}</button>`;
}
function zeigen(meldung = '') {
  const el = $('#cs_res');
  if (!el || !buch) return;
  const hoer = buch.medium !== 'lese',
    online = funde.some(k => !k.bild);
  el.innerHTML = `${meldung}${funde.length ? `<div class="cs-g">${funde.map((k, i) => kachelHTML(k, i, hoer)).join('')}</div>${online ? `<p class="meta">${t('cs.nurOnlineInfo')}</p>` : ''}` : ''}`;
}
async function suchen(mitKi = false) {
  const b = buch,
    nr = ++lauf;
  if (!b) return;
  const el = $('#cs_res'),
    ki = $('#cs_ki') as HTMLButtonElement | null;
  if (el)
    el.innerHTML = `<p class="meta" id="cs_lauf"><span class="spin"></span> ${t(mitKi ? 'cs.kiSucht' : 'sc.suche')}</p>`;
  if (ki) ki.disabled = true;
  let meldung = '';
  try {
    const L = await (mitKi ? COVER_SERVICE.suchenMitKi(b) : COVER_SERVICE.suchen(b));
    if (nr !== lauf) return;
    funde = L;
    if (!L.length) meldung = `<p class="meta" id="cs_leer">${t(mitKi ? 'cs.kiNichts' : 'cs.nichts')}</p>`;
  } catch (e) {
    if (nr !== lauf) return;
    funde = [];
    meldung = `<div class="box" id="cs_fehler"><b>${t(KiFehler.text(KiFehler.aus(e).art) as Schluessel)}</b></div>`;
  }
  zeigen(meldung);
  const kiw = $('#cs_kiw');
  if (ki) ki.disabled = false;
  if (kiw) kiw.classList.toggle('hide', !(COVER_SERVICE.ki.bereit && !funde.length));
}
export function coverFenster(b: Book) {
  sheetOnly('');
  buch = b;
  funde = [];
  openSheet2(`<h3>${esc(t('cs.titel', {t: b.title}))}</h3><p class="meta">${t('cs.info')}</p>
  <div id="cs_res" aria-live="polite"></div>
  <div class="acts hide" id="cs_kiw"><button type="button" class="btn" id="cs_ki">${t('cs.ki')}</button></div>
  <div class="acts"><button type="button" class="btn" id="cs_ph">${t('cs.platzhalterNehmen')}</button><button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>
  <p class="meta">${t('cs.platzhalterInfo')}</p>`);
  return suchen();
}
async function fertig(text: string) {
  lauf++;
  buch = null;
  closeSheet2();
  render();
  toast(text);
}
export function init() {
  document.addEventListener('click', async e => {
    const x = e.target as HTMLElement;
    if (!buch || !x.closest || !x.closest('#sh2')) return;
    const k = x.closest('[data-csk]') as HTMLElement | null;
    if (k) {
      const f = funde[+(k.dataset.csk as string)];
      if (!f) return;
      await COVER_SERVICE.speicher.uebernehmen(buch, f);
      await fertig(t('cs.gespeichert', {t: buch ? buch.title : ''}));
    } else if (x.closest('#cs_ki')) suchen(true);
    else if (x.closest('#cs_ph')) {
      const b = buch;
      await COVER_SERVICE.speicher.platzhalter(b, COVER_SERVICE.zeichner.zeichnen(b));
      await fertig(t('cs.platzhalterDa', {t: b.title}));
    }
  });
}
