""".41: Tier-Listen – Fachklasse (Vorlagen, Sterne, Sprecher, Reihen umbenennen/2–7, Drive), Statistik → 🏅 Tiers,
Antippen und Einordnen, Bearbeiten, Löschen, Buch-Fenster, „Einordnen“ nach dem Abhaken, Bild, Einfach-Modus, 320 px."""
from conftest import add_books

BUECHER = [
    ('a', 'Der Name des Windes', 'Patrick Rothfuss', 'Stefan Kaminski', 5, 'Königsmörder-Chronik 1'),
    ('b', 'Die Furcht des Weisen', 'Patrick Rothfuss', 'Stefan Kaminski', 4.5, 'Königsmörder-Chronik 2'),
    ('c', 'Momo', 'Michael Ende', 'Gert Heidenreich', 4, ''),
    ('d', 'Tintenherz', 'Cornelia Funke', 'Rainer Strecker, Anna Thalbach', 3, ''),
    ('e', 'Stolz und Vorurteil', 'Jane Austen', 'Eva Mattes', 0, ''),
]


def setup(pg, mode='all'):
    pg.ev(f"bz.setMode('{mode}');bz.S.gam=false")
    add_books(pg, [{'id': i, 'title': t, 'author': a, 'narrator': n, 'series': s, 'umfang': 600, 'year': 2026, 'month': 12,
                    'status': 'done', 'stand': 600, 'done': '2026-12-0%d' % (k + 1), 'rating': r}
                   for k, (i, t, a, n, r, s) in enumerate(BUECHER)]
              + [{'id': 'x', 'title': 'Offenes Buch', 'umfang': 600, 'year': 2027, 'month': 1}])


def test_fachklasse(app):
    pg = app(); setup(pg)
    # Vorlage „Gesamt“: aus den Sternen (5 → S, 4,5 → A, 4 → B, 3 → C), ohne Sterne noch offen; offene Bücher nicht dabei
    r = pg.ev("""(() => {const L = bz.neueListe('gesamt'), E = L.eintraege(bz.S.books, b => b.series ? b.series.replace(/\\s*\\d+$/, '') : '');
        return {p: L.platz, n: E.length, name: L.name}})()""")
    assert r['p'] == {'a': 0, 'b': 1, 'c': 2, 'd': 3} and r['n'] == 5 and r['name'] == 'Gesamt 2026'
    # Sprecher: mehrere Sprecher je Buch, Bücher werden gezählt, andere Vorlagen starten offen
    r = pg.ev("""(() => {const L = bz.neueListe('sprecher'); return L.eintraege(bz.S.books, () => '').map(e => [e.name, e.n])})()""")
    assert ['Stefan Kaminski', 2] in r and ['Anna Thalbach', 1] in r and ['Rainer Strecker', 1] in r and len(r) == 5
    assert pg.ev("Object.keys(bz.S.tiers[1].platz).length") == 0
    # Reihen: umbenennen, dazu bis 7, weg bis 2 (Einträge der Reihe nach „offen“, darunter rücken auf)
    r = pg.ev("""(() => {const L = new bz.TierListe({platz: {x: 1, y: 3}});
        L.umbenennen(0, '😍 Lieblinge'); while (L.reiheDazu('')) {}; const n7 = L.reihen.length;
        L.reiheWeg(1); const p = {...L.platz}; while (L.reiheWeg(0)) {};
        return {n7, r0: '', p, n2: L.reihen.length}})()""")
    assert r['n7'] == 7 and r['p'] == {'y': 2} and r['n2'] == 2
    # Drive: je Liste gewinnt die neuere, Löschen wird übernommen
    r = pg.ev("""(() => {const a = [{id: 'aaaa', name: 'Alt', t: 1}, {id: 'bbbb', name: 'B', t: 5}],
        b = [{id: 'aaaa', name: 'Neu', t: 2}, {id: 'bbbb', weg: true, t: 9}];
        return bz.TierListe.zusammen(a, b).map(x => [x.id, x.name, !!x.weg])})()""")
    assert r == [['aaaa', 'Neu', False], ['bbbb', 'Tier-Liste', True]]
    # gespeichert und nach dem Neuladen wieder da
    pg.ev("bz.change(()=>{},'')"); pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.S.tiers.length") == 2 and pg.ev("bz.S.tiers[0].platz.a") == 0


def test_statistik_tiers_bedienen(app):
    pg = app(); setup(pg)
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelectorAll('#vstats [data-tvl]').length") == 8           # Vorlagen
    pg.ev("document.querySelector('[data-tvl=gesamt]').click()"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('[data-tzeit=jahr]').click()"); pg.wait_for_timeout(150)
    rows = pg.ev("[...document.querySelectorAll('.tier-zeile')].map(r => r.querySelectorAll('[data-tk]').length)")
    assert rows == [1, 1, 1, 1, 0, 1]                                                      # S A B C D + offen
    assert pg.ev("document.querySelector('.tier-zeile [data-tk=a] .tier-name').textContent") == 'Der Name des Windes'
    # antippen → Reihe wählen
    pg.ev("document.querySelector('.tier-offen [data-tk=e]').click()"); pg.wait_for_timeout(100)
    assert 'Stolz und Vorurteil' in pg.ev("document.querySelector('.tier-wahl').textContent")
    pg.ev("document.querySelector('.tier-wahl [data-tset=\"4\"]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.tiers[0].platz.e") == 4 and pg.ev("!document.querySelector('.tier-wahl')")
    # herausnehmen und unter „Bearbeiten“ zurückholen, Reihe umbenennen
    pg.ev("document.querySelector('[data-tk=c]').click()"); pg.ev("document.querySelector('[data-traus]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("!document.querySelector('.tier-raster [data-tk=c]')")
    pg.ev("document.querySelector('[data-tedit]').click()"); pg.wait_for_timeout(100)
    pg.ev("document.querySelector('[data-trrein=c]').click()"); pg.wait_for_timeout(100)
    pg.fill('[data-trn="0"]', 'Lieblinge'); pg.fill('#tr_n', 'Mein Jahr')
    pg.ev("document.getElementById('tr_ok').click()"); pg.wait_for_timeout(150)
    assert pg.ev("bz.S.tiers[0].reihen[0]") == 'Lieblinge' and pg.ev("bz.S.tiers[0].name") == 'Mein Jahr'
    assert pg.ev("!!document.querySelector('.tier-raster [data-tk=c]')")
    # Bild zum Teilen
    assert pg.ev("bz.tierBild(bz.S.tiers[0]).then(b => b.size)") > 10000
    # löschen mit Rückfrage
    pg.ev("document.querySelector('[data-tedit]').click()"); pg.wait_for_timeout(100)
    pg.ev("document.getElementById('tr_del').click()"); pg.wait_for_timeout(100)
    pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.tiers[0].weg") and pg.ev("document.querySelectorAll('#vstats [data-tvl]').length") == 8
    assert not pg.errors


def test_buchfenster_und_einordnen_nach_abhaken(app):
    pg = app(); setup(pg)
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#shc [data-teinordnen]')")                   # noch keine Liste
    pg.ev("bz.closeSheet();bz.neueListe('gesamt')")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert 'Gesamt 2026 S' in pg.ev("document.querySelector('#shc .tier-buch').textContent")
    pg.ev("document.querySelector('#shc [data-tgo]').click()"); pg.wait_for_timeout(200)
    assert pg.ev("bz.tab") == 'stats' and pg.ev("document.querySelector('.tier-wahl') && document.querySelector('.tier-wahl').textContent.includes('Der Name des Windes')")
    # abhaken im Plan → Meldung mit „Einordnen“ → Fenster mit den Reihen
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#list [data-id=x] [data-ck]').click()"); pg.wait_for_timeout(150)
    assert pg.ev("!document.getElementById('tact').classList.contains('hide')") and pg.ev("document.getElementById('tact').textContent") == 'Einordnen'
    pg.click('#tact'); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#sh2 [data-tein][data-ti=\"1\"]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.tiers[0].platz.x") == 1
    assert not pg.errors


def test_einfach_ohne_tiers(app):
    pg = app(); setup(pg, 'simple')
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert pg.ev("!document.querySelector('[data-ssub=tier]')")
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(100)
    pg.ev("document.querySelector('#list [data-id=x] [data-ck]').click()"); pg.wait_for_timeout(150)
    assert pg.ev("document.getElementById('tact').classList.contains('hide')")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert pg.ev("!document.querySelector('#shc .tier-buch')")
    # Benutzerdefiniert mit „Entdecken“: da
    pg.ev("bz.closeSheet();bz.setMode('custom');bz.S.uiF=['entdecken'];bz.render();bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('[data-ssub=tier]')")


def test_tiers_320px_drei_sprachen(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); setup(pg)
        pg.ev("bz.neueListe('sprecher');bz.neueListe('gesamt');bz.showTab('stats')"); pg.wait_for_timeout(150)
        pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(150)
        pg.ev("document.querySelector('.tier-raster [data-tk]').click()"); pg.wait_for_timeout(100)
        assert pg.ev("document.documentElement.scrollWidth") <= 320, lang
        r = pg.ev("""[...document.querySelectorAll('.tier-stufe b, .tier-reihen button')].map(e => e.scrollWidth <= e.clientWidth + 1)""")
        assert all(r), (lang, r)
        pg.ev("document.querySelector('[data-tedit]').click()"); pg.wait_for_timeout(100)
        assert pg.ev("document.documentElement.scrollWidth") <= 320, lang
        assert not pg.errors
