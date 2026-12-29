/* Hörplan – Typen für die Typprüfung (tsc), wird nicht ausgeliefert.
   1. Globale Namen, die von außen kommen (Google-Anmeldung, Tesseract, Service Worker, Tests).
   2. Bewusst lockere DOM-Typen: Die App liest an Ereignissen und Elementen direkt id, value, dataset …
      Statt jede Stelle umzubauen, sind diese Eigenschaften hier allgemein erlaubt. Mit den Etappen
      „Fenster“ und „Ansichten“ wird das enger (dann mit echten Element-Typen). */
export {};

declare global {
  interface Window {
    google?: any;
    Tesseract?: any;
    BZ_VERSION?: string;
    BZ_FILES?: string[];
    __bzSW?: any;
    __ocrStub?: any;
    lastOcrText?: string;
    bz?: any;
    __bzNoBk?: boolean;
    __bzNoTour?: boolean;
    __bzNoFrage?: boolean;
  }
  const google: any;
  const Tesseract: any;

  interface EventTarget {
    id?: any;
    value?: any;
    checked?: any;
    dataset?: any;
    files?: any;
    open?: any;
    tagName?: any;
    closest?(selectors: string): any;
    querySelector?(selectors: string): any;
  }
  interface Element {
    dataset: DOMStringMap;
    value?: any;
    checked?: any;
    files?: any;
    src?: any;
    open?: any;
    inert?: any;
    offsetTop?: any;
    offsetWidth?: any;
    focus?(options?: FocusOptions): void;
    click?(): void;
  }
  interface Event {
    key?: any;
  }
}
