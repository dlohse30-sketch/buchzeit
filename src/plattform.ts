/* BuchZeit – plattform: alles, was das Gerät bzw. der Browser bereitstellt, an einer Stelle (Etappe 6).
   Teilen, Zwischenablage, Dateien speichern, Skripte nachladen und die Google-Anmeldung.
   Eine spätere App-Hülle (z. B. für den Play Store) muss nur diese Klasse austauschen. */
export class Plattform {
  _sk: any;
  /** Text in die Zwischenablage; true bei Erfolg @param text */
  async kopieren(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return false;
    }
  }
  /** wie kopieren, aber wirft, wenn es nicht geht (für try/catch-Abläufe) @param text */
  async kopierenOderFehler(text: string) {
    await navigator.clipboard.writeText(text);
  }
  /** Lassen sich diese Dateien über das Teilen-Menü verschicken? @param files */
  kannDateienTeilen(files: File[]) {
    try {
      return !!(files.length && navigator.canShare && navigator.canShare({files}));
    } catch (e) {
      return false;
    }
  }
  /** Bild (Blob) als Datei für das Teilen-Menü @param blob @param name */
  bildDatei(blob: Blob, name: string) {
    return new File([blob], name, {type: 'image/png'});
  }
  /** Teilen-Menü öffnen: mit Dateien, sonst nur Text; ohne Teilen-Menü wird der Text kopiert.
   * Ergebnis: 'geteilt', 'kopiert', 'abgebrochen' (Person hat das Menü geschlossen) oder 'nicht'.
   * @param o */
  async teilen({text = '', files = [] as File[]}: {text?: string; files?: File[]}) {
    try {
      if (this.kannDateienTeilen(files)) await navigator.share(text ? {files, text} : {files});
      else if (navigator.share && text) await navigator.share({text});
      else return text && (await this.kopieren(text)) ? 'kopiert' : 'nicht';
      return 'geteilt';
    } catch (e) {
      return e && e.name === 'AbortError' ? 'abgebrochen' : 'nicht';
    }
  }
  /** Datei herunterladen (wirft bei Fehler) @param filename @param data */
  async speichern(filename: string, data: Blob | string) {
    const blob =
      data instanceof Blob
        ? data
        : new Blob([data], {
            type: /\.json$/.test(filename)
              ? 'application/json'
              : /\.csv$/.test(filename)
                ? 'text/csv'
                : /\.html?$/.test(filename)
                  ? 'text/html'
                  : /\.ics$/.test(filename)
                    ? 'text/calendar'
                    : 'text/plain'
          });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 5000);
  }
  /** Skript nachladen (einmal je Adresse) @param src */
  skript(src: string) {
    if (!this._sk) this._sk = new Map();
    if (!this._sk.has(src))
      this._sk.set(
        src,
        new Promise((ok, no) => {
          const s = document.createElement('script');
          s.src = src;
          s.async = true;
          s.onload = () => ok(undefined);
          s.onerror = () => {
            this._sk.delete(src);
            s.remove();
            no(new Error('Laden fehlgeschlagen: ' + src));
          };
          document.head.appendChild(s);
        })
      );
    return this._sk.get(src);
  }
  /** Google-Anmeldung (Google Identity Services): Zugang für einen Bereich anfragen.
   * Öffnet ein Google-Fenster – nur nach einem Tippen aufrufen.
   * @param clientId @param scope
   * @returns */
  async googleZugang(clientId: string, scope: string) {
    if (!(window.google && google.accounts && google.accounts.oauth2))
      await this.skript('https://accounts.google.com/gsi/client');
    return new Promise<{token: string; ablauf: number}>((ok, no) => {
      const c = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope,
        callback: (r: {access_token: string; expires_in?: number; error?: string}) => {
          if (!r || r.error) return no({code: 'auth', detail: r && r.error});
          ok({token: r.access_token, ablauf: Date.now() + (+r.expires_in || 3600) * 1000});
        },
        error_callback: (e: {type?: string}) => no({code: 'auth', detail: e && e.type})
      });
      c.requestAccessToken({prompt: ''});
    });
  }
  /** Google-Zugang zurückgeben (beim Trennen) @param token */
  googleAbmelden(token: string) {
    try {
      if (token && window.google && google.accounts) google.accounts.oauth2.revoke(token, () => {});
    } catch (e) {}
  }
}
export const PF = new Plattform();
