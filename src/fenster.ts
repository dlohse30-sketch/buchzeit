/* BuchZeit – fenster: Zusatzfenster öffnen/schließen, Meldungen (toast) und Rückfragen (ask).
   Etappe 7: Klasse Fenster (ein Zusatzfenster mit eigenem Zustand) und TeilenFenster
   (Bild + Text mit „Kopieren / Teilen / Speichern“ an einer Stelle). Ältere Fenster nutzen noch openSheet2/sheetOnly. */
import {Karte} from './karte.js';
import {t} from './sprache.js';
import {V} from './zustand.js';
import {PF} from './plattform.js';
import {$} from './grundlagen.js';

export function openSheet2(html: string) {
  $('#sh2').innerHTML =
    `<div class="shxw"><button type="button" class="shx" data-close aria-label="${t('allg.schliessen')}">✕</button></div>` +
    html;
  $('#ov2').classList.remove('hide');
  document.body.style.overflow = 'hidden';
}
/* Nur ein Zusatzfenster-Zustand ist aktiv: sheetOnly(k) setzt alle anderen zurück */
export function sheetOnly(k: string) {
  const v = V as Record<string, any>;
  for (const x of Object.keys(v)) if (x !== k && v[x] instanceof Fenster) v[x].aufraeumen();
  if (k !== 'cal' && typeof V.calOpen !== 'undefined') V.calOpen = false;
  /* .46: Stand, Import und Umplanen sind Fenster-Objekte (oben aufgeräumt); diese beiden noch nicht */
  if (k !== 'again') V.again = null;
  if (k !== 'ob') V.ob = null;
}
export const close2Hooks: (() => void)[] = [];
export function closeSheet2() {
  $('#ov2').classList.add('hide');
  document.body.style.overflow = '';
  sheetOnly('');
  for (const f of close2Hooks)
    try {
      f();
    } catch (e) {}
}
/** Meldung unten; canUndo zeigt „Rückgängig“, akt einen zweiten Knopf (z. B. „Einordnen“) */
export function toast(msg: string, canUndo?: boolean, akt?: {l: string; f: () => void}) {
  $('#tmsg').textContent = msg;
  $('#tundo').classList.toggle('hide', !canUndo);
  const a = $('#tact');
  if (a) {
    a.classList.toggle('hide', !akt);
    a.textContent = akt ? akt.l : '';
    a.onclick = akt
      ? () => {
          $('#toast').classList.add('hide');
          akt.f();
        }
      : null;
  }
  $('#toast').classList.remove('hide');
  clearTimeout(V.tt);
  V.tt = setTimeout(() => $('#toast').classList.add('hide'), 5000);
}
export function ask(t: string, m: string, ok: string, no?: string): Promise<boolean> {
  return new Promise<boolean>(r => {
    $('#cft').textContent = t;
    $('#cfm').textContent = m;
    $('#cfok').textContent = ok;
    $('#cfno').textContent = no || 'Abbrechen';
    $('#cf').classList.remove('hide');
    const done = (v: boolean) => {
      $('#cf').classList.add('hide');
      $('#cfok').onclick = $('#cfno').onclick = null;
      r(v);
    };
    $('#cfok').onclick = () => done(true);
    $('#cfno').onclick = () => done(false);
    $('#cfok').focus();
  });
}

/* ---------- Fenster als Objekte ---------- */
/* Ein Zusatzfenster mit eigenem Zustand; es liegt unter V[key], solange es offen ist. */
export class Fenster {
  key: string;
  constructor(key: string) {
    this.key = key;
  }
  /** öffnen (schließt den Zustand anderer Fenster) @param html */
  oeffnen(html: string) {
    const alt = (V as Record<string, any>)[this.key];
    if (alt instanceof Fenster && alt !== this) alt.aufraeumen();
    sheetOnly(this.key);
    (V as Record<string, any>)[this.key] = this;
    openSheet2(html);
    return this;
  }
  /* Zustand freigeben (beim Schließen oder wenn ein anderes Fenster aufgeht) */
  aufraeumen() {
    const v = V as Record<string, any>;
    if (v[this.key] === this) v[this.key] = null;
  }
  schliessen() {
    closeSheet2();
  }
  /** Ist dieses Fenster noch das offene? */
  offen() {
    return (V as Record<string, any>)[this.key] === this;
  }
}
/* Fenster mit Bild(ern) und Text zum Kopieren, Teilen und Speichern */
export class TeilenFenster extends Fenster {
  bilder: {blob: Blob; file: string; url: string}[];
  constructor(key: string) {
    super(key);
    this.bilder = [];
  }
  /** Bild neu zeichnen, z. B. nachdem der QR-Code an- oder abgeschaltet wurde */ neuZeichnen?: () => void;
  /** Häkchen „QR-Code zur App“, in jedem Teilen-Fenster gleich */
  static qrFeld() {
    return `<label class="chk"><input type="checkbox" id="exqr" data-qr${Karte.qrAn ? ' checked' : ''}> ${t('ex.qr')}</label>`;
  }
  oeffnen(html: string) {
    super.oeffnen(
      html.includes('data-qr')
        ? html
        : html.replace(/<div class="acts"><button class="btn pri"/, x => TeilenFenster.qrFeld() + x)
    );
    const q = document.querySelector('#sh2 [data-qr]') as HTMLInputElement | null;
    if (q)
      q.onchange = () => {
        Karte.qrSetzen(q.checked);
        if (this.neuZeichnen) this.neuZeichnen();
      };
    return this;
  }
  /** erstes Bild (für Fenster mit nur einem Bild) */
  get blob() {
    return this.bilder[0] ? this.bilder[0].blob : null;
  }
  get url() {
    return this.bilder[0] ? this.bilder[0].url : '';
  }
  get file() {
    return this.bilder[0] ? this.bilder[0].file : '';
  }
  /** Bilder setzen (alte Vorschau-Adressen werden freigegeben) @param L */
  setzeBilder(L: {blob: Blob | null; file: string}[]) {
    for (const b of this.bilder) URL.revokeObjectURL(b.url);
    this.bilder = L.filter(b => b.blob).map(b => ({
      blob: b.blob as Blob,
      file: b.file,
      url: URL.createObjectURL(b.blob)
    }));
  }
  aufraeumen() {
    this.setzeBilder([]);
    super.aufraeumen();
  }
  /** „Kopieren“, „Teilen“ oder „Speichern“ ausführen; true, wenn etwas weggegangen ist
   * @param art @param text
   * @param m Meldungen */
  async aktion(
    art: 'kopieren' | 'teilen' | 'speichern',
    text: string,
    m: {kopiert?: string; ohneTeilen?: string} = {}
  ) {
    if (art === 'kopieren') {
      const ok = await PF.kopieren(text);
      toast(ok ? m.kopiert || t('fn.kopiert') : t('fn.nichtKopiert'));
      return ok;
    }
    if (art === 'speichern') {
      let ok = false;
      for (const b of this.bilder)
        try {
          await PF.speichern(b.file, b.blob);
          ok = true;
        } catch (e) {}
      return ok;
    }
    const r = await PF.teilen({text, files: this.bilder.map(b => PF.bildDatei(b.blob, b.file))});
    if (r === 'kopiert') toast(m.ohneTeilen || t('fn.ohneTeilen'));
    return r === 'geteilt' || r === 'kopiert';
  }
}
