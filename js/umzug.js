/* BuchZeit – umzug: Die App hieß bis Dezember 2026 „Hörplan“. Beim ersten Start mit dem neuen Namen
   werden die gespeicherten Werte unter die neuen Schlüssel kopiert (die alten bleiben vorerst als Rückfall liegen).
   Läuft als allererstes Modul (siehe main.js) und hängt von nichts ab.
   Nicht übernommen: die Drive-Datei-Kennungen – die App sucht beim nächsten Abgleich „buchzeit.json“,
   findet beim ersten Mal noch „hoerplan.json“, führt zusammen und legt die neue Datei an (drive.js).
   Die Cover zieht cover.js aus dem alten Bildspeicher um. */
export const UMZUG = {
  'hoerplan.v1': 'buchzeit.v1',
  'hoerplan.demo': 'buchzeit.demo',
  'hoerplan.seen': 'buchzeit.seen',
  'hoerplan.det': 'buchzeit.det',
  hpDrive: 'bzDrive',
  hpDriveInit: 'bzDriveInit',
  hpDriveLast: 'bzDriveLast',
  hpDriveTok: 'bzDriveTok',
  hpRst: 'bzRst',
  hpBk: 'bzBk'
};
export function umzug() {
  try {
    if (localStorage.getItem('bzUmzug') === '1') return 0;
    let n = 0;
    for (const [a, b] of Object.entries(UMZUG)) {
      const v = localStorage.getItem(a);
      if (v != null && localStorage.getItem(b) == null) {
        localStorage.setItem(b, v);
        n++;
      }
    }
    localStorage.setItem('bzUmzug', '1');
    return n;
  } catch (e) {
    return 0;
  }
}
umzug();
