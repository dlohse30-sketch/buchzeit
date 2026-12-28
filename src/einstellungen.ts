/* BuchZeit – einstellungen: Einstellungen aufgeräumt (Etappe 19).
   Profil mit Live-Vorschau, Hören/Lesen/beides, Ausblenden statt Löschen, Suchfeld, „Einrichtung wiederholen“. */
import type {Schluessel} from './lang/de.js';
import {$, S, hrs, persist} from './grundlagen.js';
import {openOnboard} from './einfach.js';
import {lesePace} from './tempo.js';
import {SPRACHEN, SPRACHNAME, beiWechsel, domUebersetzen, setzeSprache, sprache, t} from './sprache.js';
import type {Sprache} from './sprache.js';
import {monateFuellen} from './grundlagen.js';
import {chipsZeigen, render} from './ansichten.js';

const MED: Record<string, Schluessel> = {hoer: 'pr.hoeren', lese: 'pr.lesen', beide: 'h.beides'};
const QM: Record<string, Schluessel> = {hoer: 'pr.hoeren', lese: 'pr.lesen', beide: 'pr.gemischt'};
export const hatLeseBuch = () => S.books.some(b => b.medium === 'lese');
export const hatHoerBuch = () => S.books.some(b => b.medium !== 'lese');
/** Medium des Profils: gewählt, sonst aus den Büchern */
export function profilMedium(): 'hoer' | 'lese' | 'beide' {
  if (S.defMed === 'hoer' || S.defMed === 'lese' || S.defMed === 'beide') {
    /* hat jemand „nur Lesen“ gewählt, aber Hörbücher (z. B. per Drive), gilt beides */
    if (S.defMed === 'lese' && hatHoerBuch()) return 'beide';
    if (S.defMed === 'hoer' && hatLeseBuch()) return 'beide';
    return S.defMed;
  }
  return hatLeseBuch() ? (hatHoerBuch() ? 'beide' : 'lese') : 'hoer';
}
/** Vorschau im Titel: „Beides · 1 Std./Tag · 30 S./Tag · Aufgaben: gemischt“ */
export function profilText() {
  const m = profilMedium(),
    teile: string[] = [t(MED[m])];
  /* wirksames Tempo (gemessen, eigener Wert oder Ziel) – wie unter „Tempo und Umplanen“ */
  const pv = (($('#pacev') || {textContent: ''}).textContent || '').split('≈')[0].replace(/\s+/g, ' ').trim();
  const pt = ' ' + t('e.proTag');
  if (m !== 'lese') teile.push(pv.includes(pt) ? pv.replace(pt, '/' + t('e.tag')) : hrs(S.perDay) + '/' + t('e.tag'));
  if (m !== 'hoer') teile.push(Math.round(lesePace().d) + ' ' + t('e.s') + '/' + t('e.tag'));
  if (S.gam) teile.push(t('pr.aufgaben', {x: t(m === 'hoer' ? 'pr.hoeren' : QM[S.qMed || 'hoer'] || 'pr.hoeren')}));
  else teile.push(t('pr.erfolgeAus'));
  return teile.join(' · ');
}
/** Sprachschalter aus der zentralen Liste SPRACHEN */
export function spracheZeigen() {
  const el = document.getElementById('langseg');
  if (!el) return;
  const a = sprache();
  el.innerHTML = SPRACHEN.map(
    s =>
      `<button type="button" class="chip" data-lang="${s}" aria-pressed="${s === a}" lang="${s}">${SPRACHNAME[s]}</button>`
  ).join('');
}
export function einstellungenZeigen() {
  spracheZeigen();
  const sv = document.getElementById('sv_prof');
  if (!sv) return;
  sv.textContent = profilText();
  const m = profilMedium();
  for (const x of document.querySelectorAll('#defmed [data-defmed]'))
    x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.defmed === m));
  /* Ausblenden statt Löschen: wer nur liest, sieht keine Hör-Einstellungen */
  const nurLesen = m === 'lese';
  for (const x of document.querySelectorAll('#vset .hoeronly')) x.classList.toggle('hide', nurLesen);
  sucheAnwenden();
}
/** Suchfeld: passende Einträge zeigen und aufklappen, Gruppen ohne Treffer ausblenden */
export function sucheAnwenden() {
  const q = (($('#setq') as HTMLInputElement) || {value: ''}).value.trim().toLowerCase();
  const vset = document.getElementById('vset');
  if (!vset) return;
  vset.classList.toggle('sucht', !!q);
  let n = 0;
  for (const d of vset.querySelectorAll('details.setd') as NodeListOf<HTMLDetailsElement>) {
    const hit = !q || d.textContent.toLowerCase().includes(q);
    d.classList.toggle('qaus', !hit);
    if (q && hit) {
      if (!d.dataset.qo) d.dataset.qo = d.open ? '1' : '0';
      d.open = true;
      n++;
    } else if (!q && d.dataset.qo) {
      d.open = d.dataset.qo === '1';
      delete d.dataset.qo;
    }
  }
  /* Gruppen-Überschriften: nur, wenn darunter (bis zur nächsten) etwas sichtbar ist */
  for (const h of vset.querySelectorAll('h3.sgrp') as NodeListOf<HTMLElement>) {
    let el = h.nextElementSibling,
      vis = false;
    while (el && !el.matches('h3.sgrp')) {
      if (el.matches('details.setd') && !el.classList.contains('qaus')) vis = true;
      el = el.nextElementSibling;
    }
    h.classList.toggle('qaus', !!q && !vis);
  }
  const nn = document.getElementById('setqn');
  if (nn) nn.classList.toggle('hide', !q || n > 0);
}
export function init() {
  /* Sprache: beim Start feste Texte übersetzen, beim Wechsel alles neu zeichnen */
  document.documentElement.lang = sprache();
  if (sprache() !== 'de') domUebersetzen();
  beiWechsel(() => {
    monateFuellen();
    chipsZeigen();
    render();
  });
  document.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const lg = t.closest('[data-lang]') as HTMLElement;
    if (lg && (SPRACHEN as readonly string[]).includes(lg.dataset.lang || '')) {
      setzeSprache(lg.dataset.lang as Sprache);
      return;
    }
    const b = t.closest('[data-defmed]') as HTMLElement;
    if (b) {
      const v = b.dataset.defmed;
      if (v === 'hoer' || v === 'lese' || v === 'beide') {
        S.defMed = v;
        persist();
        einstellungenZeigen();
      }
      return;
    }
    if (t.id === 'obagain') openOnboard();
  });
  document.addEventListener('input', (e: Event) => {
    if ((e.target as HTMLElement).id === 'setq') sucheAnwenden();
  });
}
