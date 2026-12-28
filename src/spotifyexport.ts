/* BuchZeit – spotifyexport: Spotify-Datenexport übernehmen (Etappe 20, Version .29).
   Liest YourLibrary.json (gespeicherte Hörbücher und Alben) und den Hörverlauf (StreamingHistory*.json aus den
   Kontodaten oder Streaming_History_Audio_*.json aus dem erweiterten Verlauf) – einzeln oder als ZIP.
   Hörbücher: eigene Felder (audiobook_title …) oder Alben, deren Titel wie Kapitel aussehen („Kapitel 1.1 – …“).
   Musik wird übersprungen. Vorher zeigt die App „schon vorhanden · neu · geändert“ und die Hörtage. */
import {t} from './sprache.js';
import {S, today} from './grundlagen.js';
import {dkey} from './erfolge.js';
import {ask, toast} from './fenster.js';
import {change} from './speichern.js';
import {buchAus, importPlan} from './fremdimport.js';
import type {Eintrag} from './fremdimport.js';

type Roh = Record<string, unknown>;
export type SpoBuch = {title: string; author: string; album: boolean; saved: boolean; ms: number; last: string};
export type SpoErgebnis = {buecher: SpoBuch[]; tage: Record<string, number>; musik: number};

const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const KAP =
  /^(kapitel|chapter|глава|teil|part|track|folge|cd)\s*\d|^\d+(\.\d+)?\s*[-–:]\s|\s[-–]\s(kapitel|chapter|глава)\b/i;
/** Titel eines Hörbuchs ohne Zusätze wie „(ungekürzt)“ */
const sauber = (x: string) => x.replace(/\s*[([](ungekürzt|gekürzt|unabridged|abridged)[)\]]\s*/gi, ' ').trim();
const schluessel = (x: string) =>
  sauber(x)
    .toLowerCase()
    .replace(/\(.*$/, '')
    .replace(/[^a-z0-9äöüßа-яё]+/g, ' ')
    .trim();

/** ZIP-Datei im Browser entpacken (nur die JSON-Dateien; „deflate“ über DecompressionStream) @param buf */
export async function zipJson(buf: ArrayBuffer): Promise<{name: string; text: string}[]> {
  const v = new DataView(buf),
    u8 = new Uint8Array(buf),
    out: {name: string; text: string}[] = [];
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      e = i;
      break;
    }
  if (e < 0) return out;
  const n = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const dec = new TextDecoder();
  for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const meth = v.getUint16(p + 10, true),
      size = v.getUint32(p + 20, true),
      nl = v.getUint16(p + 28, true),
      xl = v.getUint16(p + 30, true),
      cl = v.getUint16(p + 32, true),
      off = v.getUint32(p + 42, true),
      name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + xl + cl;
    if (!/\.json$/i.test(name)) continue;
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true),
      raw = u8.subarray(start, start + size);
    let bytes: Uint8Array;
    if (meth === 0) bytes = raw;
    else if (meth === 8 && typeof DecompressionStream !== 'undefined') {
      const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(st).arrayBuffer());
    } else continue;
    out.push({name: name.split('/').pop() || name, text: dec.decode(bytes)});
  }
  return out;
}

/** Dateien des Exports auswerten (ohne Browser testbar) @param dateien Name und Text jeder JSON-Datei */
export function spotifyAuswerten(dateien: {name: string; text: string}[]): SpoErgebnis | null {
  const B = new Map<string, SpoBuch>(),
    tage: Record<string, number> = {},
    alben = new Map<string, {title: string; author: string; kap: number; alle: number}>();
  let erkannt = false,
    musik = 0;
  const buch = (title: string, author: string, album: boolean) => {
    const k = schluessel(title);
    if (!k) return null;
    let b = B.get(k);
    if (!b) B.set(k, (b = {title: sauber(title), author, album, saved: false, ms: 0, last: ''}));
    if (!b.author && author) b.author = author;
    return b;
  };
  const verlauf: {title: string; author: string; album: boolean; ms: number; ts: string}[] = [];
  for (const f of dateien) {
    let j: unknown;
    try {
      j = JSON.parse(f.text);
    } catch (e) {
      continue;
    }
    if (Array.isArray(j)) {
      for (const r of j as Roh[]) {
        if (!r || typeof r !== 'object') continue;
        const ms = +(r.ms_played ?? r.msPlayed) || 0,
          ts = s(r.ts) || s(r.endTime);
        if (!ts) continue;
        erkannt = true;
        const hb = s(r.audiobook_title) || s(r.audiobookName) || s(r.audiobook_name);
        if (hb) {
          verlauf.push({title: hb, author: s(r.audiobook_author) || '', album: false, ms, ts});
          continue;
        }
        if (s(r.episode_name) || s(r.episodeName) || s(r.podcastName)) continue;
        const tr = s(r.master_metadata_track_name) || s(r.trackName),
          al = s(r.master_metadata_album_album_name) || s(r.albumName),
          ar = s(r.master_metadata_album_artist_name) || s(r.artistName);
        if (!tr) continue;
        /* Kontodaten haben kein Album: Hörbuch-Kapitel „Kapitel 3 – Oliver Twist“ tragen den Buchtitel im Namen */
        const titel = al || (KAP.test(tr) ? tr.replace(/^.*?[-–:]\s*/, '').trim() : '');
        if (!titel) {
          musik++;
          continue;
        }
        const a = alben.get(schluessel(titel)) || {title: titel, author: ar, kap: 0, alle: 0};
        a.alle++;
        if (KAP.test(tr)) a.kap++;
        alben.set(schluessel(titel), a);
        verlauf.push({title: titel, author: ar, album: true, ms, ts});
      }
    } else if (j && typeof j === 'object') {
      const o = j as Roh;
      const hb = (Array.isArray(o.audiobooks) ? o.audiobooks : []) as Roh[];
      for (const r of hb) {
        const ti = s(r.name) || s(r.title) || s(r.audiobook);
        const au = Array.isArray(r.authors) ? (r.authors as unknown[]).map(s).join(', ') : s(r.author) || s(r.authors);
        const b = ti && buch(ti, au, false);
        if (b) b.saved = true;
        erkannt = true;
      }
      if (Array.isArray(o.albums) || Array.isArray(o.tracks)) erkannt = true;
      for (const r of (Array.isArray(o.tracks) ? o.tracks : []) as Roh[]) {
        const al = s(r.album),
          tr = s(r.track);
        if (!al) continue;
        const a = alben.get(schluessel(al)) || {title: al, author: s(r.artist), kap: 0, alle: 0};
        a.alle++;
        if (KAP.test(tr)) a.kap++;
        alben.set(schluessel(al), a);
      }
      for (const r of (Array.isArray(o.albums) ? o.albums : []) as Roh[]) {
        const al = s(r.album);
        if (!al) continue;
        const a = alben.get(schluessel(al)) || {title: al, author: s(r.artist), kap: 0, alle: 0};
        (a as {saved?: boolean}).saved = true;
        alben.set(schluessel(al), a);
      }
    }
  }
  if (!erkannt) return null;
  /* Album = Hörbuch, wenn mindestens die Hälfte der bekannten Titel wie Kapitel heißt oder der Name es sagt */
  const istHb = (k: string) => {
    const a = alben.get(k);
    if (!a) return false;
    return (a.alle && a.kap / a.alle >= 0.5) || /hörbuch|audiobook|ungekürzt|unabridged|аудиокнига/i.test(a.title);
  };
  for (const [k, a] of alben) {
    if (!istHb(k)) continue;
    const b = buch(a.title, a.author, true);
    if (b && (a as {saved?: boolean}).saved) b.saved = true;
  }
  for (const v of verlauf) {
    const k = schluessel(v.title);
    if (v.album && !istHb(k)) {
      musik++;
      continue;
    }
    const b = buch(v.title, v.author, v.album);
    if (!b) continue;
    b.ms += v.ms;
    const d = new Date(v.ts.includes('T') ? v.ts : v.ts.replace(' ', 'T') + 'Z');
    if (isNaN(+d)) continue;
    const day = dkey(d);
    if (day > b.last) b.last = day;
    tage[day] = (tage[day] || 0) + v.ms / 60000;
  }
  for (const k in tage) tage[k] = Math.round(tage[k]);
  for (const k in tage) if (!tage[k]) delete tage[k];
  return {buecher: [...B.values()], tage, musik};
}

/** Einträge für den gemeinsamen Import (wie Goodreads & Co.): gehört → läuft, nur gespeichert → Merkliste */
export function spoEintraege(R: SpoErgebnis): Eintrag[] {
  return R.buecher
    .filter(b => b.ms >= 60000 || b.saved)
    .map((b): Eintrag => ({
      title: b.title,
      author: b.author,
      series: '',
      medium: 'hoer',
      fmt: '',
      umfang: 0,
      status: b.ms >= 60000 ? 'run' : 'open',
      done: '',
      rating: 0,
      owned: undefined as boolean | undefined,
      rel: '',
      isbn: '',
      wish: b.ms < 60000
    }));
}

/** Spotify-Export übernehmen @param dateien Dateien aus der Auswahl (JSON oder ZIP) */
export async function spotifyImport(dateien: File[]): Promise<boolean> {
  const T: {name: string; text: string}[] = [];
  for (const f of dateien) {
    if (/\.zip$/i.test(f.name) || f.type === 'application/zip') T.push(...(await zipJson(await f.arrayBuffer())));
    else T.push({name: f.name, text: await f.text()});
  }
  const R = spotifyAuswerten(T);
  if (!R) {
    toast(t('se.keine'));
    return false;
  }
  const L = spoEintraege(R),
    P = importPlan(L);
  /* Hörkalender: nur Tage im Zeitraum des Kalenders; vorhandene Werte bleiben, wenn sie größer sind */
  const grenze = dkey(new Date(Date.now() - 419 * 864e5)),
    neuTage = Object.entries(R.tage).filter(([k, v]) => k >= grenze && k <= today() && v > (S.log[k] || 0));
  if (!P.neu.length && !P.geaendert.length && !neuTage.length) {
    toast(t('se.alles', {n: P.gleich.length}));
    return true;
  }
  const bsp = (a: string[]) => (a.length ? ` (${a.slice(0, 3).join(', ')}${a.length > 3 ? ' …' : ''})` : '');
  const nW = P.neu.filter(e => e.wish).length;
  const msg =
    `${t('fi.stand', {a: P.gleich.length, b: P.neu.length, c: P.geaendert.length})}\n\n` +
    (P.neu.length
      ? `${t('fi.neu')}${bsp(P.neu.map(e => '„' + e.title + '“'))}: ${t('fi.nHoer', {n: P.neu.length})}${nW ? `, ${t('fi.davonMerk', {n: nW})}` : ''}. `
      : '') +
    (P.geaendert.length ? `${t('fi.geaendert')}${bsp(P.geaendert.map(x => '„' + x.b.title + '“'))}. ` : '') +
    (neuTage.length ? t('se.tage', {n: neuTage.length}) + ' ' : '') +
    (R.musik ? t('se.musik', {n: R.musik}) + ' ' : '') +
    t('m.undo');
  if (!(await ask(t('se.frage'), msg, t('allg.uebernehmen')))) return true;
  const alb = new Set(R.buecher.filter(b => b.album).map(b => schluessel(b.title)));
  change(() => {
    for (const e of P.neu) {
      const b = buchAus(e);
      b.src = 'spo';
      if (alb.has(schluessel(e.title))) b.spoT = 'album';
      S.books.push(b);
    }
    for (const {b, d} of P.geaendert) Object.assign(b, d);
    for (const [k, v] of neuTage) S.log[k] = v;
  });
  toast(t('se.ok', {a: P.neu.length, b: P.geaendert.length, c: neuTage.length}));
  return true;
}
