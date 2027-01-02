/* BuchZeit – exportfenster (Etappe 60): „Als Bild teilen“ – Inhalt, Form und Zeitraum wählen, Vorschau, teilen.
   Gemerkt werden nur Form und QR-Code (auf dem Gerät). „Notizen und eigene Listen“ ist jedes Mal erst aus. */
import {t} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {$, MN, S, curK, esc, isWish, kOf} from './grundlagen.js';
import {GERAET} from './ablage.js';
import {TeilenFenster, toast} from './fenster.js';
import {EXPORT, STRATEGIEN} from './exportbild.js';
import type {ExportArt, ExportAuftrag, ExportMedium} from './exportbild.js';

const MERK = 'buchzeit.export';
const ARTEN: ExportArt[] = ['plan', 'monat', 'jahr', 'stat'];
/** Knopf „Als Bild teilen“ @param art @param a @param b Monatsschlüssel @param medium */
export const exportKnopf = (art: ExportArt, a: number, b = a, medium: ExportMedium = 'beide', klasse = 'btn') =>
  `<button type="button" class="${klasse}" data-export="${[art, a, b, medium].join('|')}">${t('ex.titel')}</button>`;

const chips = (name: string, L: [string, string][], an: string) =>
  `<div class="chips wrap" role="group" aria-label="${esc(t(('ex.' + name) as Schluessel))}">${L.map(([k, l]) => `<button type="button" class="chip" data-ex${name}="${k}" aria-pressed="${k === an}">${esc(l)}</button>`).join('')}</div>`;

export async function exportFenster(start: Omit<ExportAuftrag, 'persoenlich'>) {
  const gem = (GERAET.text(MERK) || '').split('|'),
    o: ExportAuftrag = {...start, persoenlich: false},
    /* Zeitraum der Statistik bleibt, wenn man zwischen den Inhalten wechselt */
    stat = {a: start.a, b: start.b};
  let form = STRATEGIEN[gem[0]] ? gem[0] : 'story',
    qr = gem[1] === '1',
    lauf = 0,
    k = start.art === 'stat' ? Math.min(Math.max(curK(), start.a), start.b) : start.a;
  const f = new TeilenFenster('exb'),
    titel = () => (o.art === 'jahr' ? String(Math.floor(k / 12)) : `${MN[k % 12]} ${Math.floor(k / 12)}`);
  const html = () => `<h3>${t('ex.titel')}</h3>
  ${chips(
    'art',
    ARTEN.map(a => [a, t(('ex.art_' + a) as Schluessel)]),
    o.art
  )}
  ${o.art === 'stat' ? '' : `<div class="mnav"><button type="button" class="btn sm" data-exnav="-1" aria-label="${t('allg.zurueck')}">‹</button><b>${esc(titel())}</b><button type="button" class="btn sm" data-exnav="1" aria-label="${t('allg.weiter')}">›</button></div>`}
  ${chips(
    'form',
    Object.keys(STRATEGIEN).map(s => [s, t(('ex.form_' + s) as Schluessel)]),
    form
  )}
  <div id="exbild" class="exbild"><p><span class="spin"></span></p></div>
  <label class="chk"><input type="checkbox" id="exper"${o.persoenlich ? ' checked' : ''}> ${t('ex.persoenlich')}</label>
  <p class="meta">${t('ex.persInfo')}</p>
  <label class="chk"><input type="checkbox" id="exqr"${qr ? ' checked' : ''}> ${t('ex.qr')}</label>
  <div class="acts"><button type="button" class="btn pri" data-exakt="teilen" disabled>${t('sh.teilen')}</button><button type="button" class="btn" data-exakt="speichern" disabled>${t('sh.speichern')}</button><button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>`;
  const zeichnen = async () => {
    const nr = ++lauf;
    Object.assign(o, o.art === 'stat' ? stat : {a: k, b: k});
    const leer = !EXPORT.inhalt(o).liste.length && o.art !== 'stat';
    let r: {blob: Blob | null; datei: string} = {blob: null, datei: ''};
    try {
      r = await EXPORT.bild(o, form, qr);
    } catch (e) {}
    const el = $('#exbild');
    /* inzwischen etwas anderes gewählt oder Fenster zu: dieses Bild verwerfen */
    if (nr !== lauf || !el) return;
    f.setzeBilder([{blob: r.blob, file: r.datei}]);
    el.innerHTML = r.blob
      ? `<img src="${f.url}" alt="${esc(t('ex.al'))}" class="cardimg ex-${form}">${leer ? `<p class="meta">${t('ex.leer')}</p>` : ''}`
      : `<p class="meta">${t('sh.keinBild')}</p>`;
    for (const b of document.querySelectorAll('[data-exakt]')) (b as HTMLButtonElement).disabled = !r.blob;
  };
  const neu = (fokus = '') => {
    $('#exf').innerHTML = html();
    verbinden();
    if (fokus) ($(fokus) as HTMLElement | null)?.focus();
    return zeichnen();
  };
  const merken = () => GERAET.textSetzen(MERK, `${form}|${qr ? 1 : 0}`);
  const je = (sel: string, tun: (b: HTMLElement) => void) => {
    for (const b of document.querySelectorAll('#sh2 ' + sel)) (b as HTMLElement).onclick = () => tun(b as HTMLElement);
  };
  const verbinden = () => {
    je('[data-exart]', b => {
      o.art = b.dataset.exart as ExportArt;
      neu(`[data-exart=${o.art}]`);
    });
    je('[data-exform]', b => {
      form = b.dataset.exform as string;
      merken();
      neu(`[data-exform=${form}]`);
    });
    je('[data-exnav]', b => {
      k += +(b.dataset.exnav as string) * (o.art === 'jahr' ? 12 : 1);
      neu(`[data-exnav="${b.dataset.exnav}"]`);
    });
    je('#exper', () => {
      o.persoenlich = ($('#exper') as HTMLInputElement).checked;
      zeichnen();
    });
    je('#exqr', () => {
      qr = ($('#exqr') as HTMLInputElement).checked;
      merken();
      zeichnen();
    });
    je('[data-exakt]', async b => {
      const art = b.dataset.exakt as 'teilen' | 'speichern';
      if ((await f.aktion(art, '')) && art === 'speichern') toast(t('au.bildGesp'));
    });
  };
  f.oeffnen(`<div id="exf">${html()}</div>`);
  verbinden();
  await zeichnen();
}
/** Zeitraum „Gesamt“ hat offene Grenzen: auf die vorhandenen Bücher eingrenzen */
export function grenzen(a: number, b: number): [number, number] {
  const K = S.books.filter(x => !isWish(x)).map(x => kOf(x)),
    von = Math.min(...K, curK()),
    bis = Math.max(...K, curK());
  return [Math.min(Math.max(a, von), b), Math.max(Math.min(b, bis), a)];
}
export function init() {
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest?.('[data-export]') as HTMLElement | null;
    if (!b) return;
    const [art, a, z, medium] = (b.dataset.export as string).split('|');
    exportFenster({art: art as ExportArt, a: +a, b: +z, medium: medium as ExportMedium});
  });
}
