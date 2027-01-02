/* BuchZeit – filterleiste: die gemeinsame Filterleiste (Etappe 52). Zwei getrennte Teile:
   FilterSteuerung – Zustand und Befehle (welcher BuchFilter, welche Felder, auf- oder zugeklappt), ohne DOM;
   FilterLeiste – zeichnet die Steuerung in einen Behälter: render(container). Die Helfer für Chips, Dropdowns und den
   Klappteil sind reine Funktionen. Die Leiste kennt keine Ansicht (Rückruf beiAenderung) – so bleibt sie ohne Zyklen.
   Ein Zuhörer am Dokument leitet Eingaben an die Leiste mit der passenden Kennung weiter. */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {BUCH_STATUS, BuchFilter, GESCHENK_STAND} from './buchfilter.js';
import type {BuchStatus, FilterBuch, FilterFeld} from './buchfilter.js';
import {FEHL_ARTEN} from './fehlendeangaben.js';

const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c] as string
  );

export interface LeistenTexte {
  /** Beschriftung eines Werts (z. B. fester Eindruck, Genre) */ wert?(feld: FilterFeld, wert: string): string;
  /** eigene Werteliste eines Felds (z. B. Status im Plan); undefined = wie üblich */ werte?(
    feld: FilterFeld
  ): string[] | undefined;
}
export class FilterSteuerung<B extends FilterBuch = FilterBuch> {
  offen = false;
  constructor(
    readonly filter: BuchFilter<B>,
    /** Felder in Anzeige-Reihenfolge */ readonly felder: readonly FilterFeld[],
    /** Status-Häkchen zeigen */ readonly mitStatus: boolean,
    /** Bücher, aus denen die Dropdowns gefüllt werden */ readonly buecher: () => readonly B[],
    private beiAenderung: () => void,
    readonly texte: LeistenTexte = {}
  ) {}
  suche(q: string) {
    this.filter.setzen('q', q);
    this.beiAenderung();
  }
  setzen(f: FilterFeld, w: string) {
    this.filter.setzen(f, w);
    this.beiAenderung();
  }
  status(s: BuchStatus) {
    this.filter.statusUmschalten(s);
    this.beiAenderung();
  }
  entfernen(f: FilterFeld | 'status', w: string) {
    this.filter.entfernen(f, w);
    this.beiAenderung();
  }
  leeren() {
    this.filter.leeren();
    this.beiAenderung();
  }
  umklappen() {
    this.offen = !this.offen;
  }
  /** Werte eines Dropdowns; feste Listen für Format, Länge und fehlende Angaben */
  optionen(f: FilterFeld): string[] {
    const eigene = this.texte.werte && this.texte.werte(f);
    if (eigene) return eigene;
    if (f === 'geschenk') return [...GESCHENK_STAND];
    if (f === 'nur') return ['owned', 'chk'];
    if (f === 'format') return ['hoer', 'lese', 'ebook'];
    if (f === 'laenge') return ['kurz', 'lang'];
    if (f === 'fehlt') return ['alle', ...FEHL_ARTEN];
    return this.filter.werte(f, this.buecher());
  }
}

const FELD_TEXT: Record<FilterFeld, Schluessel> = {
  jahr: 'tr.jahr',
  format: 'ei.format',
  laenge: 'ei.laenge',
  genre: 'tr.genre',
  liste: 'fl.liste',
  reihe: 'tr.reihe',
  autor: 'tr.autor',
  ei: 'ei.filter',
  fehlt: 'fl.fehlt',
  stand: 'fl.status',
  quelle: 'fl.quelle',
  nur: 'fl.nur',
  wl: 'fl.wl',
  von: 'fl.von',
  gjahr: 'fl.gjahr',
  geschenk: 'fl.geschenk'
};
/** Beschriftung eines Filterwerts */
export function wertText(s: {texte: LeistenTexte}, f: FilterFeld | 'status', w: string): string {
  if (f === 'status') return t(('fl.st.' + w) as Schluessel);
  if (f === 'format') return w === 'hoer' ? '🎧 ' + t('csv.hoerbuch') : t(w === 'lese' ? 'h.lesen' : 'ei.ebook');
  if (f === 'laenge') return t(w === 'kurz' ? 'ei.kurz' : 'ei.lang');
  if (f === 'geschenk') return t(('fl.g.' + w) as Schluessel);
  if (f === 'nur') return t(w === 'chk' ? 'chip.pruefen' : 'fi.owned');
  if (f === 'stand') return t(('st.' + w) as Schluessel);
  if (f === 'fehlt') return t(('fl.f.' + w) as Schluessel);
  return s.texte.wert ? s.texte.wert(f, w) : w;
}
/** Chips der aktiven Filter, jeder mit × */
export function chipsHTML<B extends FilterBuch>(s: FilterSteuerung<B>) {
  const L = s.filter.aktive();
  if (!L.length) return '';
  return (
    L.map(({feld, wert}) => {
      const x = wertText(s, feld, wert),
        v = feld === 'fehlt' ? `${t('fl.fehlt')}: ${x}` : x;
      return `<button type="button" class="chip fl-chip" data-flweg="${feld}" data-flwert="${esc(wert)}" aria-label="${esc(t('fl.weg', {x: v}))}">${esc(v)} ×</button>`;
    }).join('') + `<button type="button" class="lnk" data-flleer>${t('fl.leeren')}</button>`
  );
}
/** ein Dropdown; ohne Auswahlmöglichkeiten leer */
export function dropdownHTML<B extends FilterBuch>(s: FilterSteuerung<B>, f: FilterFeld, id: string) {
  const a = s.filter.auswahl[f] || '',
    O = s.optionen(f);
  if (!O.length && !a) return '';
  if (a && !O.some(x => x.toLowerCase() === a.toLowerCase())) O.unshift(a);
  return `<label class="fl-dd"><span>${t(FELD_TEXT[f])}</span><select class="sel" id="${id}_${f}" data-flfeld="${f}"><option value="">${t('tr.alle')}</option>${O.map(
    x =>
      `<option value="${esc(x)}"${x.toLowerCase() === a.toLowerCase() ? ' selected' : ''}>${esc(wertText(s, f, x))}</option>`
  ).join('')}</select></label>`;
}
/** Klappteil: Status-Häkchen und Dropdowns */
export function klappHTML<B extends FilterBuch>(s: FilterSteuerung<B>, id: string) {
  const an = s.filter.auswahl.status || [];
  return `${
    s.mitStatus
      ? `<fieldset class="fl-status"><legend class="sr">${t('fl.status')}</legend>${BUCH_STATUS.map(x => `<label class="chk"><input type="checkbox" data-flstatus="${x}"${an.includes(x) ? ' checked' : ''}> ${t(('fl.st.' + x) as Schluessel)}</label>`).join('')}</fieldset>`
      : ''
  }<div class="fl-dds">${s.felder.map(f => dropdownHTML(s, f, id)).join('')}</div>`;
}

/** Aufschrift des Knopfs mit der Zahl der aktiven Filter */
const knopfHTML = <B extends FilterBuch>(s: FilterSteuerung<B>) => {
  const n = s.filter.aktive().length;
  return `${t('fl.filter')}${n ? ` <b class="fl-n">${n}</b>` : ''}`;
};
const LEISTEN = new Map<string, FilterLeiste<any>>();
export class FilterLeiste<B extends FilterBuch = FilterBuch> {
  /** @param id Kennung (auch Vorsatz der Feld-IDs) @param qId eigene ID des Suchfelds */
  constructor(
    readonly id: string,
    readonly steuerung: FilterSteuerung<B>,
    private qId = id + '_q'
  ) {
    LEISTEN.set(id, this);
  }
  html() {
    const s = this.steuerung;
    return `<div class="fl" data-fl="${this.id}" id="${this.id}"><div class="fl-kopf"><input type="search" id="${this.qId}" data-flq autocomplete="off" placeholder="${t('w.suchePh')}" aria-label="${t('w.suchen')}" value="${esc(s.filter.auswahl.q || '')}"><button type="button" class="btn sm" data-flauf aria-expanded="${s.offen}" aria-controls="${this.id}_k">${knopfHTML(s)}</button></div><div class="fl-chips" aria-live="polite">${chipsHTML(s)}</div><div class="fl-klapp${s.offen ? '' : ' hide'}" id="${this.id}_k">${klappHTML(s, this.id)}</div></div>`;
  }
  render(container: HTMLElement) {
    container.innerHTML = this.html();
  }
  /** alles außer dem Suchfeld neu zeichnen (Cursor und Fokus bleiben) */
  auffrischen() {
    const el = document.getElementById(this.id);
    if (!el) return;
    const fokus =
        document.activeElement && el.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null,
      fid = fokus ? fokus.id : '',
      fst = fokus ? fokus.dataset.flstatus : '';
    const q = el.querySelector('[data-flq]') as HTMLInputElement,
      soll = this.steuerung.filter.auswahl.q || '';
    if (q && q.value.trim().toLowerCase() !== soll.trim().toLowerCase()) q.value = soll;
    (el.querySelector('.fl-chips') as HTMLElement).innerHTML = chipsHTML(this.steuerung);
    const k = el.querySelector('.fl-klapp') as HTMLElement;
    k.innerHTML = klappHTML(this.steuerung, this.id);
    k.classList.toggle('hide', !this.steuerung.offen);
    const auf = el.querySelector('[data-flauf]') as HTMLElement;
    auf.setAttribute('aria-expanded', String(this.steuerung.offen));
    auf.innerHTML = knopfHTML(this.steuerung);
    const z = fid
      ? document.getElementById(fid)
      : fst
        ? (el.querySelector(`[data-flstatus="${fst}"]`) as HTMLElement | null)
        : null;
    if (z && z !== document.activeElement) z.focus();
  }
}
const leisteVon = (e: Event) => {
  const el = (e.target as HTMLElement).closest
    ? ((e.target as HTMLElement).closest('[data-fl]') as HTMLElement | null)
    : null;
  return el ? LEISTEN.get(el.dataset.fl as string) : undefined;
};
export function init() {
  document.addEventListener('input', e => {
    const L = leisteVon(e),
      x = e.target as HTMLInputElement;
    if (L && x.dataset.flq !== undefined) L.steuerung.suche(x.value);
  });
  document.addEventListener('change', e => {
    const L = leisteVon(e),
      x = e.target as HTMLInputElement;
    if (!L) return;
    if (x.dataset.flfeld) L.steuerung.setzen(x.dataset.flfeld as FilterFeld, x.value);
    else if (x.dataset.flstatus) L.steuerung.status(x.dataset.flstatus as BuchStatus);
    else return;
    L.auffrischen();
  });
  document.addEventListener('click', e => {
    const L = leisteVon(e);
    if (!L) return;
    const x = e.target as HTMLElement,
      w = x.closest('[data-flweg]') as HTMLElement | null;
    if (w) L.steuerung.entfernen(w.dataset.flweg as FilterFeld, w.dataset.flwert as string);
    else if (x.closest('[data-flleer]')) L.steuerung.leeren();
    else if (x.closest('[data-flauf]')) L.steuerung.umklappen();
    else return;
    L.auffrischen();
  });
}
