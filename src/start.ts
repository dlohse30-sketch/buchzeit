/* BuchZeit – start: zuletzt geladen; öffnet die App, bei einem Kurzbefehl direkt im passenden Reiter */
import {start} from './speichern.js';
import {V} from './zustand.js';
import {setTab} from './bearbeiten.js';

/* Kurzbefehle (manifest.webmanifest → shortcuts): ./?tab=wish usw. */
export const REITER = ['plan', 'wish', 'stats', 'series', 'ach', 'set'];
export function reiterAusAdresse(search: string): string {
  const t = new URLSearchParams(search).get('tab') || '';
  return REITER.includes(t) ? t : '';
}

export function init() {
  const t = reiterAusAdresse(location.search);
  if (t) {
    V.tab = t;
    setTab();
    try {
      history.replaceState(null, '', location.pathname);
    } catch (e) {}
  }
  start();
}
