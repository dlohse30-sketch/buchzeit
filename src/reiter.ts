/* BuchZeit – reiter: die Reiterleiste (Etappe 54). Die Ansichten melden sich beim Start an; dieses Modul kennt nur die Liste */
import {render} from './anschluss.js';
import {ANSICHTEN} from './ansicht.js';

import {V} from './zustand.js';
/* ---------- Bedienelemente ---------- */
export function setTab() {
  for (const b of document.querySelectorAll('[data-tab]'))
    b.setAttribute('aria-selected', String(b.dataset.tab === V.tab));
  for (const a of ANSICHTEN.values()) a.umschalten();
  /* .46: für die Gestaltung je Reiter (z. B. schmaler Kopf in der Statistik) */
  for (const c of [...document.body.classList]) if (c.startsWith('reiter-')) document.body.classList.remove(c);
  document.body.classList.add('reiter-' + V.tab);
}

export function init() {
  document.querySelector('nav.tabs').addEventListener('click', (e: any) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    V.tab = b.dataset.tab;
    setTab();
    render();
  });
  /* Reiter mit Pfeiltasten wechseln (Tastatur, Bildschirmleser) */
  document.querySelector('nav.tabs').addEventListener('keydown', (e: any) => {
    const T = [...document.querySelectorAll('nav.tabs [data-tab]')],
      i = T.indexOf(e.target);
    if (i < 0) return;
    const j = ({ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: T.length - 1} as any)[e.key];
    if (j == null) return;
    e.preventDefault();
    const n = T[(j + T.length) % T.length];
    n.focus();
    n.click();
  });
}
