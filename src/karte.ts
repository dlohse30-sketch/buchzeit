import {t} from './sprache.js';
import {GERAET} from './ablage.js';
import {QR_N, qrFeld} from './qr.js';
/* BuchZeit – karte: Grundlage für alle Teilen-Bilder (Etappe 7).
   Hintergrund, Kopfzeile „BUCHZEIT“, Überschrift, Fußzeile, Cover und gekürzte Texte an einer Stelle –
   jedes Bild (Monat, Jahr, Danke, Erzählen, Wunschliste …) beschreibt nur noch seinen Inhalt. */
export const SLOGAN = 'Planen – Dranbleiben – Abhaken'; /* Deutsch; im Bild steht der Spruch der gewählten Sprache */
export class Karte {
  W: number;
  H: number;
  c: HTMLCanvasElement;
  x: CanvasRenderingContext2D;
  F: string;
  constructor(w: number = 1080, h: number = 1350) {
    this.W = w;
    this.H = h;
    this.c = document.createElement('canvas');
    this.c.width = w;
    this.c.height = h;
    this.x = this.c.getContext('2d') as CanvasRenderingContext2D;
    this.F = 'Manrope, system-ui, sans-serif';
  }
  /** QR-Code auf allen Teilen-Bildern? Gilt für alle Fenster, gemerkt auf dem Gerät */
  static get qrAn() {
    return GERAET.text('buchzeit.qr') === '1';
  }
  static qrSetzen(an: boolean) {
    GERAET.textSetzen('buchzeit.qr', an ? '1' : '0');
  }
  /** QR-Code oben rechts neben der Überschrift: Dort ist auf jedem Bild frei, er nimmt dem Inhalt nichts weg */
  qr(y0 = 52, g = 184) {
    const m = Math.floor((g - 18) / QR_N),
      x0 = this.W - 72 - g,
      r = Math.floor((g - m * QR_N) / 2);
    this.x.fillStyle = '#fff';
    this.x.beginPath();
    this.x.roundRect(x0, y0, g, g, 16);
    this.x.fill();
    this.x.fillStyle = '#17183f';
    for (let z = 0; z < QR_N; z++)
      for (let s = 0; s < QR_N; s++) if (qrFeld(z, s)) this.x.fillRect(x0 + r + s * m, y0 + r + z * m, m, m);
    return this;
  }
  /** Schriften laden, bevor gezeichnet wird */
  static async schrift() {
    try {
      await document.fonts.ready;
    } catch (e) {}
  }
  /** Schrift setzen @param px @param gewicht */
  schrift(px: number, gewicht: number = 600) {
    this.x.font = `${gewicht} ${px}px ${this.F}`;
    return this;
  }
  /** Text so kürzen, dass er in die Breite passt @param t @param max */
  fit(t: any, max: number) {
    const x = this.x;
    t = String(t);
    if (x.measureText(t).width <= max) return t;
    while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }
  /** Text in Zeilen umbrechen (höchstens max, letzte gekürzt) @param text @param breite @param max */
  zeilen(text: string, breite: number, max: number) {
    const w = String(text).split(/\s+/),
      out: string[] = [];
    let z = '';
    for (const x of w) {
      const n = z ? z + ' ' + x : x;
      if (this.x.measureText(n).width > breite && z) {
        out.push(z);
        z = x;
      } else z = n;
    }
    if (z) out.push(z);
    for (let i = 0; i < out.length; i++) out[i] = this.fit(out[i], breite);
    if (out.length > max) {
      out.length = max;
      out[max - 1] = this.fit(out[max - 1] + ' …', breite);
    }
    return out;
  }
  /* dunkelblauer Verlauf mit orangem Kreis oben rechts */
  hintergrund() {
    const {x, W, H} = this,
      g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b2d7c');
    g.addColorStop(1, '#17183f');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#ff6a4d';
    x.globalAlpha = 0.18;
    x.beginPath();
    x.arc(W - 90, 110, 240, 0, Math.PI * 2);
    x.fill();
    x.globalAlpha = 1;
    return this;
  }
  /** „BUCHZEIT“, Überschrift (erst kleiner, dann gekürzt) und Unterzeile
   * @param titel @param unter @param o */
  kopf(titel: string, unter: string = '', {gross = 92, klein = 64, qr = Karte.qrAn} = {}) {
    const {x} = this,
      W = this.W - (qr ? 184 + 20 : 0);
    if (qr) {
      this.qr();
      klein = Math.min(klein, 48);
    }
    x.fillStyle = '#ff6a4d';
    this.schrift(34, 800);
    x.fillText('BUCHZEIT', 72, 110);
    x.fillStyle = '#fff';
    let ts = gross;
    this.schrift(ts, 800);
    while (ts > klein && x.measureText(String(titel)).width > W - 144) this.schrift((ts -= 4), 800);
    const y = 205 + Math.round((gross - 80) * 0.8);
    x.fillText(this.fit(titel, W - 144), 72, y);
    if (unter) {
      x.fillStyle = 'rgba(255,255,255,.75)';
      this.schrift(gross >= 90 ? 38 : 34);
      x.fillText(this.fit(unter, W - 144), 72, y + 57);
    }
    return this;
  }
  /** Fußzeile „Erstellt mit BuchZeit …“ @param zusatz z. B. Datum */
  fuss(zusatz: string = '') {
    const {x, W, H} = this;
    x.fillStyle = 'rgba(255,255,255,.5)';
    this.schrift(26);
    x.fillText(this.fit(`${t('dk.fuss')}${zusatz ? ' · ' + zusatz : ''}`, W - 144), 72, H - 60);
    return this;
  }
  /** Cover zeichnen, ohne Bild ein Platzhalter @param img
   * @param cx @param cy @param sz @param r Rundung */
  cover(img: HTMLImageElement | null, cx: number, cy: number, sz: number, r: number = 24) {
    const x = this.x;
    x.save();
    x.beginPath();
    x.roundRect ? x.roundRect(cx, cy, sz, sz, r) : x.rect(cx, cy, sz, sz);
    x.clip();
    if (img) x.drawImage(img, cx, cy, sz, sz);
    else {
      x.fillStyle = 'rgba(255,255,255,.12)';
      x.fillRect(cx, cy, sz, sz);
      this.schrift(Math.round(sz * 0.4), 400);
      x.textAlign = 'center';
      x.fillStyle = '#fff';
      x.fillText('🎧', cx + sz / 2, cy + sz * 0.62);
      x.textAlign = 'left';
    }
    x.restore();
    return this;
  }
  /** fertiges Bild als PNG @returns */
  blob(): Promise<Blob> {
    return new Promise<Blob>(r => this.c.toBlob(r, 'image/png'));
  }
}
