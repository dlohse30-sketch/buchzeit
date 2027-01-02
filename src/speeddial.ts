/* BuchZeit – speeddial (Etappe 53): das ☰ unten rechts. Was darin steht, liefert die sichtbare Ansicht als
   SpeedDialAktion[]; dieses Modul kennt weder Reiter noch Fenster. Schließt bei Tipp daneben, Escape,
   Reiter-Wechsel und sobald ein Fenster aufgeht. */
import {sym} from './symbole.js';
import type {SymbolName} from './symbole.js';
import {t} from './sprache.js';

export interface SpeedDialAktion {
  id: string;
  text: string;
  symbol: SymbolName;
  tun: () => void;
}
const maskiert = (s: string) =>
  s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]!);

export class SpeedDial {
  /** liefert die Aktionen beim Öffnen */ quelle: () => SpeedDialAktion[] = () => [];
  offen = false;
  private aktionen: SpeedDialAktion[] = [];
  get knopf() {
    return document.getElementById('menuk') as HTMLButtonElement;
  }
  get liste() {
    return document.getElementById('menul') as HTMLElement;
  }
  oeffnen() {
    this.aktionen = this.quelle();
    this.liste.innerHTML = this.aktionen
      .map(
        a =>
          `<button type="button" role="menuitem" class="btn" id="sd-${a.id}" data-sd="${a.id}">${sym(a.symbol)}<span>${maskiert(a.text)}</span></button>`
      )
      .join('');
    this.setzen(true);
    (this.liste.querySelector('button') as HTMLElement | null)?.focus({preventScroll: true});
  }
  /** @param fokus Fokus zurück auf das ☰ (Tastatur, Escape) */
  schliessen(fokus = false) {
    if (!this.offen) return;
    this.setzen(false);
    if (fokus) this.knopf.focus({preventScroll: true});
  }
  private setzen(an: boolean) {
    this.offen = an;
    this.liste.classList.toggle('hide', !an);
    this.knopf.setAttribute('aria-expanded', String(an));
    this.knopf.setAttribute('aria-label', t(an ? 'sd.zu' : 'sd.auf'));
    this.knopf.textContent = an ? '✕' : '☰';
  }
  /** Aktion ausführen; der Fokus geht vorher zurück auf das ☰, damit Fenster ihn beim Schließen dorthin geben */
  ausfuehren(id: string) {
    const a = (this.offen ? this.aktionen : this.quelle()).find(x => x.id === id);
    this.schliessen(true);
    if (a) a.tun();
    return !!a;
  }
  binden() {
    this.knopf.addEventListener('click', () => (this.offen ? this.schliessen(true) : this.oeffnen()));
    this.liste.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('[data-sd]') as HTMLElement | null;
      if (b) this.ausfuehren(b.dataset.sd as string);
    });
    document.addEventListener('click', e => {
      const z = e.target as HTMLElement;
      if (this.offen && z.isConnected && !z.closest('#menuk,#menul')) this.schliessen();
    });
    document.addEventListener(
      'keydown',
      e => {
        if (!this.offen) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.schliessen(true);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const L = [...this.liste.querySelectorAll('button')],
            i = L.indexOf(document.activeElement as HTMLButtonElement);
          e.preventDefault();
          L[(i + (e.key === 'ArrowDown' ? 1 : L.length - 1) + L.length) % L.length]?.focus();
        }
      },
      true
    );
    /* geht ein Fenster auf (auch von selbst), verschwindet das Menü */
    const w = new MutationObserver(() => {
      if (['ov', 'ov2'].some(x => !document.getElementById(x)?.classList.contains('hide'))) this.schliessen();
    });
    for (const x of ['ov', 'ov2']) {
      const o = document.getElementById(x);
      if (o) w.observe(o, {attributes: true, attributeFilter: ['class']});
    }
  }
}
export const MENUE = new SpeedDial();
