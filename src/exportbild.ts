/* BuchZeit – exportbild (Etappe 60): Monatsplan, Rückblicke und Statistik als Bild zum Teilen.
   AnsichtsExportDienst sammelt den Inhalt, eine BildStrategie zeichnet ihn: StoryBildStrategie (9:16) oder
   KartenExportStrategie (Quadrat). Notizen, Gedanken und eigene Listen kommen nur mit `persoenlich` ins Bild,
   Geschenke und „von wem“ nie. Alles entsteht auf dem Gerät, nichts wird hochgeladen. */
import {locale, t, tn} from './sprache.js';
import {MN, MS, S, fdate, heardOf, hrs, isWish, kOf, planOf, sum, today} from './grundlagen.js';
import {covDaten} from './cover.js';
import {Karte} from './karte.js';
import {BeidesPresenter, KARTEN, KartenPresenter} from './praesenter.js';
import type {Kachel} from './praesenter.js';
import {Statistik} from './statistik.js';
import {sterne} from './modell.js';
import type {Book} from './modell.js';

export type ExportArt = 'plan' | 'monat' | 'jahr' | 'stat';
export type ExportMedium = 'hoer' | 'lese' | 'beide';
/** Was ins Bild soll: Zeitraum a…b als Monatsschlüssel (Plan und Monat: a = b) */
export interface ExportAuftrag {
  art: ExportArt;
  a: number;
  b: number;
  medium: ExportMedium;
  /** Notizen, Gedanken und eigene Listen mitzeigen (sonst nie) */ persoenlich: boolean;
}
export interface ExportEintrag {
  text: string;
  zusatz: string;
  /** Buch-ID fürs Cover */ id?: string;
  fertig?: boolean;
}
export interface ExportInhalt {
  datei: string;
  titel: string;
  unter: string;
  kacheln: Kachel[];
  abzeichen: string;
  balken: [string, number][];
  balkenTitel: string;
  liste: ExportEintrag[];
  listenTitel: string;
  fuss: string;
}

/** QR-Code der Basis-Adresse (fest, ohne Bücher- oder Nutzerdaten), Zeilen als Hexzahl */
export const QR_ADRESSE = 'https://dlohse30-sketch.github.io/buchzeit/';
const QR_N = 33,
  QR =
    '1fdcccc7f 105ed7041 175ae3b5d 17465555d 175e38e5d 1045b6141 1fd55557f df0600 13f509697 206eea1c 1fd5a071d 80495f67 ac28a940 8b14f1a8 1ec1a7478 13929528d 12c7e51f8 52aef055 146bbee6d 16151165d 1b70b4f2b 1ea988334 12efc3bdb 15302f617 1bc4c17f2 127c916 1fd76b354 105fdff1c 175698ff2 17525cfa5 1743a28b7 1040036bf 1fd9fb330'.split(
      ' '
    );
export const qrFeld = (z: number, s: number) =>
  /* 33 Felder = 9 Hexziffern mit 3 führenden Nullen */
  ((parseInt(QR[z].padStart(9, '0')[(s + 3) >> 2], 16) >> (3 - ((s + 3) % 4))) & 1) === 1;

const bildLaden = (src: string) =>
  new Promise<HTMLImageElement | null>(ok => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });

/** Eine Form des Bilds: Größe und Aufteilung */
export abstract class BildStrategie {
  abstract readonly name: string;
  abstract readonly breite: number;
  abstract readonly hoehe: number;
  /** Abstand oben und unten (Story: dort liegen Knöpfe der App, in der geteilt wird) */
  protected abstract readonly oben: number;
  protected abstract readonly unten: number;
  /** Höhe einer Kachel, einer Zeile und höchstens so viele Zeilen */
  protected abstract readonly kachelH: number;
  protected abstract readonly zeileH: number;
  /** Balken und Liste zusammen? Sonst nur das Wichtigere */
  protected abstract readonly beides: boolean;
  protected abstract readonly qrGroesse: number;
  /** QR-Code rechts neben der Liste (spart Höhe) statt in einer eigenen Zeile */
  protected abstract readonly qrNeben: boolean;

  async zeichne(o: ExportInhalt, mitQrCode: boolean): Promise<Blob> {
    await Karte.schrift();
    const K = new Karte(this.breite, this.hoehe).hintergrund(),
      {x, W, H} = K;
    x.save();
    x.translate(0, this.oben);
    K.kopf(o.titel, o.unter, {gross: 80, klein: 52});
    x.restore();
    let y = this.oben + 300;
    y = this.kacheln(K, o.kacheln, y);
    if (o.abzeichen) {
      K.schrift(32, 800);
      const s = '★ ' + o.abzeichen,
        w = Math.min(W - 144, x.measureText(s).width + 52);
      this.kasten(K, 72, y, w, 62, 31, '#ff6a4d');
      x.fillStyle = '#1b0b07';
      x.fillText(K.fit(s, w - 52), 98, y + 42);
      y += 92;
    }
    const ende = H - this.unten - 100 - (mitQrCode && !this.qrNeben ? this.qrGroesse + 10 : 0);
    if (o.balken.length && (this.beides || !o.liste.length)) y = this.balken(K, o, y);
    if (o.liste.length) await this.liste(K, o, y, ende, mitQrCode && this.qrNeben ? this.qrGroesse + 30 : 0);
    if (mitQrCode) this.qr(K, W - 72 - this.qrGroesse, H - this.unten - 90 - this.qrGroesse);
    x.fillStyle = 'rgba(255,255,255,.6)';
    K.schrift(26);
    x.fillText(K.fit(o.fuss, W - 144), 72, H - this.unten - 40);
    return K.blob();
  }
  protected kasten(K: Karte, x0: number, y0: number, b: number, h: number, r: number, farbe: string) {
    K.x.fillStyle = farbe;
    K.x.beginPath();
    K.x.roundRect(x0, y0, b, h, r);
    K.x.fill();
  }
  protected kacheln(K: Karte, L: Kachel[], y: number) {
    const {x, W} = K,
      bw = (W - 144 - 24) / 2,
      bh = this.kachelH,
      n = Math.min(4, L.length);
    for (let i = 0; i < n; i++) {
      const bx = 72 + (i % 2) * (bw + 24),
        by = y + Math.floor(i / 2) * (bh + 24);
      this.kasten(K, bx, by, bw, bh, 26, 'rgba(255,255,255,.1)');
      x.fillStyle = '#fff';
      let px = 60;
      K.schrift(px, 800);
      while (px > 40 && x.measureText(L[i].wert).width > bw - 52) K.schrift((px -= 4), 800);
      x.fillText(K.fit(L[i].wert, bw - 52), bx + 26, by + bh * 0.52);
      x.fillStyle = 'rgba(255,255,255,.78)';
      K.schrift(28);
      x.fillText(K.fit(L[i].text, bw - 52), bx + 26, by + bh * 0.82);
    }
    return y + Math.ceil(n / 2) * (bh + 24) + 24;
  }
  protected balken(K: Karte, o: ExportInhalt, y: number) {
    const {x, W} = K,
      mx = Math.max(1, ...o.balken.map(b => b[1])),
      bw = (W - 144) / o.balken.length;
    x.fillStyle = 'rgba(255,255,255,.78)';
    K.schrift(30, 700);
    x.fillText(K.fit(o.balkenTitel, W - 144), 72, y + 30);
    y += 54;
    o.balken.forEach(([l, v], i) => {
      const h = Math.max(6, (v / mx) * 180);
      this.kasten(
        K,
        72 + i * bw + 7,
        y + 180 - h,
        Math.min(bw - 14, 120),
        h,
        8,
        v ? '#9a9cff' : 'rgba(255,255,255,.15)'
      );
      x.fillStyle = 'rgba(255,255,255,.75)';
      K.schrift(24);
      x.textAlign = 'center';
      x.fillText(l, 72 + i * bw + 7 + Math.min(bw - 14, 120) / 2, y + 214);
      x.textAlign = 'left';
    });
    return y + 264;
  }
  protected async liste(K: Karte, o: ExportInhalt, y: number, ende: number, rechts: number) {
    const {x, W} = K;
    if (o.listenTitel) {
      x.fillStyle = 'rgba(255,255,255,.78)';
      K.schrift(30, 700);
      x.fillText(K.fit(o.listenTitel, W - 144), 72, y + 30);
      y += 56;
    }
    const zh = this.zeileH,
      platz = Math.max(1, Math.floor((ende - y) / zh)),
      zeigen = o.liste.slice(0, o.liste.length > platz ? Math.max(1, platz - 1) : platz),
      mitBild = o.liste.some(e => e.id),
      bilder = await Promise.all(
        zeigen.map(e => {
          const d = e.id ? covDaten(e.id) : null;
          return d ? bildLaden(d) : null;
        })
      ),
      sz = zh - 18,
      tx = mitBild ? 72 + sz + 24 : 72,
      breite = W - 72 - tx - rechts;
    zeigen.forEach((e, i) => {
      const cy = y + i * zh;
      if (mitBild) {
        if (bilder[i]) K.cover(bilder[i], 72, cy, sz, 12);
        else {
          this.kasten(K, 72, cy, sz, sz, 12, 'rgba(255,255,255,.14)');
          x.fillStyle = '#fff';
          K.schrift(Math.round(sz * 0.42), 800);
          x.textAlign = 'center';
          x.fillText(e.text.trim().slice(0, 1).toUpperCase(), 72 + sz / 2, cy + sz * 0.65);
          x.textAlign = 'left';
        }
      }
      x.fillStyle = '#fff';
      K.schrift(34, 700);
      x.fillText(K.fit((e.fertig ? '✓ ' : '') + e.text, breite), tx, cy + (e.zusatz ? 34 : sz / 2 + 12));
      if (e.zusatz) {
        x.fillStyle = 'rgba(255,255,255,.72)';
        K.schrift(26);
        x.fillText(K.fit(e.zusatz, breite), tx, cy + 70);
      }
    });
    if (o.liste.length > zeigen.length) {
      x.fillStyle = 'rgba(255,255,255,.72)';
      K.schrift(30);
      x.fillText(t('au.weitere', {n: o.liste.length - zeigen.length}), tx, y + zeigen.length * zh + 36);
    }
  }
  protected qr(K: Karte, x0: number, y0: number) {
    const g = this.qrGroesse,
      m = Math.floor((g - 32) / QR_N),
      r = Math.floor((g - m * QR_N) / 2),
      {x} = K;
    this.kasten(K, x0, y0, g, g, 16, '#fff');
    x.fillStyle = '#17183f';
    for (let z = 0; z < QR_N; z++)
      for (let s = 0; s < QR_N; s++) if (qrFeld(z, s)) x.fillRect(x0 + r + s * m, y0 + r + z * m, m, m);
    if (this.qrNeben) return;
    x.fillStyle = '#fff';
    K.schrift(28, 700);
    x.fillText(K.fit(t('ex.ausprobieren'), x0 - 72 - 30), 72, y0 + g / 2);
    x.fillStyle = 'rgba(255,255,255,.72)';
    K.schrift(24);
    x.fillText(K.fit(QR_ADRESSE.replace(/^https:\/\/|\/$/g, ''), x0 - 72 - 30), 72, y0 + g / 2 + 38);
  }
}
export class StoryBildStrategie extends BildStrategie {
  readonly name = 'story';
  readonly breite = 1080;
  readonly hoehe = 1920;
  protected readonly oben = 120;
  protected readonly unten = 150;
  protected readonly kachelH = 160;
  protected readonly zeileH = 104;
  protected readonly beides = true;
  protected readonly qrGroesse = 190;
  protected readonly qrNeben = false;
}
export class KartenExportStrategie extends BildStrategie {
  readonly name = 'karte';
  readonly breite = 1080;
  readonly hoehe = 1080;
  protected readonly oben = -40;
  protected readonly unten = 0;
  protected readonly kachelH = 124;
  protected readonly zeileH = 98;
  protected readonly beides = false;
  protected readonly qrGroesse = 190;
  protected readonly qrNeben = true;
}
export const STRATEGIEN: Record<string, BildStrategie> = {
  story: new StoryBildStrategie(),
  karte: new KartenExportStrategie()
};

const zahl = (n: number, stellen = 0) => n.toLocaleString(locale(), {maximumFractionDigits: stellen});
const monatJahr = (k: number) => `${MN[k % 12]} ${Math.floor(k / 12)}`;
const gem = (wert: string, text: string): Kachel => ({wert, text, herkunft: 'gemessen'});

/** Fußzeile mit Datum; bei geschätzten Werten steht dort stattdessen, was „ca.“ heißt (beides passt nicht) */
const fusszeile = (L: Kachel[]) =>
  `${t('dk.fuss')} · ${L.some(k => k.herkunft === 'geschaetzt') ? t('au.caHinweis') : fdate(today())}`;

export class AnsichtsExportDienst {
  /** Zeile zu einem Buch; Persönliches nur auf Wunsch */
  private eintrag(b: Book, persoenlich: boolean, mitSternen: boolean): ExportEintrag {
    const eigen = persoenlich ? [...(b.tags || []).map(x => '🏷 ' + x), b.thought || b.note || ''].filter(Boolean) : [];
    return {
      id: b.id,
      text: b.title,
      zusatz: [b.author, mitSternen && b.rating ? sterne(b.rating) : '', ...eigen].filter(Boolean).join(' · ')
    };
  }
  inhalt(o: ExportAuftrag): ExportInhalt {
    const fuss = fusszeile([]),
      leer = {abzeichen: '', balken: [] as [string, number][], balkenTitel: '', listenTitel: '', fuss};
    if (o.art === 'plan') {
      const L = S.books.filter(b => !isWish(b) && kOf(b) === o.a).sort((p, q) => p.order - q.order),
        hoer = L.filter(b => b.medium !== 'lese'),
        lese = L.filter(b => b.medium === 'lese'),
        fertig = L.filter(b => b.status === 'done').length;
      return {
        ...leer,
        datei: `buchzeit-plan-${o.a}.png`,
        titel: monatJahr(o.a),
        unter: t('ex.meinPlan'),
        kacheln: [
          gem(String(L.length), tn('allg.buch', L.length, {n: ''}).trim()),
          gem(`${fertig} / ${L.length}`, t('au.planGeschafft')),
          ...(hoer.length ? [gem(hrs(sum(hoer, planOf)), t('ex.hoeren'))] : []),
          ...(lese.length ? [gem(`${zahl(sum(lese, planOf))} ${t('e.s')}`, t('ex.lesen'))] : [])
        ],
        liste: L.map(b => ({...this.eintrag(b, o.persoenlich, false), fertig: b.status === 'done'}))
      };
    }
    if (o.art === 'monat' || o.art === 'jahr') {
      const m = KartenPresenter.modell(o.art === 'monat' ? KARTEN.monat(o.a) : KARTEN.jahr(Math.floor(o.a / 12))),
        von = o.art === 'monat' ? o.a : Math.floor(o.a / 12) * 12,
        bis = o.art === 'monat' ? o.a : von + 11,
        fertig = this.fertige(von, bis);
      return {
        ...leer,
        datei: m.file,
        titel: m.title,
        unter: m.sub,
        kacheln: m.kpis,
        abzeichen: m.badge || '',
        balken: m.bars || [],
        balkenTitel: m.barsTitle || '',
        liste: (o.art === 'jahr' ? fertig.sort((p, q) => (q.rating || 0) - (p.rating || 0)) : fertig).map(b =>
          this.eintrag(b, o.persoenlich, true)
        ),
        listenTitel: t(o.art === 'jahr' ? 'ex.beste' : 'ex.fertige'),
        fuss: fusszeile(m.kpis)
      };
    }
    return {...leer, ...this.statistik(o)};
  }
  private fertige(a: number, b: number) {
    const k = (x: Book) => +x.done.slice(0, 4) * 12 + +x.done.slice(5, 7) - 1;
    return S.books
      .filter(x => x.status === 'done' && x.done && k(x) >= a && k(x) <= b)
      .sort((p, q) => p.done.localeCompare(q.done));
  }
  /** Kacheln und Säulen des Zeitraums – dieselben Zahlen wie in der Ansicht Statistik */
  private statistik(o: ExportAuftrag) {
    const passt = (b: Book) => o.medium === 'beide' || (b.medium === 'lese' ? 'lese' : 'hoer') === o.medium,
      B = S.books.filter(b => !isWish(b) && kOf(b) >= o.a && kOf(b) <= o.b && passt(b)),
      ST = new Statistik(B),
      jahr = Math.floor(o.a / 12),
      ganz = o.a % 12 === 0 && o.b === o.a + 11,
      titel = ganz
        ? String(jahr)
        : o.a === o.b
          ? monatJahr(o.a)
          : `${MS[o.a % 12]} ${jahr} – ${MS[o.b % 12]} ${Math.floor(o.b / 12)}`,
      kz = ST.kennzahlen(planOf, heardOf, b => b.rating || 0),
      lese = o.medium === 'lese',
      fertig = kz.fertig.length;
    let kacheln: Kachel[];
    if (o.medium === 'beide') {
      const P = new BeidesPresenter();
      const fertigL = (f: (b: Book) => boolean) => B.filter(b => b.status === 'done' && f(b)).length;
      kacheln = P.kacheln(B, heardOf, {
        druck: fertigL(b => b.medium === 'lese' && b.fmt !== 'ebook'),
        ebook: fertigL(b => b.medium === 'lese' && b.fmt === 'ebook'),
        hoer: fertigL(b => b.medium !== 'lese')
      });
    } else
      kacheln = [
        gem(`${fertig} / ${B.length}`, t('kp.fertig')),
        gem(lese ? `${zahl(kz.H)} ${t('e.s')}` : hrs(kz.H), t(lese ? 'ex.gelesen' : 'ex.gehoert')),
        gem(kz.schnitt ? zahl(kz.schnitt, 1) + ' ★' : '–', t('kp.bewertung')),
        gem(String(new Set(B.map(b => b.author).filter(Boolean)).size), t('ex.autoren'))
      ];
    const sl = ST.saeulen(
        o.a,
        o.b,
        kOf,
        () => 1,
        b => (b.status === 'done' ? 1 : 0)
      ),
      cols = sl.cols.slice(-12);
    return {
      datei: `buchzeit-statistik-${o.a}-${o.b}.png`,
      titel,
      unter: t(o.medium === 'beide' ? 'ex.statBeide' : lese ? 'ex.statLese' : 'ex.statHoer'),
      kacheln,
      balken:
        o.a === o.b
          ? []
          : cols.map(
              c => [sl.step === 1 ? MS[c.k % 12] : `Q${Math.floor((c.k % 12) / 3) + 1}`, c.h] as [string, number]
            ),
      balkenTitel: t(sl.step === 1 ? 'ex.proMonat' : 'ex.proQuartal'),
      liste: kz.fertig
        .slice()
        .sort((p, q) => (q.rating || 0) - (p.rating || 0))
        .map(b => this.eintrag(b as Book, o.persoenlich, true)),
      listenTitel: t('ex.beste'),
      fuss: fusszeile(kacheln)
    };
  }
  /** Bild erzeugen @param form story oder karte */
  async bild(o: ExportAuftrag, form: string, mitQrCode: boolean) {
    const i = this.inhalt(o),
      st = STRATEGIEN[form] || STRATEGIEN.story;
    return {blob: await st.zeichne(i, mitQrCode), datei: i.datei.replace('.png', `-${st.name}.png`), inhalt: i};
  }
}
export const EXPORT = new AnsichtsExportDienst();
