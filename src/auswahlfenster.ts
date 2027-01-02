/* BuchZeit – auswahlfenster: Fenster für die Mehrfachauswahl von Büchern (Etappe 52) – für Tier-Listen („Auswahl
   übernehmen“) und „Meine Listen“ (Bücher hinzufügen). Filter, Leiste und Auswahl kommen aus erstelleAuswahlKontext. */
import {t, tn} from './sprache.js';
import {$, esc} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly} from './fenster.js';
import {covImg} from './cover.js';
import type {Book} from './modell.js';
import type {FilterFeld} from './buchfilter.js';
import {erstelleAuswahlKontext} from './filterkontext.js';

export type BuchAuswahlWahl = {
  titel: string;
  info: string;
  buecher: readonly Book[];
  felder: readonly FilterFeld[];
  mitStatus?: boolean;
  vor?: Iterable<string>;
  fertig: (ids: string[]) => void;
};
let offen: {k: ReturnType<typeof erstelleAuswahlKontext>; w: BuchAuswahlWahl} | null = null;
const sichtbar = () => (offen ? offen.k.filter.anwenden(offen.w.buecher) : []);
function liste() {
  const el = $('#aw_l');
  if (!el || !offen) return;
  const L = sichtbar(),
    a = offen.k.auswahl;
  el.innerHTML = L.length
    ? L.map(
        b =>
          `<label class="aw-z">${`<input type="checkbox" data-awid="${esc(b.id)}"${a.hat(b.id) ? ' checked' : ''}>`}${covImg(b.id, 'cvs')}<span><b>${esc(b.title)}</b>${b.author ? `<small>${esc(b.author)}</small>` : ''}</span></label>`
      ).join('')
    : `<p class="meta">${t('w.keine')}</p>`;
  stand();
}
function stand() {
  if (!offen) return;
  const a = offen.k.auswahl,
    S = sichtbar().map(b => b.id);
  $('#aw_n').textContent = tn('aw.gewaehlt', a.anzahl, {n: a.anzahl});
  const al = $('#aw_alle') as HTMLButtonElement;
  al.textContent = t(a.alleGewaehlt(S) ? 'aw.keine' : 'aw.alle', {n: S.length});
  al.disabled = !S.length;
}
export function buchAuswahl(w: BuchAuswahlWahl) {
  sheetOnly('');
  const k = erstelleAuswahlKontext({
    id: 'aw',
    felder: w.felder,
    mitStatus: w.mitStatus,
    buecher: () => w.buecher,
    beiAenderung: liste,
    vor: w.vor
  });
  offen = {k, w};
  openSheet2(`<h3>${esc(w.titel)}</h3><p class="meta">${w.info}</p>${k.leiste.html()}
  <p class="meta aw-s"><span id="aw_n" aria-live="polite"></span> · <button type="button" class="lnk" id="aw_alle"></button></p>
  <div class="aw-l" id="aw_l"></div>
  <div class="acts aw-f"><button type="button" class="btn pri" id="aw_ok">${t('aw.uebernehmen')}</button><button type="button" class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  liste();
}
export function init() {
  document.addEventListener('change', e => {
    const x = e.target as HTMLInputElement;
    if (!offen || !x.dataset || !x.dataset.awid) return;
    offen.k.auswahl.umschalten(x.dataset.awid, x.checked);
    stand();
  });
  document.addEventListener('click', e => {
    const x = e.target as HTMLElement;
    if (!offen) return;
    if (x.id === 'aw_alle') {
      offen.k.auswahl.alle(sichtbar().map(b => b.id));
      liste();
    } else if (x.id === 'aw_ok') {
      const {k, w} = offen;
      offen = null;
      closeSheet2();
      w.fertig(k.auswahl.ids);
    }
  });
}
