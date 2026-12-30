"""30.12.: Zurück-Taste und schnelle Fensterwechsel. Ein Fenster legt einen Verlaufseintrag an, Schließen geht einen
Schritt zurück. history.back() wirkt verzögert – öffnet in dieser Lücke das nächste Fenster, darf die App beim nächsten
Schließen nicht aus sich heraus springen (vorher: about:blank / vorige Seite). Nachgestellt wird ein langsames Gerät
(nur im Test): history.back() wird verzögert ausgeführt, und sein Ziel steht schon beim Aufruf fest – ein in der Lücke
angelegter Eintrag verschiebt es also um eins (so verhält sich Chrome unter Last)."""
import pytest

LANGSAM = """(() => { const go = history.go.bind(history), push = history.pushState.bind(history);
  let wartend = null;
  history.back = () => { const w = wartend = {extra: 0};
    setTimeout(() => { if (wartend === w) wartend = null; go(-1 - w.extra); }, window.__bzBackMs || 0); };
  history.pushState = (...a) => { if (wartend) wartend.extra++; return push(...a); }; })();"""


def _app(app, ms):
    pg = app()
    pg.context.add_init_script(LANGSAM)
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    pg.ev(f'window.__bzBackMs = {ms}; 0')
    pg.ev('bz.closeSheet2(); 0'); pg.wait_for_timeout(100)
    return pg


def _noch_in_der_app(pg):
    assert pg.url.startswith('http://127.0.0.1'), pg.url
    assert pg.ev('!!window.bz && !!document.querySelector("#ov2")')


@pytest.mark.parametrize('ms', [0, 30, 120])
def test_zurueck_schliesst_genau_ein_fenster(app, ms):
    pg = _app(app, ms)
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert pg.ev('history.state && history.state.bzSheet') == 1
    pg.go_back(); pg.wait_for_timeout(300 + ms)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    _noch_in_der_app(pg)
    assert not pg.ev('history.state && history.state.bzSheet')
    # zweimal hintereinander öffnen und schließen: weiterhin in der App
    for _ in range(2):
        pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
        pg.ev('bz.closeSheet2(); 0'); pg.wait_for_timeout(200 + ms)
    _noch_in_der_app(pg)
    assert not pg.errors


@pytest.mark.parametrize('ms', [30, 80, 150])
@pytest.mark.parametrize('pause', [0, 5, 20, 60])
def test_schneller_fensterwechsel_bleibt_in_der_app(app, ms, pause):
    """Suche zu → gleich danach „Kein Cover gefunden“ auf (wie nach „In den Monat“) → schließen"""
    pg = _app(app, ms)
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    pg.ev(f"bz.closeSheet2(); setTimeout(() => bz.coverFehlt('x', 'T'), {pause}); 0")
    pg.wait_for_timeout(300 + ms)
    assert not pg.ev("document.querySelector('#ov2').classList.contains('hide')")      # zweites Fenster offen
    assert pg.ev('history.state && history.state.bzSheet') == 1                     # mit eigenem Eintrag
    pg.click('#scovohne'); pg.wait_for_timeout(400 + ms)
    _noch_in_der_app(pg)
    assert not pg.ev('history.state && history.state.bzSheet')
    # Zurück-Taste funktioniert danach wie gewohnt
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    pg.go_back(); pg.wait_for_timeout(300 + ms)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    _noch_in_der_app(pg)
    assert not pg.errors


def test_wechsel_zwischen_den_zwei_fensterebenen(app):
    """Ergebnisfenster (Ebene 2) zu → Buchfenster (Ebene 1) auf, wie bei „Nichts Passendes – selbst anlegen“"""
    pg = _app(app, 80)
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    pg.ev("bz.closeSheet2(); setTimeout(() => bz.openSheet(null, {title: 'Neu'}), 5); 0"); pg.wait_for_timeout(400)
    assert not pg.ev("document.querySelector('#ov').classList.contains('hide')")
    pg.ev('bz.closeSheet(); 0'); pg.wait_for_timeout(500)
    _noch_in_der_app(pg)
    assert not pg.ev('history.state && history.state.bzSheet')
    assert not pg.errors
