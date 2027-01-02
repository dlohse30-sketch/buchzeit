/* BuchZeit – naechsterbandfenster (30.12., „Nächster Band – Stufe 1“): Fenster zur Katalogsuche nach dem nächsten
   Band einer Reihe. Rechnen und Suchen machen die Fachklassen in naechsterband.ts; hier nur Anzeige und Übernehmen.
   Läuft nur auf Klick; übernommen wird nur, was du auswählst (Merkliste oder Wunschliste). */
import {wishEnd} from './grundlagen.js';
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import {t} from './sprache.js';
import {S, esc, fdate, mk, serKey, today} from './grundlagen.js';
import {WM, WY} from './modell.js';
import {Fenster, toast} from './fenster.js';
import {change} from './speichern.js';

import {glLists} from './wunsch.js';
import {Reihe} from './reihe.js';
import {REIHEN_REGELN, REIHEN_ZUSAETZE} from './reihen.js';
import {naechsterBand} from './pullliste.js';

import {coverUebernehmen} from './scanner.js';

import {BAND_SUCHE, PRUEFUNGEN, ReihenAnfrage} from './naechsterband.js';
import type {BandErgebnis, BandKandidat, NaechsterBandSuche, KatalogPruefungen} from './naechsterband.js';

export class NaechsterBandFenster extends Fenster {
  ergebnis: BandErgebnis | null = null;
  constructor(
    readonly anfrage: ReihenAnfrage,
    private suche: NaechsterBandSuche = BAND_SUCHE,
    private pruefungen: KatalogPruefungen = PRUEFUNGEN
  ) {
    super('nband');
  }
  /** Anfrage für eine Reihe der Bibliothek @param k Reihen-Schlüssel */
  static fuer(k: string) {
    return new Reihe(
      k,
      S.books.filter(b => !b.reOf && serKey(b) === k),
      REIHEN_REGELN
    ).anfrage();
  }
  private kopf() {
    const a = this.anfrage;
    return `<h2>${t('nb.titel', {n: a.nummer, k: esc(a.reihe)})}</h2>${a.medium === 'hoer' ? `<p class="meta">${t('nb.hoerHinweis')}</p>` : ''}`;
  }
  /** öffnen und suchen */
  async start() {
    this.oeffnen(`${this.kopf()}<p class="meta" id="nbstat">${t('nb.sucht')}</p>`);
    const e = await this.suche.suche(this.anfrage, today());
    if (!this.offen()) return e;
    this.ergebnis = e;
    if (!e.gestoert)
      this.pruefungen.merken(this.anfrage.reihe, {am: e.am, n: this.anfrage.nummer, anzahl: e.kandidaten.length});
    this.zeigen();
    return e;
  }
  private zeile(k: BandKandidat, i: number) {
    const tr = k.treffer,
      heute = today();
    const meta = [
      isNaN(k.nummer) ? t('nb.unsicher') : t('rh.band', {n: k.nummer}),
      k.erscheintNoch(heute) ? t('nb.erscheint', {d: fdate(k.datum)}) : tr.jahr,
      k.sprache ? t(k.sprache === 'de' ? 'nb.de' : 'nb.en') : '',
      t('nb.quelle', {q: esc(k.quelle)})
    ].filter(Boolean);
    const L = glLists();
    const wunsch = L.length
      ? L.map(
          ([id, l]) =>
            `<button type="button" class="btn" data-nbadd="wunsch" data-gl="${esc(id)}" data-i="${i}">🎁 ${esc(l.n)}</button>`
        ).join('')
      : `<button type="button" class="btn" data-nbadd="wunsch" data-i="${i}">🎁 ${t('m.wl1')}</button>`;
    return `<li>${tr.cover ? `<img class="scov" src="${esc(tr.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b>${esc(tr.title)}</b>${tr.author ? ` – ${esc(tr.author)}` : ''}<div class="meta">${meta.join(' · ')}</div><div class="acts"><button type="button" class="btn pri" data-nbadd="merk" data-i="${i}">${t('f.aufMerk')}</button>${wunsch}</div></div></li>`;
  }
  /** Ergebnis anzeigen */
  zeigen() {
    const e = this.ergebnis;
    if (!e) return;
    const L = e.kandidaten;
    const text = e.gestoert ? t('nb.gestoert') : L.length ? '' : t('nb.nichts');
    this.oeffnen(
      `${this.kopf()}${text ? `<p class="meta" id="nbstat">${text}</p>` : ''}${L.length ? `<ul class="dl sres nbl">${L.map((k, i) => this.zeile(k, i)).join('')}</ul>` : ''}<div class="acts"><button type="button" class="btn" id="nbmanu">${t(L.length ? 'nb.keinPassender' : 'nb.manuell')}</button></div>`
    );
  }
  /** Kandidat als Buch anlegen (Merkliste oder Wunschliste) @param i @param ziel merk | wunsch @param gl Liste */
  uebernehmen(i: number, ziel: string, gl?: string) {
    const k = this.ergebnis && this.ergebnis.kandidaten[i];
    if (!k) return null;
    const a = this.anfrage,
      tr = k.treffer,
      lese = a.medium === 'lese';
    const b = mk({
      title: tr.title,
      author: tr.author || a.autor,
      medium: a.medium || 'hoer',
      umfang: lese ? tr.umfang : 0,
      isbn: lese ? tr.isbn : '',
      series: `${a.reihe} ${isNaN(k.nummer) ? a.nummer : k.nummer}`,
      src: lese ? '' : S.defSrc,
      year: WY,
      month: WM,
      pinned: true,
      order: wishEnd(),
      ...(ziel === 'wunsch' ? {gift: true} : {}),
      ...(k.erscheintNoch(today()) ? {rel: k.datum} : {})
    });
    change(() => {
      S.books.push(b);
      if (ziel === 'wunsch' && gl && S.gl[gl]) S.gl[gl].add(b.id);
    });
    coverUebernehmen(b.id, tr);
    this.schliessen();
    toast(t(ziel === 'wunsch' ? 'sc.okWunsch' : 'sc.okMerk', {t: tr.title}));
    render();
    return b;
  }
  /** nichts Passendes: wie bisher selbst anlegen */
  manuell() {
    this.schliessen();
    openSheet(null, naechsterBand(this.anfrage.reihe));
  }
}

/** Zeile „im Katalog geprüft am …“ für die Reihen-Ansicht @param k */
export function pruefungHTML(k: string) {
  const p = PRUEFUNGEN.von(k);
  if (!p) return '';
  return `<span class="meta">${t('nb.geprueft', {d: fdate(p.am), x: t(p.anzahl ? 'nb.erg1' : 'nb.erg0')})}</span>`;
}
/** Knopf für die Reihen-Ansicht @param k @param n gesuchte Nummer */
export function suchKnopfHTML(k: string, n: number) {
  return `<button type="button" class="lnk" data-nbsuch="${esc(k)}">${t('nb.suchen', {n})}</button>`;
}

let aktiv: NaechsterBandFenster | null = null;
export const nbFenster = () => aktiv;
export function init() {
  /* Knopf und Prüfdatum in der Reihen-Ansicht (beendete Reihen ohne Knopf) */
  REIHEN_ZUSAETZE.anmelden({
    knoepfe: (k, n, st) => (st === 'end' ? '' : suchKnopfHTML(k, n)),
    zeile: k => pruefungHTML(k)
  });
  document.addEventListener('click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement;
    const s = tg.closest('[data-nbsuch]') as HTMLElement;
    if (s) {
      aktiv = new NaechsterBandFenster(NaechsterBandFenster.fuer(s.dataset.nbsuch));
      aktiv.start();
      return;
    }
    if (!aktiv || !aktiv.offen()) return;
    const a = tg.closest('[data-nbadd]') as HTMLElement;
    if (a) aktiv.uebernehmen(+a.dataset.i, a.dataset.nbadd, a.dataset.gl);
    else if (tg.id === 'nbmanu') aktiv.manuell();
  });
}
