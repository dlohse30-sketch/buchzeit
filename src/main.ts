/* BuchZeit – main: lädt alle Teile und startet sie in fester Reihenfolge (init) */
import './aufraeumen.js'; /* zuerst: Reste vom alten Namen „Hörplan“ entfernen */
import './text.js'; /* wird nur geladen (kein init) */
import './ocr.js'; /* wird nur geladen (kein init) */
import * as m_geraet from './geraet.js';
import './grundlagen.js'; /* wird nur geladen (kein init) */
import './fenster.js'; /* wird nur geladen (kein init) */
import * as m_speichern from './speichern.js';
import * as m_ansichten from './ansichten.js';
import * as m_buchfenster from './buchfenster.js';
import * as m_planliste from './planliste.js';
import * as m_reiter from './reiter.js';
import * as m_sicherung from './sicherung.js';
import * as m_bedienung from './bedienung.js';
import * as m_tempo from './tempo.js';
import * as m_import from './import.js';
import * as m_erfolge from './erfolge.js';
import * as m_auswertung from './auswertung.js';
import * as m_quellen from './quellen.js';
import * as m_hoerstand from './hoerstand.js';
import * as m_reihen from './reihen.js';
import * as m_spiel from './spiel.js';
import * as m_aufgaben from './aufgaben.js';
import * as m_anleitung from './anleitung.js';
import * as m_neues from './neues.js';
import * as m_drive from './drive.js';
import * as m_probe from './probe.js';
import * as m_einfach from './einfach.js';
import * as m_sammelband from './sammelband.js';
import * as m_merkliste from './merkliste.js';
import * as m_verlauf from './verlauf.js';
import * as m_wunsch from './wunsch.js';
import * as m_cover from './cover.js';
import * as m_lesetagebuch from './lesetagebuch.js';
import * as m_scanner from './scanner.js';
import * as m_naechsterband from './naechsterbandfenster.js';
import * as m_kieinstellung from './kieinstellung.js';
import * as m_erinnerung from './erinnerung.js';
import * as m_pullliste from './pullliste.js';
import * as m_erscheinungen from './erscheinungsfenster.js';
import * as m_listen from './listenansicht.js';
import * as m_buchextras from './buchextras.js';
import * as m_entdecken from './entdecken.js';
import * as m_stand from './stand.js';
import * as m_hinzufuegen from './hinzufuegen.js';
import * as m_menue from './menue.js';
import * as m_migration from './migration.js';
import * as m_vertrauen from './vertrauen.js';
import * as m_buchungsfenster from './buchungsfenster.js';
import * as m_exportfenster from './exportfenster.js';
import * as m_einstellungen from './einstellungen.js';
import * as m_tour from './tour.js';
import * as m_tiers from './tiers.js';
import * as m_filterleiste from './filterleiste.js';
import * as m_coverfenster from './coverfenster.js';
import * as m_auswahlfenster from './auswahlfenster.js';
import * as m_testzugang from './testzugang.js';
import * as m_start from './start.js';
import * as m_planansicht from './planansicht.js';
import * as m_statistikansicht from './statistikansicht.js';
/* die Ansichten melden sich an, bevor ein Teil den Reiter setzt */
m_ansichten.ansichtenAnmelden();
for (const m of [
  m_geraet,
  m_speichern,
  m_ansichten,
  m_planansicht,
  m_statistikansicht,
  m_buchfenster,
  m_planliste,
  m_reiter,
  m_sicherung,
  m_bedienung,
  m_tempo,
  m_import,
  m_erfolge,
  m_auswertung,
  m_quellen,
  m_hoerstand,
  m_hinzufuegen,
  m_menue,
  m_migration,
  m_vertrauen,
  m_exportfenster,
  m_buchungsfenster,
  m_reihen,
  m_spiel,
  m_aufgaben,
  m_anleitung,
  m_neues,
  m_drive,
  m_probe,
  m_einfach,
  m_sammelband,
  m_merkliste,
  m_verlauf,
  m_wunsch,
  m_cover,
  m_lesetagebuch,
  m_scanner,
  m_naechsterband,
  m_kieinstellung,
  m_erinnerung,
  m_pullliste,
  m_erscheinungen,
  m_listen,
  m_buchextras,
  m_entdecken,
  m_stand,
  m_einstellungen,
  m_tour,
  m_tiers,
  m_filterleiste,
  m_coverfenster,
  m_auswahlfenster,
  m_testzugang,
  m_start
])
  m.init();
