"""OOP-Etappe 2: AnsichtsProfil – Einfach / Alle / Benutzerdefiniert als eigenes Objekt, Bibliothek nur Datenbestand.
Umschalten ist Byte-für-Byte stabil: außer den Profilfeldern (ui, uiF, uiT, uiAt) bleibt die Sicherung gleich.
320 px in DE/EN/RU."""
import json
import pytest
from conftest import add_books

PROFIL = {'ui', 'uiF', 'uiT', 'uiAt'}
BUECHER = [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1, 'series': 'Saga 1'},
           {'id': 'b', 'title': 'Beta', 'umfang': 300, 'medium': 'lese', 'year': 2026, 'month': 12, 'status': 'done',
            'stand': 300, 'done': '2026-12-02', 'rating': 4, 'preis': 1299}]


def sicherung(pg):
    return json.loads(pg.ev("bz.exportText()"))


def ohne_profil(d):
    d = dict(d); d.pop('exported', None)
    d['set'] = {k: v for k, v in d['set'].items() if k not in PROFIL}
    return json.dumps(d, sort_keys=True, ensure_ascii=False)


def test_profil_ist_eigenes_objekt(app):
    pg = app()
    r = pg.ev("""(() => {
        const S = bz.S, P = S.profil;
        return {klasse: P.constructor.name, gleich: S.ui === P.modus && S.uiF === P.gruppen,
                regeln: typeof P.hat === 'function' && typeof P.wechseln === 'function'};
    })()""")
    assert r == {'klasse': 'AnsichtsProfil', 'gleich': True, 'regeln': True}


def test_umschalten_byte_fuer_byte_stabil(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUECHER)
    vorher = sicherung(pg)
    roh0 = pg.ev("localStorage.getItem('buchzeit.v1')")
    seit = None
    for m in ['simple', 'custom', 'all', 'custom', 'simple', 'all']:
        pg.ev(f"bz.setMode('{m}')"); pg.wait_for_timeout(60)
        assert ohne_profil(sicherung(pg)) == ohne_profil(vorher), m
        seit = seit or pg.ev("bz.S.uiAt")
        assert pg.ev("bz.S.uiAt") == seit                          # „Einfach seit“ bleibt der erste Tag
    # Gerätespeicher: außer den Profilfeldern identisch
    roh1 = pg.ev("localStorage.getItem('buchzeit.v1')")
    a, b = json.loads(roh0), json.loads(roh1)
    for k in PROFIL:
        a.pop(k, None); b.pop(k, None)
    assert json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)
    # Benutzerdefiniert startet mit dem, was gerade zu sehen ist; „seit“ bleibt der erste Einfach-Tag
    pg.ev("bz.setMode('all'); bz.setMode('custom')")
    assert len(pg.ev("bz.S.uiF")) == 9


def test_zusammenfuehren_juengere_wahl_gilt(app):
    pg = app()
    r = pg.ev("""(() => {
        const P = new bz.S.profil.constructor();
        P.zusammen({ui: 'custom', uiF: ['reihen', 'quatsch', 'abos'], uiT: 10, uiAt: '2026-12-10'});
        const a = {m: P.modus, g: [...P.gruppen], s: P.seit};
        P.zusammen({ui: 'all', uiT: 5, uiAt: '2026-12-01'});      // ältere Wahl: Modus bleibt, früherer Tag gilt
        const b = {m: P.modus, s: P.seit};
        P.zusammen({ui: 'unsinn', uiT: 99});                      // ungültig: nichts
        return {a, b, c: P.modus, hatR: P.hat('reihen', false), hatE: P.hat('erfolge', false)};
    })()""")
    assert r == {'a': {'m': 'custom', 'g': ['reihen', 'abos'], 's': '2026-12-10'}, 'b': {'m': 'custom', 's': '2026-12-01'},
                 'c': 'custom', 'hatR': True, 'hatE': False}


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_profil_umschalten_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, BUECHER)
    for m in ['simple', 'custom', 'all']:
        pg.ev(f"bz.setMode('{m}');bz.showTab('set')"); pg.wait_for_timeout(120)
        assert pg.ev("document.documentElement.scrollWidth") == 320, (lang, m)
        assert pg.ev("document.body.classList.contains('simple')") == (m != 'all'), (lang, m)
    assert not pg.errors
