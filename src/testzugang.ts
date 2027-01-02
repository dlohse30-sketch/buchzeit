/* BuchZeit – testzugang: Zugang für die automatischen Tests (tests/) und zur Fehlersuche in der Konsole.
   Die App selbst benutzt dieses Objekt nicht. */
import {driveMerge, driveState} from './drive.js';
import {openStand} from './anschluss.js';
import {schonHTML} from './planhelfer.js';
import {toWish, fromWish} from './grundlagen.js';
import {vKey, vName} from './versionen.js';
import {logDelta} from './grundlagen.js';
import {colKids} from './grundlagen.js';
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import {leseEintragen, leseSheet, neuerStand} from './lesetagebuch.js';
import {icsText} from './kalender.js';
import * as SCN from './scanner.js';
import {BAND_SUCHE, PRUEFUNGEN} from './naechsterband.js';
import {NaechsterBandFenster, nbFenster} from './naechsterbandfenster.js';
import {codeAus, openSuche} from './scanner.js';
import {ERSCHEINUNGEN} from './erscheinungsfenster.js';
import {LISTEN_ANSICHT} from './listenansicht.js';
import {ABGLEICH} from './ablage.js';
import {erkennen, setzeSprache, sprache, t as tr} from './sprache.js';
import {genreKey, genreName} from './grundlagen.js';
import {GUIDE, RULES, guideHTML} from './anleitung.js';
import {GUIDE_EN, RULES_EN} from './lang/anleitung.en.js';
import {GUIDE_RU, RULES_RU} from './lang/anleitung.ru.js';
import {erinnerungen, faellig, pruefen} from './erinnerung.js';
import {ankunft, ankunftAusfuehren, baldListe, folgen, naechsterBand} from './pullliste.js';
import {anhalten, laufend, sitzungEintragen, sphAus, starten} from './lesetimer.js';
import {ausgaben, ausgabenSaeulen, kostenProStunde, euro, preisAus} from './ausgaben.js';
import {datumAus, quelleErkennen, titelReihe} from './fremdimport.js';

import {rueckHinweise} from './plankopf.js';
import {MENUE} from './speeddial.js';
import {MIGRATION, backupHinweis} from './migration.js';
import {KOPF} from './heroheader.js';
import {ANSICHT, AnsichtsZustandSpeicher} from './ansichtszustand.js';
import {fertigAm, lesePace} from './tempo.js';
import {NEWS, newsUser, openNews} from './neues.js';
import {giftOrdered} from './wunsch.js';
import {COV, covCut, covDaten, covDetect, covFromFile, covMerge, covOf, covSet, covUrlOk} from './cover.js';
import {
  giftList,
  giftShare,
  giftText,
  giftedSheet,
  glDup,
  glLists,
  glNone,
  tellCands,
  tellShare,
  tellText,
  thankShare
} from './wunsch.js';
import {computePlan} from './tempo.js';
import {ERKENNUNG, KontrastVorverarbeitung, VORBEREITUNG} from './erkennung.js';
import {BeidesPresenter, KARTEN, KartenPresenter} from './praesenter.js';
import {HeftCode} from './werte.js';
import {DnbQuelle, KETTE, QuellenKette, Treffer} from './buchquellen.js';

import {MN, WK, fmt, isWish, spoNeed, view, wishList} from './grundlagen.js';
import {serSet, seriesList} from './reihen.js';
import {pauseText, qState, setPause} from './aufgaben.js';
import {DATEN, importCsv, outCsv, outList} from './datenaustausch.js';
import {weekInfo} from './erfolge.js';
import {previewReplan} from './tempo.js';
import {PLAN_Z, STAT_Z, V} from './zustand.js';
import {parseBooksText, parseColText, parseStandText} from './text.js';
import {Book, MEDIEN, Wunschliste, isbnOk, sterne} from './modell.js';
import {aufraeumen} from './aufraeumen.js';
import {PF, Plattform} from './plattform.js';
import {ANSICHTEN, Ansicht} from './ansicht.js';
import {Fenster, TeilenFenster} from './fenster.js';
import {Karte} from './karte.js';
import {Bibliothek} from './bibliothek.js';
import {Statistik} from './statistik.js';
import {seitText} from './entdecken.js';
import {dAdd} from './aufgaben.js';
import {dayMap, monthCard, showCard} from './auswertung.js';
import {STATISTIK, setStatSub, statMedium} from './statistikansicht.js';
import {StapelQuest} from './spiel.js';
import {collageFenster} from './zitatkarte.js';
import {EXPORT, STRATEGIEN} from './exportbild.js';
import {qrFeld} from './qr.js';
import {exportFenster} from './exportfenster.js';
import {buchungsFenster, kaufFenster} from './buchungsfenster.js';
import {AEHNLICH} from './grundlagen.js';
import {berechneTempo} from './tempofenster.js';
import {LS, S, audBuy, curK, find, heardOf, isOpen, kOf, mk, pending, pf, rem, today} from './grundlagen.js';
import {closeSheet2} from './fenster.js';
import {MIGRATIONEN, SP, bkCheck, change, listenAbgleichen, undo} from './speichern.js';

import {BUCH} from './buchentwurf.js';
import {closeSheet} from './buchfenster.js';
import {exportText, importText} from './sicherung.js';
import {setTab} from './reiter.js';
import {vorigerBand} from './buchformular.js';
import {buildImport} from './import.js';

import {credPlan} from './quellen.js';
import {firstSteps, openOnboard, serCount, setMode, uiRender} from './einfach.js';
import {FENSTER, MINIS, TOUR_FASSUNG, fensterTour, miniStart, tourAuto, tourSchritte, tourStart} from './tour.js';
import {TierListe} from './tierliste.js';
import {Hinweise} from './hinweise.js';
import * as EV from './ereignisse.js';
import {EREIGNISSE} from './ereignisse.js';
import {PLAN} from './planansicht.js';
import {MEHR} from './mehransicht.js';
import {einordnen, neueListe, tierBild} from './tiers.js';
import {standHeard} from './hoerstand.js';
import {
  QT,
  Aufgabe,
  aufgabenVon,
  qCreate,
  qEval,
  qMedOf,
  qMedWahl,
  qKey,
  qLab,
  qTarget,
  qPlanBooks,
  qSave,
  qTasks,
  questEnsure,
  questEvents
} from './aufgaben.js';
import {Abzeichen, LESE_STUFEN, STUFEN, Stufen, achAll} from './spiel.js';
import {MERK} from './merkliste.js';
import {ALLE_BUECHER} from './allebuecher.js';
import {COVER_SERVICE} from './coverservice.js';
import {coverFenster} from './coverfenster.js';
import {covStand} from './cover.js';
import {DRV, altHinweis, driveLine, driveOff, driveOn, driveSync} from './drive.js';
import {demoEnd, demoStart, openReset} from './probe.js';
import {colPseudo, colTot, openSplit} from './sammelband.js';

export function init() {
  window.bz = {
    get S() {
      return S;
    },
    get DRV() {
      return DRV;
    },
    get LS() {
      return LS;
    },
    get pending() {
      return pending;
    },
    get V() {
      return V;
    },
    get tab() {
      return V.tab;
    },
    showTab(t: any) {
      V.tab = t;
      setTab();
      render();
    },
    change,
    mk,
    find,
    today,
    kOf,
    curK,
    render,
    undo,
    exportText,
    importText,
    logDelta,
    isOpen,
    heardOf,
    pf,
    rem,
    closeSheet2,
    closeSheet,
    openSheet,
    openStand,
    standHeard,
    openOnboard,
    tourAuto,
    MINIS,
    FENSTER,
    fensterTour,
    TOUR_FASSUNG,
    miniStart,
    TierListe,
    Hinweise,
    EREIGNISSE,
    EV,
    DATEN,
    PLAN_Z,
    KOPF,
    ANSICHT,
    AnsichtsZustandSpeicher,
    MIGRATION,
    backupHinweis,
    /** Aktion aus dem ☰ ausführen, z. B. 'stand', 'buch', 'umplanen' */
    menue: (id: string) => MENUE.ausfuehren(id),
    openNews,
    STAT_Z,
    PLAN,
    STATISTIK,
    MEHR,
    neueListe,
    einordnen,
    tierBild,
    tourSchritte,
    tourStart,
    firstSteps,
    serCount,
    setMode,
    uiRender,
    openReset,
    buildImport,
    credPlan,
    audBuy,
    questEnsure,
    Aufgabe,
    aufgabenVon,
    Abzeichen,
    STUFEN,
    LESE_STUFEN,
    Stufen,
    achAll,
    qLab,
    qTarget,
    questEvents,
    qTasks,
    qEval,
    qCreate,
    QT,
    qMedOf,
    qMedWahl,
    qPlanBooks,
    qSave,
    qKey,
    colKids,
    colTot,
    colPseudo,
    openSplit,
    demoStart,
    demoEnd,
    driveOn,
    driveOff,
    driveSync,
    altHinweis,
    MERK,
    ALLE_BUECHER,
    COVER_SERVICE,
    coverFenster,
    covStand,
    driveLine,
    SP,
    bkCheck,
    parseBooksText,
    parseStandText,
    parseColText,
    outCsv,
    outList,
    setPause,
    pauseText,
    qState,
    importCsv,
    weekInfo,
    previewReplan,
    computePlan,
    ERKENNUNG,
    BeidesPresenter,
    KARTEN,
    KartenPresenter,
    HeftCode,
    KETTE,
    BAND_SUCHE,
    PRUEFUNGEN,
    NaechsterBandFenster,
    nbFenster,
    isbnSuche: SCN.isbnSuche,
    letzteSuche: () => SCN.letzteSuche,
    coverFehlt: SCN.coverFehlt,
    trefferAnlegen: SCN.trefferAnlegen,
    QuellenKette,
    DnbQuelle,
    Treffer,
    VORBEREITUNG,
    KontrastVorverarbeitung,
    monthCard,
    showCard,
    toWish,
    fromWish,
    wishList,
    isWish,
    spoNeed,
    seriesList,
    MIGRATIONEN,
    serSet,
    WK,
    giftList,
    giftedSheet,
    Book,
    MEDIEN,
    aufraeumen,
    PF,
    ANSICHTEN,
    Ansicht,
    Fenster,
    TeilenFenster,
    Karte,
    Plattform,
    Bibliothek,
    Statistik,
    seitText,
    dAdd,
    dayMap,
    setStatSub,
    statMedium,
    StapelQuest,
    collageFenster,
    EXPORT,
    STRATEGIEN,
    qrFeld,
    exportFenster,
    buchungsFenster,
    kaufFenster,
    kostenProStunde,
    ausgabenSaeulen,
    driveMerge,
    driveState,
    AEHNLICH,
    berechneTempo,
    sterne,
    isbnOk,
    Wunschliste,
    thankShare,
    tellShare,
    tellText,
    tellCands,
    giftOrdered,
    glDup,
    glLists,
    glNone,
    giftText,
    giftShare,
    vName,
    vKey,
    NEWS,
    newsUser,
    get NEWS_N() {
      return NEWS.filter(n => newsUser(n) && vKey(n.v) > vKey('2026-12-23-9')).length;
    },
    COV,
    covSet,
    covOf,
    covDaten,
    covMerge,
    covUrlOk,
    covDetect,
    covFromFile,
    covCut,
    exportTextCov: () => exportText(true),
    leseEintragen,
    icsText,
    codeAus,
    erkennen,
    genreName,
    guideHTML,
    anleitungZahl: () => [
      GUIDE.length,
      GUIDE_EN.length,
      RULES.length,
      RULES_EN.length,
      GUIDE.map(g => g.s.length + (g.tip || []).length).join(),
      GUIDE_EN.map(g => g.s.length + (g.tip || []).length).join(),
      GUIDE_RU.length,
      RULES_RU.length,
      GUIDE_RU.map(g => g.s.length + (g.tip || []).length).join()
    ],
    genreKey,
    setzeSprache,
    sprache,
    tr,
    fmt,
    MN,
    erinnerungen,
    ankunft,
    anhalten,
    ausgaben,
    euro,
    preisAus,
    laufend,
    sitzungEintragen,
    sphAus,
    starten,
    ankunftAusfuehren,
    baldListe,
    folgen,
    naechsterBand,
    faellig,
    pruefen,
    view,
    openSuche,
    ERSCHEINUNGEN,
    LISTEN_ANSICHT,
    ABGLEICH,
    listenAbgleichen,
    datumAus,
    quelleErkennen,
    titelReihe,
    rueckHinweise,
    schonHTML,
    vorigerBand,
    fertigAm,
    lesePace,
    leseSheet,
    neuerStand,
    get draft() {
      return BUCH.entwurf;
    }
  };
}
