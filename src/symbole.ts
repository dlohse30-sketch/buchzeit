/* BuchZeit – symbole (.46): schlichte Liniensymbole im Stil des Filter-Trichters (24er-Raster, Strich 2,
   Farbe der Schrift). Rein dekorativ: der Text daneben trägt die Bedeutung (aria-hidden). */
const PFADE = {
  suche: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  stift: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  kopfhoerer:
    '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  stoppuhr: '<circle cx="12" cy="14" r="7"/><path d="M12 10v4l2.5 2.5M10 3h4M12 3v4"/>',
  buch: '<path d="M3 5.5C5.5 4 8.5 4 12 6v14c-3.5-2-6.5-2-9-.5zM21 5.5C18.5 4 15.5 4 12 6v14c3.5-2 6.5-2 9-.5z"/>'
} as const;
export type SymbolName = keyof typeof PFADE;
/** Liniensymbol als SVG-Text @param n Name @param g Größe in px */
export function sym(n: SymbolName, g = 20) {
  return `<svg class="sym" aria-hidden="true" viewBox="0 0 24 24" width="${g}" height="${g}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PFADE[n]}</svg>`;
}
