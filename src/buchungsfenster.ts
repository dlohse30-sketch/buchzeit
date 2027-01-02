/* BuchZeit – buchungsfenster (Etappe 61): „Weitere Ausgaben“ eintragen, ansehen, löschen. Gerechnet wird in
   ausgaben.ts, geprüft und zusammengeführt in buchungen.ts. */
import {render} from './anschluss.js';
import {t} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {$, S, curK, esc, fdate, persist, today} from './grundlagen.js';
import {Fenster, toast} from './fenster.js';
import {euro, preisAus} from './ausgaben.js';
import {BUCHUNGS_ARTEN, buchungAus, buchungenZusammen} from './buchungen.js';
import type {Buchung, BuchungsArt} from './buchungen.js';

const artName = (a: BuchungsArt) => t(('bu.art_' + a) as Schluessel);
const buchVon = (x: Buchung) => (x.buch ? S.books.find(b => b.id === x.buch) : undefined);
function zeile(x: Buchung) {
  const b = buchVon(x),
    name = `${artName(x.art)}${x.n ? ` × ${x.n}` : ''}`,
    mehr = [fdate(x.d), b ? b.title : '', x.text || '', b && b.preis > 0 ? t('bu.beimBuch') : ''].filter(Boolean);
  return `<li><span><b>${esc(name)} · ${euro(x.c)}</b><small class="meta">${esc(mehr.join(' · '))}</small></span><button type="button" class="btn sm" data-buweg="${esc(x.id)}" aria-label="${esc(t('bu.loeschen', {x: name}))}">🗑</button></li>`;
}
export function buchungsFenster() {
  const f = new Fenster('buch61');
  let art: BuchungsArt = 'guthaben';
  const liste = () => {
    const L = S.buchungen.filter(x => !x.weg);
    return L.length ? `<ul class="bul">${L.map(zeile).join('')}</ul>` : `<p class="meta">${t('bu.leer')}</p>`;
  };
  const felder = () =>
    art === 'guthaben'
      ? `<label class="f" for="bu_n">${t('bu.anzahl')}</label><input type="number" id="bu_n" class="sel" min="1" max="99" inputmode="numeric" value="3"><label class="chk"><input type="checkbox" id="bu_dazu" checked> ${t('bu.dazu')}</label>`
      : `<label class="f" for="bu_b">${t('bu.buch')}</label><select id="bu_b" class="sel"><option value="">${t('bu.keinBuch')}</option>${S.books
          .filter(b => !b.reOf && (art === 'extern' || b.medium !== 'lese'))
          .sort((a, b) => a.title.localeCompare(b.title))
          .map(b => `<option value="${esc(b.id)}">${esc(b.title)}</option>`)
          .join('')}</select>`;
  const neu = (x: Buchung) => {
    S.buchungen = buchungenZusammen(S.buchungen, [x]);
    persist();
    render();
    $('#buliste').innerHTML = liste();
  };
  f.oeffnen(`<h3>${t('bu.titel')}</h3><p class="meta">${t('bu.info')}</p>
  <span class="lbl">${t('bu.art')}</span><div class="chips wrap" id="bu_art">${BUCHUNGS_ARTEN.map(a => `<button type="button" class="chip" data-buart="${a}" aria-pressed="${a === art}">${artName(a)}</button>`).join('')}</div>
  <div class="g2"><div><label class="f" for="bu_c">${t('bu.betrag')}</label><input type="text" id="bu_c" class="sel" inputmode="decimal" placeholder="24,95" autocomplete="off"></div>
  <div><label class="f" for="bu_d">${t('bu.datum')}</label><input type="date" id="bu_d" class="sel" value="${today()}"></div></div>
  <div id="bu_f">${felder()}</div>
  <label class="f" for="bu_t">${t('bu.text')}</label><input type="text" id="bu_t" class="sel" maxlength="80" autocomplete="off">
  <div class="acts"><button type="button" class="btn pri" id="bu_ok">${t('bu.speichern')}</button><button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>
  <div id="buliste">${liste()}</div>`);
  ($('#bu_art') as HTMLElement).onclick = e => {
    const b = (e.target as HTMLElement).closest('[data-buart]') as HTMLElement | null;
    if (!b) return;
    art = b.dataset.buart as BuchungsArt;
    for (const x of document.querySelectorAll('[data-buart]')) x.setAttribute('aria-pressed', String(x === b));
    $('#bu_f').innerHTML = felder();
  };
  ($('#bu_ok') as HTMLElement).onclick = () => {
    const x = buchungAus({
      id: 'bu' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      art,
      d: $('#bu_d').value,
      c: preisAus($('#bu_c').value),
      n: $('#bu_n')?.value,
      text: $('#bu_t').value,
      buch: $('#bu_b')?.value,
      t: Date.now()
    });
    if (!x || (art === 'guthaben' && !x.n)) {
      toast(t('bu.fehlt'));
      $('#bu_c').focus();
      return;
    }
    if (x.n && ($('#bu_dazu') as HTMLInputElement | null)?.checked)
      S.cred = {...S.cred, n: Math.min(99, S.cred.n + x.n), k: S.cred.k >= 0 ? S.cred.k : curK()};
    neu(x);
    $('#bu_c').value = '';
    $('#bu_t').value = '';
    toast(t('bu.ok'));
  };
  ($('#buliste') as HTMLElement).onclick = e => {
    const b = (e.target as HTMLElement).closest('[data-buweg]') as HTMLElement | null,
      x = b && S.buchungen.find(y => y.id === b.dataset.buweg);
    if (!x) return;
    neu({...x, t: Math.max(Date.now(), x.t + 1), weg: true});
    toast(t('bu.weg'));
  };
}
export function init() {
  document.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest?.('[data-buchungen]')) buchungsFenster();
  });
}
