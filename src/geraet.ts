/* BuchZeit – geraet: Offline-Speicher (Service Worker), Hinweis auf neue Version, „Nach Updates suchen“ */
/* Service-Worker-Anmeldung und Anzeige „Neue Version verfügbar“ (für „Nach Updates suchen“) */
let REG: ServiceWorkerRegistration = null,
  OFFER: ((w: any, now?: boolean) => Promise<void>) | ((arg0: any, arg1: boolean) => any) = null;
export async function updCheck(say: (t: string) => void) {
  if (!REG) return say('Updates gibt es in der installierten App bzw. online im Browser.');
  if (!navigator.onLine) return say('Keine Internetverbindung – später noch einmal versuchen.');
  try {
    await REG.update();
  } catch (e) {
    return say('Prüfen gerade nicht möglich – später noch einmal versuchen.');
  }
  if (REG.waiting) return OFFER && OFFER(REG.waiting, true);
  const w = REG.installing;
  if (w) {
    say('Neue Version gefunden – wird geladen …');
    return;
  }
  say('Du hast die neueste Version.');
}

/* ---------- App installierbar und offline; Hinweis auf neue Version ---------- */

export function init() {
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' || window.__bzSW)
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('sw.js?v=' + encodeURIComponent(self.BZ_VERSION || ''), {updateViaCache: 'none'})
        .then(reg => {
          /* Version des wartenden Service Workers erfragen (ältere antworten nicht) */
          const verOf = (w: any) =>
            new Promise(r => {
              try {
                const ch = new MessageChannel();
                ch.port1.onmessage = e => r(e.data);
                w.postMessage('ver', [ch.port2]);
              } catch (e) {
                r('');
              }
              setTimeout(() => r(''), 1500);
            });
          /** @param w @param now sofort anzeigen (Knopf „Nach Updates suchen“) */
          const offer = async (w: any, now?: boolean) => {
            if (!w) return;
            /* Gleiche Version wie die laufende Seite: still übernehmen, kein zweiter Knopf */
            if ((await verOf(w)) === self.BZ_VERSION) {
              quiet = true; /* nur für diese eine Übernahme – danach wieder normal neu laden */
              setTimeout(() => (quiet = false), 3000);
              w.postMessage('skip');
              return;
            }
            const show = () => {
              if (document.querySelector('#swupd')) return;
              const b = document.createElement('div');
              b.className = 'upd';
              b.id = 'swupd';
              b.innerHTML = '<span>Neue Version verfügbar</span><button>Aktualisieren</button>';
              b.querySelector('button').onclick = () => {
                /* immer den aktuell wartenden Service Worker nehmen (der gemerkte kann inzwischen überholt sein);
                   lädt die Seite nicht von selbst neu, nach kurzer Zeit selbst neu laden */
                const btn = b.querySelector('button');
                btn.textContent = 'Wird geladen …';
                btn.disabled = true;
                quiet = false;
                wollen = true;
                const ww = reg.waiting || w;
                try {
                  ww.postMessage('skip');
                } catch (e) {}
                setTimeout(() => {
                  if (!rl) {
                    rl = true;
                    location.reload();
                  }
                }, 2500);
              };
              document.body.appendChild(b);
            };
            if (navigator.serviceWorker.controller || now) show();
          };
          REG = reg;
          OFFER = offer;
          if (reg.waiting) offer(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            w &&
              w.addEventListener('statechange', () => {
                if (w.state === 'installed') offer(w);
              });
          });
          setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
        })
        .catch(() => {});
      let rl = false,
        quiet = false,
        wollen = false; /* „Aktualisieren“ getippt: auf jeden Fall neu laden */
      const had = !!navigator.serviceWorker.controller; /* erster Besuch: Übernahme ohne Neuladen */
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (rl || ((!had || quiet) && !wollen)) return;
        rl = true;
        location.reload();
      });
    });
  }
}
