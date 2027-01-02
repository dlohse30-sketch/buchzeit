"""Etappe 60: Als Bild teilen – Inhalt, Formen, Privates nur auf Wunsch, QR-Code, Fenster bei 320 px"""
import pytest
from conftest import add_books
from test_merkliste import ym

K = 'bz.curK()'
BILD = """async([art, form, qr, per]) => { const k = bz.curK(), y = Math.floor(k / 12) * 12, j = art === 'jahr' || art === 'stat';
  const o = {art, a: j ? y : k, b: j ? y + 11 : k, medium: 'beide', persoenlich: per}, r = await bz.EXPORT.bild(o, form, qr),
    b = await createImageBitmap(r.blob); return [b.width, b.height, r.datei, r.inhalt]; }"""


def setup(pg):
    d = pg.ev("bz.today()")
    add_books(pg, [
        {'id': 'a', 'title': 'Alpha', 'author': 'Ada', 'umfang': 600, 'status': 'done', 'done': d, 'rating': 4, 'thought': 'GEHEIMGEDANKE',
         'note': 'GEHEIMNOTIZ', 'tags': ['GEHEIMLISTE'], 'giftFrom': 'GEHEIMOMA', **ym(pg, 0)},
        {'id': 'b', 'title': 'Beta', 'author': 'Bo', 'umfang': 300, 'medium': 'lese', 'note': 'GEHEIMNOTIZ', 'giftFrom': 'GEHEIMOMA', **ym(pg, 0)}])


@pytest.mark.parametrize('art', ['plan', 'monat', 'jahr', 'stat'])
def test_formen_und_privates(app, art):
    pg = app(ruhig=True); setup(pg)
    b, h, datei, i = pg.ev(BILD, [art, 'story', True, False])
    assert (b, h) == (1080, 1920) and datei.endswith('-story.png')
    b, h, datei, i2 = pg.ev(BILD, [art, 'karte', False, False])
    assert (b, h) == (1080, 1080) and datei.endswith('-karte.png')
    assert 'GEHEIM' not in str(i) + str(i2) and 'Alpha' in str(i)
    assert 2 <= len(i['kacheln'])
    per = str(pg.ev(BILD, [art, 'story', False, True])[3])
    assert 'GEHEIMLISTE' in per and 'GEHEIMGEDANKE' in per and 'GEHEIMOMA' not in per
    assert not pg.errors


def test_qr_nur_basisadresse(app):
    cv2 = pytest.importorskip('cv2'); import base64, numpy as np
    pg = app(ruhig=True); setup(pg)
    for form in ('story', 'karte'):
        d = pg.ev("""async f => { const k = bz.curK(), r = await bz.EXPORT.bild({art: 'plan', a: k, b: k, medium: 'beide', persoenlich: true}, f, true);
          return await new Promise(o => { const x = new FileReader(); x.onload = () => o(x.result.split(',')[1]); x.readAsDataURL(r.blob); }); }""", form)
        bild = cv2.imdecode(np.frombuffer(base64.b64decode(d), np.uint8), 1)
        assert cv2.QRCodeDetector().detectAndDecode(bild)[0] == 'https://dlohse30-sketch.github.io/buchzeit/'


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_fenster_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')"); setup(pg)
    pg.ev("document.querySelector('#hdet').open = true"); pg.click('#pace2 [data-export]')
    pg.wait_for_selector('#exbild img'); assert pg.ev("document.querySelector('[data-exart=plan]').getAttribute('aria-pressed')") == 'true'
    assert not pg.is_checked('#exper') and not pg.is_checked('#exqr')
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert pg.ev("[...document.querySelectorAll('#exf button, #exf img')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= 320.5; })")
    pg.check('#exper'); pg.check('#exqr'); pg.click('[data-exform=karte]'); pg.wait_for_selector('#exbild img.ex-karte')
    assert pg.is_checked('#exper')
    pg.click('[data-exart=jahr]'); pg.wait_for_selector('#exbild img')
    jahr = pg.ev("document.querySelector('#exf .mnav b').textContent")
    pg.click('[data-exnav="-1"]'); assert pg.ev("document.querySelector('#exf .mnav b').textContent") == str(int(jahr) - 1)
    # Form und QR-Code bleiben gemerkt, Privates nie
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(500)
    pg.ev("bz.exportFenster({art: 'plan', a: bz.curK(), b: bz.curK(), medium: 'beide'})"); pg.wait_for_selector('#exbild img')
    assert pg.ev("document.querySelector('[data-exform=karte]').getAttribute('aria-pressed')") == 'true'
    assert pg.is_checked('#exqr') and not pg.is_checked('#exper')
    assert not pg.errors


def test_knoepfe_in_der_statistik(app):
    pg = app(ruhig=True); setup(pg); pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(200)
    for modus, art in (('year', None), ('month', None), ('all', 'stat')):
        pg.ev(f"document.querySelector('[data-sm={modus}]').click()"); pg.wait_for_timeout(150)
        ex = pg.ev("document.querySelector('#vstats [data-export]').dataset.export")
        if art:
            assert ex.startswith(art)
        pg.ev("document.querySelector('#vstats [data-export]').click()"); pg.wait_for_selector('#exbild img')
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(500)
    assert not pg.errors


def test_qr_in_jedem_teilen_fenster_ohne_platzverlust(app):
    """Etappe 63: QR-Code oben rechts – die Liste wird nicht kürzer – und dasselbe Häkchen in allen Fenstern"""
    pg = app(ruhig=True); setup(pg)
    pg.ev("bz.change(() => { bz.find('b').gift = true; bz.find('b').giftFrom = ''; bz.find('a').zitate = [{t: 'Ein Satz'}]; }, '')")
    for i, js in enumerate(("bz.collageFenster()", "bz.thankShare('GEHEIMOMA')", "bz.tellShare('GEHEIMOMA')", "bz.showCard(bz.monthCard(bz.curK()))",
                            "bz.exportFenster({art: 'plan', a: bz.curK(), b: bz.curK(), medium: 'beide'})")):
        pg.ev("void " + js); pg.wait_for_selector('#sh2 img.cardimg'); assert pg.ev("document.querySelectorAll('#sh2 #exqr').length") == 1, js
        alt = pg.ev("document.querySelector('#sh2 img.cardimg').src")
        assert pg.is_checked('#sh2 #exqr') == (i > 0), js                      # einmal gewählt gilt überall
        if not i:
            pg.check('#sh2 #exqr')
            pg.wait_for_function("a => { const i = document.querySelector('#sh2 img.cardimg'); return i && i.src !== a; }", arg=alt)
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(500)
    zeichen = """async q => { const k = bz.curK(), x = CanvasRenderingContext2D.prototype, f = x.fillText, L = []; x.fillText = function (t) { L.push(t); return f.apply(this, arguments); };
      await bz.EXPORT.bild({art: 'plan', a: k, b: k, medium: 'beide', persoenlich: false}, 'story', q); x.fillText = f; return L; }"""
    add_books(pg, [{'id': f'x{i}', 'title': f'Buch {i}', 'umfang': 100, **ym(pg, 0)} for i in range(7)])
    assert pg.ev(zeichen, True) == pg.ev(zeichen, False)                           # mit QR-Code steht genau dasselbe im Bild
    assert not pg.errors


@pytest.mark.parametrize('n', [1, 4, 7, 12])
def test_collage_titel_und_autor(app, n):
    pg = app(ruhig=True); d = pg.ev("bz.today()")
    add_books(pg, [{'id': f'c{i}', 'title': f'Ein ganz besonders langer Buchtitel Nummer {i}', 'author': f'Autorin {i}', 'umfang': 100, 'status': 'done', 'stand': 100, 'done': d, **ym(pg, 0)} for i in range(n)])
    pg.ev("""(() => { const x = CanvasRenderingContext2D.prototype, f = x.fillText; window.T = []; x.fillText = function (t, a, b) { window.T.push([t, b, this.canvas.height]); return f.apply(this, arguments); }; })()""")
    pg.ev("void bz.collageFenster()"); pg.wait_for_selector('#climg img')
    assert pg.is_checked('#cltitel')
    T = pg.ev("window.T"); autoren = [t for t in T if t[0].startswith('Autorin')]
    assert len(autoren) == (0 if n > 9 else n)                                      # vier Spalten: nur Titel
    fuss = [t for t in T if 'BuchZeit' in t[0]][-1]
    assert all(t[1] < fuss[1] - 30 for t in T if t is not fuss)                     # nichts ragt in die Fußzeile
    pg.ev("window.T = []"); pg.uncheck('#cltitel'); pg.wait_for_function("window.T.some(t => t[0].includes('BuchZeit'))")
    assert not [t for t in pg.ev("window.T") if t[0].startswith('Autorin')]
    assert pg.ev("localStorage.getItem('buchzeit.collage')") == '0' and not pg.errors
