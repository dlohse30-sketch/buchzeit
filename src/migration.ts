/* BuchZeit – migration (Etappe 55): Bekommt die App neue abgeglichene Felder, bittet sie nach dem Update einmal um eine
   neue Sicherung. Alte Geräte bleiben durch den DriveSchutz abwärtskompatibel, umgestellt wird nichts. */
import {GERAET} from './ablage.js';
import {KENNUNG} from './schutz.js';
import {t} from './sprache.js';
import {$, DEMO, S, store} from './grundlagen.js';
import {ask} from './fenster.js';
import {bkDownload} from './bearbeiten.js';

const KEY = 'buchzeit.bkhv';
export class SyncMigrationsDienst {
  /** Stand des Datenmodells (gleich der Kennung in den Drive-Dateien) */ readonly schemaVersion = KENNUNG;
  get letzterBackupHinweisVersion() {
    try {
      return +(GERAET.text(KEY) || 0) || 0;
    } catch (e) {
      return this.schemaVersion;
    }
  }
  gemerkt() {
    try {
      GERAET.textSetzen(KEY, String(this.schemaVersion));
    } catch (e) {}
  }
  /** einmal je Datenmodell, nur wenn es etwas zu sichern gibt */
  faellig(hatBuecher: boolean) {
    return hatBuecher && this.letzterBackupHinweisVersion < this.schemaVersion;
  }
}
export const MIGRATION = new SyncMigrationsDienst();
const frei = () =>
  ['#ov', '#ov2', '#cf'].every(x => $(x).classList.contains('hide')) && !document.getElementById('tourb');
/** einmaliger Hinweis „Bitte neue Sicherung erstellen“ */
export async function backupHinweis() {
  if (DEMO || window.__bzNoBk) return false;
  if (!S.books.length) {
    MIGRATION.gemerkt(); /* frisch eingerichtet: nichts zu sichern */
    return false;
  }
  if (!MIGRATION.faellig(true)) return false;
  MIGRATION.gemerkt();
  if (await ask(t('mg.titel'), t('mg.text'), t('mg.sichern'), t('allg.spaeter'))) bkDownload();
  return true;
}
export function init() {
  /* nach „Was ist neu“ und Tour, sobald kein Fenster offen ist */
  const warten = (n: number) => {
    if (store.mode !== 'loading' && frei()) backupHinweis();
    else if (n < 200) setTimeout(() => warten(n + 1), 1500);
  };
  setTimeout(() => warten(0), 6000);
}
