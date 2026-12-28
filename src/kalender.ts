/* BuchZeit – kalender: Termine als Kalender-Datei (.ics) mit Erinnerung (Etappe 14c).
   Ohne Server und ohne Konto: Die Datei öffnet der Kalender des Handys, die Erinnerung kommt von dort. */
import {PF} from './plattform.js';

const esc = (s: string) =>
  String(s || '')
    .replace(/[\\,;]/g, m => '\\' + m)
    .replace(/\n/g, '\\n');
const tag = (d: string) => d.replace(/-/g, '');
/** Kalender-Text für einen ganztägigen Termin; Erinnerung `vorher` Tage vorher um 9 Uhr */
export function icsText(o: {titel: string; datum: string; text?: string; vorher?: number; uid?: string}): string {
  const [y, m, d] = o.datum.split('-').map(Number),
    n = new Date(Date.UTC(y, m - 1, d + 1)),
    ende = `${n.getUTCFullYear()}${String(n.getUTCMonth() + 1).padStart(2, '0')}${String(n.getUTCDate()).padStart(2, '0')}`,
    jetzt = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z$/, 'Z'),
    v = Math.max(0, Math.round(o.vorher ?? 2));
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BuchZeit//DE',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${o.uid || 'bz-' + tag(o.datum) + '-' + Math.random().toString(36).slice(2)}@buchzeit`,
    `DTSTAMP:${jetzt}`,
    `DTSTART;VALUE=DATE:${tag(o.datum)}`,
    `DTEND;VALUE=DATE:${ende}`,
    `SUMMARY:${esc(o.titel)}`,
    ...(o.text ? [`DESCRIPTION:${esc(o.text)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(o.titel)}`,
    `TRIGGER:-P${v}DT15H`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  ].join('\r\n');
}
/** Kalender-Datei speichern bzw. teilen */
export async function icsSpeichern(
  name: string,
  o: {titel: string; datum: string; text?: string; vorher?: number; uid?: string}
) {
  await PF.speichern(name.replace(/[^\wäöüÄÖÜß-]+/g, '-') + '.ics', icsText(o));
}
