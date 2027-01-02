/* BuchZeit – qr (Etappe 60/63): QR-Code für Teilen-Bilder. Er enthält nur die Basis-Adresse der App, fest hinterlegt. */
/** QR-Code der Basis-Adresse (fest, ohne Bücher- oder Nutzerdaten), Zeilen als Hexzahl */
export const QR_ADRESSE = 'https://dlohse30-sketch.github.io/buchzeit/';
export const QR_N = 33,
  QR =
    '1fdcccc7f 105ed7041 175ae3b5d 17465555d 175e38e5d 1045b6141 1fd55557f df0600 13f509697 206eea1c 1fd5a071d 80495f67 ac28a940 8b14f1a8 1ec1a7478 13929528d 12c7e51f8 52aef055 146bbee6d 16151165d 1b70b4f2b 1ea988334 12efc3bdb 15302f617 1bc4c17f2 127c916 1fd76b354 105fdff1c 175698ff2 17525cfa5 1743a28b7 1040036bf 1fd9fb330'.split(
      ' '
    );
export const qrFeld = (z: number, s: number) =>
  /* 33 Felder = 9 Hexziffern mit 3 führenden Nullen */
  ((parseInt(QR[z].padStart(9, '0')[(s + 3) >> 2], 16) >> (3 - ((s + 3) % 4))) & 1) === 1;
