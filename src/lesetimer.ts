/* BuchZeit – lesetimer: Lese-Timer Start/Stopp → Seiten pro Stunde (Etappe 17).
   Der laufende Timer liegt nur auf dem Gerät (localStorage), die Sitzungen (Tag, Seiten, Minuten) in der Bibliothek
   und gehen mit Sicherung und Drive mit. Aus den letzten Sitzungen misst die App das Lesetempo (S.leseTempo.sph). */
import {S, esc, find, persist, today} from './grundlagen.js';
import {toast} from './fenster.js';

export type Sitzung = {d: string; s: number; m: number};
type Lauf = {id: string; start: number; s0: number};
const KEY = 'buchzeit.timer';

export function laufend(): Lauf | null {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    return o && typeof o.start === 'number' && find(o.id) ? o : null;
  } catch (e) {
    return null;
  }
}
const setzen = (o: Lauf | null) => {
  try {
    if (o) localStorage.setItem(KEY, JSON.stringify(o));
    else localStorage.removeItem(KEY);
  } catch (e) {}
};
/** Minuten seit dem Start @param o @param jetzt */
export const minutenSeit = (o: Lauf, jetzt = Date.now()) => Math.max(0, Math.round((jetzt - o.start) / 60000));
/** Seiten pro Stunde aus Sitzungen (die letzten 20 mit mind. 5 Minuten und Seiten) – 0, wenn keine */
export function sphAus(L: Sitzung[]) {
  const G = L.filter(x => x.m >= 5 && x.s > 0).slice(-20),
    m = G.reduce((a, x) => a + x.m, 0),
    s = G.reduce((a, x) => a + x.s, 0);
  return m ? Math.max(5, Math.min(300, Math.round((s / m) * 60))) : 0;
}
/** Timer für ein Buch starten @param id */
export function starten(id: string) {
  const b = find(id);
  if (!b) return;
  setzen({id, start: Date.now(), s0: b.stand});
  anzeigen();
  toast(`⏱ Lese-Timer läuft – „${b.title}“`);
}
/** Timer anhalten; gibt Buch und Minuten zurück (oder null) */
export function anhalten(jetzt = Date.now()) {
  const o = laufend();
  setzen(null);
  anzeigen();
  return o ? {id: o.id, m: minutenSeit(o, jetzt), s0: o.s0} : null;
}
/** eine Sitzung eintragen und das Lesetempo neu messen @param s Seiten @param m Minuten */
export function sitzungEintragen(s: number, m: number, d = today()) {
  if (!(m > 0)) return 0;
  S.leseSitz = [...(S.leseSitz || []), {d, s: Math.max(0, Math.round(s)), m: Math.round(m)}].slice(-200);
  const sph = sphAus(S.leseSitz);
  if (sph) S.leseTempo.sph = sph;
  persist();
  return sph;
}
let tick: ReturnType<typeof setInterval> | null = null;
/** Anzeige unten („⏱ 0:23 · Stopp“) */
export function anzeigen() {
  const k = document.getElementById('ltim');
  const o = laufend();
  if (!k) return;
  if (!o) {
    k.classList.add('hide');
    if (tick) clearInterval(tick);
    tick = null;
    return;
  }
  const mal = () => {
    const sek = Math.max(0, Math.floor((Date.now() - o.start) / 1000)),
      h = Math.floor(sek / 3600),
      mm = Math.floor((sek % 3600) / 60),
      ss = sek % 60;
    k.innerHTML = `⏱ ${h ? h + ':' + String(mm).padStart(2, '0') : mm}:${String(ss).padStart(2, '0')} · <b>Stopp</b>`;
    k.setAttribute('aria-label', `Lese-Timer für „${esc((find(o.id) || {title: ''}).title)}“ anhalten`);
  };
  k.classList.remove('hide');
  mal();
  if (!tick) tick = setInterval(mal, 1000);
}
/** Zeile fürs Fenster „Heute gelesen“ @param id gewähltes Buch */
export function timerHTML(id: string) {
  const o = laufend(),
    sph = S.leseTempo.sph,
    n = (S.leseSitz || []).filter(x => x.m >= 5 && x.s > 0).length;
  return `<div class="ltw">${
    o && o.id === id
      ? `<button type="button" class="btn" id="ltstop">⏱ Timer anhalten (${minutenSeit(o)} Min.)</button>`
      : o
        ? `<p class="meta">⏱ Der Timer läuft gerade für „${esc((find(o.id) || {title: ''}).title)}“.</p>`
        : `<button type="button" class="btn" id="ltstart" data-lt="${esc(id)}">⏱ Lese-Timer starten</button>`
  }<p class="meta">Lesetempo: ${sph} Seiten pro Stunde${n ? ` (gemessen aus ${n} ${n === 1 ? 'Sitzung' : 'Sitzungen'})` : ' (Schätzung – der Timer misst es genauer)'}</p></div>`;
}
