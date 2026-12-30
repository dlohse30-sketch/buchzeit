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


def test_faq_angaben_und_datenschutz_stimmen_mit_der_app(browser, base_url):
    """Suchmaschinen-Angaben = sichtbare FAQ; Datenschutz nennt alle Dienste, an die die App etwas sendet; 320 px."""
    for loc, l, f in SEITEN:
        ctx = browser.new_context(locale=loc, viewport={'width': 320, 'height': 700})
        ctx.add_init_script(f"localStorage.setItem('buchzeit.lang','{l}')")
        pg = ctx.new_page(); pg.goto(base_url + f); pg.wait_for_load_state()
        sicht = pg.evaluate("[...document.querySelectorAll('#faq + .list details.k')].map(d => [d.querySelector('summary').textContent.trim(), d.querySelector('.body').textContent.trim()])")
        ld = pg.evaluate("[...document.querySelectorAll('script[type=\"application/ld+json\"]')].map(s => s.textContent)")
        faq = json.loads(next(x for x in ld if 'FAQPage' in x))
        assert [[q['name'], q['acceptedAnswer']['text']] for q in faq['mainEntity']] == sicht, l
        pg.goto(base_url + f.replace('info', 'datenschutz')); pg.wait_for_load_state()
        txt = pg.evaluate("document.body.innerHTML")
        for d in ('openlibrary.org', 'Google Books API', 'dnb.de', 'Gemini API', 'drive.appdata', 'GitHub'):
            assert d in txt, (l, d)
        assert pg.evaluate("!!document.querySelector('a[href=\"#ki\"]') && !!document.querySelector('h2#ki')")
        assert pg.evaluate("document.documentElement.scrollWidth") <= 320, l
        ctx.close()
