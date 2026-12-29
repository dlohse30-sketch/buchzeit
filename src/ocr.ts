/* BuchZeit – ocr: Texterkennung auf dem Gerät (Tesseract) für Import und Hörstand */

import {isOpenW} from './grundlagen.js';
import {S} from './grundlagen.js';
import {colPseudo} from './sammelband.js';
import {PF} from './plattform.js';
import {sprache} from './sprache.js';
export const OCR_LIB = 'vendor/ocr/tesseract.min.js';
export let ocrWorkerP: Promise<any> = null;
let ocrSpr = '';
/** Sprachdaten der Texterkennung: Russisch nur bei russischer Oberfläche (spart sonst 2,7 MB), Englisch immer */
export const ocrSprachen = () => (sprache() === 'ru' ? ['rus', 'eng'] : ['deu', 'eng']);
export function ocrWorker() {
  const L = ocrSprachen();
  if (ocrWorkerP && ocrSpr !== L.join()) {
    const alt = ocrWorkerP;
    ocrWorkerP = null;
    alt.then(w => w.terminate()).catch(() => {});
  }
  ocrSpr = L.join();
  if (!ocrWorkerP)
    ocrWorkerP = (async () => {
      if (!window.Tesseract) await PF.skript(OCR_LIB);
      const base = new URL('vendor/ocr/', location.href).href;
      return Tesseract.createWorker(L, 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base + 'lang',
        workerBlobURL: false
      });
    })().catch(e => {
      ocrWorkerP = null;
      throw e;
    });
  return ocrWorkerP;
}
export async function ocrImage(file: File, onStep?: () => void) {
  /* Tests: vorgegebener Text statt Texterkennung */ if (
    typeof window !== 'undefined' &&
    Array.isArray(window.__ocrStub) &&
    window.__ocrStub.length
  )
    return window.__ocrStub.shift();
  const w = await ocrWorker();
  if (onStep) onStep();
  const r = await w.recognize(file);
  return r.data.text || '';
}

/* ---------- Texterkennung auf dem Gerät; die Abläufe (Bücher, Hörstand, Sammelband, Buchseite) stehen in erkennung.ts ---------- */
export const OCR_MAX = 8;
/* Sammelbände: deren Bücher stehen nicht einzeln in Audible, dafür der Band (und im Player die Kapitelnamen) */
export const ocrPlan = (stand: boolean) =>
  S.books
    .filter(b => (!stand || isOpenW(b)) && !b.cid)
    .concat(typeof colPseudo === 'function' ? colPseudo(!!stand) : []);
