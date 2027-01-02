/* BuchZeit – cover: Cover aus Screenshots der Detailseite ausschneiden und als kleines Bild speichern.
   Die Bilder liegen im eigenen Bildspeicher des Browsers (IndexedDB), getrennt vom Plan, und werden
   über eine eigene Datei im versteckten Drive-Ordner abgeglichen. */
import {t} from './sprache.js';
import {DEMO, S} from './grundlagen.js';
import {V} from './zustand.js';
import {BildAblage} from './ablage.js';
import {frist} from './buchquellen.js';
import {coverZusatz} from './schutz.js';

export const CSIZE = 160,
  CQ = 0.78;
/* ---------- Speicher ---------- */
/** Cover als Webadresse (Ersatz, wenn ein Server das Kopieren nicht erlaubt): nur https und nur bekannte Buch-Dienste */
export const covUrlOk = (d: string) =>
  /^https:\/\/(covers\.openlibrary\.org|[a-z0-9.-]+\.archive\.org|books\.google\.com|books\.googleusercontent\.com)\/[^\s"'<>]*$/i.test(
    d
  );
export const COV = new Map(); /* id → {d: Daten-URL ('' = gelöscht), t: Zeit} */
/* .46: der Bildspeicher selbst liegt in ablage.ts (BildAblage); hier bleibt, was mit Covern passiert.
   Probemodus: eigener Bildspeicher, damit Beispiel-Cover nie zu deinen echten kommen;
   der alte Bildspeicher vom Namen „Hörplan“ wird nach dem Öffnen entfernt. */
let bilder: BildAblage | null = null;
/** der Bildspeicher (erst beim ersten Gebrauch angelegt – DEMO steht dann sicher fest) */
export const BILDER = () =>
  (bilder ||= new BildAblage(DEMO ? 'buchzeit-cover-demo' : 'buchzeit-cover', DEMO ? '' : 'hoerplan-cover'));
export async function covLoad() {
  try {
    await BILDER().alle((k, v: any) => {
      if (v && typeof v.d === 'string') COV.set(k, {...coverZusatz(v), d: v.d, t: +v.t || 0});
    });
  } catch (e) {}
}
export async function covPut(id: string, v: any) {
  COV.set(id, v);
  try {
    await BILDER().setzen(id, v);
  } catch (e) {}
}
export let covDirty = false;
export const covClean = () => (covDirty = false);
export const covDirtySet = () => (covDirty = true);
export const covOf = (id: string) => {
  const v = COV.get(id);
  return v && v.d ? v.d : '';
};
/** Cover setzen @param zusatz kurze Zusatzangaben: ba = Cover der Buchausgabe, ph = Platzhalter (siehe schutz.ts) */
export async function covSet(id: string, d: string, zusatz: Record<string, string | number | boolean> = {}) {
  await covPut(id, {...(d ? coverZusatz(zusatz) : {}), d: d || '', t: Date.now()});
  covDirty = true;
  try {
    const m = await import('./drive.js');
    if (m.DRV && m.DRV.on) m.driveSchedule(1500);
  } catch (e) {}
}
/* Abgleich: je Buch gilt der neuere Stand (auch Löschungen) */
export async function covMerge(o: Record<string, any>) {
  let ch = false;
  if (!o || typeof o !== 'object') return false;
  for (const id in o) {
    const v = o[id];
    if (
      !v ||
      typeof v.d !== 'string' ||
      v.d.length > 200000 ||
      (v.d && !/^data:image\/(jpeg|png|webp);base64,/.test(v.d) && !covUrlOk(v.d))
    )
      continue;
    const l = COV.get(id);
    if (!l || (+v.t || 0) > l.t) {
      await covPut(id, {...coverZusatz(v), d: v.d, t: +v.t || 0});
      ch = true;
    }
  }
  return ch;
}
/* Für Drive und Sicherung: nur Bücher, die es noch gibt (gelöschte Cover als Löschvermerk) */
export function covOut() {
  const ids = new Set(S.books.map(b => b.id)),
    o: Record<string, any> = {};
  for (const [id, v] of COV) if (ids.has(id) || !v.d) o[id] = v;
  return o;
}
/** gibt es Cover mit Zusatzangaben? (Drive-Schutz: eine ältere Version hätte sie beim Schreiben verworfen) */
export const covMitZusatz = () => [...COV.values()].some(v => Object.keys(coverZusatz(v)).length > 0);
export const covCount = () => [...COV.values()].filter(v => v.d).length;

/* ---------- Ausschneiden ---------- */
export async function fileBitmap(file: any) {
  if (window.createImageBitmap)
    try {
      return await createImageBitmap(file);
    } catch (e) {}
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      ok(im);
    };
    im.onerror = no;
    im.src = u;
  });
}
/* Lage des Covers finden: der größte „unruhige“ Block (Bild) im oberen Teil des Screenshots;
   Text sind dünne Streifen, Hintergründe sind ruhig. Ergebnis in Pixeln des Originals oder null. */
export function covDetect(img: any) {
  const iw = img.width,
    ih = img.height,
    w = 180,
    sc = w / iw,
    h = Math.round(ih * sc),
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', {willReadFrequently: true});
  x.drawImage(img, 0, 0, w, h);
  const D = x.getImageData(0, 0, w, h).data,
    busy = new Uint8Array(w * h);
  for (let y = 0; y < h - 1; y++)
    for (let i = 0; i < w - 1; i++) {
      const p = (y * w + i) * 4,
        q = p + 4,
        r = p + w * 4;
      const g =
        Math.abs(D[p] - D[q]) +
        Math.abs(D[p + 1] - D[q + 1]) +
        Math.abs(D[p + 2] - D[q + 2]) +
        Math.abs(D[p] - D[r]) +
        Math.abs(D[p + 1] - D[r + 1]) +
        Math.abs(D[p + 2] - D[r + 2]);
      busy[y * w + i] = g > 28 ? 1 : 0;
    }
  /* Zeilen mit vielen unruhigen Punkten, längster zusammenhängender Lauf im oberen 75 % */
  const lim = Math.round(h * 0.75),
    rowOk = (y: number) => {
      let n = 0;
      for (let i = 0; i < w; i++) n += busy[y * w + i];
      return n > w * 0.18;
    };
  let best = [0, 0],
    st = -1,
    gap = 0;
  for (let y = 0; y <= lim; y++) {
    const ok = y < lim && rowOk(y);
    if (ok) {
      if (st < 0) st = y;
      gap = 0;
    } else if (st >= 0) {
      if (++gap > 2 || y === lim) {
        const e = y - gap;
        if (e - st > best[1] - best[0]) best = [st, e];
        st = -1;
        gap = 0;
      }
    }
  }
  const [y0, y1] = best,
    rh = y1 - y0 + 1;
  if (rh < w * 0.25) return null;
  /* Spalten im Lauf */
  const col = new Array(w).fill(0);
  for (let y = y0; y <= y1; y++) for (let i = 0; i < w; i++) col[i] += busy[y * w + i];
  let x0 = -1,
    x1 = -1;
  for (let i = 0; i < w; i++)
    if (col[i] > rh * 0.25) {
      if (x0 < 0) x0 = i;
      x1 = i;
    }
  if (x0 < 0) return null;
  const rw = x1 - x0 + 1;
  if (rw < w * 0.25 || rw / rh > 1.35 || rh / rw > 1.35) return null;
  const s = Math.min(rw, rh),
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  return {x: (cx - s / 2) / sc, y: (cy - s / 2) / sc, s: s / sc};
}
/* Ausschnitt → kleines JPEG */
export function covCut(img: any, r: any) {
  const c = document.createElement('canvas');
  c.width = c.height = CSIZE;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, r.x, r.y, r.s, r.s, 0, 0, CSIZE, CSIZE);
  return c.toDataURL('image/jpeg', CQ);
}
/* Vorgabe, wenn nichts erkannt wird: Mitte oben, halbe Breite */
export const covDefault = (img: any) => ({x: img.width * 0.26, y: img.height * 0.13, s: img.width * 0.48});
/** Cover aus dem Netz (Buchsuche) als eigenes quadratisches Bild: ganz sichtbar, Rand in der Durchschnittsfarbe.
 * Klappt das Laden nicht (kein CORS), null. @param url Bildadresse */
export async function covAusUrl(url: string): Promise<string | null> {
  try {
    const ac = new AbortController(),
      z = setTimeout(() => ac.abort(), frist()); /* 30.12.: auch das Cover-Laden hat eine Frist */
    const r = await fetch(url, {mode: 'cors', signal: ac.signal}).finally(() => clearTimeout(z));
    if (!r.ok) return null;
    const bl = await r.blob();
    if (!/^image\//.test(bl.type) || bl.size < 800) return null; /* 1×1-Platzhalter u. ä. */
    const img = await createImageBitmap(bl);
    if (img.width < 20 || img.height < 20) return null;
    const c = document.createElement('canvas');
    c.width = c.height = CSIZE;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, 1, 1);
    const p = x.getImageData(0, 0, 1, 1).data;
    x.fillStyle = `rgb(${p[0]},${p[1]},${p[2]})`;
    x.fillRect(0, 0, CSIZE, CSIZE);
    const f = Math.min(CSIZE / img.width, CSIZE / img.height),
      w = img.width * f,
      h = img.height * f;
    x.drawImage(img, (CSIZE - w) / 2, (CSIZE - h) / 2, w, h);
    return c.toDataURL('image/jpeg', CQ);
  } catch (e) {
    return null;
  }
}
export async function covFromFile(file: ImageBitmapSource | MediaSource) {
  const img = await fileBitmap(file),
    r = covDetect(img);
  return {img, r: r || covDefault(img), auto: !!r};
}

/* ---------- Auswahl im Import und im Buch ---------- */
export function covPick(i: any, c: any) {
  return `<span class="covp"><img src="${covCut(c.img, c.r)}" alt="Cover" class="cv cvl" data-covimg="${i}"><span><label class="chk"><input type="checkbox" data-cov="${i}"${c.auto ? ' checked' : ''}> ${t('cv.ueb')}</label>${c.auto ? '' : `<small class="meta">${t('cv.unsicher')}</small>`}<button type="button" class="lnk" data-covadj="${i}">${t('f.covAdj')}</button></span></span><span class="covs hide" data-covsl="${i}">${covSliders(c, i)}</span>`;
}
export const covSliders = (c: any, i: string) => {
  const w = c.img.width,
    h = c.img.height,
    v = (k: string) => Math.round(c.r[k]);
  return `<label class="f">Links/rechts<input type="range" class="rng" data-covk="x" data-covi="${i}" min="0" max="${w}" value="${v('x')}"></label>
  <label class="f">Oben/unten<input type="range" class="rng" data-covk="y" data-covi="${i}" min="0" max="${h}" value="${v('y')}"></label>
  <label class="f">Größe<input type="range" class="rng" data-covk="s" data-covi="${i}" min="${Math.round(w * 0.15)}" max="${w}" value="${v('s')}"></label>`;
};
/* Regler bewegen: Ausschnitt im Bild halten und Vorschau erneuern */
export function covSlide(c: any, k: string | number, val: string | number) {
  c.r[k] = +val;
  c.r.s = Math.min(c.r.s, c.img.width, c.img.height);
  c.r.x = Math.max(0, Math.min(c.r.x, c.img.width - c.r.s));
  c.r.y = Math.max(0, Math.min(c.r.y, c.img.height - c.r.s));
  return covCut(c.img, c.r);
}
/** Cover für HTML (src-Attribut, maskiert): Bilddaten oder erlaubte Webadresse, sonst '' */
export const covSrc = (id: string) => {
  const d = covOf(id);
  if (!d || (!/^data:image\//.test(d) && !covUrlOk(d))) return '';
  return d.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
};
/** Cover für Zeichenflächen (Teil-Bilder): nur eigene Bilddaten – Webadressen würden die Zeichenfläche sperren */
export const covDaten = (id: string) => {
  const d = covOf(id);
  return d && /^data:image\//.test(d) ? d : '';
};
/** Cover-Stand: echtes Bild, selbst gezeichneter Platzhalter (ph) oder keins (Etappe 52) */
export const covStand = (id: string): 'echt' | 'platzhalter' | '' =>
  !covSrc(id) ? '' : (COV.get(id) || {}).ph ? 'platzhalter' : 'echt';
export const covImg = (id: string, cls = '') => {
  const d = covOf(id);
  if (!d || (!/^data:image\//.test(d) && !covUrlOk(d))) return '';
  return `<img src="${d.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" alt="" class="cv ${cls}" loading="lazy" referrerpolicy="no-referrer">`;
};
export async function init() {
  /* Regler im Import-Fenster */
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset || !t.dataset.covk) return;
    const i = t.dataset.covi,
      c = i === 'f' ? V.fcov : V.imp && V.imp.rows[+i] && V.imp.rows[+i].cov;
    if (!c) return;
    const d = covSlide(c, t.dataset.covk, t.value),
      im = document.querySelector(`[data-covimg="${i}"]`);
    if (im) im.src = d;
    if (i === 'f') V.fcovD = d;
    const ck = document.querySelector(`[data-cov="${i}"]`);
    if (ck) ck.checked = true;
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-covadj]');
    if (!a) return;
    const s = document.querySelector(`[data-covsl="${a.dataset.covadj}"]`);
    if (s) s.classList.toggle('hide');
  });
  await covLoad();
  if (COV.size) {
    const {render} = await import('./ansichten.js');
    render();
  }
}
