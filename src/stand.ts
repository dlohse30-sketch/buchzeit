/* BuchZeit – stand: „Stand aktualisieren“ im ☰ (Etappe 19, 53).
   Nur Hörbücher → Hörstand, nur Bücher zum Lesen → „Heute gelesen“, beides → Umschalter oben im Fenster,
   geöffnet wird das zuletzt benutzte Medium. */
import {openStand} from './anschluss.js';
import {hatHoer, hatLese} from './standwahl.js';

import {GERAET} from './ablage.js';

import {leseSheet} from './lesetagebuch.js';

const KEY = 'buchzeit.standmed';
export function zuletzt(): 'hoer' | 'lese' {
  try {
    return GERAET.text(KEY) === 'lese' ? 'lese' : 'hoer';
  } catch (e) {
    return 'hoer';
  }
}
const merken = (m: 'hoer' | 'lese') => {
  try {
    GERAET.textSetzen(KEY, m);
  } catch (e) {}
};
/** Knopf „Stand“: passendes Fenster öffnen @param m Medium (sonst automatisch) */
export function standOeffnen(m?: 'hoer' | 'lese') {
  const med = m || (hatHoer() && hatLese() ? zuletzt() : hatLese() && !hatHoer() ? 'lese' : 'hoer');
  merken(med);
  if (med === 'lese') leseSheet();
  else openStand();
}
/* ☰ (und Lese-Timer) über die Tab-Leiste schieben, solange sie unten im Bild steht – sonst verdeckt das ☰ „Erfolge“ */
export function fabAusweichen() {
  const nav = document.querySelector('nav.tabs'),
    fab = document.getElementById('menuk'),
    lt = document.getElementById('ltim');
  if (!nav || !fab) return;
  const r = nav.getBoundingClientRect(),
    f = fab.getBoundingClientRect(),
    fUnten = f.bottom - (parseFloat(fab.style.getPropertyValue('--fy')) || 0),
    fOben = fUnten - f.height,
    ueber = r.top < fUnten && r.bottom > fOben ? fUnten - r.top + 8 : 0;
  const y = ueber > 0 ? -ueber : 0;
  fab.style.setProperty('--fy', String(y));
  fab.style.transform = y ? `translateY(${y}px)` : '';
  const ml = document.getElementById('menul');
  if (ml) ml.style.transform = y ? `translateY(${y}px)` : '';
  if (lt) lt.style.transform = y ? `translateY(${y}px)` : '';
}
export function init() {
  let r = 0;
  const neu = () => {
    if (!r) r = requestAnimationFrame(() => ((r = 0), fabAusweichen()));
  };
  window.addEventListener('scroll', neu, {passive: true});
  window.addEventListener('resize', neu);
  setTimeout(fabAusweichen, 300);
  document.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const s = t.closest('[data-stmed]') as HTMLElement;
    if (s) standOeffnen(s.dataset.stmed === 'lese' ? 'lese' : 'hoer');
  });
}
