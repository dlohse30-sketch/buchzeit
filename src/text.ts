import type {Buchartig} from './typen.js';
import type {Book} from './modell.js';
/* BuchZeit – text: Screenshot-Text auswerten (Bibliothek, Detailseite, Player, Sammelband-Listen).
   Reine Regeln ohne Browser – deshalb auch direkt testbar (tests/parser.test.mjs). */
export const BZ_STOP =
  /^(start|bibliothek|stöbern|stobern|profil|titel|empfehlungen|info|merkzettel|reinhören|reinhoren|weiterhören|weiterhoren|abspielen|in bibliothek anzeigen|titel holen|fertig|inhaltsangabe|mehr optionen|mehr|beschreibung|details|kapitel|hörbuch|horbuch|gesprochen von|von gesprochen von|von|erster teil der serie|listen|hörbücher|podcasts|sortieren|filter|alle titel|verfügbare guthaben.*|regulärer preis.*|um .* reduziert.*|\d+\. titel|\d+ titel|home|library|discover|search|your library|create|audiobooks|lists|wish ?list|select|grid|recent|title details|show all|credits|album|playing from album|главная|поиск|моя медиатека|создать|сведения|далее|показать все|показать очередь|из альбома|подписаться|плейлисты|альбомы|исполнители|исполнитель|недавние|альбом)$/i;
/* Englische und russische Bildschirmtexte (Audible, Spotify) auf die deutschen Begriffe bringen, mit denen die
   Regeln unten arbeiten. Deutsche Texte bleiben dabei unverändert. */
const MON_EN = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const MON_RU = 'янв|фев|мар|апр|ма[йя]|июн|июл|авг|сен|окт|ноя|дек';
export function bzUnify(text: string) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l, i) => {
      let x = l;
      /* Statuszeile des Handys oben (Uhrzeit, Benachrichtigungen) */
      if (
        i < 3 &&
        /^\W{0,3}\d{1,2}:\d{2}\s/.test(x) &&
        !/verbleib|übrig|left|remain|осталос|\d\s*(h|std|st\.|min|m\.)/i.test(x.slice(5))
      )
        return '';
      /* Detailseite: Spaltenköpfe „BY  NARRATED BY“ */
      if (/^\W*by\s+narrated\s+by\W*$/i.test(x.trim())) return 'VON GESPROCHEN VON';
      x = x
        .replace(/^(\W{0,3}\s*)narrated by\s+/i, '$1Gesprochen von ')
        .replace(/^(\W{0,3}\s*)(?:[Ww]ritten\s+)?[Bb]y\s+(?=[A-ZÄÖÜА-ЯЁ])/, '$1Von ')
        .replace(/\b(audiobook|аудиокнига)\s*[-·•+«*]\s*/i, 'Hörbuch · ')
        .replace(/^(\W{0,3}\s*)(альбом|album)\s*[·•+«»*]\s*/i, '$1Album • ');
      /* Spotify-Albumseite: „Album • Aug 18, 2008“ / „Album • 18 авг. 2008 г.“ ist ein Datum, kein Autor */
      if (
        new RegExp(
          `^\\W*album\\s*•\\s*(?:(?:${MON_EN})[a-z]*\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\s+(?:${MON_RU})[а-я]*\\.?\\s+\\d{4}(?:\\s*г\\.?)?|\\d{4})\\s*$`,
          'i'
        ).test(x.trim())
      )
        return 'Album';
      if (/^\W*(finished|прослушано|прослушана)\W*$/i.test(x.trim())) return 'Fertig';
      return x
        .replace(/\bview in library\b/i, 'In Bibliothek anzeigen')
        .replace(/\bcontinue listening\b/i, 'Weiterhören')
        .replace(/\b(hrs?|hours?)\b/gi, 'h')
        .replace(/\bmins?\b/gi, 'min')
        .replace(/(\d)\s*ч\.?(?=\s|$|\d)/g, '$1h')
        .replace(/(\d)\s*мин\.?/g, '$1min')
        .replace(/осталось|осталась/gi, 'left');
    })
    .join('\n');
}
export function bzFixDigits(s: string) {
  return s
    .replace(/(\d\s*h)\s*S(?=\s*min)/g, '$1 5')
    .replace(/(\d)[Tt](?=\s*min)/g, '$17')
    .replace(/(\d)[oO](?=\s*(h|min|std))/gi, '$10')
    .replace(/(\d)[lI|](?=\s*(h|min|std))/gi, '$11')
    .replace(/\b[lI](\d)(?=\s*(h|min|std))/gi, '1$1');
}
export function bzDur(s: string) {
  s = bzFixDigits(s);
  let m = s.match(/(\d{1,3})\s*(?:h\b|std\.?|st\.|stunden?)\s*(?:(\d{1,2})\s*(?:m\b|m\.|min\.?|minuten))?/i);
  if (m) return +m[1] * 60 + +(m[2] || 0);
  m = s.match(/(\d{1,3})\s*(?:min\.?|minuten)\b/i);
  if (m) return +m[1];
  m = s.match(/\b(\d{1,2}):(\d{2})\s*(?:std|h)\b/i);
  if (m) return +m[1] * 60 + +m[2];
  return null;
}
export const bzLetters = (s: string) => (s.match(/[A-Za-zÄÖÜäöüßА-яЁёА-яЁё]/g) || []).length;
export const BZ_SHORT = new Set([
  'die',
  'der',
  'das',
  'des',
  'dem',
  'den',
  'ein',
  'eine',
  'im',
  'am',
  'zum',
  'zur',
  'the',
  'a',
  'an',
  'of',
  'und',
  'in',
  'es',
  'er',
  'sie',
  'wir',
  'ich',
  'mo',
  'ii',
  'iii',
  'iv'
]);
export function bzStrip(l: string) {
  let t = l.split(' ');
  /* deutliche Störzeichen in den ersten Wörtern: alles davor abschneiden */
  let k = -1;
  for (let i = 0; i < Math.min(4, t.length - 1); i++) {
    const w = t[i];
    if (/[;%\\{}<>=~^*_]/.test(w) && /^[A-ZÄÖÜa-zäöüА-яЁё]/.test(t[i + 1] || '')) k = i;
  }
  if (k >= 0) t = t.slice(k + 1);
  /* Reste von Covern am Zeilenanfang entfernen */
  while (t.length > 1) {
    const w = t[0],
      c = w.replace(/[^A-Za-zÄÖÜäöüßА-яЁё0-9]/g, '');
    const ok =
      /^[A-ZÄÖÜА-ЯЁ0-9„"'‚]/.test(w) &&
      !/[^A-Za-zÄÖÜäöüßА-яЁё0-9.'’,:!?-]/.test(w.replace(/^[„"‚']/, '')) &&
      (c.length >= 3 || BZ_SHORT.has(c.toLowerCase()));
    if (ok) break;
    t.shift();
  }
  while (t.length > 1 && bzLetters(t[t.length - 1]) < 2 && !/^(\d+[.,]?\d*\)?|I|V|X)$/.test(t[t.length - 1])) t.pop();
  return t.join(' ').trim();
}
export function bzClean(text: string) {
  return String(text || '')
    .split(/\r?\n/)
    .map(l =>
      l
        .replace(/(\w)\s\|(?=\s|$)/g, '$1 I')
        .replace(/[|{}\[\]©®™°»«]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .map(l => {
      const v = l.match(/(?:^|\s)(Von\s+[A-ZÄÖÜА-ЯЁ].*)$/);
      if (v) return v[1].replace(/[^A-Za-zÄÖÜäöüßА-яЁё.)]+$/, '');
      const f = l.match(/\bFert(?:ig|ie|e|i)\b/);
      if (f && bzLetters(l.replace(f[0], '')) < 6) return 'Fertig';
      if (bzDur(l) !== null && !/bewertung/i.test(l))
        return l.replace(/^.*?(?=(hörbuch|horbuch|\d{1,3}\s*(h|std|min)))/i, '');
      return bzStrip(l);
    })
    .filter(l => l.length >= 2);
}
const BZ_UI = new Set(
  'listen audiobooks lists library discover profile home search your create grid recent select titles title sort filter az ty wish list in progress progres finished podcasts главная поиск моя медиатека создать плейлисты альбомы исполнители недавние'.split(
    ' '
  )
);
export function bzIsTitle(l: string) {
  if (l.length < 3 || l.length > 90) return false;
  const let_ = bzLetters(l);
  if (let_ < 3 || let_ / l.replace(/\s/g, '').length < 0.7) return false;
  if (BZ_STOP.test(l.toLowerCase().replace(/[.:]+$/, ''))) return false;
  /* Zeile nur aus Menü- und Reiterwörtern (z. B. „Listen Audiobooks Lists“, „Library Discover Profile“) */
  {
    const W = l
      .split(/\s+/)
      .map(w => w.toLowerCase().replace(/[^a-zа-яё]/g, ''))
      .filter(w => w.length > 2);
    if (W.length && W.every(w => BZ_UI.has(w))) return false;
  }
  if (
    /bewertung|guthaben|€|preis|abo\b|verbleibend|übrig|ubrig|gesprochen|hörbuch\s*[-·•+]|start bibliothek|\bratings?\b|\bcredits?\b|\d+\s+titles\b|next credit|you have|\bin progres|\bgrid\b|playing from|listen log|car mode|плейлист|исполнител|медиатек|скачивание|показать/i.test(
      l
    )
  )
    return false;
  if (/^von\s/i.test(l) && bzIsName(l.slice(4))) return false;
  if (
    /kapitel\s*\d|merkzettel|empfehlungen|gelesen von|wird hinzugef|weiterh.?ren|reinh.?ren|abspielen|clips|notizen|titeldetails|h[oö]rprotokoll|geschwindigkeit|auto-modus|\btimer\b|schlaf-?timer|lesezeichen|chapter\s*\d/i.test(
      l
    )
  )
    return false;
  if (!/^[A-ZÄÖÜА-ЯЁ0-9„"‚']/.test(l)) return false;
  if (/\d{1,2}:\d{2}/.test(l)) return false;
  return true;
}
export function bzNorm(x: string) {
  return String(x || '')
    .replace(/(\w)['’`´](\w)/g, '$1$2')
    .replace(/\bIll\b/g, 'III')
    .replace(/\bIl\b/g, 'II')
    .replace(/\bl\b/g, 'I')
    .toLowerCase()
    .replace(/\(.*$/, '')
    .replace(/\.{2,}|…/g, '')
    .replace(/[^a-z0-9äöüßа-яё]+/g, ' ')
    .trim();
}
export function bzMatch(title: string, books: any) {
  const n = bzNorm(title);
  if (n.length < 3) return null;
  let best = null,
    bs = 0;
  for (const b of books) {
    const t = bzNorm(b.title);
    if (!t) continue;
    let sc = 0;
    if (t === n) sc = 100;
    else if (t.startsWith(n + ' ') && n.length >= 6) sc = 80;
    else if (n.startsWith(t + ' ') && t.length >= 6) sc = 75;
    else {
      const A = new Set(n.split(' ').filter(w => w.length > 2)),
        B = t.split(' ').filter(w => w.length > 2);
      const hit = B.filter(w => A.has(w)).length;
      if (B.length && hit / B.length >= 0.75 && hit >= 2) sc = 50 + hit;
    }
    if (sc > bs) {
      bs = sc;
      best = b;
    }
  }
  return bs >= 50 ? best : null;
}
export function bzIsName(x: string) {
  const w = x
    .split(/,|\bund\b/)[0]
    .trim()
    .split(' ');
  return w.length <= 5 && !w.some(t => /^[a-zäöüа-яё]{3,}/.test(t) && !/^(von|van|de|der|den|le|la|du)$/.test(t));
}
export function bzName(x: string) {
  let w = x
    .split(/,|\bund\b/)[0]
    .trim()
    .split(' ');
  while (w.length > 1 && bzLetters(w[w.length - 1]) < 2) w.pop();
  return w.join(' ').replace(/[\s.]+$/, m => (m.includes('.') && /[A-Z]\.$/.test(w[w.length - 1]) ? '.' : ''));
}
export function bzTitle(t: string) {
  t = String(t || '')
    .replace(/\s*\([^)]*(\.{2,}|…)?\s*\d*$/, '')
    .replace(/(\.{2,}|…)\s*\d*$/, '')
    .replace(/\bIll\b/g, 'III')
    .replace(/\bIl\b/g, 'II')
    .trim();
  return t;
}
/* Bücher aus Bibliothek, Merkzettel, Detailseite oder Player */
export function parseBooksText(text: string, books: boolean | Book[]) {
  text = bzUnify(text);
  const L = bzClean(text),
    items = [];

  let cur: any = null;
  /* Detailseite: Titel steht über der Zeile „Hörbuch · 30h 6m“ */
  const hI = L.findIndex(l => /h[oö]rbuch\s*[-·•+]?\s*\d/i.test(l) && bzDur(l) !== null);
  if (hI > 0 && /gesprochen\s+von/i.test(text)) {
    let ti = -1;
    for (let j = Math.max(0, hI - 3); j < hI; j++) {
      const c = L[j];
      if (
        bzIsTitle(c) &&
        !bzJunk(c) &&
        bzLetters(c) >= 5 &&
        !((c.match(/[A-ZÄÖÜА-ЯЁ]/g) || []).length / bzLetters(c) > 0.7)
      ) {
        ti = j;
        break;
      }
    }
    if (ti >= 0) {
      const it: any = {title: L[ti], lengthMin: bzDur(L[hI])};
      /* zweizeiliger Titel: kurze Fortsetzungszeile anhängen („Sherlock Holmes: The Definitive“ / „Collection“) */
      for (let j = ti + 1; j < hI && !/[()]/.test(it.title); j++) {
        const c = L[j];
        if (
          /\d|[.:;()\-–]/.test(c) ||
          /^(ein|eine|einer|a|an|the|der|die|das|roman|novel)\b/i.test(c) ||
          c.split(' ').length > 2 ||
          bzLetters(c) < 3 ||
          bzJunk(c) ||
          !/^[A-ZÄÖÜa-zäöüА-яЁё]/.test(c)
        )
          break;
        it.title += ' ' + c;
        ti = j;
      }
      if (ti < hI - 1 && /\s\d+([.,]\d+)?$/.test(L[hI - 1]) && !/\(/.test(L[hI - 1])) it.series = L[hI - 1];
      const g = L.findIndex(l => /gesprochen\s+von/i.test(l));
      const nx = L[g + 1] || '';
      const role = (x: string) =>
        x
          .split(/\s*,\s*/)
          .filter(
            (y: string) =>
              y && !/\s[-–]\s*(introductions?|einleitung|vorwort|übersetz|translat|editor|herausg|foreword)/i.test(y)
          )
          .join(', ');
      if (g >= 0 && /,\s/.test(nx)) {
        /* zwei Spalten, links mehrere Autoren: „A - introductions, Sprecher“ + nächste Zeile „B“ */
        const i2 = nx.lastIndexOf(', ');
        let au = nx.slice(0, i2 + 1),
          na = nx.slice(i2 + 2);
        const n2 = L[g + 2] || '';
        if (bzIsName(n2) && !/€|\d/.test(n2)) au += ' ' + n2;
        else {
          au = nx.slice(0, i2);
        }
        it.author = role(au.replace(/,\s*$/, '')) || au.replace(/,\s*$/, '');
        it.narrator = na;
      } else if (g >= 0 && bzLetters(nx) > 4) {
        const w = nx.split(' ');
        const k = w.length >= 4 ? Math.floor(w.length / 2) : Math.min(2, w.length);
        it.author = w.slice(0, k).join(' ');
        if (w.length > k)
          it.narrator = w
            .slice(k)
            .join(' ')
            .replace(/^(und|and)\s+/i, '');
      }
      if (/weiterh.?ren|abspielen|in bibliothek anzeigen/i.test(text)) it.owned = true;
      else if (/titel holen|\d+,\d{2}\s*€/i.test(text)) it.owned = false;
      items.push(it);
      /* danach nur noch die Player-Leiste auswerten */
      for (let i = hI + 1; i < L.length; i++) {
        const d = bzDur(L[i]);
        if (d !== null && /verbleibend|übrig|ubrig|left|remaining/i.test(L[i])) {
          /* Titel der Player-Leiste, z. B. „Die Splitter der Macht | Kapitel 1“. Ohne lesbaren Titel keine
             Zuordnung: die Restzeit gehört zum gerade laufenden Buch, nicht unbedingt zum Buch der Detailseite. */
          let t = null;
          for (let j = i - 1; j >= Math.max(hI + 1, i - 2); j--) {
            const c = L[j]
              .split(/\s*[|｜]\s*|\s+[-–]\s+(?=(kapitel|chapter|teil|part|track)\b)/i)[0]
              .replace(/\.{2,}|…/g, '')
              .replace(/\s*\d+\s*$/, '')
              .trim();
            if (bzIsTitle(c) && !bzJunk(c) && bzLetters(c) >= 4) {
              t = c;
              break;
            }
          }
          if (t) items.push({title: t, remainingMin: d});
          else it.playerRem = d; /* Titel unlesbar: beim Import nachfragen */
          break;
        }
      }
      return bzFinish(items, text, books, null, true);
    }
  }
  const push = () => {
    if (cur && cur.title) items.push(cur);
    cur = null;
  };
  /* Spotify-Albumseite: Titel (1–2 Zeilen), darunter Autor, darunter „Album • Datum“ (→ „Album“) */
  {
    const aI = L.indexOf('Album');
    if (aI >= 2 && bzIsName(L[aI - 1]) && bzIsTitle(L[aI - 1]) && bzIsTitle(L[aI - 2])) {
      let ti = aI - 2;
      if (
        ti > 0 &&
        bzIsTitle(L[ti - 1]) &&
        !bzJunk(L[ti - 1]) &&
        /\([^)]*$|(\s(der|die|das|the|of|and|und))$/i.test(L[ti - 1])
      )
        ti--;
      const title = L.slice(ti, aI - 1).join(' ');
      return bzFinish([{title, author: bzName(L[aI - 1]), album: true, app: 'spotify'}], text, books, L, true);
    }
  }
  for (let i = 0; i < L.length; i++) {
    const l = L[i],
      low = l.toLowerCase();
    const d = bzDur(l);
    /* Spotify: Playlists und Künstler sind keine Bücher */
    if (/^(playlist|плейлист|исполнитель|artist|künstler)(?![a-zа-яё])/i.test(l)) {
      cur = null;
      continue;
    }
    if (d !== null && /verbleibend|übrig|ubrig|left|remaining|noch\s/i.test(low)) {
      /* Mini-Player unten: „Titel | Kapitel 44“ über der Restzeit gehört zu diesem Buch, nicht zum letzten der Liste */
      const pb = (L[i - 1] || '').match(/^(.{4,}?)\s+[|I｜]\s+(kapitel|chapter|teil|part|track|глава)(?![a-zа-яё])/i);
      if (pb) {
        push();
        items.push({title: pb[1].trim(), remainingMin: d, player: true});
        continue;
      }
      if (cur && cur.title && cur.remainingMin == null) {
        cur.remainingMin = d;
      } else {
        const prev = L[i - 1] && bzIsTitle(L[i - 1].replace(/\.{2,}|…/g, '')) ? L[i - 1] : null;
        if (prev) {
          push();
          items.push({
            title: prev
              .replace(/\s*\(.*$/, '')
              .replace(/\.{2,}|…/g, '')
              .trim(),
            remainingMin: d,
            player: true
          });
        }
      }
      continue;
    }
    if (/^von\s+gesprochen\s+von$/i.test(l)) {
      const nx = L[i + 1] || '';
      if (cur && !cur.author && bzLetters(nx) > 4) {
        const w = nx.split(' ');
        const k = w.length >= 4 ? Math.floor(w.length / 2) : Math.min(2, w.length);
        cur.author = w.slice(0, k).join(' ');
        if (w.length > k)
          cur.narrator = w
            .slice(k)
            .join(' ')
            .replace(/^(und|and)\s+/i, '');
        i++;
      }
      continue;
    }
    if (/^von\s+/i.test(l) && !/gesprochen/i.test(low) && bzIsName(l.replace(/^von\s+/i, ''))) {
      if (cur && !cur.author) cur.author = bzName(l.replace(/^von\s+/i, ''));
      continue;
    }
    if (/^gesprochen von\s+/i.test(l)) {
      if (cur && !cur.narrator) cur.narrator = bzName(l.replace(/^gesprochen von\s+/i, ''));
      continue;
    }
    if (/^fertig$/i.test(l.replace(/[^a-zA-Z]/g, ''))) {
      if (cur) cur.finished = true;
      continue;
    }
    if (/titel holen|\d+,\d{2}\s*€/i.test(l)) {
      if (cur && cur.owned == null) cur.owned = false;
    }
    /* Spotify: „Album • Autor“ bzw. „Hörbuch • Autor“ unter dem Titel */
    if (/^album\b(\s*[•·|-]|$)/i.test(l) || /\balbum\s*[•·]/i.test(l)) {
      if (cur && cur.album == null) cur.album = true;
    } else if (/^hörbuch\b(\s*[•·|-]|$)/i.test(l) || /\bhörbuch\s*[•·]/i.test(l)) {
      if (cur && cur.album == null) cur.album = false;
    }
    {
      /* Autor hinter „Album • “ / „Hörbuch • “ (Spotify) */
      const am = l.match(/^(?:album|hörbuch)\s*[•·]\s*(.+)$/i);
      if (am && d === null) {
        if (cur && !cur.author && bzIsName(am[1])) cur.author = bzName(am[1]);
        continue;
      }
    }
    if (/weiterhören|weiterhoren|abspielen|in bibliothek anzeigen/i.test(low)) {
      if (cur && cur.owned == null) cur.owned = true;
    }
    if (d !== null && !/bewertung/i.test(low)) {
      if (cur && cur.lengthMin == null && d >= 10 && d <= 5400) cur.lengthMin = d;
      continue;
    }
    if (bzIsTitle(l) && (bzLetters(l) >= 5 || bzMatch(l, books))) {
      /* Reihe mit Bandnummer direkt unter dem Titel */
      if (cur && cur.title && !cur.lengthMin && !cur.author && !cur.series) {
        if (
          cur.cont &&
          /\s\d+([.,]\d+)?$/.test(l) &&
          l.length < 50 &&
          !/\.{2,}|…|\(/.test(l) &&
          !/book\s*\d|band\s*\d/i.test(l)
        ) {
          cur.series = l;
          continue;
        }
        if (cur.cont) {
          push();
          cur = {title: l};
          continue;
        }
        if (bzMatch(l, books) && !bzMatch(cur.title, books)) {
          cur.title = l;
          continue;
        }
        if (/(\s(and|of|the|der|die|das|und|von|des|vom|zum|zur)|,|-)$/i.test(cur.title)) {
          cur.title = cur.title.replace(/-$/, '') + (cur.title.endsWith('-') ? '' : ' ') + l;
          cur.cont = 1;
          continue;
        }
        if (bzMatch(cur.title, books)) {
          if (/\s\d+([.,]\d+)?$/.test(l) && l.length < 50 && !/\.{2,}|…|\(/.test(l)) cur.series = l;
          continue;
        }
        const joined = cur.title.replace(/-$/, '') + (cur.title.endsWith('-') ? '' : ' ') + l;
        if (bzMatch(joined, books) && !bzMatch(cur.title, books)) {
          cur.title = joined;
          cur.cont = 1;
          continue;
        }
        if (/\s\d+([.,]\d+)?$/.test(l) && l.length < 50 && !/\.{2,}|…|\(/.test(l) && !/book\s*\d|band\s*\d/i.test(l)) {
          cur.series = l;
          continue;
        }
        if (
          /^[a-zäöüа-яё]/.test(l) ||
          /(\s(and|of|the|der|die|das|und|von|des)|,)$/i.test(cur.title) ||
          /^(book|band|teil)\b|,\s*(book|band)\s*\d/i.test(l)
        ) {
          cur.title = joined;
          cur.cont = 1;
          continue;
        }
        const caps = (s: string) => {
          const a = (s.match(/[A-ZÄÖÜА-ЯЁ]/g) || []).length,
            b = bzLetters(s);
          return b && a / b > 0.7;
        };
        if (caps(cur.title) || bzJunk(cur.title) || bzLetters(cur.title) < 6) {
          cur.title = l;
          continue;
        }
        continue;
      }
      push();
      cur = {title: l};
      continue;
    }
  }
  push();
  return bzFinish(items, text, books, L);
}
export function bzFinish(items: any, text: string, books: boolean | Book[], L: any, detail?: boolean) {
  L = L || bzClean(text);
  /* Vollbild-Player: Restzeit ohne erkannten Titel (nicht auf Detailseiten – dort gehört sie zur Player-Leiste) */
  if (!detail && !items.some((x: any) => x.remainingMin != null)) {
    const rl = L.find((l: string) => /verbleibend|übrig|ubrig|remaining|left/i.test(l) && bzDur(l) !== null);
    if (rl) {
      const b = bzScan(text, books);
      if (b) items.push({title: b.title, remainingMin: bzDur(rl)});
    }
  }
  /* Zuordnen und Rauschen entfernen, doppelte zusammenführen */
  const out = [],
    byT = new Map();
  for (const it of items) {
    let b = bzMatch(it.title, books);
    if (!b && it.remainingMin != null && !it.author && !it.lengthMin) {
      b = bzScan(text, books);
      if (!b && bzJunk(it.title)) continue;
    }
    if (!b && bzJunk(it.title) && !it.author) continue;
    if (!b && !(it.author || it.lengthMin || it.remainingMin != null)) continue;
    const key = b ? b.id : bzNorm(bzTitle(it.title));
    const prev = byT.get(key);
    if (prev) {
      for (const k of ['author', 'narrator', 'series', 'lengthMin', 'remainingMin'])
        if (prev[k] == null && it[k] != null) prev[k] = it[k];
      if (it.finished) prev.finished = true;
      continue;
    }
    let ser = it.series || null;
    const pm = String(it.title).match(/\(([^)]*\D\s\d+(?:[.,]\d+)?)\)\s*$/);
    if (pm && !ser) ser = pm[1];
    const o = {
      title: b ? b.title : bzTitle(String(it.title).replace(/\s*\([^)]*\)\s*$/, '')),
      author: it.author || null,
      narrator: it.narrator || null,
      series: ser,
      lengthMin: it.lengthMin || null,
      remainingMin: it.remainingMin != null ? it.remainingMin : null,
      finished: !!it.finished,
      app: it.app || (/spotify/i.test(text) ? 'spotify' : /audible|guthaben/i.test(text) ? 'audible' : null),
      owned: typeof it.owned === 'boolean' ? it.owned : null,
      ...(typeof it.album === 'boolean' ? {album: it.album} : {}),
      ...(it.playerRem != null ? {playerRem: it.playerRem} : {}),
      matchId: b ? b.id : null
    };
    byT.set(key, o);
    out.push(o);
  }
  return out;
}
export function bzJunk(t: string) {
  const w = String(t).split(' ');
  const sh = w.filter(x => bzLetters(x) <= 2).length;
  return sh >= 2 && sh / w.length > 0.3;
}
/* Buch im gesamten Text suchen (z. B. Titel auf dem Cover im Vollbild-Player) */
export function bzScan(text: string, books: any) {
  const T =
    ' ' +
    String(text)
      .replace(/(\w)['’`´](\w)/g, '$1$2')
      .toLowerCase()
      .replace(/[^a-z0-9äöüßа-яё]+/g, ' ')
      .trim() +
    ' ';
  let best = null,
    bs = 0;
  for (const b of books) {
    const w = bzNorm(b.title)
      .split(' ')
      .filter(x => x.length >= 4);
    if (!w.length) continue;
    /* am linken Bildrand abgeschnittene Wörter zählen auch („lagicians“ für „magicians“) */
    const hit = w.filter(
      x =>
        T.includes(' ' + x + ' ') ||
        (x.length >= 7 && T.includes(x.slice(1) + ' ')) ||
        (x.length >= 8 && T.includes(x.slice(2) + ' '))
    ).length;
    if (hit < Math.min(2, w.length) || hit / w.length < 0.6) continue;
    const sc =
      hit / w.length +
      (b.status === 'run' ? 0.3 : 0) +
      (bzNorm(b.author)
        .split(' ')
        .some(a => a.length >= 4 && T.includes(' ' + a + ' '))
        ? 0.2
        : 0);
    if (sc > bs) {
      bs = sc;
      best = b;
    }
  }
  return best;
}
/* Player-Leiste: Titel und Restzeit */
/* Buch über Autor oder Sprecher finden: ganzer Name im Text, bevorzugt das laufende Buch, sonst das einzige passende */
export function bzByPeople(text: string, books: any, R: number) {
  const T = ' ' + bzNorm(String(text)) + ' ',
    has = (n: any) => {
      const w = bzNorm(n || '')
        .split(' ')
        .filter(x => x.length >= 3);
      return w.length >= 2 && T.includes(' ' + w.join(' ') + ' ');
    };
  let C = books.filter(
    (b: any) =>
      !/^col:/.test(b.id) &&
      (has(b.author) ||
        String(b.narrator || '')
          .split(/,| und | and /)
          .some(has))
  );
  if (R != null) C = C.filter((b: Buchartig) => !b.umfang || b.umfang >= R - 5);
  const run = C.filter((b: Buchartig) => b.status === 'run');
  if (run.length === 1) return run[0];
  return C.length === 1 ? C[0] : null;
}
export function parseStandText(text: string, books: any) {
  text = bzUnify(text);
  const L = bzClean(text);
  for (let i = L.length - 1; i >= 0; i--) {
    const l = L[i];
    if (!/verbleibend|übrig|ubrig|left|remaining/i.test(l)) continue;
    const R = bzDur(l);
    if (R === null) continue;
    let t = null;
    for (let j = i - 1; j >= Math.max(0, i - 3) && !t; j--) {
      const m = L[j].match(/^(.{4,}?)\s*[-–:|]\s*(chapter|kapitel|teil|part|track)\b/i);
      if (m) t = m[1].trim();
    }
    if (!t)
      for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
        if (/narrated by|and more|gelesen von|und mehr|^[A-ZÄÖÜА-ЯЁ ,.!&]+$/.test(L[j])) continue;
        if (!bzIsTitle(L[j].replace(/\.{2,}|…/g, ''))) continue;
        const c = L[j]
          .replace(/\.{2,}|…/g, '')
          .replace(/\s*\d+\s*$/, '')
          .trim();
        if (bzIsTitle(c) && !bzJunk(c)) {
          t = c;
          break;
        }
      }
    let b = (t && bzMatch(t, books)) || bzScan(text, books);
    /* Neuer Audible-Player: kein Buchtitel als Text, nur Kapitel – dann über Autor oder Sprecher (das laufende Buch) */
    /* Auch wenn ein „Titel“ gelesen wurde, der zu keinem Buch passt (z. B. Verlagslogo „Hörverlag“ auf dem Cover):
       Sprecher/Autor im Bild entscheidet (Fehler aus dem Alltag, 29.12.) */
    if (!b) {
      const p = bzByPeople(text, books, R);
      if (p) {
        b = p;
        t = '';
      }
    }
    /* Sammelband im Player: Der Kapiteltitel läuft als Laufschrift, oft ist nur ein Wort sichtbar („Wardrobe - Chapter 4“) */
    if (!b) {
      const col = books.filter((x: any) => /^col:/.test(x.id));
      if (col.length) {
        const ws = bzNorm(t || '')
          .split(' ')
          .filter(w => w.length >= 5);
        const hit = col.filter((x: any) => ws.some(w => (' ' + bzNorm(x.title) + ' ').includes(' ' + w + ' ')));
        if (hit.length && new Set(hit.map((x: any) => x.id)).size === 1) b = hit[0];
        else if (/chapter|kapitel|teil|part/i.test(text)) {
          const ids = [...new Set(col.map((x: any) => x.id))];
          const tot = (id: unknown) => Math.max(...col.filter((x: any) => x.id === id).map((x: any) => x.umfang));
          const ok = ids.filter(id => R <= tot(id) && col.some((x: any) => x.id === id && x.status === 'run'));
          if (ok.length === 1) b = col.find((x: any) => x.id === ok[0] && x.status === 'run');
        }
      }
    }
    return {
      title: b ? b.title : (t || '').replace(/\s*\(.*$/, '').trim() || null,
      author: null as any,
      lengthMin: null as any,
      remainingMin: R,
      matchId: b ? b.id : null
    };
  }
  const any = L.map(bzDur).find(x => x !== null);
  return {title: null as any, remainingMin: any ?? null, lengthMin: null as any, matchId: null as any};
}
/* ---------- Inhalt eines Sammelbands lesen (Screenshot oder eingefügter Text) ----------
   Erwartet eine Liste mit Titel und Länge, nummeriert („1 A Study in Scarlet … 4 Std. 59 Min.“)
   oder eine Zeile pro Buch („A Study in Scarlet – 4:59“). Liefert [{t,m}], m=0 wenn keine Länge. */
export function parseColText(text: string) {
  text = bzUnify(text);
  const H = /(\d{1,3})\s*(?:std\.?|stunden|stunde|hrs?\.?|hours?|ч\.?|h)(?![a-zäöüа-яё])/i,
    M = /(\d{1,3})\s*(?:min\.?|minuten|mins?|мин\.?|m)(?![a-zäöüа-яё])/i,
    C = /\b(\d{1,3}):(\d{2})(?::\d{2})?\b/;
  const dur = (s: string) => {
    const c = s.match(C);
    if (c) return +c[1] * 60 + +c[2];
    const h = s.match(H),
      m = s.match(M);
    return h || m ? (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) : null;
  };
  const clean = (s: string) =>
    s
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\(.*$/, ' ')
      .replace(C, ' ')
      .replace(new RegExp(H.source, 'gi'), ' ')
      .replace(new RegExp(M.source, 'gi'), ' ')
      .replace(/\b(part|teil|kapitel|chapter|cd|disc)\s*\d+\s*,?/gi, ' ')
      .replace(/[~_*|•·]+/g, ' ')
      .replace(/[\s\-–—:,;]+$/, '')
      .replace(/^\s*[-–—:]+\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
  const L = String(text || '')
    .split(/\r?\n/)
    .map(l => l.replace(/\|/g, ' ').replace(/\t/g, ' ').replace(/\s+/g, ' ').trim());
  /* 1) nummerierte Blöcke */
  const out = [];
  let exp = 1,
    cur = null;
  for (const l of L) {
    const m = l.match(/^(\d{1,2})[.)]?(?:\s+(.*))?$/);
    if (m && +m[1] === exp && !/^\d+\s*(std|stunden|h\b|hrs?|min|:)/i.test(l)) {
      if (cur) out.push(cur);
      cur = {x: m[2] || ''};
      exp++;
      continue;
    }
    if (!cur) continue;
    if (!l) {
      if (cur.x && dur(cur.x) !== null) {
        out.push(cur);
        cur = null;
      }
      continue;
    }
    if (/exportieren|hinweis|quelle|insgesamt|summe|gesamt/i.test(l)) {
      out.push(cur);
      cur = null;
      continue;
    }
    cur.x += ' ' + l;
  }
  if (cur) out.push(cur);
  let r = out.map(o => ({t: clean(o.x), m: dur(o.x) || 0})).filter(o => o.t.length >= 2);
  if (r.length >= 2) return r;
  /* 2) eine Zeile pro Buch mit Länge */
  r = L.filter(l => dur(l) !== null && !/^\d{1,2}:\d{2}$/.test(l))
    .map(l => ({t: clean(l.replace(/^\d{1,2}[.)]\s+/, '')), m: dur(l)}))
    .filter(o => o.t.length >= 2 && !/gesamt|insgesamt|summe|verbleibend|hörbuch/i.test(o.t));
  return r.length >= 2 ? r : [];
}

/* Mehrere Screenshots: jeden für sich auswerten (eine Detailseite darf die Listen der anderen nicht verdrängen)
   und die Bücher zusammenführen – gleiches Buch nur einmal, fehlende Angaben aus den anderen Bildern ergänzt. */
export function parseBooksParts(texts: any, books: any[]) {
  const out = [],
    by = new Map();
  for (const t of texts)
    for (const it of parseBooksText(t, books)) {
      const k = it.matchId ? 'id:' + it.matchId : 't:' + bzNorm(it.title);
      const p = by.get(k);
      if (!p) {
        by.set(k, it);
        out.push(it);
        continue;
      }
      for (const f in it) if (p[f] == null && (it as any)[f] != null) p[f] = (it as any)[f];
      if (it.finished) p.finished = true;
    }
  return out;
}

/* Audible-Guthaben aus der Wunschliste/Bibliothek: „You have 0 credits · Next credit arrives on Jan 11, 2027.“
   (deutsch sinngemäß „Du hast 1 Guthaben“ / „Nächstes Guthaben am 11.01.2027“). Liefert {n, next: JJJJ-MM-TT} oder null. */
export function parseCredits(text: string): {n: number | null; next: string | null} | null {
  const T = String(text || '').replace(/\s+/g, ' ');
  const m = T.match(/\b(?:you have|du hast|sie haben)\s+(\d{1,2})\s+(?:credits?|guthaben)\b/i);
  let next: string | null = null;
  const e = T.match(new RegExp(`next credit\\D{0,25}?\\b(${MON_EN})[a-z]*\\.?\\s+(\\d{1,2}),?\\s+(\\d{4})`, 'i'));
  if (e) {
    const mo = MON_EN.split('|').indexOf(e[1].toLowerCase().slice(0, 3)) + 1;
    next = `${e[3]}-${String(mo).padStart(2, '0')}-${e[2].padStart(2, '0')}`;
  }
  const d = T.match(/n[äa]chste[sn]? guthaben\D{0,25}?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/i);
  if (d) next = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
  if (!m && !next) return null;
  return {n: m ? +m[1] : null, next};
}
