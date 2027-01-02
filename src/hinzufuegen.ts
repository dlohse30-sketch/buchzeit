/* BuchZeit – hinzufuegen (Etappe 53): das Fenster „Buch hinzufügen“ aus dem ☰ – mit Ziel (Monat oder Merkliste).
   Suche und Eintippen nehmen das Ziel; beim Screenshot-Import wählt man den Monat weiter in der Vorschau. */
import {openSheet} from './anschluss.js';
import {t} from './sprache.js';
import {sym} from './symbole.js';
import {$, MN, curK, view, ymi} from './grundlagen.js';
import {WM, WY} from './modell.js';
import {Fenster, closeSheet2} from './fenster.js';

import {openSuche} from './scanner.js';
import {IMPORT_ZIEL} from './ziel.js';
import type {BuchZiel} from './ziel.js';

export class BuchHinzufuegen extends Fenster {
  constructor() {
    super('fab');
  }
  /** Monate zur Wahl: ab dem laufenden ein Jahr, dazu der im Plan gezeigte */
  static monate() {
    const c = curK(),
      v = ymi(view.y, view.m),
      L = Array.from({length: 13}, (_, i) => c + i);
    if (!L.includes(v)) L.push(v);
    return L.sort((a, b) => a - b);
  }
  html(ziel: 'monat' | 'merk') {
    const c = curK();
    return `<h3>${t('sd.buch')}</h3>
  <label class="f" for="hzziel">${t('hz.ziel')}</label><select id="hzziel" class="sel">${BuchHinzufuegen.monate()
    .map(
      k =>
        `<option value="${k}"${ziel === 'monat' && k === c ? ' selected' : ''}>${MN[k % 12]} ${Math.floor(k / 12)}</option>`
    )
    .join('')}<option value="merk"${ziel === 'merk' ? ' selected' : ''}>🔖 ${t('f.merkliste')}</option></select>
  <div class="fabm">
    <button type="button" class="btn pri" id="hzsuch">${sym('suche')}<span>${t('fab.suche')}</span></button>
    <button type="button" class="btn" id="hzneu">${sym('stift')}<span>${t('fab.tippen')}</span></button>
    <label class="btn filebtn fab-audible">${sym('kopfhoerer')}<span>${t('fab.shot')}<small>${t('fab.shotU')}</small></span><input type="file" id="fabimp" accept="image/*" multiple aria-label="${t('fab.shotAl')}"></label>
  </div>`;
  }
  zeigen(ziel: 'monat' | 'merk' = 'monat') {
    return this.oeffnen(this.html(ziel));
  }
  /** gewähltes Ziel; leer = Merkliste */
  get ziel(): BuchZiel {
    const w = ($('#hzziel') as HTMLSelectElement | null)?.value;
    return w === 'merk' ? 'merk' : w ? +w : curK();
  }
}
export const HINZUFUEGEN = new BuchHinzufuegen();
/** Monat eines Ziels als Jahr/Monat (Merkliste hat eigene Werte) */
export const zielMonat = (z: BuchZiel) =>
  z === 'merk' ? {year: WY, month: WM} : {year: Math.floor(z / 12), month: (z % 12) + 1};

export function init() {
  document.addEventListener('click', e => {
    const id = (e.target as HTMLElement).id;
    if (id !== 'hzsuch' && id !== 'hzneu') return;
    const z = HINZUFUEGEN.ziel;
    closeSheet2();
    if (id === 'hzsuch') openSuche(z);
    else openSheet(null, zielMonat(z));
  });
  /* vor dem eigentlichen Import merken, ob die Merkliste gewählt war (die Vorschau schlägt sie dann vor) */
  document.addEventListener(
    'change',
    e => {
      if ((e.target as HTMLElement).id === 'fabimp') IMPORT_ZIEL.merk = HINZUFUEGEN.ziel === 'merk';
    },
    true
  );
}
