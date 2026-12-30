/* BuchZeit – kieinstellung (ki-mvp): Oberfläche der optionalen KI-Hilfe (BYOK).
   Mehr → Bücher holen → „KI-Hilfe“: Schalter (Standard aus), Hinweis, Kurz-Anleitung, Feld,
   „Nur für diese Sitzung“, Speichern/Testen/Löschen. Im Fenster „Buch suchen“ der Knopf „🤖 Entwurf aus Bild“ –
   nur bei Schalter an und vorhandenem Key. Das Netz (ki.js) wird erst beim Tippen nachgeladen; das Ergebnis öffnet
   das bestehende Buchformular vorausgefüllt, gespeichert wird erst dort und nur von dir. */
import {t} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {esc} from './grundlagen.js';
import {closeSheet2, toast} from './fenster.js';
import {openSheet} from './bearbeiten.js';
import {KI_SCHLUESSEL, KiAntwort, KiFehler} from './kientwurf.js';
import type {KiSchluessel} from './kientwurf.js';
import {SUCHE_ZUSAETZE, suchMedium} from './scanner.js';

const tk = (k: string, p?: Record<string, string | number>) => t(k as Schluessel, p);

/** nur bei Bedarf: das Netz-Modul */
let kiModul: Promise<typeof import('./ki.js')> | null = null;
export const kiLaden = () => (kiModul ||= import('./ki.js'));

export class KiEinstellung {
  constructor(private s: KiSchluessel = KI_SCHLUESSEL) {}
  /** Kurzstand für die Zeile in den Einstellungen */
  stand() {
    return !this.s.an ? tk('ki.aus') : this.s.key ? tk('ki.an') : tk('ki.anOhneKey');
  }
  html() {
    const s = this.s,
      an = s.an;
    return `<label class="chk"><input type="checkbox" id="kian"${an ? ' checked' : ''}> ${tk('ki.schalter')}</label>
  <p class="meta">${tk('ki.hinweis')}</p>
  <div class="${an ? '' : 'hide'}" id="kiw">
  <details class="kianl"><summary>${tk('ki.anl')}</summary><ol class="meta">${[1, 2, 3, 4].map(i => `<li>${tk('ki.anl' + i)}</li>`).join('')}</ol></details>
  <label class="f" for="kikey">${tk('ki.feld')}</label>
  <input id="kikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" placeholder="${esc(s.key ? s.maskiert : tk('ki.feldPh'))}">
  <label class="chk"><input type="checkbox" id="kisitz"${s.nurSitzung ? ' checked' : ''}> ${tk('ki.sitzung')}</label>
  <div class="acts"><button type="button" class="btn pri" id="kisave">${tk('ki.speichern')}</button><button type="button" class="btn" id="kitest"${s.key ? '' : ' disabled'}>${tk('ki.testen')}</button><button type="button" class="btn" id="kidel"${s.key ? '' : ' disabled'}>${tk('ki.loeschen')}</button></div>
  <p class="meta" id="kistat" aria-live="polite">${s.key ? tk('ki.gespeichert', {m: esc(s.maskiert)}) : ''}</p></div>`;
  }
  zeigen() {
    const el = document.getElementById('kisdb'),
      sv = document.getElementById('sv_ki');
    if (sv) sv.textContent = this.stand();
    if (el) el.innerHTML = this.html();
  }
  private stat(txt: string) {
    const e = document.getElementById('kistat');
    if (e) e.textContent = txt;
  }
  speichern() {
    const f = document.getElementById('kikey') as HTMLInputElement,
      sitz = (document.getElementById('kisitz') as HTMLInputElement).checked;
    const v = f.value.trim();
    if (!v && this.s.key) {
      /* nur den Ort wechseln (Gerät ↔ Sitzung) */
      this.s.setzen(this.s.key, sitz);
    } else if (!this.s.setzen(v, sitz)) {
      this.stat(tk('ki.ungueltig'));
      return false;
    }
    f.value = '';
    this.zeigen();
    return true;
  }
  loeschen() {
    this.s.loeschen();
    this.zeigen();
    this.stat(tk('ki.geloescht'));
  }
  async testen() {
    if (!this.s.key) return;
    if (!navigator.onLine) return this.stat(tk('ki.offline'));
    this.stat(tk('ki.testet'));
    try {
      const m = await kiLaden();
      await m.GEMINI.testen(this.s.key);
      this.stat(tk('ki.testOk'));
    } catch (e) {
      this.stat(tk(KiFehler.text(KiFehler.aus(e).art)));
    }
  }
}

/** „🤖 Entwurf aus Bild“ im Fenster „Buch suchen“ */
export class KiEntwurfKnopf {
  constructor(private s: KiSchluessel = KI_SCHLUESSEL) {}
  html() {
    if (!this.s.bereit) return '';
    return `<div class="acts kiact"><span class="btn filebtn">${tk('ki.knopf')}<input type="file" id="kibild" accept="image/*" aria-label="${tk('ki.knopf')}"></span></div><p class="meta">${tk('ki.knopfInfo')}</p>`;
  }
  private zeige(html: string) {
    const el = document.getElementById('sres');
    if (el) el.innerHTML = html;
  }
  /** Bild → Entwurf → Buchformular (nichts wird gespeichert) @param f */
  async ausBild(f: File) {
    if (!this.s.bereit) return null;
    if (!navigator.onLine) {
      this.zeige(`<div class="box"><b>${tk('ki.offline')}</b></div>`);
      return null;
    }
    this.zeige(`<p class="meta" id="kilauf">${tk('ki.liest')}</p>`);
    try {
      const m = await kiLaden();
      const bild = await m.KiBild.vorbereiten(f);
      const r = await m.GEMINI.entwurf(bild, this.s.key);
      if (r.ok === false) throw new KiFehler(r.fehler);
      const d = r.daten;
      closeSheet2();
      openSheet(null, KiAntwort.formular(d, suchMedium()));
      toast(
        tk('ki.pruefen') +
          (d.jahr ? tk('ki.jahr', {j: d.jahr}) : '') +
          (r.hinweise.includes('isbn') ? tk('ki.hinweisIsbn') : '')
      );
      return d;
    } catch (e) {
      const a = KiFehler.aus(e).art;
      this.zeige(`<div class="box" id="kifehler" data-art="${esc(a)}"><b>${tk(KiFehler.text(a))}</b></div>`);
      return null;
    }
  }
}

export const KI_EINSTELLUNG = new KiEinstellung();
export const KI_KNOPF = new KiEntwurfKnopf();
export const kiEinstellungZeigen = () => KI_EINSTELLUNG.zeigen();

export function init() {
  SUCHE_ZUSAETZE.anmelden(() => KI_KNOPF.html());
  KI_EINSTELLUNG.zeigen();
  /* beim Aufklappen neu zeichnen (z. B. nach einem Sprachwechsel) */
  const kid = document.getElementById('kid');
  if (kid) kid.addEventListener('toggle', () => (kid as HTMLDetailsElement).open && KI_EINSTELLUNG.zeigen());
  document.addEventListener('click', (e: MouseEvent) => {
    const id = (e.target as HTMLElement).id;
    if (id === 'kisave') KI_EINSTELLUNG.speichern();
    else if (id === 'kidel') KI_EINSTELLUNG.loeschen();
    else if (id === 'kitest') KI_EINSTELLUNG.testen();
  });
  document.addEventListener('change', (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el.id === 'kian') {
      KI_SCHLUESSEL.setzeAn(el.checked);
      KI_EINSTELLUNG.zeigen();
    } else if (el.id === 'kibild' && el.files && el.files[0]) {
      const f = el.files[0];
      el.value = '';
      KI_KNOPF.ausBild(f);
    }
  });
}
