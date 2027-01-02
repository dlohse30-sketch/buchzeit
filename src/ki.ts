/* BuchZeit – ki (ki-mvp): Netz und Bild für die optionale KI-Hilfe. Wird nur per import() nachgeladen, wenn der
   Schalter an ist, ein Key vorliegt und du auf „Entwurf aus Bild“ oder „Testen“ tippst – ohne KI lädt die App diese
   Datei nie. Gemini API mit deinem eigenen Key (Header x-goog-api-key, nie in der Adresse), eine Anfrage pro Tipp,
   Frist 30 s, kein automatisches Wiederholen. Keine Oberflächentexte. */
import {
  KI_AUFLAGEN_PROMPT,
  KI_AUFLAGEN_SCHEMA,
  KI_PROMPT,
  KI_SCHEMA,
  KI_STAND_PROMPT,
  KI_STAND_SCHEMA,
  KI_WEB_PROMPT,
  KiAntwort,
  KiAuflagenAntwort,
  KiFehler,
  KiStandAntwort,
  KiWebAntwort
} from './kientwurf.js';
import type {KiAuflagen, KiErgebnis, KiStand, KiWebErgebnis} from './kientwurf.js';

export const KI_MODELL = 'gemini-flash-lite-latest';
const BASIS = 'https://generativelanguage.googleapis.com/v1beta/models/';

/** Frist je Anfrage (Tests: window.__bzKiFrist) */
const kiFrist = () => {
  const w = typeof window !== 'undefined' ? (window as unknown as {__bzKiFrist?: number}).__bzKiFrist : undefined;
  return typeof w === 'number' && w > 0 ? w : 30000;
};

/** Bild verkleinern (lange Kante höchstens 1024 px) und als JPEG neu zeichnen – dabei fallen EXIF-Daten (z. B. Ort) weg */
export class KiBild {
  static readonly MAX = 1024;
  static masse(w: number, h: number, max = KiBild.MAX) {
    const f = Math.min(1, max / Math.max(w, h));
    return {w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f))};
  }
  /** @param f Datei → {mime, b64}; nicht lesbar → KiFehler('bild') */
  static async vorbereiten(f: Blob): Promise<{mime: string; b64: string}> {
    if (!f || !/^image\//.test(f.type || '')) throw new KiFehler('bild');
    let bmp: ImageBitmap;
    try {
      bmp = await createImageBitmap(f);
    } catch (e) {
      throw new KiFehler('bild');
    }
    const m = KiBild.masse(bmp.width, bmp.height);
    const c = document.createElement('canvas');
    c.width = m.w;
    c.height = m.h;
    const x = c.getContext('2d');
    if (!x) throw new KiFehler('bild');
    x.drawImage(bmp, 0, 0, m.w, m.h);
    const url = c.toDataURL('image/jpeg', 0.8);
    const b64 = url.split(',')[1] || '';
    if (!b64) throw new KiFehler('bild');
    return {mime: 'image/jpeg', b64};
  }
}

/** Zugang zur Gemini API */
export class GeminiDienst {
  constructor(readonly modell = KI_MODELL) {}
  private async anfrage(url: string, key: string, body?: unknown): Promise<any> {
    const ac = new AbortController(),
      z = setTimeout(() => ac.abort(), kiFrist());
    let r: Response;
    try {
      r = await fetch(url, {
        method: body ? 'POST' : 'GET',
        signal: ac.signal,
        headers: {'x-goog-api-key': key, ...(body ? {'Content-Type': 'application/json'} : {})},
        ...(body ? {body: JSON.stringify(body)} : {})
      });
    } catch (e) {
      throw KiFehler.aus(e);
    } finally {
      clearTimeout(z);
    }
    if (!r.ok) {
      let t = '';
      try {
        t = await r.text();
      } catch (e) {}
      throw KiFehler.ausStatus(r.status, t);
    }
    try {
      return await r.json();
    } catch (e) {
      throw new KiFehler('antwort');
    }
  }
  /** Key prüfen: Modell abfragen (kein Bild, keine Erzeugung) @param key */
  async testen(key: string): Promise<true> {
    await this.anfrage(`${BASIS}${encodeURIComponent(this.modell)}`, key);
    return true;
  }
  /** Entwurf aus einem vorbereiteten Bild @param bild @param key */
  async entwurf(bild: {mime: string; b64: string}, key: string): Promise<KiErgebnis> {
    const j = await this.anfrage(`${BASIS}${encodeURIComponent(this.modell)}:generateContent`, key, {
      contents: [{role: 'user', parts: [{text: KI_PROMPT}, {inline_data: {mime_type: bild.mime, data: bild.b64}}]}],
      generationConfig: {responseMimeType: 'application/json', responseSchema: KI_SCHEMA, temperature: 0}
    });
    return KiAntwort.aus(j);
  }
  /** Stand aus einem Player-Screenshot (Etappe 57), wenn die Texterkennung auf dem Gerät scheitert @param bild @param key */
  async stand(bild: {mime: string; b64: string}, key: string): Promise<KiStand> {
    const j = await this.anfrage(`${BASIS}${encodeURIComponent(this.modell)}:generateContent`, key, {
      contents: [
        {role: 'user', parts: [{text: KI_STAND_PROMPT}, {inline_data: {mime_type: bild.mime, data: bild.b64}}]}
      ],
      generationConfig: {responseMimeType: 'application/json', responseSchema: KI_STAND_SCHEMA, temperature: 0}
    });
    return KiStandAntwort.aus(j);
  }
  /** andere Auflagen eines Buchs (Etappe 52): nur ISBNs und Titel, kein Bild @param title @param author @param key */
  async auflagen(title: string, author: string, key: string): Promise<KiAuflagen> {
    const j = await this.anfrage(`${BASIS}${encodeURIComponent(this.modell)}:generateContent`, key, {
      contents: [{role: 'user', parts: [{text: KI_AUFLAGEN_PROMPT(title, author)}]}],
      generationConfig: {responseMimeType: 'application/json', responseSchema: KI_AUFLAGEN_SCHEMA, temperature: 0}
    });
    return KiAuflagenAntwort.aus(j);
  }
  /** Web-Suche mit Grounding (Google Search): ohne responseMimeType – die API lehnt JSON-Modus mit Werkzeugen ab
   * @param frage Suchtext @param medium lese | hoer @param sprache Sprache der App @param key */
  async webSuche(frage: string, medium: string, sprache: string, key: string): Promise<KiWebErgebnis> {
    const j = await this.anfrage(`${BASIS}${encodeURIComponent(this.modell)}:generateContent`, key, {
      contents: [{role: 'user', parts: [{text: KI_WEB_PROMPT(frage, medium, sprache)}]}],
      tools: [{google_search: {}}]
    });
    return KiWebAntwort.aus(j);
  }
}

export const GEMINI = new GeminiDienst();
