/* BuchZeit – kieinstellung (ki-mvp): Oberfläche der optionalen KI-Hilfe (BYOK).
   Mehr → Einstellungen → „KI-Hilfe“ (eigener Bereich nach „Daten & Sicherung“): Schalter (Standard aus), Feld,
   Speicherort (Sitzung/dauerhaft), Speichern/Testen/Löschen, kurzer Hinweis, Kurz-Anleitung zum Aufklappen.
   Im Fenster „Buch suchen“: „🤖 Entwurf aus Bild“ mit Kamera oder Bild/Screenshot – nur bei Schalter an und
   vorhandenem Key. Das Netz (ki.js) wird erst beim Tippen nachgeladen; das Ergebnis öffnet das bestehende
   Buchformular vorausgefüllt, gespeichert wird erst dort und nur von dir. */
import {openSheet} from './anschluss.js';
import {sprache, t} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {esc} from './grundlagen.js';
import {closeSheet2, toast} from './fenster.js';

import {KI_SCHLUESSEL, KiAntwort, KiFehler} from './kientwurf.js';
import type {KiSchluessel, KiWebErgebnis} from './kientwurf.js';
import {SUCHE_ZUSAETZE, suchMedium} from './scanner.js';

const tk = (k: string, p?: Record<string, string | number>) => t(k as Schluessel, p);

/** nur bei Bedarf: das Netz-Modul */
let kiModul: Promise<typeof import('./ki.js')> | null = null;
export const kiLaden = () => (kiModul ||= import('./ki.js'));

export class KiEinstellung {
  constructor(private s: KiSchluessel = KI_SCHLUESSEL) {}
  /** Kurzstand für die Zeile in den Einstellungen */
  stand() {
    return tk(
      {aus: 'ki.aus', ohneKey: 'ki.anOhneKey', sitzung: 'ki.anSitzung', gespeichert: 'ki.anGespeichert'}[this.s.stand]
    );
  }
  html() {
    const s = this.s,
      an = s.an;
    return `<label class="chk"><input type="checkbox" id="ki18" aria-describedby="ki18i"${s.alterOk ? ' checked' : ''}> ${tk('ki.alter')}</label>
  <p class="meta" id="ki18i">${tk('ki.alterInfo')}</p>
  <label class="chk"><input type="checkbox" id="kian"${an ? ' checked' : ''}${s.alterOk ? '' : ' disabled'}> ${tk('ki.schalter')}</label>
  <p class="meta">${tk('ki.hinweis')}</p>
  <div class="${an ? '' : 'hide'}" id="kiw">
  <label class="f" for="kikey">${tk('ki.feld')}</label>
  <input id="kikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" placeholder="${esc(s.key ? s.maskiert : tk('ki.feldPh'))}">
  <fieldset class="kiort"><legend class="meta">${tk('ki.ort')}</legend>
  <label class="chk"><input type="radio" name="kiort" id="kisitz" value="sitzung"${s.nurSitzung ? ' checked' : ''}> ${tk('ki.sitzung')}</label>
  <label class="chk"><input type="radio" name="kiort" id="kidauer" value="dauer"${s.nurSitzung ? '' : ' checked'}> ${tk('ki.dauer')}</label></fieldset>
  <div class="acts"><button type="button" class="btn pri" id="kisave">${tk('ki.speichern')}</button><button type="button" class="btn" id="kitest"${s.key ? '' : ' disabled'}>${tk('ki.testen')}</button><button type="button" class="btn" id="kidel"${s.key ? '' : ' disabled'}>${tk('ki.loeschen')}</button></div>
  <p class="meta" id="kistat" aria-live="polite">${s.key ? tk('ki.gespeichert', {m: esc(s.maskiert)}) : ''}</p>
  <details class="kianl"><summary>${tk('ki.anl')}</summary><ol class="meta">${[1, 2, 3, 4].map(i => `<li>${tk('ki.anl' + i)}</li>`).join('')}</ol></details></div>`;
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
    if (!this.s.bereit) return;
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
    /* zwei Wege, gleiche Verarbeitung: Kamera direkt (capture) oder Bild/Screenshot aus der Galerie (ohne capture) */
    return `<p class="meta kik"><b>${tk('ki.knopf')}</b></p><div class="acts kiact"><span class="btn filebtn">${tk('ki.kamera')}<input type="file" id="kikamera" accept="image/*" capture="environment" aria-label="${tk('ki.kameraAl')}"></span><span class="btn filebtn">${tk('ki.galerie')}<input type="file" id="kibild" accept="image/*" aria-label="${tk('ki.galerieAl')}"></span></div><p class="meta">${tk('ki.knopfInfo')}</p>`;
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

/** „🌐 Im Web nachsehen (KI)“ im Fenster „Buch suchen“ (ki-web-suche): Gemini mit Google-Suche, nur auf Klick, während
 * der Anfrage gesperrt; Ergebnis als Karte mit Quellen aus groundingChunks, sonst Rohtext; nichts wird gespeichert */
export class KiWebKnopf {
  laeuft = false;
  constructor(private s: KiSchluessel = KI_SCHLUESSEL) {}
  html() {
    if (!this.s.bereit) return '';
    return `<div class="acts kiact"><button type="button" class="btn" id="kiweb" aria-describedby="kiwebhw">${tk('kw.knopf')}</button></div><p class="meta kiwebhw" id="kiwebhw" role="status" aria-live="polite"></p><p class="meta">${tk('kw.info')}</p>`;
  }
  private zeige(html: string) {
    const el = document.getElementById('sres');
    if (el) el.innerHTML = html;
  }
  /** Hinweis am Knopf entfernen (sobald gesucht wird oder Text im Feld steht) */
  hinweisWeg() {
    const hw = document.getElementById('kiwebhw');
    if (hw) hw.textContent = '';
  }
  private sperren(an: boolean) {
    const b = document.getElementById('kiweb') as HTMLButtonElement | null;
    if (!b) return;
    b.disabled = an;
    b.setAttribute('aria-busy', String(an));
  }
  /** Ergebnis als HTML (alle Texte escaped; Quellen nur https aus groundingChunks) @param r */
  static ergebnisHTML(r: Extract<KiWebErgebnis, {ok: true}>) {
    const d = r.daten;
    const zeile = (k: string, v: string) => (v ? `<li><b>${tk(k)}:</b> ${esc(v)}</li>` : '');
    const status = (v: string) => {
      const m: Record<string, string> = {
        erschienen: 'kw.st.erschienen',
        angekündigt: 'kw.st.angekuendigt',
        'in arbeit': 'kw.st.arbeit',
        unbekannt: 'kw.st.unbekannt'
      };
      const k = m[v.toLowerCase()];
      return k ? tk(k) : v;
    };
    const kopf = d
      ? `<b>${esc(d.titelOriginal || d.titelDe)}</b>${d.titelDe && d.titelOriginal && d.titelDe !== d.titelOriginal ? `<div class="meta">${tk('kw.de')}: ${esc(d.titelDe)}</div>` : ''}
  <ul class="dl kiwl">${zeile('kw.reihe', [d.reihe, d.band ? tk('rh.band', {n: d.band}) : ''].filter(Boolean).join(' · '))}${zeile('kw.status', d.status ? status(d.status) : '')}${zeile('kw.terminEn', d.terminEn)}${zeile('kw.terminDe', d.terminDe)}${zeile('kw.print', d.formate.print)}${zeile('kw.ebook', d.formate.ebook)}${zeile('kw.hoerbuch', d.formate.hoerbuch)}</ul>${d.hinweis ? `<p class="meta">${esc(d.hinweis)}</p>` : ''}`
      : `<p class="meta">${tk('kw.roh')}</p><p class="kiroh">${esc(r.roh)}</p>`;
    const quellen = r.quellen.length
      ? `<p class="meta"><b>${tk('kw.quellen')}</b></p><ul class="dl kiq">${r.quellen.map(q => `<li><a href="${esc(q.uri)}" target="_blank" rel="noopener noreferrer">${esc(q.titel)}</a></li>`).join('')}</ul>`
      : `<p class="meta">${tk('kw.keineQuellen')}</p>`;
    /* Google-Suchvorschläge (Pflicht bei Grounding): fremdes HTML nur im abgeschotteten iframe, ohne Skripte */
    const vor = r.vorschlaege
      ? `<iframe class="kisv" title="${tk('kw.vorschlaege')}" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc('<base target="_blank">' + r.vorschlaege)}"></iframe>`
      : '';
    return `<div class="box kiweb" id="kiwebres">${kopf}${quellen}${vor}<p class="meta">${tk('kw.pruefen')}</p></div>`;
  }
  /** Suche starten (nur auf Klick; zweiter Klick während der Anfrage wird ignoriert) */
  async suchen() {
    if (this.laeuft || !this.s.bereit) return null;
    const q = ((document.getElementById('sq') as HTMLInputElement | null)?.value || '').trim();
    if (!q) {
      /* 30.7: Hinweis direkt am Knopf (nicht unten in den Treffern) und Cursor ins Suchfeld */
      const hw = document.getElementById('kiwebhw');
      if (hw) hw.innerHTML = `<span id="kiwebleer">${tk('kw.leer')}</span>`;
      (document.getElementById('sq') as HTMLInputElement | null)?.focus();
      return null;
    }
    this.hinweisWeg();
    if (!navigator.onLine) {
      this.zeige(`<div class="box"><b>${tk('ki.offline')}</b></div>`);
      return null;
    }
    this.laeuft = true;
    this.sperren(true);
    this.zeige(`<p class="meta" id="kiweblauf"><span class="spin"></span>${tk('kw.sucht')}</p>`);
    try {
      const m = await kiLaden();
      const r = await m.GEMINI.webSuche(q, suchMedium(), sprache(), this.s.key);
      if (r.ok === false) throw new KiFehler(r.fehler);
      this.zeige(KiWebKnopf.ergebnisHTML(r));
      return r;
    } catch (e) {
      const a = KiFehler.aus(e).art;
      this.zeige(`<div class="box" id="kifehler" data-art="${esc(a)}"><b>${tk(KiFehler.text(a, true))}</b></div>`);
      return null;
    } finally {
      this.laeuft = false;
      this.sperren(false);
    }
  }
}

export const KI_EINSTELLUNG = new KiEinstellung();
export const KI_WEB = new KiWebKnopf();
export const KI_KNOPF = new KiEntwurfKnopf();
export const kiEinstellungZeigen = () => KI_EINSTELLUNG.zeigen();

export function init() {
  SUCHE_ZUSAETZE.anmelden(() => KI_KNOPF.html());
  SUCHE_ZUSAETZE.anmelden(() => KI_WEB.html(), 'unten');
  KI_EINSTELLUNG.zeigen();
  /* beim Aufklappen neu zeichnen (z. B. nach einem Sprachwechsel) */
  const kid = document.getElementById('kid');
  if (kid) kid.addEventListener('toggle', () => (kid as HTMLDetailsElement).open && KI_EINSTELLUNG.zeigen());
  document.addEventListener('click', (e: MouseEvent) => {
    const id = (e.target as HTMLElement).id;
    if (id === 'kisave') KI_EINSTELLUNG.speichern();
    else if (id === 'kidel') KI_EINSTELLUNG.loeschen();
    else if (id === 'kitest') KI_EINSTELLUNG.testen();
    else if (id === 'kiweb') KI_WEB.suchen();
  });
  /* 30.7: sobald etwas im Suchfeld steht, verschwindet der Hinweis am Knopf */
  document.addEventListener('input', (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el && el.id === 'sq' && el.value.trim()) KI_WEB.hinweisWeg();
  });
  document.addEventListener('change', (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el.id === 'ki18') {
      KI_SCHLUESSEL.setzeAlter(el.checked);
      KI_EINSTELLUNG.zeigen();
      document.getElementById('ki18')?.focus();
    } else if (el.id === 'kian') {
      KI_SCHLUESSEL.setzeAn(el.checked);
      KI_EINSTELLUNG.zeigen();
    } else if ((el.id === 'kibild' || el.id === 'kikamera') && el.files && el.files[0]) {
      const f = el.files[0];
      el.value = '';
      KI_KNOPF.ausBild(f);
    }
  });
}
