/* BuchZeit – versionen: Versionsnummern vergleichen und anzeigen (Etappe 54, vorher in neues.ts) */
export const vKey = (v: string) => {
  const s = String(v || ''),
    n = s.match(/^(\d{4})\.(\d\d)\.(\d\d)\.(\d+)$/),
    o = s.match(/^(\d{4}-\d\d-\d\d)-(\d+)$/);
  if (n) return `${n[1]}-${n[2]}-${n[3]}-1-${n[4].padStart(4, '0')}`;
  return o ? `${o[1]}-0-${o[2].padStart(4, '0')}` : '';
};
/* Anzeige: neue Nummern so, wie sie sind (2026.12.28.1), alte wie früher (23.12.2026-11) */
export const vName = (v: string) => {
  const m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)-(\d+)$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}-${m[4]}` : String(v || '');
};
