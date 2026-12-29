/* BuchZeit – profil (OOP-Etappe 2): das AnsichtsProfil – welche Funktionen sichtbar sind.
   Einfach (schlanke Grundansicht), Alle Funktionen oder Benutzerdefiniert (Grundansicht plus gewählte Gruppen).
   Die Bibliothek bleibt reiner Datenbestand; sie fragt hier nach (S.hat(…), S.simple()).
   Gespeichert wird wie bisher: ui, uiF, uiT, uiAt – alte Sicherungen und Drive-Stände passen unverändert. */

/** Funktionsgruppen für „Benutzerdefiniert“ (.36); die Grundansicht ist immer da */
export const GRUPPEN = [
  'reihen',
  'erfolge',
  'geschenke',
  'statistik',
  'abos',
  'details',
  'entdecken',
  'profi',
  'erinnerung'
] as const;
export type Gruppe = (typeof GRUPPEN)[number];
export type Modus = '' | 'simple' | 'all' | 'custom';
export const MODI: Modus[] = ['simple', 'all', 'custom'];

export class AnsichtsProfil {
  /** '' = noch nicht gewählt */ modus: Modus = '';
  /** bei „Benutzerdefiniert“: eingeschaltete Gruppen (in fester Reihenfolge) */ gruppen: Gruppe[] = [];
  /** Zeitpunkt der letzten Wahl (für Drive: die jüngere gilt) */ zeit = 0;
  /** Tag, seit dem „Einfach“ gilt (JJJJ-MM-TT) */ seit = '';

  /** schlanke Grundansicht? „Einfach“ und „Benutzerdefiniert“; ohne Wahl nur eine ganz neue, leere App
   * @param neu noch keine Einrichtung und keine Bücher */
  einfach(neu: boolean) {
    return this.modus === 'simple' || this.modus === 'custom' || (!this.modus && neu);
  }
  /** Ist die Gruppe sichtbar? Einfach: nein · Alle: ja · Benutzerdefiniert: nach Auswahl @param g @param neu */
  hat(g: Gruppe, neu: boolean) {
    if (this.modus === 'custom') return this.gruppen.includes(g);
    return !this.einfach(neu);
  }
  /** Modus wechseln. „Benutzerdefiniert“ startet mit dem, was gerade zu sehen ist.
   * @param m @param neu @param jetzt Zeitstempel @param heute Tag
   * @returns true, wenn von der schlanken Ansicht zu mehr gewechselt wurde (neue Bereiche) */
  wechseln(m: Modus, neu: boolean, jetzt: number, heute: string) {
    if (m === 'custom' && this.modus !== 'custom') this.gruppen = GRUPPEN.filter(g => this.hat(g, neu));
    const vonEinfach = this.einfach(neu) && m !== 'simple';
    this.modus = m;
    this.zeit = jetzt;
    if (m === 'simple' && !this.seit) this.seit = heute;
    return vonEinfach;
  }
  /** eine Gruppe in „Benutzerdefiniert“ ein- oder ausschalten @param g @param an @param jetzt */
  gruppeSchalten(g: Gruppe, an: boolean, jetzt: number) {
    this.gruppen = GRUPPEN.filter(x => (x === g ? an : this.gruppen.includes(x)));
    this.zeit = jetzt;
  }
  /** nach der Einrichtung: ohne Wahl gilt „Einfach“ @param heute */
  nachEinrichtung(heute: string) {
    if (this.modus) return;
    this.modus = 'simple';
    this.zeit = 1;
    this.seit = heute;
  }
  /** Tage seit „Einfach“ (0, wenn unbekannt) @param heute */
  tageEinfach(heute: string) {
    return this.seit ? Math.round((Date.parse(heute) - Date.parse(this.seit)) / 864e5) : 0;
  }
  /** fremden Stand übernehmen (Gerät, Sicherung, Drive): die jüngere Wahl gilt, „seit“ der früheste Tag
   * @param d gespeicherte Felder ui, uiF, uiT, uiAt */
  zusammen(d: {ui?: unknown; uiF?: unknown; uiT?: unknown; uiAt?: unknown}) {
    if (MODI.includes(d.ui as Modus) && (+(d.uiT as number) || 0) >= this.zeit) {
      this.modus = d.ui as Modus;
      this.zeit = +(d.uiT as number) || 0;
      if (Array.isArray(d.uiF)) {
        const f = d.uiF as unknown[];
        this.gruppen = GRUPPEN.filter(g => f.includes(g));
      }
    }
    if (typeof d.uiAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.uiAt) && (!this.seit || d.uiAt < this.seit))
      this.seit = d.uiAt;
  }
  /** gespeicherte Felder (wie bisher) */
  json() {
    return {ui: this.modus, ...(this.gruppen.length ? {uiF: [...this.gruppen]} : {}), uiT: this.zeit, uiAt: this.seit};
  }
}
