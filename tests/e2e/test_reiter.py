""".37: Reiter unten einheitlich mit Symbol und Wort – auf 320 px in DE/EN/RU nie abgeschnitten, in allen Ansichten."""

TABS = "[...document.querySelectorAll('nav.tabs button')].filter(b => b.offsetParent)"


def test_reiter_symbol_und_wort_auf_320px(app):
    for lang in ('de', 'en', 'ru'):
        for ui in ('simple', 'custom', 'all'):
            pg = app(width=320)
            pg.ev(f"bz.setzeSprache('{lang}');bz.setMode('{ui}')"); pg.wait_for_timeout(150)
            r = pg.ev(TABS + """.map(b => {const l = b.querySelector('.tl'), i = b.querySelector('.ti'), r = b.getBoundingClientRect();
                return [l.textContent.trim(), !!i.textContent.trim(), l.scrollWidth <= l.clientWidth + 1,
                        r.left >= -0.5 && r.right <= innerWidth + 0.5]})""")
            assert len(r) >= 3, (lang, ui, r)
            assert all(t and i and f and v for t, i, f, v in r), (lang, ui, r)
            assert pg.ev("document.documentElement.scrollWidth") <= 320, (lang, ui)
            assert not pg.errors


def test_reiter_beschriftung_und_bedienung(app):
    pg = app()
    pg.ev("bz.setMode('all')"); pg.wait_for_timeout(100)
    t = pg.ev(TABS + ".map(b => b.querySelector('.tl').textContent.trim())")
    assert t == ['Plan', 'Merken', 'Statistik', 'Reihen', 'Erfolge', 'Mehr'], t
    # Symbole werden nicht vorgelesen, der Name des Reiters ist das Wort
    assert pg.ev("[...document.querySelectorAll('nav.tabs .ti')].every(e => e.getAttribute('aria-hidden') === 'true')")
    pg.click('#tab-set'); pg.wait_for_timeout(100)
    assert pg.ev('bz.tab') == 'set'
    pg.ev("bz.setzeSprache('ru')"); pg.wait_for_timeout(100)
    t = pg.ev(TABS + ".map(b => b.querySelector('.tl').textContent.trim())")
    assert 'Списки' in t and 'Ещё' in t, t
    pg.ev("bz.setzeSprache('en')"); pg.wait_for_timeout(100)
    t = pg.ev(TABS + ".map(b => b.querySelector('.tl').textContent.trim())")
    assert 'Saved' in t and 'More' in t, t
