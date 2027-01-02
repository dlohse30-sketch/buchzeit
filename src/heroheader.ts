/* BuchZeit – heroheader (Etappe 53): der einheitliche blaue Kopf.
   Jede Ansicht liefert HeroHeaderDaten (oder null für den schlichten Kopf), der Kopf kennt keine Reiter.
   Startet eingeklappt mit fester Höhe; auf/zu gilt für alle Reiter und wird auf dem Gerät gemerkt. */
import {GERAET} from './ablage.js';
import {t} from './sprache.js';

export interface HeroHeaderDaten {
  /** Name des Reiters hinter „BuchZeit ·“ */ ort: string;
  /** was gezeigt wird, z. B. „Januar 2027“ oder „Merkliste“ */ titel: string;
  /** Hauptwert, z. B. „noch 12 Std. · 40 Min. pro Tag“ */ wert: string;
  /** eine Zeile darunter (nur ausgeklappt) */ unter?: string;
  /** Fortschrittsbalken 0–1 */ teil: number;
  /** Strich „wo man heute sein sollte“ 0–1 */ marke?: number | null;
  /** höchstens zwei Zeilen (HTML, schon maskiert), nur ausgeklappt */ details?: string[];
  /** Monate blättern (‹ ›) */ blaettern?: boolean;
}
/** Zustand des Abgleichs für das Symbol oben */
export interface SyncAnzeige {
  art: 'ok' | 'laeuft' | 'warnung';
  text: string;
}
const KEY = 'buchzeit.kopf';
/** a von b als Anteil 0–1; 0 von 0 ist 0 (nie NaN) */
export const anteil = (a: number, b: number) => (b > 0 && a > 0 ? Math.min(1, a / b) : 0);
const el = (id: string) => document.getElementById(id) as HTMLElement;

export class HeroHeader {
  offen = false;
  constructor() {
    try {
      this.offen = GERAET.text(KEY) === '1';
    } catch (e) {}
  }
  umschalten(an = !this.offen) {
    this.offen = an;
    try {
      GERAET.textSetzen(KEY, an ? '1' : '0');
    } catch (e) {}
    this.zustand();
  }
  private zustand() {
    const h = el('hero'),
      k = el('herok');
    h.classList.toggle('zu', !this.offen);
    k.setAttribute('aria-expanded', String(this.offen));
    k.setAttribute('aria-label', t(this.offen ? 'kopf.zu' : 'kopf.auf'));
    k.textContent = this.offen ? '▴' : '▾';
  }
  /** Kopf zeichnen @param d Daten der Ansicht; null = schlichter Kopf @param ort Name des Reiters */
  zeigen(d: HeroHeaderDaten | null, ort: string) {
    el('hero').classList.toggle('schlicht', !d);
    el('heroort').textContent = ' · ' + (d ? d.ort : ort);
    this.zustand();
    if (!d) return;
    const z = el('heroz');
    z.textContent = '';
    const b = document.createElement('b');
    b.textContent = d.titel;
    z.append(b, d.wert ? ' · ' + d.wert : '');
    el('mnav').classList.toggle('hide', !d.blaettern);
    el('herot').classList.toggle('hide', !!d.blaettern);
    el(d.blaettern ? 'mname' : 'herot').textContent = d.titel;
    el('rem').textContent = d.wert;
    el('remsub').textContent = d.unter || '';
    el('tfill').style.width = anteil(d.teil, 1) * 100 + '%';
    const m = el('tmark');
    m.classList.toggle('hide', d.marke == null);
    if (d.marke != null) m.style.left = `calc(${anteil(d.marke, 1) * 100}% - 1px)`;
    el('pace').innerHTML = (d.details || [])
      .slice(0, 2)
      .map(x => `<div>${x}</div>`)
      .join('');
  }
  /** Symbol für den Google-Drive-Abgleich; null = nicht verbunden */
  sync(s: SyncAnzeige | null) {
    const k = el('syncb');
    if (!k) return;
    k.classList.toggle('hide', !s);
    if (!s) return;
    k.dataset.art = s.art;
    k.textContent = s.art === 'ok' ? '☁' : s.art === 'laeuft' ? '⟳' : '⚠';
    k.setAttribute('aria-label', s.text);
    k.title = s.text;
  }
  binden() {
    el('herok').addEventListener('click', () => this.umschalten());
    el('heroz').addEventListener('click', () => this.umschalten(true));
  }
}
export const KOPF = new HeroHeader();
