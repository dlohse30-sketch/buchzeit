/* BuchZeit – allebuecher: Ansicht „📚 Alle Bücher“ im Reiter Listen (Etappe 52) – alle Bücher aus Plan, Merkliste und
   Vergangenheit mit gemeinsamer Filterleiste und „Fehlende Angaben“. Antippen öffnet das Buch. Wiederholungen stehen
   einzeln. Die Ansicht importiert niemanden, der sie zeichnet (Merkliste ruft sie auf). */
import type {Schluessel} from './lang/de.js';
import {t, tn} from './sprache.js';
import {Book} from './modell.js';
import {MN, S, esc, find, isWish} from './grundlagen.js';
import {COV, covImg} from './cover.js';
import {FEHLT, erstelleFilterKontext} from './filterkontext.js';
import type {FilterbareAnsicht} from './filterkontext.js';
import {coverFenster} from './coverfenster.js';

const SEITE = 60;
export class AlleBuecher implements FilterbareAnsicht {
  readonly filter;
  readonly leiste;
  /** so viele Zeilen stehen da (wächst mit „Mehr anzeigen“) */ private zeigen = SEITE;
  constructor() {
    const k = erstelleFilterKontext({
      id: 'ab',
      felder: ['jahr', 'format', 'genre', 'liste', 'reihe', 'autor', 'ei', 'laenge', 'von', 'fehlt'],
      mitStatus: true,
      buecher: () => S.books,
      beiAenderung: () => {
        this.zeigen = SEITE;
        this.auffrischen();
      }
    });
    this.filter = k.filter;
    this.leiste = k.leiste;
  }
  /** wo steht das Buch? Monat, Merkliste oder Fertig-Datum */
  private wo(b: Book) {
    const s = this.filter.status(b);
    if (s === 'merkliste') return t('f.merkliste');
    const k = b.status === 'done' && b.medium === 'lese' ? 'doneL' : b.status;
    const m = /^(\d{4})-(\d\d)/.exec(s === 'offen' ? '' : b.done || '');
    const wann = m ? `${MN[+m[2] - 1]} ${m[1]}` : isWish(b) ? t('f.merkliste') : `${MN[b.month - 1]} ${b.year}`;
    return `${t(('st.' + k) as Schluessel)} · ${wann}`;
  }
  private zeile(b: Book) {
    const F = FEHLT.fuer(b),
      ph = FEHLT.platzhalter(b),
      ba = !!(COV.get(b.id) || {}).ba,
      fehl =
        this.filter.auswahl.fehlt && F.length
          ? `<small class="w2">${t('fl.fehlt')}: ${F.map(k => t(('fl.f.' + k) as Schluessel) + (k === 'cover' && ph ? ` (${t('cs.platzhalter')})` : '')).join(', ')}</small>`
          : '';
    return `<div class="row wrow abrow" data-abid="${esc(b.id)}">${covImg(b.id, 'cvs')}<button type="button" class="rb" data-abopen><b>${esc(b.title || t('w.ohneTitel'))}</b><small>${esc([b.author, b.umfang ? Book.prototype.laenge.call(b) : '', this.wo(b)].filter(Boolean).join(' · '))}${b.rating ? ` · ★ ${b.rating}` : ''}${ba ? ` · ${t('cs.buchausgabe')}` : ''}</small>${fehl}</button>${this.filter.auswahl.fehlt && F.includes('cover') ? `<button type="button" class="btn sm" data-abcover>${t('cs.suchen')}</button>` : ''}</div>`;
  }
  ergebnisHTML() {
    const L = this.filter.anwenden(S.books).sort((a, b) => a.title.localeCompare(b.title, 'de') || a.round - b.round),
      z = FEHLT.zaehlen(S.books).buecher;
    return `<p class="meta wcnt" id="abn">${this.filter.aktiv ? tn('w.vonBuch', S.books.length, {n: L.length, m: S.books.length}) : tn('allg.buch', L.length, {n: L.length})}${z && !this.filter.auswahl.fehlt ? ` · <button type="button" class="lnk" data-abfehlt>${tn('fl.luecken', z, {n: z})}</button>` : ''}</p>${
      L.length
        ? `<div class="wl" id="ablist">${L.slice(0, this.zeigen)
            .map(b => this.zeile(b))
            .join(
              ''
            )}</div>${L.length > this.zeigen ? `<div class="acts"><button type="button" class="btn" data-abmehr>${t('fl.mehr', {n: L.length - this.zeigen})}</button></div>` : ''}`
        : `<p class="meta">${t('w.keine')}</p>`
    }`;
  }
  html() {
    return `${this.leiste.html()}<div id="abres">${this.ergebnisHTML()}</div>`;
  }
  auffrischen() {
    const el = document.getElementById('abres');
    if (el) el.innerHTML = this.ergebnisHTML();
  }
  /** @returns Kennung eines Buchs, das geöffnet werden soll, sonst '' (Klick behandelt oder nicht hier) */
  klick(el: HTMLElement): string {
    if (el.closest('[data-abmehr]')) {
      this.zeigen += SEITE * 2;
      this.auffrischen();
    } else if (el.closest('[data-abfehlt]')) {
      this.leiste.steuerung.setzen('fehlt', 'alle');
      this.leiste.auffrischen();
    } else {
      const r = el.closest('[data-abid]') as HTMLElement | null,
        b = r ? find(r.dataset.abid as string) : null;
      if (b && el.closest('[data-abcover]')) coverFenster(b as Book);
      else if (b && el.closest('[data-abopen]')) return b.id;
    }
    return '';
  }
}
export const ALLE_BUECHER = new AlleBuecher();
