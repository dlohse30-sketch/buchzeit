"""Etappe 23 (.35): Statistik „Beides“ – Hörzeit + Lesezeit = BuchZeit, Buchkalender, gestapelte Säulen (DE/EN/RU)."""
from conftest import add_books


def _daten(pg, sitz=True):
    h = pg.ev('bz.today()'); y = int(h[:4]); m = int(h[5:7])
    add_books(pg, [
        {'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, 'status': 'done', 'stand': 600, 'done': h, 'start': h, 'rating': 4, 'genre': 'Fantasy', 'year': y, 'month': m},
        {'id': 'l1', 'title': 'Lesebuch', 'umfang': 300, 'medium': 'lese', 'status': 'done', 'stand': 300, 'done': h, 'start': h, 'rating': 5, 'genre': 'Fantasy', 'year': y, 'month': m},
    ])
    pg.ev(f"bz.change(() => {{bz.S.leseLog['{h}'] = 45; bz.S.log['{h}'] = 90; {'bz.S.leseSitz.push({d: %r, s: 60, m: 60});' % h if sitz else ''}}}, '')")
    return h


def test_fachklasse_lesezeit_und_beides(app):
    pg = app(); _daten(pg, sitz=False)
    assert pg.ev("bz.Statistik.seitenProStd([{s: 40, m: 30}])") is None                 # unter 60 Minuten: nicht gemessen
    assert pg.ev("bz.Statistik.seitenProStd([{s: 90, m: 90}])") == 60
    assert pg.ev("bz.Statistik.lesezeit(300, 30)") == 600
    z = pg.ev("new bz.Statistik(bz.S.books).beides(b => b.stand, 30)")
    assert (z['fertig'], z['fertigH'], z['fertigL'], z['hoerMin'], z['seiten'], z['leseMin'], z['buchMin']) == (2, 1, 1, 600, 300, 600, 1200)
    assert z['bewertung'] == 4.5
    t = pg.ev("bz.Statistik.tageBeides({100: 30}, {'1970-04-11': 15}, 30)")      # Tag 100 = 1970-04-11
    assert t['100'] == {'h': 30, 's': 15, 'sum': 60}


def test_beides_ansicht_dreisprachig_und_320px(app):
    for lang, wort in (('de', 'BuchZeit'), ('en', 'BookTime'), ('ru', 'Время с книгой')):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=false'); _daten(pg)
        pg.ev("bz.STAT_Z.medium = 'beide'; bz.showTab('stats')"); pg.wait_for_timeout(200)
        t = pg.ev("document.getElementById('vstats').textContent")
        assert wort in t and '🎧 1 · 📖 1' in t, lang
        assert pg.ev("!!document.querySelector('#vstats [data-bd]')")                      # Buchkalender
        pg.ev("document.querySelector('#vstats [data-bd].tdy').click()")
        z = pg.ev("document.getElementById('hmsel').textContent")
        assert ('1:30' in z or '1 Std' in z or '1 ч' in z or '1 h' in z) and '45' in z, (lang, z)
        assert pg.ev("document.documentElement.scrollWidth") <= 320
        for sub in ('ver', 'vt'):
            pg.ev(f"bz.setStatSub('{sub}'); bz.render()"); pg.wait_for_timeout(150)
            assert pg.ev("document.documentElement.scrollWidth") <= 320, (lang, sub)
        pg.ev("bz.setStatSub('ver'); bz.render()")
        assert pg.ev("!!document.querySelector('#vstats .col .chl')")                       # gestapelt
        assert not pg.errors


def test_hoerkalender_ohne_seiten(app):
    """Behoben: fertige Bücher zum Lesen landeten (vor dem ersten Hörtag) als Minuten im Hörkalender."""
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'L', 'umfang': 500, 'medium': 'lese', 'status': 'done', 'stand': 500, 'done': '2026-01-10', 'year': 2026, 'month': 1}])
    assert pg.ev("Object.keys(bz.dayMap().o).length") == 0


def test_beides_im_einfachen_modus_nur_ueberblick(app):
    """Einfach: „Beides“ zeigt nur drei Kacheln (Bücher, BuchZeit, Bewertung) und den Buchkalender – keine Säulen,
    keine Format- oder Ausgaben-Kacheln, kein Verlauf/Verteilung (DE/EN/RU)."""
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); _daten(pg); pg.ev("bz.setMode('simple')")
        pg.ev("bz.change(() => {bz.S.kosten = {aud: 1000, spo: 0}}, '')")
        pg.ev("bz.STAT_Z.medium = 'beide'; bz.STAT_Z.alle = false; bz.showTab('stats')"); pg.wait_for_timeout(200)
        assert pg.ev("document.querySelectorAll('#vstats .kp > div').length") == 3, lang
        assert not pg.ev("document.querySelector('#vstats .col, #vstats .ausg, #vstats [data-ssub=ver], #vstats [data-ssub=vt]')")
        assert pg.ev("!!document.querySelector('#vstats [data-bd]')")
        assert pg.ev("document.documentElement.scrollWidth") <= 320
        assert not pg.errors
