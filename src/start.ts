/* BuchZeit – start: zuletzt geladen; öffnet die App, bei einem Kurzbefehl direkt im passenden Reiter */
import {start} from './speichern.js';
import {V} from './zustand.js';
import {setTab} from './bearbeiten.js';
import {DEMO} from './grundlagen.js';
import {demoStart} from './probe.js';

/* Kurzbefehle (manifest.webmanifest → shortcuts): ./?tab=wish usw. */
export const REITER = ['plan', 'wish', 'stats', 'series', 'ach', 'set'];
export function reiterAusAdresse(search: string): string {
  const t = new URLSearchParams(search).get('tab') || '';
  return REITER.includes(t) ? t : '';
}
/* .40: Link „Mit Beispieldaten ansehen“ von der Infoseite: ./?probe=1 */
export const probeAusAdresse = (search: string) => new URLSearchParams(search).get('probe') === '1';

export function init() {
  const t = reiterAusAdresse(location.search);
  if (t) {
    V.tab = t;
    setTab();
    try {
      history.replaceState(null, '', location.pathname);
    } catch (e) {}
  }
  const probe = probeAusAdresse(location.search);
  if (probe)
    try {
      history.replaceState(null, '', location.pathname);
    } catch (e) {}
  start();
  /* eigener Plan bleibt unberührt – die Beispieldaten laufen getrennt (wie „Ausprobieren“) */
  if (probe && !DEMO) demoStart();
}
