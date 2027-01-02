"""Etappe 64: Zeitraum der Tier-Listen (Vorauswahl, eigener, Bearbeiten, Drive), Genres über Sprachen hinweg,
Sprachhinweis statt Weiterleitung auf Infoseite und Datenschutz. Test-Uhr: 15.11.2026."""
import pytest
from conftest import add_books


def _buecher(pg):
    pg.ev("bz.setMode('all');bz.S.gam=false")
    add_books(pg, [{'id': i, 'title': i.upper(), 'author': 'X', 'umfang': 600, 'stand': 600, 'status': 'done', 'done': d,
                    'rating': 5, 'genre': g, 'year': int(d[:4]), 'month': int(d[5:7])}
                   for i, d, g in (('nov', '2026-11-03', 'Krimi & Thriller'), ('okt', '2026-10-31', 'Crime & thriller'),
                                   ('dez', '2025-12-01', 'Fantasy'), ('alt', '2024-05-05', 'Fantasy'))])
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(150)


def _neu(pg):
    pg.ev("document.querySelector('[data-tneu]') && document.querySelector('[data-tneu]').click()")
    pg.wait_for_timeout(100)
    pg.ev("[...document.querySelectorAll('[data-tvl=gesamt]')].pop().click()"); pg.wait_for_timeout(100)


def _drin(pg):
    return sorted(pg.ev("[...document.querySelectorAll('.tier-raster [data-tk]')].map(e => e.dataset.tk)"))


def test_vorauswahl(app):
    pg = app(ruhig=True); _buecher(pg)
    for w, name, drin in (('monat', 'Gesamt November 2026', ['nov']), ('vormonat', 'Gesamt Oktober 2026', ['okt']),
                          ('jahr', 'Gesamt 2026', ['nov', 'okt']), ('vorjahr', 'Gesamt 2025', ['dez']),
                          ('m12', None, ['dez', 'nov', 'okt']), ('alles', 'Gesamt', ['alt', 'dez', 'nov', 'okt'])):
        _neu(pg)
        assert pg.ev("[...document.querySelectorAll('#sh2 [data-tzeit]')].map(b => b.dataset.tzeit)") == \
            ['monat', 'vormonat', 'jahr', 'vorjahr', 'm12', 'alles', 'eigen']
        pg.click(f'#sh2 [data-tzeit={w}]'); pg.wait_for_timeout(150)
        titel = pg.ev("document.querySelector('.tier-titel').textContent")
        if name:
            assert titel.endswith(name), (w, titel)
        else:
            assert '2025' in titel and '2026' in titel
        assert _drin(pg) == drin, w
    assert not pg.errors


def test_eigener_zeitraum_und_bearbeiten(app):
    pg = app(ruhig=True); _buecher(pg); _neu(pg)
    pg.click('#sh2 [data-tzeit=eigen]'); pg.wait_for_timeout(100)
    assert pg.is_visible('#tr_zf')                                   # ohne Monat: Hinweis, keine Liste
    assert pg.ev("bz.S.tiers.length") == 0
    pg.fill('#tr_von', '2024-05'); pg.fill('#tr_bis', '2025-12'); pg.click('#sh2 [data-tzeit=eigen]'); pg.wait_for_timeout(150)
    assert _drin(pg) == ['alt', 'dez']
    # Bearbeiten: eigener Zeitraum vorbelegt; enger stellen behält die Plätze
    pg.click('[data-tedit]'); pg.wait_for_timeout(100)
    assert pg.input_value('#tr_z') == 'eigen' and pg.input_value('#tr_von') == '2024-05' and pg.is_visible('#tr_von')
    pg.select_option('#tr_z', 'vormonat'); assert not pg.is_visible('#tr_von')
    pg.click('#tr_ok'); pg.wait_for_timeout(150)
    assert _drin(pg) == ['okt'] and pg.ev("bz.S.tiers[0].platz.alt") == 0
    assert 'Oktober 2026' in pg.ev("document.querySelector('.tier-titel + .meta').textContent")
    pg.click('[data-tedit]'); pg.wait_for_timeout(100)
    assert pg.input_value('#tr_z') == 'vormonat'
    pg.select_option('#tr_z', '2024'); pg.click('#tr_ok'); pg.wait_for_timeout(150)
    assert _drin(pg) == ['alt'] and pg.ev("bz.S.tiers[0].filter") == {'jahr': 2024}
    # bleibt nach dem Neuladen; ältere Version im Drive löscht den Zeitraum nicht
    pg.ev("bz.S.tiers[0].filter = {von: '2026-10', bis: '2026-11'}; bz.change(() => {}, '')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.S.tiers[0].filter") == {'von': '2026-10', 'bis': '2026-11'}
    pg.ev("""(() => {const T = {...bz.S.tiers[0].json(), filter: {}, t: Date.now() + 9999};
        bz.driveMerge({k: 4, books: bz.S.books, settings: {tiers: [T]}})})()""")
    assert pg.ev("bz.S.tiers[0].filter") == {'von': '2026-10', 'bis': '2026-11'}
    assert not pg.errors


def test_genre_ueber_sprachen(app):
    pg = app(ruhig=True); _buecher(pg)
    pg.ev("bz.neueListe('spannung');bz.showTab('stats')"); pg.wait_for_timeout(150)
    pg.click('[data-tedit]'); pg.wait_for_timeout(100)
    L = pg.ev("[...document.querySelectorAll('#tr_g option')].map(o => o.textContent)")
    assert L.count('Krimi & Thriller') == 1 and 'Crime & thriller' not in L
    pg.select_option('#tr_g', 'Krimi & Thriller'); pg.click('#tr_ok'); pg.wait_for_timeout(150)
    assert _drin(pg) == ['nov', 'okt']
    pg.ev("bz.setzeSprache('en')"); pg.wait_for_timeout(150)
    assert _drin(pg) == ['nov', 'okt']
    pg.click('[data-tedit]'); pg.wait_for_timeout(100)
    assert pg.input_value('#tr_g') == 'Crime & thriller'
    assert sorted(pg.ev("bz.S.books.map(b => b.genre)")) == ['Crime & thriller', 'Fantasy', 'Fantasy', 'Krimi & Thriller']   # Daten unverändert
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')"); _buecher(pg); _neu(pg)
    assert pg.ev("document.documentElement.scrollWidth") <= 320
    assert all(pg.ev("[...document.querySelectorAll('#sh2 button, #sh2 input')].map(e => e.scrollWidth <= e.clientWidth + 1)"))
    pg.click('#sh2 [data-tzeit=m12]'); pg.wait_for_timeout(150); pg.click('[data-tedit]'); pg.wait_for_timeout(100)
    pg.select_option('#tr_z', 'eigen')
    assert pg.ev("document.documentElement.scrollWidth") <= 320 and pg.is_visible('#tr_bis')
    for g, name in zip(('gn.ratgeber', 'gn.comic', 'gn.lyrik'),
                       {'de': ('Ratgeber', 'Comic & Manga', 'Lyrik & Theater'), 'en': ('Self-help', 'Comics & manga', 'Poetry & drama'),
                        'ru': ('Саморазвитие', 'Комиксы и манга', 'Поэзия и драматургия')}[lang]):
        assert pg.ev(f"bz.genreKey('{name}')") == g
    assert not pg.errors


def test_sprachhinweis_statt_weiterleitung(browser, base_url):
    for loc, hinweis, ziel in (('ru-RU', 'Эта страница на русском →', '.ru.html'), ('fr-FR', 'This page in English →', '.en.html'), ('de-DE', '', '')):
        ctx = browser.new_context(locale=loc, viewport={'width': 320, 'height': 700}); pg = ctx.new_page()
        for stem in ('info', 'datenschutz'):
            pg.goto(f'{base_url}{stem}.html'); pg.wait_for_load_state()
            assert pg.url.endswith(f'{stem}.html')                   # bleibt auf der aufgerufenen Seite
            assert pg.inner_text('.sprachhinweis') == hinweis if hinweis else not pg.is_visible('.sprachhinweis')
            assert pg.evaluate("document.documentElement.scrollWidth") <= 320
            if hinweis:
                pg.click('.sprachhinweis a'); pg.wait_for_load_state()
                assert pg.url.endswith(stem + ziel) and not pg.is_visible('.sprachhinweis')
        ctx.close()
