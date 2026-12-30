/* BuchZeit – erscheinungsfenster: Darstellung des Erscheinungskalenders (hardcover-ideen, Teil 3).
   Geöffnet über „Alle anzeigen“ am Kasten „Bald erscheint“ (Reiter „Reihen“). Die Fachlogik steckt in erscheinungen.ts. */
import {Erscheinungskalender} from './erscheinungen.js';
import type {KalenderEintrag} from './erscheinungen.js';
import type {Book} from './modell.js';
import {t} from './sprache.js';
import {MN, S, esc, fdate, serKey, today} from './grundlagen.js';
import {openSheet2, sheetOnly} from './fenster.js';
import {aboVon} from './pullliste.js';

export class Erscheinungsfenster {
  /** Kalender über die aktuellen Bücher; Einträge ohne Termin nur aus gefolgten Reihen */
  kalender() {
    return new Erscheinungskalender<Book>(S.books, b => !!aboVon(serKey(b)));
  }
  private zeile(e: KalenderEintrag<Book>) {
    const b = e.buch,
      wo = e.plan ? t('ek.imPlan', {m: `${MN[e.plan.m - 1]} ${e.plan.y}`}) : t('f.merkliste');
    return `<li data-ek="${esc(b.id)}">${e.termin ? `<span class="bd">${fdate(e.termin)}</span> ` : ''}<b>${esc(b.title)}</b>${
      aboVon(serKey(b)) ? ' <span class="meta">🔔</span>' : ''
    }${e.termin ? `<button type="button" class="lnk" data-relics="${esc(b.id)}" aria-label="${t('pl.kalender', {t: esc(b.title)})}">📅</button>` : ''}<div class="meta">${esc(wo)}${e.zuFrueh ? ` · <span class="w2">${t('ek.zuFrueh')}</span>` : ''}</div></li>`;
  }
  html(heute = today()) {
    const k = this.kalender(),
      M = k.monate(heute),
      O = k.ohneTermin();
    const monate = M.map(m => {
      const [y, mo] = m.monat.split('-');
      return `<h4 class="ekm">${MN[+mo - 1]} ${y}</h4><ul class="dl ek">${m.eintraege.map(e => this.zeile(e)).join('')}</ul>`;
    }).join('');
    const ohne = O.length
      ? `<h4 class="ekm" id="ekohne">${t('ek.ohne')}</h4><p class="meta">${t('ek.ohneInfo')}</p><ul class="dl ek">${O.map(e => this.zeile(e)).join('')}</ul>`
      : '';
    return `<h3>${t('ek.titel')}</h3><p class="meta">${t('ek.info')}</p>${M.length || O.length ? monate + ohne : `<p class="meta" id="ekleer">${t('ek.leer')}</p>`}`;
  }
  oeffnen() {
    sheetOnly('erscheinungen');
    openSheet2(`<div id="ekw">${this.html()}</div>`);
  }
}
export const ERSCHEINUNGEN = new Erscheinungsfenster();
export const erscheinungenZeigen = () => ERSCHEINUNGEN.oeffnen();

export function init() {
  document.addEventListener('click', (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('#baldalle')) ERSCHEINUNGEN.oeffnen();
  });
}
