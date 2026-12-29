""".40: Infoseite mit zweiter Ebene – aufklappbare Kacheln, Funktionen, FAQ (mit FAQPage-Angaben), Installieren;
320 px in DE/EN/RU; Link „Mit Beispieldaten ansehen“ startet die App mit Beispieldaten."""
import json

SEITEN = (('de-DE', 'de', 'info.html'), ('en-GB', 'en', 'info.en.html'), ('ru-RU', 'ru', 'info.ru.html'))


def test_aufbau_und_320px(browser, base_url):
    for loc, l, f in SEITEN:
        ctx = browser.new_context(locale=loc, viewport={'width': 320, 'height': 700})
        ctx.add_init_script(f"localStorage.setItem('buchzeit.lang','{l}')")
        pg = ctx.new_page(); pg.goto(base_url + f); pg.wait_for_load_state()
        assert pg.url.endswith(f)
        assert pg.evaluate("document.querySelectorAll('.steps details.k').length") == 3
        assert pg.evaluate("document.querySelectorAll('#faq + .list details.k').length") == 10
        assert pg.evaluate("[...document.querySelectorAll('details.k')].every(d => !d.open)")      # zweite Ebene: alles zu
        ld = pg.evaluate("[...document.querySelectorAll('script[type=\"application/ld+json\"]')].map(s => s.textContent)")
        faq = [json.loads(x) for x in ld if 'FAQPage' in x]
        assert len(faq) == 1 and len(faq[0]['mainEntity']) == 10 and faq[0]['inLanguage'] == l
        assert pg.evaluate("document.querySelector('.hero a.btn2').getAttribute('href')") == './?probe=1'
        pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
        assert pg.evaluate("document.documentElement.scrollWidth") <= 320, l
        ctx.close()


def test_probe_link_startet_beispieldaten(app, base_url):
    pg = app()
    pg.goto(base_url + '?probe=1'); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(1500)
    pg.wait_for_function("document.body.classList.contains('demo')", timeout=8000)
    assert pg.ev("bz.S.books.length") > 10
    assert '?probe' not in pg.url
    pg.ev("document.getElementById('demoend').click()"); pg.wait_for_timeout(1500)
    assert pg.ev("!document.body.classList.contains('demo')")
