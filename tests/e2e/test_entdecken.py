"""Etappe 22 (.33): Zufallsbuch, Erinnerung an alte Gedanken, Jahresziel, halbe Sterne, Eindrücke und Leitfrage."""
from conftest import add_books


def _buecher(pg):
    h = pg.ev('bz.today()'); y = int(h[:4])
    add_books(pg, [
        {'id': 'o1', 'title': 'Offen Hören', 'umfang': 600, 'year': y, 'month': 12},
        {'id': 'o2', 'title': 'Offen Lesen', 'umfang': 300, 'medium': 'lese', 'year': y, 'month': 12},
        {'id': 'w1', 'title': 'Wunsch', 'umfang': 300, 'gift': True, 'year': y, 'month': 12},
        {'id': 'd1', 'title': 'Altes Buch', 'umfang': 300, 'status': 'done', 'stand': 300, 'done': f'{y - 1}-03-01',
         'thought': 'Ein Satz, der hängen blieb.', 'year': y - 1, 'month': 3},
        {'id': 'd2', 'title': 'Fertig dieses Jahr', 'umfang': 300, 'status': 'done', 'stand': 300, 'done': f'{y}-01-05',
         'year': y, 'month': 1},
    ])
    return y


def test_zufallsbuch_fachklasse_und_fenster(app):
    pg = app(); pg.ev('bz.S.gam=false'); _buecher(pg)
    assert sorted(pg.ev("bz.S.zufallsKandidaten().map(b => b.id)")) == ['o1', 'o2']      # Wunschliste nicht
    assert pg.ev("bz.S.zufallsKandidaten('lese').map(b => b.id).join()") == 'o2'
    assert pg.ev("bz.S.zufall('alle', 'o1', 0.99).id") == 'o2'                             # nie zweimal dasselbe
    pg.ev("bz.showTab('wish')"); pg.click('#zfknopf'); pg.wait_for_timeout(150)
    t = pg.ev("document.querySelector('#zfw').textContent")
    assert 'Zufallsbuch' in t and 'Offene Bücher: 2' in t
    pg.click('[data-zfm=lese]'); pg.wait_for_timeout(100)
    assert 'Offen Lesen' in pg.ev("document.querySelector('#zfw .zfk').textContent")
    pg.click('#zfopen'); pg.wait_for_timeout(200)
    assert pg.ev("document.getElementById('f_t').value") == 'Offen Lesen'
    assert not pg.errors


def test_erinnerung_an_alten_gedanken(app):
    pg = app(); pg.ev('bz.S.gam=false'); _buecher(pg)
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    t = pg.ev("document.querySelector('#list .gedk').textContent")
    assert 'Weißt du noch?' in t and '„Altes Buch“' in t and 'Ein Satz, der hängen blieb.' in t
    pg.click('#gedweg'); pg.wait_for_timeout(100)
    assert not pg.ev("document.querySelector('#list .gedk')") and pg.ev('bz.S.gedT') == pg.ev('bz.today()')
    assert pg.ev("bz.S.extras().gedT") == pg.ev('bz.today()')
    pg.ev("bz.S.gedT=''; bz.S.gedAn=false; bz.render()")
    assert not pg.ev("document.querySelector('#list .gedk')")
    for lang, w in (('en', 'ago'), ('ru', 'назад')):
        pg.ev(f"bz.setzeSprache('{lang}')")
        assert w in pg.ev("bz.seitText('2026-01-01', '2026-12-29')")


def test_jahresziel(app):
    pg = app(); pg.ev('bz.S.gam=false'); y = _buecher(pg)
    z = pg.ev(f"new bz.Statistik(bz.S.books).jahresziel({y}, 12, '{y}-07-02')")
    assert z['ist'] == 1 and z['soll'] == 6 and z['diff'] == -5 and not z['geschafft']
    assert pg.ev(f"new bz.Statistik(bz.S.books).jahresziel({y - 1}, 1, '{y}-07-02').geschafft")
    pg.ev("bz.showTab('ach')"); pg.wait_for_timeout(150)
    assert f'Challenge {y}' in pg.ev("document.querySelector('#vach').textContent")
    pg.click('#jzset'); pg.wait_for_timeout(100)
    pg.fill('#jzn', '0'); pg.click('#jzok'); pg.wait_for_timeout(100)
    assert not pg.ev(f"bz.S.ziel[{y}]")                                                       # ungültig: nichts
    pg.fill('#jzn', '24'); pg.click('#jzok'); pg.wait_for_timeout(150)
    assert pg.ev(f"bz.S.ziel[{y}]") == 24 and pg.ev(f"bz.S.extras().ziel['{y}']") == 24
    t = pg.ev("document.querySelector('#vach .jz').textContent")
    assert '1 von 24 Büchern' in t and 'hinter dem Plan' in t
    pg.ev("bz.setzeSprache('ru')"); pg.ev("bz.render()")
    assert '1 из 24 книг' in pg.ev("document.querySelector('#vach .jz').textContent")
    assert not pg.errors


def test_halbe_sterne_eindruecke_leitfrage(app):
    pg = app(); pg.ev('bz.S.gam=false'); _buecher(pg)
    pg.ev("bz.openSheet('d2')"); pg.ev("document.querySelector('#sh .more, #sh details') && 0"); pg.wait_for_timeout(100)
    stars = '#f_r button'
    pg.ev("document.querySelectorAll('#f_r button')[3].click()")
    pg.ev("document.querySelectorAll('#f_r button')[3].click()")                           # zweimal → 3,5
    assert pg.ev('bz.draft.rating') == 3.5
    assert pg.ev("document.querySelectorAll('#f_r button.half').length") == 1
    assert pg.ev("document.getElementById('f_rv').textContent") == '3,5 Sterne'
    pg.ev("document.querySelector('#f_ei [data-ei=lustig]').click(); document.querySelector('#f_ei [data-ei=spannend]').click()")
    assert pg.ev('bz.draft.eindr') == ['spannend', 'lustig']
    assert '💭' in pg.ev("document.querySelector('p.lf').textContent")
    pg.ev("document.getElementById('f_save').click()"); pg.wait_for_timeout(150)
    b = pg.ev("JSON.parse(JSON.stringify(bz.find('d2')))")
    assert b['rating'] == 3.5 and b['eindr'] == ['spannend', 'lustig']
    assert pg.ev("bz.mk({title: 'x', rating: 4.3}).rating") == 4.5 and pg.ev("bz.mk({title: 'x', rating: 7}).rating") == 5
    assert pg.ev("'eindr' in bz.mk({title: 'x', eindr: [5, '', '  ']})") is False
    assert pg.ev("bz.mk({title: 'x', eindr: ['quatsch', 'lustig']}).eindr") == ['lustig', 'quatsch']   # 2b: freie Eindrücke bleiben
    assert pg.ev("bz.sterne(3.5)") == '★★★½'
    del stars
    assert not pg.errors


def test_neue_teile_passen_auf_320px(app):
    """Eindrücke umbrechen statt abgeschnitten zu werden; Zufallsbuch, Erinnerung, Jahresziel in DE/EN/RU auf 320 px."""
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=true'); y = _buecher(pg); pg.ev(f"bz.S.ziel[{y}]=24")
        for tab in ('plan', 'ach'):
            pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(150)
            assert pg.ev("document.documentElement.scrollWidth") <= 320, (lang, tab)
        pg.ev("bz.openSheet('d2')"); pg.wait_for_timeout(150)
        aus = pg.ev("""[...document.querySelectorAll('#f_ei .chip')].filter(c => {const r = c.getBoundingClientRect();
             return r.right > innerWidth + 0.5 || c.scrollWidth > c.clientWidth + 1}).length""")
        assert aus == 0, lang
        assert not pg.errors


def test_einfach_bleibt_minimal(app):
    """Im einfachen Modus: kein Zufallsbuch-Knopf, keine Erinnerung im Plan, Eindrücke nur unter „Mehr“."""
    pg = app(); pg.ev('bz.S.gam=false'); _buecher(pg); pg.ev("bz.setMode('simple')")
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    assert not pg.ev("document.querySelector('#list .gedk')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert not pg.ev("document.getElementById('zfknopf')")
    pg.ev("bz.openSheet('o1')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#shc details.fmore #f_ei')") and pg.ev("!!document.querySelector('#f_r')")
    assert not pg.ev("document.querySelector('#shc details.fmore').open")


def test_zufallsbuch_ueberspringt_keine_reihenbaende(app):
    """Zufallsbuch: kein Band einer Reihe, vor dem ein früherer Band noch nicht fertig ist."""
    pg = app(); pg.ev('bz.S.gam=false'); y = int(pg.ev('bz.today()')[:4])
    add_books(pg, [
        {'id': 'r1', 'title': 'Mistborn', 'series': 'Mistborn 1', 'umfang': 600, 'status': 'done', 'stand': 600, 'done': f'{y}-01-02', 'year': y, 'month': 1},
        {'id': 'r2', 'title': 'Well of Ascension', 'series': 'Mistborn 2', 'umfang': 600, 'year': y, 'month': 12},
        {'id': 'r3', 'title': 'Hero of Ages', 'series': 'Mistborn 3', 'umfang': 600, 'year': y, 'month': 12},
        {'id': 'e1', 'title': 'Einzelband', 'umfang': 300, 'year': y, 'month': 12},
        # Sturmlicht: Band 1 als Buch gelesen, als Hörbuch noch offen → Band 2 (Hörbuch) ist dran, Band 1 (Hörbuch) nicht
        {'id': 's1l', 'title': 'Der Weg der Könige', 'series': 'Sturmlicht 1', 'umfang': 900, 'medium': 'lese', 'status': 'done', 'stand': 900, 'done': f'{y}-02-02', 'year': y, 'month': 2},
        {'id': 's1h', 'title': 'The Way of Kings', 'series': 'Sturmlicht 1', 'umfang': 2700, 'year': y, 'month': 12},
        {'id': 's2h', 'title': 'Words of Radiance', 'series': 'Sturmlicht 2', 'umfang': 2900, 'year': y, 'month': 12},
    ])
    regel = "{reihe: b => (b.series || '').replace(/\\s*\\d+$/, ''), band: b => +(b.series || '').match(/(\\d+)$/)?.[1] || NaN}"
    assert sorted(pg.ev(f"bz.S.zufallsKandidaten('alle', {regel}).map(b => b.id)")) == ['e1', 'r2', 's2h']
    for _ in range(15):
        pg.ev("bz.showTab('wish')"); pg.click('#zfknopf'); pg.wait_for_timeout(50)
        assert 'Hero of Ages' not in pg.ev("document.querySelector('#zfw').textContent")
        pg.ev('bz.closeSheet2()')
