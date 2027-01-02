import {anschliessen} from './anschluss.js';
import {qMerge} from './anschluss.js';
import {saveLocal} from './anschluss.js';
import {render} from './anschluss.js';
import {KOPF} from './heroheader.js';
import {ABGLEICH, GERAET, VERLAUF} from './ablage.js';
import {t} from './sprache.js';
import {tagesWerte} from './bibliothek.js';
import {buchungenZusammen} from './buchungen.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – drive: Abgleich über Google Drive (versteckter App-Ordner).
   Die Daten liegen als eine Datei „buchzeit.json“ im App-Ordner des eigenen Drive.
   Jedes Gerät liest die Datei, führt sie mit seinen eigenen Änderungen zusammen und schreibt sie zurück. */
import {Book, EINDRUECKE} from './modell.js';
import {logFixMerge} from './grundlagen.js';
import {covClean, covCount, covDirty, covDirtySet, covMerge, covMitZusatz, covOut} from './cover.js';
import {DriveSchutz, KENNUNG} from './schutz.js';

import {PF} from './plattform.js';
import {Listenverzeichnis} from './listen.js';
import {TierListe} from './tierliste.js';
import {$, DEMO, S, esc, extraOut, loadExtra, loadPace, mk, paceOut, pending, pf, today} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {SP, bkCheck, logMax} from './speichern.js';

import {renderSet} from './mehransicht.js';

export const GCID = '535487701591-t4bm2dkoacmr5o3a8kpo2ur1td3tcq6c.apps.googleusercontent.com';
export const DSCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DFILE = 'buchzeit.json',
  CFILE = 'buchzeit-cover.json'; /* Cover: eigene Datei, damit der Abgleich des Plans klein und schnell bleibt */
/* Dateien vom alten Namen „Hörplan“: werden nach einem erfolgreichen Abgleich einmal gelöscht */
export const ALT_FILES = ['hoerplan.json', 'hoerplan-cover.json'];
export const dget = (k: string) => {
  try {
    return GERAET.text(k);
  } catch (e) {
    return null;
  }
};
export const dset = (k: string, v: string) => {
  try {
    v == null ? GERAET.entfernen(k) : GERAET.textSetzen(k, v);
  } catch (e) {}
};
export let DRV: any;

/* ---------- Anmeldung (Google Identity Services, über die Plattform) ---------- */
export function driveToken(interactive: boolean) {
  if (DRV.tok && Date.now() < DRV.exp - 60000) return Promise.resolve(DRV.tok);
  /* Ohne Tippen nie ein Google-Fenster öffnen: Als installierte App springt das sonst zwischen App und Anmeldung hin und her */
  if (!interactive) return Promise.reject({code: 'auth'});
  DRV.authing = true;
  return PF.googleZugang(GCID, DSCOPE)
    .then(z => {
      DRV.tok = z.token;
      DRV.exp = z.ablauf;
      dset('bzDriveTok', JSON.stringify({t: DRV.tok, e: DRV.exp}));
      return DRV.tok;
    })
    .finally(() => {
      DRV.authing = false;
    });
}
export function dropToken() {
  DRV.tok = null;
  DRV.exp = 0;
  dset('bzDriveTok', null);
}

/* ---------- Drive-Schnittstelle ---------- */
export async function dfetch(url: RequestInfo | URL, opt: RequestInit & Record<string, any> = {}) {
  const r = await fetch(url, {...opt, headers: {...(opt.headers || {}), Authorization: 'Bearer ' + DRV.tok}});
  if (r.status === 401) {
    dropToken();
    throw {code: 'auth'};
  }
  if (r.status === 404) throw {code: 'missing'};
  if (!r.ok) {
    /* Google drosselt: 429 oder 403 mit „rateLimitExceeded“ – später erneut versuchen */
    const t = r.status === 403 ? await r.text().catch(() => '') : '';
    if (r.status === 429 || /rate ?limit/i.test(t)) throw {code: 'busy', status: r.status};
    throw {code: 'http', status: r.status};
  }
  return r;
}
export async function dFind(name = DFILE) {
  const q = encodeURIComponent(`name='${name}' and trashed=false`);
  const r = await dfetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,version,modifiedTime)&orderBy=modifiedTime desc`
  );
  const j = await r.json();
  return (j.files && j.files[0]) || null;
}
export async function dMeta(id: string) {
  const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,version`);
  return r.json();
}
export async function dRead(id: string) {
  const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
  const t = await r.text();
  let d;
  try {
    d = JSON.parse(t);
  } catch (e) {
    throw {code: 'bad'};
  }
  if (!d || typeof d !== 'object' || Array.isArray(d) || (d.books != null && !Array.isArray(d.books)))
    throw {code: 'bad'};
  return d;
}
export async function dCreate(body: string, name = DFILE) {
  const b = 'bz' + Math.random().toString(36).slice(2);
  const data = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, parents: ['appDataFolder']})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  const r = await dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version', {
    method: 'POST',
    headers: {'Content-Type': 'multipart/related; boundary=' + b},
    body: data
  });
  return r.json();
}
export async function dWrite(id: string, body: string) {
  const r = await dfetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&fields=id,version`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json'},
    body
  });
  return r.json();
}

/* Alte Drive-Dateien (Name „Hörplan“) endgültig löschen – nur nach erfolgreichem Abgleich mit buchzeit.json */
export async function altWeg() {
  try {
    for (const n of ALT_FILES) {
      const f = await dFind(n);
      if (f) await dfetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, {method: 'DELETE'});
    }
    dset('bzAltWeg', '1');
  } catch (e) {}
}

/* ---------- Cover abgleichen (eigene Datei) ---------- */
export async function covSync() {
  let id = dget('bzCovId'),
    ver = dget('bzCovVer') || '',
    meta = null,
    changed = false;
  if (id)
    try {
      meta = await dMeta(id);
    } catch (e) {
      if (e.code !== 'missing') throw e;
      id = null;
    }
  if (!meta) {
    meta = await dFind(CFILE);
    if (meta) id = meta.id;
  }
  if (meta && String(meta.version) !== ver) {
    const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${meta.id}?alt=media`);
    let d = null;
    try {
      d = JSON.parse(await r.text());
    } catch (e) {}
    if (d && d.c && typeof d.c === 'object') {
      changed = await covMerge(d.c);
      /* Etappe 51: eine ältere Version hat zuletzt geschrieben – Zusatzangaben gleich wieder hochladen */
      if (new DriveSchutz(d).alt && covMitZusatz()) covDirtySet();
    }
    ver = String(meta.version);
  }
  if (covDirty || (!meta && covCount())) {
    const body = JSON.stringify({app: 'buchzeit-cover', v: 1, k: KENNUNG, c: covOut()}),
      r = id ? await dWrite(id, body) : await dCreate(body, CFILE);
    id = r.id;
    ver = String(r.version);
    covClean();
  }
  if (id) dset('bzCovId', id);
  dset('bzCovVer', ver);
  if (changed) render();
}

/* ---------- Zusammenführen ---------- */
export function driveState() {
  return {
    app: 'buchzeit',
    v: 4 /* Format 4: Bücher mit umfang und stand (vorher min und heard) */,
    k: KENNUNG /* Etappe 51: Drive-Schutz, siehe schutz.ts */,
    ts: Date.now(),
    rst: DRV.rst || 0,
    books: S.books,
    settings: {speed: S.speed, col: S.col, ...paceOut(), ...extraOut(), dismissed: S.dismissed}
  };
}
export function driveMerge(rem: any) {
  const local = new Map(S.books.map(b => [b.id, b])),
    schutz = new DriveSchutz(rem),
    nurVorher = new Map(S.tiers.map(x => [x.id, {nur: x.nur, filter: {...x.filter}}] as const));
  const rb = Array.isArray(rem.books) ? rem.books.filter((b: Buchartig) => b && typeof b.id === 'string').map(mk) : [];
  const out = [],
    seen = new Set();
  for (const r of rb) {
    seen.add(r.id);
    const p = pending.get(r.id),
      l = local.get(r.id);
    if (p === 'del') continue;
    if (p === 'set' && l) {
      out.push(l);
      continue;
    }
    if (p === 'upd' && l) {
      const o = schutz.buch({...r}, l, EINDRUECKE);
      for (const f of pf.get(r.id) || []) o[f] = (l as any)[f];
      out.push(mk(o));
      continue;
    }
    out.push(schutz.buch(r, l, EINDRUECKE));
  }
  for (const l of S.books) {
    if (seen.has(l.id)) continue;
    /* nur lokal vorhanden: neu angelegt (behalten) oder auf einem anderen Gerät gelöscht (entfernen) */
    if (pending.get(l.id) === 'set' || !DRV.init) out.push(l);
  }
  S.books = out.map(b => Book.adopt(b));
  const st = rem.settings && typeof rem.settings === 'object' ? rem.settings : {};
  const L = S.log,
    LL = S.leseLog;
  if (!ABGLEICH.offen || !DRV.init) {
    const sp = +st.speed;
    if (sp >= 0.5 && sp <= 4) S.speed = sp;
    loadPace(st);
    loadExtra(st);
    if (st.col && typeof st.col === 'object') S.col = st.col;
    if (Number.isFinite(+st.dismissed)) S.dismissed = +st.dismissed;
  } else {
    if (st.qst && typeof qMerge === 'function')
      try {
        qMerge(st.qst);
      } catch (e) {}
    if (st.ach && typeof st.ach === 'object') S.ach = {...st.ach, ...(S.ach || {})};
  }
  const R = S.log;
  S.log = logMax(R, L)[0];
  S.leseLog = logMax(LL, S.leseLog)[0];
  if (st.leseLog && typeof st.leseLog === 'object') S.leseLog = logMax(S.leseLog, tagesWerte(st.leseLog))[0];
  if (st.log && typeof st.log === 'object') S.log = logMax(S.log, st.log)[0];
  /* Korrekturen immer zusammenführen (auch wenn hier gerade Einstellungen ungespeichert sind) */
  logFixMerge(st.logFix);
  /* .41: Tier-Listen ebenso – je Liste gewinnt die neuere */
  if (Array.isArray(st.tiers))
    S.tiers = TierListe.zusammen(
      S.tiers.map(x => x.json()),
      st.tiers
    );
  schutz.tiers(S.tiers, nurVorher);
  /* weitere Ausgaben immer zusammenführen (je Eintrag der neuere) */
  if (Array.isArray(st.buchungen)) S.buchungen = buchungenZusammen(S.buchungen, st.buchungen);
  /* eigene Listen ebenso (je Liste die neuere; Löschung gewinnt, siehe listen.ts) */
  if (st.ls) S.ls = Listenverzeichnis.zusammen(Listenverzeichnis.json(S.ls), st.ls);
}

/* Ein anderes Gerät hat zurückgesetzt: dessen Stand vollständig übernehmen, nichts zusammenführen */
export function driveAdopt(rem: any) {
  S.books = Array.isArray(rem.books) ? rem.books.filter((b: Buchartig) => b && typeof b.id === 'string').map(mk) : [];
  const st = rem.settings && typeof rem.settings === 'object' ? rem.settings : {};
  S.log = {};
  S.leseLog = {};
  S.ach = null;
  S.qst = {};
  S.recap = -1;
  S.col = {};
  S.dismissed = -1;
  S.tiers = [];
  S.buchungen = [];
  S.ls = {};
  const sp = +st.speed;
  if (sp >= 0.5 && sp <= 4) S.speed = sp;
  loadPace(st);
  loadExtra(st);
  if (st.col && typeof st.col === 'object') S.col = st.col;
  if (Number.isFinite(+st.dismissed)) S.dismissed = +st.dismissed;
  pending.clear();
  pf.clear();
  ABGLEICH.offen = false;
  VERLAUF.leeren();
}

/* ---------- Hinweis: ein anderes Gerät nutzt noch eine alte Version (Etappe 51) ---------- */
/** nur, wenn Drive schon einmal die Kennung trug (sonst ist es bloß der erste Abgleich nach dem eigenen Update);
 * höchstens einmal am Tag */
export function altHinweis() {
  if (dget('bzDriveK') !== '1' || dget('bzDriveAlt') === today()) return;
  dset('bzDriveAlt', today());
  toast(t('dr.altGeraet'));
}

/* ---------- Abgleich ---------- */
export function driveSchedule(ms?: number) {
  if (!DRV.on) return;
  clearTimeout(DRV.timer);
  DRV.timer = setTimeout(() => driveSync(false), ms ?? 1500);
}
export async function driveSync(interactive: boolean) {
  if (!DRV.on) return;
  if (DRV.busy) {
    DRV.again = true;
    return;
  }
  DRV.busy = true;
  DRV.st = 'sync';
  renderDrive();
  const g0 = DRV.gen || 0;
  try {
    await driveToken(interactive);
    let meta = null;
    if (DRV.fid) {
      try {
        meta = await dMeta(DRV.fid);
      } catch (e) {
        if (e.code === 'missing') {
          DRV.fid = null;
        } else throw e;
      }
    }
    if (!meta) {
      meta = await dFind();
      if (meta) {
        DRV.fid = meta.id;
        dset('bzDriveId', meta.id);
      }
    }
    const localDirty = pending.size > 0 || ABGLEICH.offen;
    let changed = false,
      write = localDirty;
    let adopted = false;
    if (!meta || DRV.force) {
      write = true;
    } else if (String(meta.version) !== String(DRV.ver) || !DRV.init) {
      const rem = await dRead(meta.id);
      const before = JSON.stringify([S.books, S.log, extraOut(), paceOut(), S.speed]);
      const rr = +rem.rst || 0;
      if (rr > (DRV.rst || 0) && DRV.init) {
        driveAdopt(rem);
        adopted = true;
      } else driveMerge(rem);
      if (rr > (DRV.rst || 0)) {
        DRV.rst = rr;
        dset('bzRst', String(rr));
      }
      changed = JSON.stringify([S.books, S.log, extraOut(), paceOut(), S.speed]) !== before;
      DRV.ver = String(meta.version);
      /* zurückschreiben, wenn dieses Gerät etwas beigesteuert hat */
      const mine =
        JSON.stringify(driveState().books) !== JSON.stringify((rem.books || []).map(mk)) || localDirty || !DRV.init;
      /* Etappe 51: hat zuletzt eine ältere Version geschrieben, die Datei gleich wieder vollständig hochladen */
      const alt = new DriveSchutz(rem).alt;
      write = adopted ? false : mine || alt;
      if (alt) altHinweis();
      else dset('bzDriveK', '1');
    }
    if (write) {
      const body = JSON.stringify(driveState());
      const r = DRV.fid ? await dWrite(DRV.fid, body) : await dCreate(body);
      DRV.fid = r.id;
      DRV.ver = String(r.version);
      dset('bzDriveId', r.id);
      dset('bzDriveK', '1');
      DRV.force = false;
    }
    dset('bzDriveVer', DRV.ver);
    if ((DRV.gen || 0) === g0) {
      pending.clear();
      pf.clear();
      ABGLEICH.offen = false;
    } else DRV.again = true;
    if (!DRV.init) {
      DRV.init = true;
      dset('bzDriveInit', '1');
    }
    DRV.last = Date.now();
    dset('bzDriveLast', String(DRV.last));
    try {
      await covSync();
    } catch (e) {
      if (e && e.code === 'auth') throw e;
    }
    DRV.st = 'ok';
    DRV.msg = '';
    SP.gesichert(); /* ein erfolgreicher Abgleich zählt als Sicherung */
    bkCheck();
    if (DRV.fid && dget('bzAltWeg') !== '1') altWeg();
    DRV.fails = 0;
    DRV.slow = false;
    saveLocal();
    if (changed) render();
  } catch (e) {
    const c = e && e.code;
    if (c === 'auth') {
      DRV.st = 'auth';
      DRV.msg = t('dr.auth');
    } else if (c === 'http' && e.status === 403) {
      DRV.st = 'err';
      DRV.msg = t('dr.403');
    } else if (c === 'bad') {
      /* nichts überschreiben – die Person entscheidet */
      DRV.st = 'bad';
      DRV.msg = t('dr.bad');
    } else {
      /* keine Verbindung, Serverfehler oder Drosselung: mit wachsendem Abstand erneut versuchen (bis 15 Minuten) */
      DRV.fails = (DRV.fails || 0) + 1;
      DRV.slow = c === 'busy';
      DRV.st = 'off';
      DRV.msg = c === 'busy' ? t('dr.busy') : t('dr.off');
      driveSchedule(Math.min(15 * 60000, (c === 'busy' ? 30000 : 60000) * 2 ** (DRV.fails - 1)));
    }
  } finally {
    DRV.busy = false;
    renderDrive();
    try {
      renderSet();
    } catch (e) {}
    if (DRV.again) {
      DRV.again = false;
      driveSchedule(300);
    }
  }
}
export function driveOn() {
  if (DEMO) {
    toast(t('dr.probe'));
    return;
  }
  DRV.on = true;
  dset('bzDrive', '1');
  driveSync(true);
}
export function driveOff() {
  DRV.on = false;
  dset('bzDrive', null);
  dset('bzDriveId', null);
  dset('bzDriveVer', null);
  dset('bzDriveInit', null);
  dset('bzDriveK', null);
  DRV.fid = null;
  DRV.ver = null;
  DRV.init = false;
  DRV.st = 'idle';
  PF.googleAbmelden(DRV.tok);
  dropToken();
  renderDrive();
  try {
    renderSet();
  } catch (e) {}
  toast(t('dr.getrennt'));
}

/* ---------- Anzeige ---------- */
export const hhmm = (t: string | number | Date) => {
  const d = new Date(t);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
export function driveLine() {
  if (!DRV.on) return t('sv.nurGeraet');
  return (
    (
      {
        sync: t('dr.sync'),
        ok: 'Google Drive · ' + (DRV.last ? hhmm(DRV.last) : t('dr.verbunden')),
        auth: 'Google Drive · ' + t('dr.nichtAbg'),
        off: 'Google Drive · offline',
        err: 'Google Drive · ' + t('dr.fehler'),
        idle: 'Google Drive'
      } as any
    )[DRV.st] || 'Google Drive'
  );
}
export function renderDrive() {
  KOPF.sync(
    DRV.on && !DEMO
      ? {
          art: ['auth', 'err', 'bad', 'off'].includes(DRV.st) ? 'warnung' : DRV.st === 'sync' ? 'laeuft' : 'ok',
          text: driveLine()
        }
      : null
  );
  const box = $('#drvbox');
  if (box) {
    if (DEMO) box.innerHTML = `<div class="box"><b>Google Drive</b><p class="meta">${t('dr.probeInfo')}</p></div>`;
    else if (!DRV.on)
      box.innerHTML = `<div class="box"><b>Google Drive</b><p class="meta">${t('dr.info')}</p><div class="acts"><button class="btn pri" id="drvon">${t('ob.driveVerbinden')}</button></div></div>`;
    else
      box.innerHTML = `<div class="box"><b>${t('dr.verbundenT')}</b><p class="meta">${esc(DRV.msg || (DRV.st === 'sync' ? t('dr.gleicheAb') : DRV.last ? t('dr.zuletzt', {x: hhmm(DRV.last)}) : ''))}</p>${dget('bzDriveAlt') === today() ? `<p class="meta" id="drvalt">${t('dr.altGeraet')}</p>` : ''}<div class="acts"><button class="btn${DRV.st === 'auth' ? ' pri' : ''}" id="drvsync">${t(DRV.st === 'auth' ? 'dr.anmelden' : 'sp2.abgleichen')}</button>${DRV.st === 'bad' ? `<button class="btn" id="drvup">${t('dr.hochladen')}</button>` : ''}<button class="btn" id="drvoff">${t('dr.trennen')}</button></div></div>`;
  }
  /* keine Anmelde-Leiste mehr: Anmelden nur bei Bedarf (Jetzt abgleichen, Hinweis „noch nicht gesichert“) */
}

export function init() {
  DRV = {
    on: !DEMO && dget('bzDrive') === '1',
    rst: +dget('bzRst') || 0,
    force: false,
    st: 'idle',
    msg: '',
    last: +dget('bzDriveLast') || 0,
    tok: null,
    exp: 0,
    fid: dget('bzDriveId'),
    ver: dget('bzDriveVer'),
    init: dget('bzDriveInit') === '1',
    busy: false,
    again: false,
    timer: 0
  };
  try {
    const t = JSON.parse(dget('bzDriveTok') || 'null');
    if (t && t.t && t.e > Date.now() + 60000) {
      DRV.tok = t.t;
      DRV.exp = t.e;
    }
  } catch (e) {}
  document.addEventListener('click', e => {
    const id = e.target && e.target.id;
    if (id === 'drvon') driveOn();
    else if (id === 'drvsync') driveSync(true);
    else if (id === 'drvup')
      ask(t('dr.ersetzenF'), t('dr.ersetzenT'), t('m.ersetzen')).then(ok => {
        if (!ok) return;
        DRV.force = true;
        driveSync(true);
      });
    else if (id === 'drvoff') {
      if (confirm(t('dr.trennenF'))) driveOff();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && DRV.on && !DRV.authing && DRV.st !== 'auth' && DRV.st !== 'bad' && !DRV.slow)
      driveSchedule(200);
  });
  window.addEventListener('online', () => {
    if (DRV.on) driveSchedule(500);
  });
  setInterval(
    () => {
      if (DRV.on && !document.hidden && !DRV.authing && DRV.st !== 'auth' && DRV.st !== 'bad' && !DRV.fails)
        driveSync(false);
    },
    3 * 60 * 1000
  );
  window.addEventListener('load', () => {
    renderDrive();
    if (DRV.on) driveSync(false);
  });
}
anschliessen({
  driveAn: () => !!(DRV && DRV.on),
  driveGeaendert: () => {
    if (!DRV || !DRV.on) return;
    DRV.gen = (DRV.gen || 0) + 1;
    driveSchedule();
  },
  driveAbgleich: mit => void driveSync(mit)
});
