"""2026.12.30.1: „Was ist neu“ zu .47 sichtbar, Heft-Regel für League of Comic Geeks, echte Bildvorbereitung vor der
Texterkennung (mit Rückfall auf das Original), Presenter für die Bilder zum Teilen (gemessen/geschätzt).
320 px in DE/EN/RU."""
import pytest
from conftest import add_books

PUNKT = {'de': ('Lesen (geschätzt)', 'Goodreads'), 'en': ('Reading (estimated)', 'Goodreads'),
         'ru': ('Чтение (оценка)', 'Goodreads')}
LOCG = ('Series,Issue,Title,Publisher,Release Date,Format,Read,Wish List,Rating,UPC\n'
        'Heft,1,,X,2022-06-14,Comic,Yes,No,,036000291452\n'
        'Heft,2,,X,2022-07-14,Comic,Yes,No,,03600029145200111\n'
        'Heft,3,,X,2022-08-14,Comic,Yes,No,,76194134187500111\n'
        'Heft,4,,X,2022-09-14,Comic,Yes,No,,12345\n')


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_47_sichtbar_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2027, 'month': 1}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.29.47'))")
    # der .47-Eintrag im Fenster „Was ist neu“ (nach einem Update zeigt es nur die zehn neuesten Versionen)
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');bz.openNews(bz.NEWS.filter(n => n.v === '2026.12.29.47'),'Neu')"); pg.wait_for_timeout(200)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    assert PUNKT[lang][0] in t and PUNKT[lang][1] in t and '29.47' in t, (lang, t[:300])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: !!document.querySelector('#sh2 [data-ngo]')}))()""")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': True}, (lang, r)
    assert not pg.errors


def test_comic_geeks_heft_regel(app):
    pg = app()
    pg.ev("t=>{bz.importCsv(t)}", LOCG); pg.wait_for_timeout(250)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    r = pg.ev("Object.fromEntries(bz.S.books.filter(b => /^Heft #/.test(b.title)).map(b => [b.title, b.isbn || '']))")
    # UPC, UPC mit Heft-Zusatz und sonstige 8–18 Ziffern bleiben wie bisher; zu kurze Codes nicht
    assert r == {'Heft #1': '036000291452', 'Heft #2': '03600029145200111', 'Heft #3': '76194134187500111', 'Heft #4': ''}
    assert pg.ev("['036000291452','03600029145200111','76194134187500111'].map(c => bz.HeftCode.aus(c).art)") == \
        ['upc', 'upc-zusatz', 'sonstig']


def test_bildvorbereitung_und_rueckfall(app):
    pg = app()
    r = pg.ev("""(async () => {
        const V = bz.VORBEREITUNG;
        const c = document.createElement('canvas'); c.width = 400; c.height = 300;
        const x = c.getContext('2d'); x.fillStyle = 'rgb(120,120,120)'; x.fillRect(0, 0, 400, 300);
        x.fillStyle = 'rgb(140,140,140)'; x.fillRect(100, 100, 200, 50);
        const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
        const f = new File([blob], 'shot.jpg', {type: 'image/png'});
        const g = await V.vorbereiten(f), a = {...V.zuletzt, name: g.name, typ: g.type};
        const bmp = await createImageBitmap(g), d = document.createElement('canvas'); d.width = bmp.width; d.height = bmp.height;
        const y = d.getContext('2d'); y.drawImage(bmp, 0, 0);
        const p1 = y.getImageData(10, 10, 1, 1).data, p2 = y.getImageData(500, 300, 1, 1).data;
        const kaputt = new File(['kein bild'], 'x.png', {type: 'image/png'});
        const k = await V.vorbereiten(kaputt), b = {...V.zuletzt, gleich: k === kaputt};
        const t = new File(['hallo'], 'x.txt', {type: 'text/plain'});
        const u = await V.vorbereiten(t);
        return {a, kontrast: [p1[0], p2[0]], b, text: u === t && V.zuletzt.grund,
                masse: [bz.KontrastVorverarbeitung.masse(4000, 2000, 1000, 2400), bz.KontrastVorverarbeitung.masse(200, 100, 1000, 2400)]};
    })()""")
    assert r['a']['art'] == 'vorbereitet' and r['a']['breite'] == 1000 and r['a']['hoehe'] == 750
    assert r['a']['name'] == 'shot.png' and r['a']['typ'] == 'image/png'
    assert r['kontrast'][0] < 30 and r['kontrast'][1] > 225          # grau 120/140 → fast schwarz/weiß
    assert r['b']['art'] == 'original' and r['b']['gleich'] is True and r['b']['grund'] == 'nicht lesbar'
    assert r['text'] == 'kein Bild'
    assert r['masse'][0] == {'w': 2400, 'h': 1200, 'faktor': 0.6} and r['masse'][1]['w'] == 600   # höchstens 3×
    # die Pipeline nutzt die Vorbereitung, der Parser bekommt die Originale (Cover-Ausschnitt)
    assert pg.ev("bz.ERKENNUNG.buecher.vorverarbeitung === bz.VORBEREITUNG")


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_karten_presenter_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2026, 'month': 12, 'status': 'done', 'stand': 600,
                    'done': '2026-12-10', 'rating': 4}])
    r = pg.ev("""(() => {
        const k = 2026 * 12 + 11, m = bz.KARTEN.monat(k), j = bz.KARTEN.jahr(2026);
        const alt = bz.KartenPresenter.modell({kpis: [['3', 'x']], foot: 'F'});
        const her = m.kpis.map(x => x.herkunft), geschaetzt = her.includes('geschaetzt');
        const mm = bz.KartenPresenter.modell(m);
        return {n: m.kpis.length, jahr: j.kpis.every(x => x.herkunft === 'gemessen'), geschaetzt,
                ca: geschaetzt ? m.kpis[2].wert.startsWith(bz.tr('bd.ca')) : true,
                fuss: geschaetzt ? mm.foot.includes(bz.tr('au.caHinweis')) : !mm.foot.includes(bz.tr('au.caHinweis')),
                alt: alt.kpis[0].herkunft + '|' + alt.foot};
    })()""")
    assert r['n'] == 4 and r['jahr'] and r['ca'] and r['fuss'] and r['alt'] == 'gemessen|F', (lang, r)
    # bestehender Teilen-Pfad: Monatskarte zeichnen und im Teilen-Fenster zeigen (kein neues Fenster)
    pg.ev("bz.showCard(bz.monthCard(2026 * 12 + 11))"); pg.wait_for_timeout(1500)
    assert pg.ev("!!document.querySelector('#sh2 img.cardimg')")
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors
