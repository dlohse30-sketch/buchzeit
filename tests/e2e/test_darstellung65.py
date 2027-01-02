"""Etappe 65: Hell/Dunkel und Schriftgröße – Umschalten, Merken, nur auf dem Gerät; Kontrast und Überlauf in allen
Reitern und wichtigen Fenstern; Bilder zum Teilen bleiben gleich."""
import json
import pytest
from ansichtspruefung import KONTRAST, UEBERLAUF, ansichten, vorbereiten

GRUND = "getComputedStyle(document.body).backgroundColor"
HELL, DUNKEL = 'rgb(255, 255, 255)', 'rgb(18, 18, 37)'
GROESSE = "parseFloat(getComputedStyle(document.body).fontSize)"


@pytest.mark.parametrize('thema', ['light', 'dark'])
def test_kontrast(app, thema):
    """Jeder Text hebt sich lesbar ab (4,5 : 1, große Schrift 3 : 1)"""
    pg = app(ruhig=True); vorbereiten(pg, 'de', thema); schlecht = {}; n = 0
    for name in ansichten(pg):
        n += 1
        for wo, k, text in pg.ev(KONTRAST):
            schlecht.setdefault(wo, (k, text, name))
    assert n >= 20 and not schlecht, schlecht
    assert not pg.errors


@pytest.mark.parametrize('lang,schrift,breite', [('ru', 130, 320), ('de', 130, 320), ('en', 130, 320), ('ru', 115, 320),
                                                 ('ru', 100, 320), ('de', 90, 320), ('de', 130, 390)])
def test_schrift_passt(app, lang, schrift, breite):
    """Nichts ragt aus dem Bildschirm, kein Knopf schneidet seinen Text ab"""
    pg = app(width=breite, height=800, ruhig=True); vorbereiten(pg, lang, 'light', schrift); schlecht = {}
    for name in ansichten(pg):
        u = pg.ev(UEBERLAUF)
        if u:
            schlecht[name] = u
    assert not schlecht, schlecht
    pg.ev("bz.showTab('plan')")                                               # Reiter: Wörter nie mit „…“
    assert all(pg.ev("[...document.querySelectorAll('nav.tabs .tl')].map(e => e.scrollWidth <= e.clientWidth)"))
    assert not pg.errors


def test_umschalten_und_merken(app):
    pg = app(ruhig=True); pg.emulate_media(color_scheme='light')
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(100)
    assert pg.ev("[...document.querySelectorAll('#themaseg .chip')].map(b => b.textContent)") == ['System', 'Hell', 'Dunkel']
    assert pg.ev("[...document.querySelectorAll('#schriftseg .chip')].map(b => b.textContent)") == ['90 %', '100 %', '115 %', '130 %']
    assert pg.get_attribute('[data-thema=system]', 'aria-pressed') == 'true' and pg.ev(GRUND) == HELL and pg.ev(GROESSE) == 16
    pg.click('[data-thema=dark]')
    assert pg.ev(GRUND) == DUNKEL and pg.get_attribute('[data-thema=dark]', 'aria-pressed') == 'true'
    assert pg.ev("document.activeElement.dataset.thema") == 'dark'                       # Fokus bleibt
    for s in (90, 115, 130):
        pg.click(f'[data-schrift="{s}"]')
        assert abs(pg.ev(GROESSE) - 16 * s / 100) < .01
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev(GRUND) == DUNKEL and abs(pg.ev(GROESSE) - 20.8) < .01
    pg.ev("bz.showTab('set')"); pg.click('[data-thema=system]'); pg.click('[data-schrift="100"]')
    assert pg.ev(GRUND) == HELL and pg.ev("localStorage.getItem('buchzeit.ansicht')") is None
    assert not pg.errors


def test_system_folgt_dem_geraet(app):
    pg = app(ruhig=True)
    for geraet, farbe in (('light', HELL), ('dark', DUNKEL), ('light', HELL)):
        pg.emulate_media(color_scheme=geraet); assert pg.ev(GRUND) == farbe              # auch bei offener App
    pg.ev("bz.ANSICHT.setzen({thema: 'light'}); bz.ANSICHT.anwenden(document.documentElement)")
    pg.emulate_media(color_scheme='dark'); assert pg.ev(GRUND) == HELL                   # eigene Wahl geht vor


def test_vor_dem_ersten_bild(app, base_url):
    """Thema und Schrift stehen schon, bevor die App geladen ist – kein Aufblitzen"""
    pg = app(ruhig=True)
    pg.ev("localStorage.setItem('buchzeit.ansicht', JSON.stringify({thema: 'dark', schrift: 115}))")
    p2 = pg.context.new_page(); p2.route('**/js/**', lambda r: r.abort()); p2.goto(base_url)
    assert p2.evaluate(GRUND) == DUNKEL and abs(p2.evaluate(GROESSE) - 18.4) < .01
    assert p2.evaluate("'gross' in document.documentElement.dataset")
    p2.evaluate("localStorage.setItem('buchzeit.ansicht', '{kaputt')"); p2.reload()
    assert p2.evaluate(GROESSE) == 16


def test_nur_auf_dem_geraet(app):
    """Nicht in Sicherung, Drive oder ausstehenden Änderungen"""
    pg = app(ruhig=True); vor = pg.ev("JSON.stringify(bz.driveState().settings)")
    pg.ev("bz.showTab('set')"); pg.click('[data-thema=dark]'); pg.click('[data-schrift="130"]')
    assert pg.ev("JSON.stringify(bz.driveState().settings)") == vor
    alles = pg.ev("JSON.stringify(bz.driveState()) + bz.exportText() + localStorage.getItem('buchzeit.v1')")
    assert 'schrift' not in alles and 'thema' not in alles and '"ansicht"' not in alles
    assert json.loads(pg.ev("localStorage.getItem('buchzeit.ansicht')")) == {'thema': 'dark', 'schrift': 130}


def test_bilder_bleiben_gleich(app):
    """Karten, Collage und QR-Code sehen in jedem Thema und jeder Schriftgröße gleich aus"""
    pg = app(ruhig=True); vorbereiten(pg)
    pg.ev("localStorage.setItem('buchzeit.qr', '1'); if (!bz.S.tiers.length) bz.neueListe('gesamt')")
    hash_ = """async url => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch(url)).arrayBuffer()))].join()"""

    def bilder():
        out = [pg.evaluate("async () => { const b = await bz.tierBild(bz.S.tiers[0]); return (" + hash_ + ")(URL.createObjectURL(b)) }")]
        for js in ("bz.collageFenster()", "bz.showCard(bz.monthCard(bz.curK()))"):
            pg.ev("void " + js); pg.wait_for_selector('.ov:not(.hide) img[src^=blob]'); pg.wait_for_timeout(300)
            out.append(pg.evaluate("async () => (" + hash_ + ")(document.querySelector('.ov:not(.hide) img[src^=blob]').src)"))
            pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(80)
        return out
    bilder()                                                                  # Schriften und Cover laden
    eins = bilder(); assert bilder() == eins
    assert len(set(eins)) == 3
    for thema, s in (('dark', 130), ('light', 90)):
        pg.ev(f"bz.ANSICHT.setzen({{thema: '{thema}', schrift: {s}}}); bz.ANSICHT.anwenden(document.documentElement)")
        assert bilder() == eins, (thema, s)


def test_einfach_und_suche(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('simple'); bz.showTab('set')"); pg.wait_for_timeout(100)
    assert pg.is_visible('#anbox [data-thema=dark]') and pg.is_visible('#anbox [data-schrift="130"]')
    for w in ('dunkel', 'schrift', 'nachtmodus'):
        pg.fill('#setq', w); assert not pg.is_visible('#setqn'), w
    pg.fill('#setq', 'quatschwort'); assert pg.is_visible('#setqn')


@pytest.mark.parametrize('lang,thema', [('en', 'Dark'), ('ru', 'Тёмная')])
def test_sprachen(app, lang, thema):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}'); bz.showTab('set')"); pg.wait_for_timeout(100)
    assert pg.inner_text('[data-thema=dark]').strip() == thema
    pg.click('[data-schrift="130"]'); assert pg.ev("document.documentElement.scrollWidth") <= 320


@pytest.mark.parametrize('thema', ['light', 'dark'])
def test_kopf_einrichtung_und_tour(app, thema):
    """Einrichtung bei leerem Plan in großer Schrift: nichts abgeschnitten, gut lesbar"""
    pg = app(width=320, height=700, ruhig=True)
    pg.ev(f"bz.ANSICHT.setzen({{thema: '{thema}', schrift: 130}}); bz.ANSICHT.anwenden(document.documentElement)")
    pg.ev("bz.showTab('set'); document.getElementById('obagain').click()"); pg.wait_for_timeout(200)
    assert pg.ev(UEBERLAUF) == [] and pg.ev(KONTRAST) == []
