/* BuchZeit – lesetagebuch: Schnelltaste „Heute gelesen“ (Etappe 14a).
   Für laufende (oder begonnene) Bücher zum Lesen: „bis Seite …“, „+ … Seiten“ oder beim E-Book „bis … %“.
   Die gelesenen Seiten landen über change() im Lesetagebuch (S.leseLog, speichern.ts). */
import {t, tn} from './sprache.js';
import {Book} from './modell.js';
import {$, S, esc, find, isOpen, today} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {anhalten, anzeigen, sitzungEintragen, starten, timerHTML} from './lesetimer.js';
import {umschalterHTML} from './stand.js';
import {openStand, standCands} from './hoerstand.js';
import {zuletztAktualisiert} from './fortschrittsfelder.js';

/* nach „Timer anhalten“: Minuten, bis die Seite eingetragen ist */
let stopp: {id: string; m: number} | null = null;

/** Bücher zum Lesen, die gerade gelesen werden können (läuft, pausiert oder offen im Plan) – Laufende zuerst */
export function leseBuecher(): Book[] {
  return S.books
    .filter(b => b.medium === 'lese' && isOpen(b) && !b.reOf)
    .sort((a, b) => (a.status === 'run' ? 0 : 1) - (b.status === 'run' ? 0 : 1) || b.stand - a.stand);
}
/** neuer Stand aus einer Eingabe: bis Seite, plus Seiten oder bis Prozent */
export function neuerStand(b: {umfang: number; stand: number}, art: 'bis' | 'plus' | 'pct', wert: number): number {
  const w = Math.max(0, Math.round(+wert || 0));
  const n = art === 'plus' ? b.stand + w : art === 'pct' ? Math.round((b.umfang * Math.min(100, w)) / 100) : w;
  return b.umfang ? Math.min(n, b.umfang) : n;
}
/** eintragen: Stand setzen, Status anpassen; die Seiten zählt change() ins Lesetagebuch */
export function leseEintragen(id: string, art: 'bis' | 'plus' | 'pct', wert: number, dazu?: () => void) {
  const b = find(id);
  if (!b) return false;
  const n = neuerStand(b, art, wert),
    d = n - b.stand;
  if (!d) return false;
  change(
    () => {
      const td = today();
      if (dazu) dazu();
      b.stand = n;
      b.upd = td;
      b.zuletztAktualisiert = Date.now();
      if (b.umfang && n >= b.umfang) Book.prototype.fertigAm.call(b, td);
      else if (n > 0 && (b.status === 'open' || b.status === 'pause')) b.status = 'run';
    },
    () =>
      b.status === 'done'
        ? `📖 ${t('ls.ende', {t: b.title})}`
        : d > 0
          ? `📖 ${tn('ls.gelesen', d, {n: d, x: b.pct ? Math.round((b.stand / b.umfang) * 100) + ' %' : t('ls.seite', {n: b.stand})})}`
          : `📖 ${t('ls.korrigiert', {t: b.title, x: b.pct ? Math.round((b.stand / b.umfang) * 100) + ' %' : t('ls.seite', {n: b.stand})})}`
  );
  return true;
}
/* Fenster „Heute gelesen“ */
export function leseSheet(id?: string) {
  const L = leseBuecher();
  if (!L.length) {
    toast(t('ls.keinBuch'));
    return;
  }
  const b = (id && L.find(x => x.id === id)) || zuletztAktualisiert(L) || L[0],
    H = standCands(),
    HL = [...H.run, ...H.now, ...H.rest];
  sheetOnly('lese');
  const pct = b.fmt === 'ebook',
    stand = b.pct ? `${b.umfang ? Math.round((b.stand / b.umfang) * 100) : 0} %` : t('ls.seite', {n: b.stand});
  openSheet2(`<h3>📖 ${t('sd.stand')}</h3>${umschalterHTML('lese')}
  ${
    L.length + HL.length > 1
      ? `<label class="f" for="lsb">${t('allg.buch')}</label><select id="lsb"><optgroup label="${t('h.lesen')}">${L.map(x => `<option value="${esc(x.id)}"${x === b ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</optgroup>${HL.length ? `<optgroup label="${t('h.hoeren')}">${HL.map(x => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</optgroup>` : ''}</select>`
      : `<p><b>${esc(b.title)}</b></p>`
  }
  <p class="meta" id="lsst">${t('ls.jetzt', {x: stand})}${b.umfang ? ` ${t('ls.vonSeiten', {n: b.umfang})}` : ''}</p>
  <div class="seg" id="lsart" role="group" aria-label="${t('ls.art')}"><button type="button" class="chip" data-lsart="bis" aria-pressed="${!b.pct}">${t('ls.bis')}</button><button type="button" class="chip" data-lsart="plus" aria-pressed="false">${t('ls.plus')}</button>${pct ? `<button type="button" class="chip" data-lsart="pct" aria-pressed="${!!b.pct}">${t('ls.bisPct')}</button>` : ''}</div>
  <input type="number" id="lsw" min="0" inputmode="numeric" aria-label="${t('ls.wert')}" placeholder="${b.pct ? t('ls.zB') : t('e.seite')}">
  ${stopp && stopp.id === b.id ? `<p class="box" id="lsstopp">⏱ ${t('ls.stopp', {m: stopp.m})}</p>` : ''}
  <label class="f" for="lsmh">${t('fd.merkhilfe')}</label><textarea id="lsmh" rows="2" maxlength="500" placeholder="${t('fd.merkPh')}">${esc(b.merkhilfe || '')}</textarea>
  <div class="acts"><button class="btn pri" id="lsok">${t('ls.eintragen')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>
  ${timerHTML(b.id)}`);
  setTimeout(() => $('#lsw') && $('#lsw').focus(), 60);
}
const artVon = () => {
  const a = document.querySelector('#lsart [aria-pressed="true"]') as HTMLElement | null;
  return ((a && a.dataset.lsart) || 'bis') as 'bis' | 'plus' | 'pct';
};
/* Knopf „Gelesen“ oben nur zeigen, wenn es Bücher zum Lesen gibt */
export function leseKnopf() {
  /* Etappe 19: oben gibt es nur noch „Stand“ (passt sich an) */
}

export function init() {
  document.addEventListener('click', (e: MouseEvent) => {
    const el = e.target as HTMLElement;
    if (el.id === 'fablese') {
      if (el.id === 'fablese') closeSheet2();
      leseSheet();
      return;
    }
    const a = el.closest && (el.closest('[data-lsart]') as HTMLElement | null);
    if (a) {
      for (const c of document.querySelectorAll('#lsart [data-lsart]')) c.setAttribute('aria-pressed', String(c === a));
      $('#lsw').placeholder = a.dataset.lsart === 'bis' ? 'Seite' : a.dataset.lsart === 'pct' ? 'z. B. 42' : 'Seiten';
      $('#lsw').focus();
      return;
    }
    if (el.id === 'lsok') {
      const id = $('#lsb') ? $('#lsb').value : leseBuecher()[0] && leseBuecher()[0].id,
        w = $('#lsw').value;
      const mh = $('#lsmh').value.trim(),
        buch = id ? find(id) : null;
      const merkNeu = !!buch && mh !== (buch.merkhilfe || ''),
        setzen = () => {
          if (mh) buch!.merkhilfe = mh;
          else delete buch!.merkhilfe;
        };
      if (merkNeu && (w === '' || neuerStand(buch!, artVon(), +w) === buch!.stand)) {
        change(setzen, t('fd.gespeichert'));
        closeSheet2();
        return;
      }
      if (w === '' || !id) {
        $('#lsw').focus();
        return;
      }
      closeSheet2();
      const vorher = (find(id) || {stand: 0}).stand;
      if (!leseEintragen(id, artVon(), +w, merkNeu ? setzen : undefined)) toast(t('ls.unveraendert'));
      if (stopp && stopp.id === id) {
        const s = (find(id) || {stand: vorher}).stand - vorher,
          m = stopp.m,
          sph = sitzungEintragen(s, m);
        stopp = null;
        if (sph) setTimeout(() => toast(`⏱ ${t('ls.sitzung', {s, m, n: sph})}`), 1600);
      }
      return;
    }
    if (el.id === 'ltstart') {
      starten(el.dataset.lt);
      closeSheet2();
      return;
    }
    if (el.id === 'ltstop' || el.closest('#ltim')) {
      const r = anhalten();
      if (r) {
        stopp = {id: r.id, m: Math.max(1, r.m)};
        leseSheet(r.id);
      }
      return;
    }
  });
  document.addEventListener('change', (e: Event) => {
    const t = e.target as HTMLSelectElement;
    if (t.id === 'lsb') {
      const b = find(t.value);
      if (b && b.medium !== 'lese') openStand(b.id);
      else leseSheet(t.value);
    }
  });
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).id === 'lsw') $('#lsok').click();
  });
  anzeigen();
}
