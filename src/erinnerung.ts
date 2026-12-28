/* BuchZeit – erinnerung: Erinnerungen ohne Server (Etappe 15).
   Leihfrist, Spotify-Kontingent vor der Erneuerung, Audible-Guthaben. Die Liste der nächsten Wochen liegt im Cache
   „bz-erinnern“; Android-Chrome weckt den Service Worker (periodicsync, nur als installierte App). Beim Öffnen der App
   prüft sie selbst noch einmal – das klappt überall, auch auf dem iPhone. */
import {locale} from './sprache.js';
import {$, S, fdate, persist, rem, spoPlus, today} from './grundlagen.js';
import {toast} from './fenster.js';
import {credPlan, credPaused} from './quellen.js';
import {curK, kOf, serKey} from './grundlagen.js';
import {aboVon} from './pullliste.js';

export type Erinnerung = {
  key: string;
  tag: string;
  bis: string;
  titel: string;
  text: string;
  art: 'rueck' | 'spo' | 'aud' | 'abo';
};
const CACHE = 'bz-erinnern';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (t: string, n: number) => {
  const d = new Date(t + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return iso(d);
};
const std = (m: number) => {
  const h = Math.round(m / 6) / 10;
  return h.toLocaleString(locale()) + ' Std.';
};

/** alle Erinnerungen der nächsten Wochen @param heute JJJJ-MM-TT */
export function erinnerungen(heute = today()): Erinnerung[] {
  const E = S.erin,
    out: Erinnerung[] = [];
  /* Leihfrist: 2 Tage vorher und am Rückgabetag */
  if (E.rueck)
    for (const b of S.books)
      if (b.medium === 'lese' && b.rueck && b.status !== 'done' && b.status !== 'dnf' && b.rueck >= plus(heute, -1)) {
        out.push({
          key: `rueck:${b.id}:${b.rueck}:v`,
          tag: plus(b.rueck, -2),
          bis: plus(b.rueck, -1),
          titel: '📚 Rückgabe in 2 Tagen',
          text: `„${b.title}“ muss bis ${fdate(b.rueck)} zurück.`,
          art: 'rueck'
        });
        out.push({
          key: `rueck:${b.id}:${b.rueck}:h`,
          tag: b.rueck,
          bis: plus(b.rueck, 1),
          titel: '📚 Heute zurückgeben',
          text: `„${b.title}“ ist heute fällig.`,
          art: 'rueck'
        });
      }
  /* gefolgte Reihen: am Erscheinungstag */
  if (E.abo)
    for (const b of S.books)
      if (
        !b.reOf &&
        b.rel &&
        b.rel >= plus(heute, -2) &&
        b.status !== 'done' &&
        b.status !== 'dnf' &&
        aboVon(serKey(b))
      )
        out.push({
          key: `abo:${b.id}:${b.rel}`,
          tag: b.rel,
          bis: plus(b.rel, 2),
          titel: '🆕 Neu erschienen',
          text: `„${b.title}“ ist heute erschienen – liegt jetzt auf der ${aboVon(serKey(b)) === 'wunsch' ? 'Wunschliste' : 'Merkliste'}.`,
          art: 'abo'
        });
  const t = new Date(heute + 'T12:00:00'),
    letzter = iso(new Date(t.getFullYear(), t.getMonth() + 1, 0));
  /* Spotify: 3 Tage vor der Erneuerung, wenn im Kontingent noch geplante Stunden offen sind */
  if (E.spo && S.spoQ > 0) {
    const k = curK(),
      offen = S.books
        .filter(b => kOf(b) === k && spoPlus(b) && b.status !== 'done' && b.status !== 'dnf')
        .reduce((a, b) => a + rem(b), 0);
    let neu = letzter;
    if (S.spoDay) {
      const d = new Date(t.getFullYear(), t.getMonth(), S.spoDay);
      if (iso(d) <= heute) d.setMonth(d.getMonth() + 1);
      neu = iso(d);
    }
    if (offen > 0)
      out.push({
        key: `spo:${neu}`,
        tag: plus(neu, -3),
        bis: neu,
        titel: '🎧 Spotify-Kontingent',
        text: `Noch ${std(offen)} im Plan – dein Kontingent ${S.spoDay ? 'erneuert sich' : 'endet'} am ${fdate(neu)}.`,
        art: 'spo'
      });
  }
  /* Audible: neues Guthaben am Monatsersten; übriges Guthaben 3 Tage vor Monatsende */
  if (E.aud && S.cred && S.cred.per > 0) {
    const erster = iso(new Date(t.getFullYear(), t.getMonth() + 1, 1));
    if (!credPaused(curK() + 1))
      out.push({
        key: `aud:neu:${erster}`,
        tag: erster,
        bis: plus(erster, 2),
        titel: '🎧 Neues Audible-Guthaben',
        text: 'Ein neuer Monat – schau, welches Buch du dir holst.',
        art: 'aud'
      });
    const r = credPlan(1)[0];
    if (r && r.bal > 0)
      out.push({
        key: `aud:rest:${letzter}`,
        tag: plus(letzter, -3),
        bis: letzter,
        titel: '🎧 Audible-Guthaben übrig',
        text: `Du hast noch ${r.bal} Guthaben, für die im Plan nichts mehr ansteht.`,
        art: 'aud'
      });
  }
  return out.sort((a, b) => a.tag.localeCompare(b.tag));
}
/** heute fällige, noch nicht gezeigte @param gezeigt Schlüssel @param heute */
export function faellig(gezeigt: string[], heute = today()) {
  return erinnerungen(heute).filter(e => e.tag <= heute && e.bis >= heute && !gezeigt.includes(e.key));
}

/* ---------- gezeigt-Liste und Spiegel für den Service Worker ---------- */
function gezeigtLesen(): string[] {
  try {
    return JSON.parse(localStorage.getItem('buchzeit.erin') || '[]');
  } catch (e) {
    return [];
  }
}
function gezeigtMerken(k: string[]) {
  try {
    localStorage.setItem('buchzeit.erin', JSON.stringify([...gezeigtLesen(), ...k].slice(-200)));
  } catch (e) {}
}
let spiegelT: ReturnType<typeof setTimeout> | null = null;
/** die Liste für den Service Worker in den Cache legen (verzögert) */
export function spiegeln() {
  if (spiegelT) clearTimeout(spiegelT);
  spiegelT = setTimeout(async () => {
    spiegelT = null;
    try {
      if (!('caches' in window)) return;
      const c = await caches.open(CACHE);
      await c.put(
        'erinnerungen.json',
        new Response(JSON.stringify({an: S.erin.an, liste: S.erin.an ? erinnerungen() : []}), {
          headers: {'Content-Type': 'application/json'}
        })
      );
      /* was die App schon gezeigt hat, soll der Service Worker nicht noch einmal zeigen */
      const g = await c.match('gezeigt.json'),
        alt: string[] = g ? await g.json() : [];
      await c.put('gezeigt.json', new Response(JSON.stringify([...new Set([...alt, ...gezeigtLesen()])].slice(-200))));
    } catch (e) {}
  }, 400);
}
async function zeigen(e: Erinnerung) {
  try {
    if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(e.titel, {body: e.text, tag: e.key, icon: 'icons/icon-192.png'});
        return;
      }
    }
  } catch (x) {}
  toast(`${e.titel}: ${e.text}`);
}
/** beim Öffnen: fällige zeigen (Mitteilung, sonst Hinweis in der App) */
export async function pruefen(heute = today()) {
  if (!S.erin.an) return [];
  let gez = gezeigtLesen();
  try {
    const c = await caches.open(CACHE),
      g = await c.match('gezeigt.json');
    if (g) gez = [...gez, ...((await g.json()) as string[])];
  } catch (e) {}
  const L = faellig(gez, heute);
  for (const e of L) await zeigen(e);
  if (L.length) gezeigtMerken(L.map(e => e.key));
  spiegeln();
  return L;
}
/** Hintergrund-Prüfung anmelden (nur Android-Chrome, installierte App) – Rückgabe: Hinweistext */
export async function erinAnmelden(): Promise<string> {
  try {
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  } catch (e) {}
  const erlaubt = 'Notification' in window && Notification.permission === 'granted';
  let hinter = false;
  try {
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.ready);
    const ps =
      reg &&
      (reg as unknown as {periodicSync?: {register(t: string, o: {minInterval: number}): Promise<void>}}).periodicSync;
    if (ps) {
      await ps.register('bz-erinnern', {minInterval: 12 * 60 * 60 * 1000});
      hinter = true;
    }
  } catch (e) {}
  return !erlaubt
    ? 'Mitteilungen sind nicht erlaubt – die App erinnert dich dann beim Öffnen.'
    : hinter
      ? 'Erinnerungen kommen auch, wenn die App zu ist (etwa einmal am Tag).'
      : 'Erinnerungen kommen beim Öffnen der App. Im Hintergrund geht es nur als installierte App in Chrome auf Android.';
}
export function erinZeigen() {
  const w = document.getElementById('erinw');
  if (!w) return;
  const E = S.erin;
  ($('#erinan') as HTMLInputElement).checked = E.an;
  for (const k of ['rueck', 'spo', 'aud', 'abo'] as const) {
    const el = document.getElementById('erin_' + k) as HTMLInputElement;
    if (el) {
      el.checked = E[k];
      el.disabled = !E.an;
    }
  }
  const sv = document.getElementById('sv_erin');
  if (sv) sv.textContent = E.an ? 'an' : 'aus';
}
export function init() {
  document.addEventListener('change', async (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'erinan') {
      S.erin = {...S.erin, an: t.checked};
      persist();
      erinZeigen();
      if (t.checked) {
        const m = await erinAnmelden();
        const i = document.getElementById('erininfo');
        if (i) i.textContent = m;
        pruefen();
      }
      spiegeln();
    } else if (/^erin_(rueck|spo|aud|abo)$/.test(t.id)) {
      const k = t.id.slice(5) as 'rueck' | 'spo' | 'aud' | 'abo';
      S.erin = {...S.erin, [k]: t.checked};
      persist();
      spiegeln();
    }
  });
  if (typeof window !== 'undefined' && !window.__bzNoFrage)
    window.addEventListener('load', () => setTimeout(() => pruefen(), 1500));
  erinZeigen();
}
