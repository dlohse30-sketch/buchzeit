/* BuchZeit – listenansicht: eigene Listen verwalten (hardcover-ideen, Teil 1b). Schlanke Ansicht im Reiter
   „📋 Listen“ (Merkliste): anlegen, umbenennen, sortieren, löschen, Bücher je Liste, Filter im Plan.
   Die Fachlogik steckt in listen.ts (Listenverzeichnis), die Zuordnung am Buch in buchextras.ts. */
import {t, tn} from './sprache.js';
import {$, MN, S, esc, isWish} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {change} from './speichern.js';
import {ABGLEICH} from './ablage.js';

import {planReset} from './reihen.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {buchAuswahl} from './auswahlfenster.js';
import type {Book} from './modell.js';

export class ListenAnsicht {
  /** Liste, deren Name gerade bearbeitet wird */ private umbenennen = '';
  /** zuletzt aufgeklappt (bleibt beim Neuzeichnen offen) */ offen = false;
  private wo(b: any) {
    return isWish(b) ? t('f.merkliste') : `${MN[b.month - 1]} ${b.year}`;
  }
  private zeile(id: string, n: string, i: number, max: number) {
    const V = S.listen(),
      B = V.buecherVon(id);
    if (this.umbenennen === id)
      return `<li data-lsid="${esc(id)}"><div class="glrow"><input type="text" id="lstren" maxlength="30" value="${esc(n)}" aria-label="${esc(t('ls.umbenennen', {n}))}"><button type="button" class="btn sm pri" data-lsrenok>${t('allg.speichern')}</button></div></li>`;
    const dazu = `<button type="button" class="btn sm" data-lsbuch>${t('ls.buecherDazu')}</button>`;
    const knopf = (a: string, z: string, k: string, aus = false) =>
      `<button type="button" class="ib2" ${a} aria-label="${esc(t(k as any, {n}))}"${aus ? ' disabled' : ''}>${z}</button>`;
    return `<li data-lsid="${esc(id)}"><details class="lsb"><summary><b>${esc(n)}</b> <span class="meta">· ${esc(tn('allg.buch', B.length, {n: B.length}))}</span></summary>${
      B.length
        ? `<ul class="dl lsbl">${B.map(b => `<li>${esc((b as any).title)} <span class="meta">· ${esc(this.wo(b))}</span></li>`).join('')}</ul><div class="acts">${dazu}<button type="button" class="btn sm" data-lsfilter>🏷 ${t('ls.filter')}</button></div>`
        : `<p class="meta">${t('ls.keineBuecher')}</p><div class="acts">${dazu}</div>`
    }</details><span class="acts lsk">${knopf('data-lshoch', '↑', 'ls.hoch', i === 0)}${knopf('data-lsrunter', '↓', 'ls.runter', i === max - 1)}${knopf('data-lsren', '✎', 'ls.umbenennen')}${knopf('data-lsdel', '🗑', 'ls.loeschen')}</span></li>`;
  }
  html() {
    if (!S.hat('details')) return '';
    const L = S.listen().aktive();
    return `<details class="bcd lsov" id="lsov"${this.offen ? ' open' : ''}><summary><span class="bcn">${t('ls.titel')}</span><span class="meta">${L.length}</span></summary>
  <p class="meta">${t('ls.info')}</p>${L.length ? `<ul class="dl lsl">${L.map(([id, l], i) => this.zeile(id, l.n, i, L.length)).join('')}</ul>` : `<p class="meta" id="lsleer">${t('ls.leer')}</p>`}
  <div class="glrow"><input type="text" id="lstin" maxlength="30" placeholder="${t('ls.neuPh')}" aria-label="${t('tg.neu')}"><button type="button" class="btn sm pri" id="lstok">${t('ls.anlegen')}</button></div></details>`;
  }
  /** nur den Kasten neu zeichnen (ohne die ganze Merkliste) */
  zeichnen() {
    const el = $('#lsov');
    if (el) el.outerHTML = this.html();
  }
  private aendern(f: () => void, msg: string) {
    change(() => {
      f();
      ABGLEICH.offen = true;
    }, msg);
  }
  anlegen(name: string) {
    const n = name.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!n) return null;
    let id: string | null = null;
    this.aendern(() => (id = S.listen().anlegen(n)), t('ls.angelegt', {n}));
    return id;
  }
  umbenennenOk(id: string, name: string) {
    const V = S.listen(),
      alt = V.ls[id];
    if (!alt) return false;
    const n = name.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (n === alt.n) {
      this.umbenennen = '';
      this.zeichnen();
      return true;
    }
    const k = n.toLowerCase();
    if (!n || V.aktive().some(([x, l]) => x !== id && l.n.toLowerCase() === k)) {
      toast(t('ls.doppelt'));
      return false;
    }
    this.umbenennen = '';
    this.aendern(() => S.listen().umbenennen(id, n), t('ls.umbenannt', {n}));
    return true;
  }
  /** Umbenennen abbrechen */
  abbrechen() {
    this.umbenennen = '';
    this.zeichnen();
  }
  async loeschen(id: string) {
    const l = S.ls[id];
    if (!l || l.del) return false;
    if (
      !(await ask(t('ls.loeschen', {n: l.n}), t('ls.loeschenFrage', {n: l.n}), t('allg.loeschen'), t('allg.abbrechen')))
    )
      return false;
    this.aendern(() => S.listen().loeschen(id), t('ls.geloescht', {n: l.n}));
    return true;
  }
  /** Bücher einer Liste auswählen (Etappe 52): Häkchen dazu = aufnehmen, weg = herausnehmen; Wiederholungen bleiben */
  buecherWaehlen(id: string) {
    const l = S.ls[id];
    if (!l || l.del) return;
    const B = S.books.filter(b => !b.reOf) as Book[];
    buchAuswahl({
      titel: t('ls.buecherFuer', {n: l.n}),
      info: t('ls.buecherInfo'),
      buecher: B,
      felder: ['jahr', 'format', 'genre', 'reihe', 'autor', 'ei'],
      mitStatus: true,
      vor: S.listen()
        .buecherVon(id)
        .map(b => b.id),
      fertig: ids => {
        const an = new Set(ids);
        this.aendern(
          () => B.forEach(b => S.listen().zuordnen(b, id, an.has(b.id))),
          t('ls.buecherGespeichert', {n: l.n})
        );
      }
    });
  }
  verschieben(id: string, r: -1 | 1) {
    this.aendern(() => S.listen().verschieben(id, r), t('ls.verschoben'));
  }
}
export const LISTEN_ANSICHT = new ListenAnsicht();

export function init() {
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target as HTMLElement;
      if (d && d.id === 'lsov') LISTEN_ANSICHT.offen = (d as HTMLDetailsElement).open;
    },
    true
  );
  document.addEventListener('click', e => {
    const el = e.target as HTMLElement;
    if (!el.closest || !el.closest('#lsov')) return;
    const li = el.closest('[data-lsid]') as HTMLElement | null,
      id = li ? (li.dataset.lsid as string) : '';
    if (el.closest('#lstok')) {
      const i = $('#lstin') as HTMLInputElement;
      if (i && i.value.trim()) LISTEN_ANSICHT.anlegen(i.value);
    } else if (el.closest('[data-lshoch]')) LISTEN_ANSICHT.verschieben(id, -1);
    else if (el.closest('[data-lsrunter]')) LISTEN_ANSICHT.verschieben(id, 1);
    else if (el.closest('[data-lsren]')) {
      (LISTEN_ANSICHT as any).umbenennen = id;
      LISTEN_ANSICHT.zeichnen();
      setTimeout(() => ($('#lstren') as HTMLInputElement | null)?.focus(), 30);
    } else if (el.closest('[data-lsrenok]')) {
      const i = $('#lstren') as HTMLInputElement | null;
      if (i) LISTEN_ANSICHT.umbenennenOk(id, i.value);
    } else if (el.closest('[data-lsdel]')) LISTEN_ANSICHT.loeschen(id);
    else if (el.closest('[data-lsbuch]')) LISTEN_ANSICHT.buecherWaehlen(id);
    else if (el.closest('[data-lsfilter]')) {
      const l = S.ls[id];
      if (l) {
        planReset('tag:' + l.n);
        setTab();
        render();
      }
    }
  });
  document.addEventListener('keydown', e => {
    const el = e.target as HTMLElement;
    if (!el) return;
    if (el.id === 'lstren' && e.key === 'Escape') {
      e.preventDefault();
      LISTEN_ANSICHT.abbrechen();
      return;
    }
    if (e.key !== 'Enter') return;
    if (el.id === 'lstin') {
      e.preventDefault();
      ($('#lstok') as HTMLElement | null)?.click();
    } else if (el.id === 'lstren') {
      e.preventDefault();
      (document.querySelector('[data-lsrenok]') as HTMLElement | null)?.click();
    }
  });
}
