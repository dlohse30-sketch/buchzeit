/* BuchZeit – vertrauen (Etappe 58): Offline-Hinweis, Alter der letzten Sicherung mit abschaltbarer Erinnerung und der
   Feedback-Link (externes Formular je Sprache; die App sendet dabei nichts mit). */
import {GERAET} from './ablage.js';
import {sprache, t, tn} from './sprache.js';
import {$} from './grundlagen.js';
import {SP, bkCheck} from './speichern.js';

const FORMULAR =
  'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=DQSIkWdsW0yxEjajBLZtrQAAAAAAAAAAAAO__Z7sGPhU';
/** Feedback-Formular je App-Sprache (Microsoft Forms) */
export const FEEDBACK = {
  de: FORMULAR + 'N1VESThPMVRaUUxGMUlRNVlLNjhTWFgwTS4u&lang=de-DE',
  en: FORMULAR + 'MDVXNlo0TkpTQzMyTjBWT0VRQ1hMQzlDRy4u&lang=en-US',
  ru: FORMULAR + 'NU9LSVMyTUFaNUNUR0RCN0ZCOUNDVUM3Qy4u&lang=ru-RU'
} as const;
/** volle Tage seit einem Zeitpunkt (ms) */
export const tageSeit = (at: number, jetzt = Date.now()) => Math.max(0, Math.floor((jetzt - at) / 864e5));

/** Zeile „Letzte Sicherung vor 21 Tagen“ (Datei oder erfolgreicher Drive-Abgleich) */
export function sicherungsText() {
  const at = SP.bk.at;
  if (!at) return t('vb.nie');
  const n = tageSeit(at);
  return n ? tn('vb.vor', n, {n}) : t('vb.heute');
}
export function vertrauenZeigen() {
  const s = sprache() as keyof typeof FEEDBACK,
    a = document.getElementById('fbl') as HTMLAnchorElement | null;
  if (a) a.href = FEEDBACK[s] || FEEDBACK.en;
  const b = document.getElementById('bkalt');
  if (b) b.textContent = sicherungsText();
  const c = document.getElementById('bkerin') as HTMLInputElement | null;
  if (c) c.checked = SP.bkErinnern;
}
function offlineZeigen() {
  $('#offb').classList.toggle('hide', navigator.onLine);
}
export function init() {
  offlineZeigen();
  window.addEventListener('online', offlineZeigen);
  window.addEventListener('offline', offlineZeigen);
  document.addEventListener('change', e => {
    const c = e.target as HTMLInputElement;
    if (c.id !== 'bkerin') return;
    SP.bkErinnern = c.checked;
    bkCheck();
  });
  try {
    if (GERAET.text('buchzeit.bkaus') === '1') bkCheck();
  } catch (e) {}
}
