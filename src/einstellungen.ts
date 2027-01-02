/* BuchZeit – einstellungen: Einstellungen aufgeräumt (Etappe 19).
   Profil mit Live-Vorschau, Hören/Lesen/beides, Ausblenden statt Löschen, Suchfeld, „Einrichtung wiederholen“. */
import {render} from './anschluss.js';
import {vertrauenZeigen} from './vertrauen.js';
import type {Schluessel} from './lang/de.js';
import {de} from './lang/de.js';
import {$, S, hrs, persist} from './grundlagen.js';
import {openOnboard} from './einfach.js';
import {lesePace} from './tempo.js';
import {SPRACHEN, SPRACHNAME, beiWechsel, domUebersetzen, setzeSprache, sprache, t} from './sprache.js';
import type {Sprache} from './sprache.js';
import {monateFuellen} from './grundlagen.js';
import {ANSICHT, SCHRIFTEN, THEMEN} from './ansichtszustand.js';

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
  /* .38: Ansicht vorn, Sprache hinten – die Erfolge stehen jetzt unter „Erinnerungen & Extras“ */
  teile.unshift(t(S.ui === 'custom' ? 'ui.custom' : S.simple() ? 'h.einfach' : 'h.alle_funktionen'));
  teile.push(SPRACHNAME[sprache()]);
  return teile.join(' · ');
}
/** .38: Zusammenfassung „Erinnerungen & Extras“ – nur, was in der Ansicht eingeschaltet ist */
export function extraText() {
  const an = (b: boolean) => t(b ? 'allg.an' : 'allg.aus'),
    teile: string[] = [];
  if (S.hat('erinnerung')) teile.push(t('sv.erin', {x: an(!!(S.erin && S.erin.an))}));
  if (S.hat('erfolge'))
    teile.push(
      S.gam !== false
        ? t('pr.aufgaben', {x: t(profilMedium() === 'hoer' ? 'pr.hoeren' : QM[S.qMed || 'hoer'] || 'pr.hoeren')})
        : t('pr.erfolgeAus')
    );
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
/** Hell/Dunkel und Schriftgröße (Etappe 65) */
export function darstellungZeigen() {
  const chip = (art: string, w: string | number, an: boolean, text: string) =>
      `<button type="button" class="chip" data-${art}="${w}" aria-pressed="${an}">${text}</button>`,
    a = document.getElementById('themaseg'),
    b = document.getElementById('schriftseg');
  if (!a || !b) return;
  a.innerHTML = THEMEN.map(x => chip('thema', x, x === ANSICHT.thema, t(('az.' + x) as Schluessel))).join('');
  b.innerHTML = SCHRIFTEN.map(x => chip('schrift', x, x === ANSICHT.schrift, x + ' %')).join('');
}
export function einstellungenZeigen() {
  spracheZeigen();
  darstellungZeigen();
  vertrauenZeigen();
  const sv = document.getElementById('sv_prof');
  if (!sv) return;
  sv.textContent = profilText();
  const m = profilMedium();
  for (const x of document.querySelectorAll('#defmed [data-defmed]'))
    x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.defmed === m));
  /* Ausblenden statt Löschen: wer nur liest, sieht keine Hör-Einstellungen */
  const nurLesen = m === 'lese';
  for (const x of document.querySelectorAll('#vset .hoeronly')) x.classList.toggle('hide', nurLesen);
  const mt = document.getElementById('mtan') as HTMLInputElement | null;
  if (mt) mt.checked = S.hint.minisAn;
  sucheAnwenden();
}
/** Suchfeld: passende Einträge zeigen und aufklappen, Bereiche ohne Treffer ausblenden.
    .38: Jeder Bereich kennt Suchwörter (data-sq, z. B. „Backup“) – ein Treffer darüber zeigt den ganzen Bereich. */
export function sucheAnwenden() {
  const q = (($('#setq') as HTMLInputElement) || {value: ''}).value.trim().toLowerCase();
  const vset = document.getElementById('vset');
  if (!vset) return;
  vset.classList.toggle('sucht', !!q);
  let n = 0;
  const wort = (d: Element) => {
    const sq = d.querySelector(':scope > .sdb[data-sq]') as HTMLElement | null;
    if (!sq) return '';
    const k = sq.dataset.sq as Schluessel;
    return (t(k) + ' ' + (de[k] || '')).toLowerCase();
  };
  for (const d of vset.querySelectorAll('details.setd') as NodeListOf<HTMLDetailsElement>) {
    const bereich = d.parentElement && (d.parentElement.closest('details.setd') as HTMLElement | null);
    const ganz = (x: Element | null) => !!x && !!q && wort(x).includes(q);
    const hit = !q || d.textContent.toLowerCase().includes(q) || ganz(d) || ganz(bereich);
    d.classList.toggle('qaus', !hit);
    if (q && hit) {
      if (!d.dataset.qo) d.dataset.qo = d.open ? '1' : '0';
      d.open = true;
      if (!bereich) n++;
    } else if (!q && d.dataset.qo) {
      d.open = d.dataset.qo === '1';
      delete d.dataset.qo;
    }
  }
  const an = document.getElementById('anbox');
  if (q && an && (an.textContent + ' ' + t('az.sq')).toLowerCase().includes(q)) n++;
  const nn = document.getElementById('setqn');
  if (nn) nn.classList.toggle('hide', !q || n > 0);
}
export function init() {
  /* Sprache: beim Start feste Texte übersetzen, beim Wechsel alles neu zeichnen */
  document.documentElement.lang = sprache();
  if (sprache() !== 'de') domUebersetzen();
  beiWechsel(() => {
    monateFuellen();
    render();
  });
  document.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const lg = t.closest('[data-lang]') as HTMLElement;
    if (lg && (SPRACHEN as readonly string[]).includes(lg.dataset.lang || '')) {
      setzeSprache(lg.dataset.lang as Sprache);
      return;
    }
    const az = t.closest('#anbox [data-thema],#anbox [data-schrift]') as HTMLElement;
    if (az) {
      const {thema, schrift} = az.dataset;
      ANSICHT.setzen({thema, schrift: schrift ? +schrift : undefined});
      ANSICHT.anwenden(document.documentElement);
      darstellungZeigen();
      const neu = document.querySelector(
        thema ? `#themaseg [data-thema="${thema}"]` : `#schriftseg [data-schrift="${schrift}"]`
      ) as HTMLElement | null;
      if (neu) neu.focus();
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
  /* .38: Wird ein Eintrag in einem Bereich geöffnet (Anleitung „Zeigen“, Was ist neu), öffnet sich der Bereich mit */
  document.addEventListener(
    'toggle',
    (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (!d.open || !d.matches || !d.matches('#vset details.setd')) return;
      for (
        let p = d.parentElement && d.parentElement.closest('details');
        p;
        p = p.parentElement && p.parentElement.closest('details')
      )
        (p as HTMLDetailsElement).open = true;
    },
    true
  );
}
