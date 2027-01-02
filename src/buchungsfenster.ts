/* BuchZeit – buchungsfenster (Etappe 61): „Weitere Ausgaben“ eintragen, ansehen, löschen. Gerechnet wird in
   ausgaben.ts, geprüft und zusammengeführt in buchungen.ts. */
import {render} from './anschluss.js';
import {t} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {$, S, curK, esc, fdate, persist, today} from './grundlagen.js';
import {Fenster, toast} from './fenster.js';
import {euro, preisAus, preisFeld} from './ausgaben.js';
import {change} from './speichern.js';
import {colOwned} from './sammelband.js';
import type {Book} from './modell.js';
import {BUCHUNGS_ARTEN, buchungAus, buchungenZusammen} from './buchungen.js';
import type {Buchung, BuchungsArt} from './buchungen.js';

const artName = (a: BuchungsArt) => t(('bu.art_' + a) as Schluessel);
const buchVon = (x: Buchung) => (x.buch ? S.books.find(b => b.id === x.buch) : undefined);
function zeile(x: Buchung) {
  const b = buchVon(x),
    name = `${artName(x.art)}${x.n ? ` × ${x.n}` : ''}`,
    mehr = [fdate(x.d), b ? b.title : '', x.text || '', b && b.preis > 0 ? t('bu.beimBuch') : ''].filter(Boolean);
  return `<li><span><b>${esc(name)}${x.c ? ' · ' + euro(x.c) : ''}</b><small class="meta">${esc(mehr.join(' · '))}</small></span><button type="button" class="btn sm" data-buweg="${esc(x.id)}" aria-label="${esc(t('bu.loeschen', {x: name}))}">🗑</button></li>`;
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
/** Zeile im Buch-Fenster: „🛒 gekauft am 2.1.2027 · 7,95 €“, leer ohne Kauf */
export function kaufZeile(id: string) {
  const x = S.buchungen.find(y => !y.weg && y.buch === id);
  return x
    ? [`🛒 ${t('kf.gekauftAm', {d: fdate(x.d)})}`, x.c ? euro(x.c) : t('kf.mitGuthaben'), x.text || '']
        .filter(Boolean)
        .join(' · ')
    : '';
}
/** „Gekauft“ (Etappe 63): Weg, Preis, Datum, Händler; das Buch ist danach vorhanden. Der Betrag steht als Ausgabe mit
 * Kaufdatum da, ein bisher im Buch eingetragener Preis wandert dorthin – so zählt er nur einmal. */
export function kaufFenster(b: Book) {
  const L = b.medium === 'lese',
    f = new Fenster('kauf63');
  let art: BuchungsArt = !L && b.src === 'aud' ? (S.cred.n > 0 ? 'eingeloest' : 'audible') : 'extern';
  const wege: BuchungsArt[] = L ? ['extern'] : ['eingeloest', 'audible', 'extern'];
  const felder = () =>
    (art === 'eingeloest'
      ? `<label class="chk"><input type="checkbox" id="kf_ab"${S.cred.n > 0 ? ' checked' : ''}> ${t('kf.abziehen', {n: S.cred.n})}</label><p class="meta">${t('kf.guthInfo')}</p>`
      : `<label class="f" for="kf_c">${t('bu.betrag')}</label><input type="text" id="kf_c" class="sel" inputmode="decimal" autocomplete="off" placeholder="7,95" value="${preisFeld(b.preis || 0)}">`) +
    (art === 'extern'
      ? `<label class="f" for="kf_t">${t('bu.text')}</label><input type="text" id="kf_t" class="sel" maxlength="80" autocomplete="off">`
      : '');
  f.oeffnen(`<h3>🛒 ${t('kf.titel', {t: esc(b.title)})}</h3>
  ${wege.length > 1 ? `<span class="lbl">${t('kf.wie')}</span><div class="chips wrap" id="kf_art">${wege.map(a => `<button type="button" class="chip" data-kfart="${a}" aria-pressed="${a === art}">${t(('kf.art_' + a) as Schluessel)}</button>`).join('')}</div>` : ''}
  <div id="kf_f">${felder()}</div>
  <label class="f" for="kf_d">${t('bu.datum')}</label><input type="date" id="kf_d" class="sel" value="${today()}" max="${today()}">
  <div class="acts"><button type="button" class="btn pri" id="kf_ok">${t('kf.ok')}</button><button type="button" class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  const wahl = $('#kf_art') as HTMLElement | null;
  if (wahl)
    wahl.onclick = e => {
      const k = (e.target as HTMLElement).closest('[data-kfart]') as HTMLElement | null;
      if (!k) return;
      art = k.dataset.kfart as BuchungsArt;
      for (const x of wahl.querySelectorAll('[data-kfart]')) x.setAttribute('aria-pressed', String(x === k));
      $('#kf_f').innerHTML = felder();
    };
  ($('#kf_ok') as HTMLElement).onclick = () => {
    const c = art === 'eingeloest' ? 0 : preisAus($('#kf_c').value),
      /* ohne Betrag gekauft (z. B. vergessen): vorhanden setzen, aber keine Ausgabe eintragen */
      x = buchungAus({
        id: 'bu' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        art,
        d: $('#kf_d').value,
        c,
        text: $('#kf_t')?.value,
        buch: b.id,
        kauf: true,
        t: Date.now()
      }),
      ab = art === 'eingeloest' && ($('#kf_ab') as HTMLInputElement).checked && S.cred.n > 0;
    f.schliessen();
    change(
      () => {
        b.owned = true;
        b.gift = false;
        if (art === 'extern') b.src = L ? 'kauf' : 'oth';
        else b.src = 'aud';
        if (x) {
          b.preis = undefined;
          S.buchungen = buchungenZusammen(S.buchungen, [x]);
        }
        if (ab) S.cred = {...S.cred, n: S.cred.n - 1};
        colOwned(b);
      },
      `🛒 ${t('kf.fertig', {t: b.title})}`
    );
    persist();
  };
}
export function init() {
  document.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest?.('[data-buchungen]')) buchungsFenster();
    const k = (e.target as HTMLElement).closest?.('[data-wkauf]') as HTMLElement | null,
      b = k && S.books.find(x => x.id === k.dataset.wkauf);
    if (b) kaufFenster(b);
  });
}
