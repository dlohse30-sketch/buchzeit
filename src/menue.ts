/* BuchZeit – menue (Etappe 53): verbindet das ☰ mit der sichtbaren Ansicht. Überall gibt es „Stand aktualisieren“
   und „Buch hinzufügen“, den Rest liefert die Ansicht selbst (aktionen()). */
import {t} from './sprache.js';
import {aktiveAnsicht} from './ansicht.js';
import {MENUE} from './speeddial.js';
import type {SpeedDialAktion} from './speeddial.js';
import {KOPF} from './heroheader.js';
import {standOeffnen} from './stand.js';
import {HINZUFUEGEN} from './hinzufuegen.js';
import {guideGo} from './anleitung.js';

export function menueAktionen(): SpeedDialAktion[] {
  const a = aktiveAnsicht();
  return [
    {id: 'stand', text: t('sd.stand'), symbol: 'stoppuhr', tun: () => standOeffnen()},
    {id: 'buch', text: t('sd.buch'), symbol: 'plus', tun: () => HINZUFUEGEN.zeigen(a ? a.buchZiel : 'monat')},
    ...(a ? a.aktionen() : [])
  ];
}
export function init() {
  MENUE.quelle = menueAktionen;
  MENUE.binden();
  KOPF.binden();
  document.getElementById('syncb')?.addEventListener('click', () => guideGo({tab: 'set', open: 'Speichern'}));
}
