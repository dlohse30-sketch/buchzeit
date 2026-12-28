/* BuchZeit – karte: Grundlage für alle Teilen-Bilder (Etappe 7).
   Hintergrund, Kopfzeile „BUCHZEIT“, Überschrift, Fußzeile, Cover und gekürzte Texte an einer Stelle –
   jedes Bild (Monat, Jahr, Danke, Erzählen, Wunschliste …) beschreibt nur noch seinen Inhalt. */
export const SLOGAN = 'Planen – Dranbleiben – Abhaken';
export class Karte {
  W: number;
  H: number;
  c: HTMLCanvasElement;
  x: CanvasRenderingContext2D;
  F: string;
  /** @param {number} [w] @param {number} [h] */
  constructor(w: number = 1080, h: number = 1350) {
    this.W = w;
    this.H = h;
    this.c = document.createElement('canvas');
    this.c.width = w;
    this.c.height = h;
    this.x = this.c.getContext('2d') as CanvasRenderingContext2D;
    this.F = 'Manrope, system-ui, sans-serif';
  }
  /** Schriften laden, bevor gezeichnet wird */
  static async schrift() {
    try {
      await document.fonts.ready;
    } catch (e) {}
  }
  /** Schrift setzen @param {number} px @param {number} [gewicht] */
  schrift(px: number, gewicht: number = 600) {
    this.x.font = `${gewicht} ${px}px ${this.F}`;
    return this;
  }
  /** Text so kürzen, dass er in die Breite passt @param {any} t @param {number} max */
  fit(t: any, max: number) {
    const x = this.x;
    t = String(t);
    if (x.measureText(t).width <= max) return t;
    while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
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
   * @param {string} titel @param {string} [unter] @param {{gross?: number, klein?: number}} [o] */
  kopf(titel: string, unter: string = '', {gross = 92, klein = 64} = {}) {
    const {x, W} = this;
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
  /** Fußzeile „Erstellt mit BuchZeit …“ @param {string} [zusatz] z. B. Datum */
  fuss(zusatz: string = '') {
    const {x, W, H} = this;
    x.fillStyle = 'rgba(255,255,255,.5)';
    this.schrift(26);
    x.fillText(this.fit(`Erstellt mit BuchZeit – ${SLOGAN}${zusatz ? ' · ' + zusatz : ''}`, W - 144), 72, H - 60);
    return this;
  }
  /** Cover zeichnen, ohne Bild ein Platzhalter @param {HTMLImageElement|null} img
   * @param {number} cx @param {number} cy @param {number} sz @param {number} [r] Rundung */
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
  /** fertiges Bild als PNG @returns {Promise<Blob|null>} */
  blob() {
    return new Promise(r => this.c.toBlob(r, 'image/png'));
  }
}
