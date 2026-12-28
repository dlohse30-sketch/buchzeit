/* BuchZeit – aufraeumen: Reste vom alten Namen „Hörplan“ (bis Dezember 2026) entfernen.
   Läuft als allererstes Modul (siehe main.js) und hängt von nichts ab.
   Gelöscht wird nur, wenn der neue Stand da ist. Die alten Drive-Dateien entfernt drive.js nach einem
   erfolgreichen Abgleich, den alten Cover-Speicher cover.js. Alte Sicherungsdateien lassen sich weiter laden. */
export const ALT = [
  'hoerplan.v1',
  'hoerplan.demo',
  'hoerplan.seen',
  'hoerplan.det',
  'hpDrive',
  'hpDriveId',
  'hpDriveVer',
  'hpDriveInit',
  'hpDriveLast',
  'hpDriveTok',
  'hpRst',
  'hpCovId',
  'hpCovVer',
  'hpBk',
  'bzUmzug'
];
export function aufraeumen() {
  try {
    /* nur wenn der neue Stand gespeichert ist (oder es gar keinen alten gibt) */
    if (localStorage.getItem('buchzeit.v1') == null && localStorage.getItem('hoerplan.v1') != null) return 0;
    let n = 0;
    for (const k of ALT)
      if (localStorage.getItem(k) != null) {
        localStorage.removeItem(k);
        n++;
      }
    return n;
  } catch (e) {
    return 0;
  }
}
aufraeumen();
