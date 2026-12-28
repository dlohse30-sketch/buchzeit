# BuchZeit – Infoseite, Datenschutz und Sitemap in drei Sprachen erzeugen (Etappe 21).
# Aufruf im Projektordner: python3 docs/seiten.py  →  info.html, info.en.html, info.ru.html,
# datenschutz.html, datenschutz.en.html, datenschutz.ru.html, sitemap.xml
# Deutsch bleibt unter den alten Adressen (info.html, datenschutz.html). Jede Seite nennt ihre Geschwister über
# hreflang, x-default ist Englisch. Ein kleines Skript leitet beim ersten Besuch auf die Sprache der App bzw. des
# Browsers um (nicht für Suchmaschinen-Robots); der Umschalter merkt sich die Wahl auch für die App.
# Die Kontaktadresse steht nur im deutschen Datenschutztext (Original) und wird von dort übernommen (%KONTAKT%).
import json, os, re
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BASE = 'https://dlohse30-sketch.github.io/buchzeit/'
LANGS = ['de', 'en', 'ru']
NAME = {'de': 'Deutsch', 'en': 'English', 'ru': 'Русский'}
OG = {'de': 'de_DE', 'en': 'en_GB', 'ru': 'ru_RU'}
def datei(art, l):
    return f'{art}.html' if l == 'de' else f'{art}.{l}.html'
CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'
def fonts(ws):
    s = ''.join(f"@font-face{{font-family:Manrope;font-weight:{w};font-display:swap;src:url(fonts/manrope-latin-{w}-normal.woff2) format('woff2')}}\n" for w in ws)
    s += ''.join(f"@font-face{{font-family:Manrope;font-weight:{w};font-display:swap;src:url(fonts/manrope-cyrillic-{w}-normal.woff2) format('woff2');unicode-range:{CYR}}}\n" for w in ws)
    return s
def kopf(art, l):
    alt = ''.join(f'<link rel="alternate" hreflang="{x}" href="{BASE}{datei(art, x)}">\n' for x in LANGS)
    alt += f'<link rel="alternate" hreflang="x-default" href="{BASE}{datei(art, "en")}">\n'
    P = json.dumps({x: datei(art, x) for x in LANGS})
    weiter = f"""<script>
/* erste Wahl: Sprache der App (buchzeit.lang), sonst Browsersprache (Deutsch/Russisch, sonst Englisch); Robots nicht */
(function(){{var P={P},me='{l}';
if(/bot|crawl|spider|slurp|yandex|bingpreview/i.test(navigator.userAgent))return;
var w=null;try{{w=localStorage.getItem('buchzeit.lang')}}catch(e){{}}
if(!P[w]){{w='en';var L=navigator.languages||[navigator.language];for(var i=0;i<L.length;i++){{var k=String(L[i]||'').slice(0,2).toLowerCase();if(P[k]){{w=k;break}}}}}}
if(w!==me)location.replace(P[w]+location.hash);}})();
</script>
"""
    return alt, weiter
def umschalter(art, l):
    return '<nav class="lang" aria-label="Sprache / Language / Язык">' + ' · '.join(
        (f'<b lang="{x}">{NAME[x]}</b>' if x == l else
         f'<a href="{datei(art, x)}" hreflang="{x}" lang="{x}" onclick="try{{localStorage.setItem(\'buchzeit.lang\',\'{x}\')}}catch(e){{}}">{NAME[x]}</a>')
        for x in LANGS) + '</nav>'
LANG_CSS = '.lang{font-size:14px;text-align:center;padding:10px 12px 0}.lang a,.lang b{color:inherit}.lang a{opacity:.85}'

# ---------------- Infoseite ----------------
I = {
 'de': dict(
  title='BuchZeit – Dein Lese- und Hörplan · Bücher und Hörbücher planen, dranbleiben, abhaken',
  desc='BuchZeit ist ein kostenloser Lese- und Hörplan: Bücher und Hörbücher nach Monaten planen, Stand per Screenshot erfassen, Merkliste und Wunschliste führen, Statistik und Erfolge sehen. Auf Deutsch, Englisch und Russisch. Ohne Werbung, ohne Anmeldung, auch offline.',
  ogt='BuchZeit – Dein Lese- und Hörplan', ogd='Bücher und Hörbücher nach Monaten planen, dranbleiben, abhaken. Kostenlos, ohne Werbung, auch offline.',
  tag='Dein Lese- und Hörplan · Planen – Dranbleiben – Abhaken',
  lead='Plane deine Bücher und Hörbücher nach Monaten, behalte im Blick, wie viel du schaffst, und hake ab, was gelesen und gehört ist. Kostenlos, ohne Werbung, ohne Konto – und auch offline.',
  open='App öffnen', video='Video: Was kann BuchZeit?', vidh='BuchZeit in zwei Minuten', look='So sieht BuchZeit aus',
  caps=['Monatsplan mit Tempo', 'Merkliste und Wünsche', 'Statistik', 'Erfolge und Monats-Aufgaben'],
  alts=['Monatsplan: noch zu hören, Tempo pro Tag, nächstes Buch', 'Merkliste mit Suche, Wünschen und Geschenken', 'Statistik: Stunden gehört, Bücher fertig, Bewertung', 'Erfolge mit Stufen und Monats-Aufgaben'],
  probe='Bilder aus dem Probemodus mit Beispieldaten.', can='Was BuchZeit kann',
  grid=[('Lesen und Hören', 'Hörbücher, gedruckte Bücher und E-Books in einem Plan – mit Stunden oder Seiten, je eigenem Tempo und Filter „Hören / Lesen“.'),
        ('Nach Monaten planen', 'BuchZeit verteilt deine Bücher auf die Monate, rechnet aus, wie viel du pro Tag schaffen musst, und plant bei Bedarf neu.'),
        ('Stand per Screenshot', 'Bildschirmfoto aus Audible oder Spotify – auch englisch oder russisch. Die Texterkennung läuft direkt auf dem Gerät.'),
        ('ISBN-Scanner und Buchsuche', 'Strichcode scannen oder Titel suchen und das Buch mit einem Tippen einplanen; Comic-Hefte mit UPC-Code inklusive.'),
        ('Lese-Timer und Lesetagebuch', 'Lesezeit stoppen, Seiten eintragen – BuchZeit misst dein Lesetempo in Seiten pro Stunde.'),
        ('Bücherei und Leihfrist', 'Rückgabedatum mit Kalendereintrag; geliehene Bücher rutschen beim Umplanen nach vorn.'),
        ('Reihen und Pull-List', 'Reihen im Blick behalten, pausieren oder beenden – und Reihen folgen: Neue Bände landen am Erscheinungstag auf der Merkliste oder Wunschliste.'),
        ('Erinnerungen', 'Leihfrist, Spotify-Kontingent vor der Erneuerung, neues Audible-Guthaben und neue Bände – ohne Server, auf Android auch bei geschlossener App.'),
        ('Importe', 'Spotify-Datenexport (ZIP), Tabellen aus Goodreads, StoryGraph und League of Comic Geeks sowie eigene Excel-Tabellen – mit Vorschau „schon da · neu · geändert“.'),
        ('Merkliste, Wunschlisten und Geschenke', 'Bücher für irgendwann sammeln, Wünsche als Bild und Text teilen, merken, von wem ein Buch ist, Danke sagen und später erzählen.'),
        ('Statistik und Erfolge', 'Tempo, Hörkalender, Highlights und Jahresrückblick zum Teilen; Stufen, Abzeichen und Monats-Aufgaben helfen beim Dranbleiben.'),
        ('Deine Daten bleiben bei dir', 'Gespeichert auf deinem Gerät, auf Wunsch im versteckten App-Ordner deines Google Drive.'),
        ('Deutsch, Englisch, Russisch', 'Die ganze App samt Anleitung, Tabellen und Datumsangaben in deiner Sprache.')],
  inst='Installieren', instp='BuchZeit läuft im Browser und lässt sich wie eine App auf den Startbildschirm legen: in Chrome über ⋮ → „App installieren“, auf dem iPhone in Safari über „Teilen“ → „Zum Home-Bildschirm“.',
  foot='BuchZeit öffnen', fds='Datenschutz', fpriv='Ein privates, kostenloses Projekt', ld='Kostenloser Lese- und Hörplan: Bücher und Hörbücher nach Monaten planen, Stand erfassen, Merkliste, Wunschliste, Statistik und Erfolge.', os='(im Browser)'),
 'en': dict(
  title='BuchZeit – your reading and listening plan · plan books and audiobooks, keep going, tick off',
  desc='BuchZeit is a free reading and listening plan: plan books and audiobooks by month, track progress from screenshots, keep a wishlist and gift lists, see stats and rewards. In English, German and Russian. No ads, no sign-up, works offline.',
  ogt='BuchZeit – your reading and listening plan', ogd='Plan books and audiobooks by month, keep going, tick off. Free, no ads, works offline.',
  tag='Your reading and listening plan · Plan – Keep going – Tick off',
  lead='Plan your books and audiobooks by month, keep an eye on how much you get through, and tick off what you have read and listened to. Free, no ads, no account – and it works offline.',
  open='Open the app', video='Video: What can BuchZeit do?', vidh='BuchZeit in two minutes', look='What BuchZeit looks like',
  caps=['Monthly plan with pace', 'Wishlist and gift wishes', 'Stats', 'Rewards and monthly tasks'],
  alts=['Monthly plan: left to listen, pace per day, next book', 'Wishlist with search, wishes and gifts', 'Stats: hours listened, books finished, rating', 'Rewards with levels and monthly tasks'],
  probe='Pictures from demo mode with sample data.', can='What BuchZeit can do',
  grid=[('Reading and listening', 'Audiobooks, printed books and e-books in one plan – with hours or pages, each with its own pace and a “Listen / Read” filter.'),
        ('Plan by month', 'BuchZeit spreads your books over the months, works out how much you need per day and reschedules when needed.'),
        ('Progress from a screenshot', 'A screenshot from Audible or Spotify – also in German or Russian. Text recognition runs right on your device.'),
        ('ISBN scanner and book search', 'Scan a barcode or search for a title and schedule the book with one tap; comic issues with UPC codes included.'),
        ('Reading timer and reading log', 'Time your reading, enter pages – BuchZeit measures your reading pace in pages per hour.'),
        ('Library and due dates', 'Due date with a calendar entry; borrowed books move forward when you reschedule.'),
        ('Series and pull list', 'Keep track of series, pause or end them – and follow series: new volumes land on your wishlist or gift list on release day.'),
        ('Reminders', 'Due dates, Spotify allowance before renewal, new Audible credit and new volumes – no server needed, on Android even when the app is closed.'),
        ('Imports', 'Spotify data export (ZIP), tables from Goodreads, StoryGraph and League of Comic Geeks and your own Excel tables – with a preview “already there · new · changed”.'),
        ('Wishlist, gift lists and gifts', 'Collect books for some day, share wishes as image and text, remember who gave you a book, say thanks and tell them later.'),
        ('Stats and rewards', 'Pace, listening calendar, highlights and a year in review to share; levels, badges and monthly tasks help you keep going.'),
        ('Your data stays with you', 'Saved on your device, and if you like in the hidden app folder of your Google Drive.'),
        ('English, German, Russian', 'The whole app including guide, tables and dates in your language.')],
  inst='Install', instp='BuchZeit runs in the browser and can be added to your home screen like an app: in Chrome via ⋮ → “Install app”, on the iPhone in Safari via “Share” → “Add to Home Screen”.',
  foot='Open BuchZeit', fds='Privacy', fpriv='A private, free project', ld='Free reading and listening plan: plan books and audiobooks by month, track progress, wishlist, gift list, stats and rewards.', os='(in the browser)'),
 'ru': dict(
  title='BuchZeit – ваш план чтения и прослушивания · планировать книги и аудиокниги, продолжать, отмечать',
  desc='BuchZeit – бесплатный план чтения и прослушивания: книги и аудиокниги по месяцам, прогресс по скриншоту, отложенное и списки подарков, статистика и успехи. На русском, немецком и английском. Без рекламы, без регистрации, работает без интернета.',
  ogt='BuchZeit – ваш план чтения и прослушивания', ogd='Планировать книги и аудиокниги по месяцам, продолжать, отмечать. Бесплатно, без рекламы, без интернета.',
  tag='Ваш план чтения и прослушивания · Планировать – продолжать – отмечать',
  lead='Планируйте книги и аудиокниги по месяцам, следите, сколько успеваете, и отмечайте прочитанное и прослушанное. Бесплатно, без рекламы, без аккаунта – и без интернета.',
  open='Открыть приложение', video='Видео: что умеет BuchZeit?', vidh='BuchZeit за две минуты', look='Как выглядит BuchZeit',
  caps=['План месяца с темпом', 'Отложенное и подарки', 'Статистика', 'Успехи и задания месяца'],
  alts=['План месяца: осталось прослушать, темп в день, следующая книга', 'Отложенное с поиском, пожеланиями и подарками', 'Статистика: часы, завершённые книги, оценка', 'Успехи с уровнями и заданиями месяца'],
  probe='Изображения из режима примера с примерными данными.', can='Что умеет BuchZeit',
  grid=[('Чтение и прослушивание', 'Аудиокниги, печатные и электронные книги в одном плане – в часах или страницах, у каждого свой темп и фильтр «Слушать / Читать».'),
        ('План по месяцам', 'BuchZeit распределяет книги по месяцам, считает, сколько нужно в день, и при необходимости перепланирует.'),
        ('Прогресс по скриншоту', 'Скриншот из Audible или Spotify – в том числе на русском и английском. Распознавание текста идёт прямо на устройстве.'),
        ('Сканер ISBN и поиск книг', 'Отсканируйте штрихкод или найдите название и запланируйте книгу одним нажатием; выпуски комиксов с кодом UPC тоже.'),
        ('Таймер и журнал чтения', 'Засекайте время чтения, вносите страницы – BuchZeit измеряет ваш темп в страницах в час.'),
        ('Библиотека и срок возврата', 'Дата возврата с записью в календарь; взятые книги при перепланировании переходят вперёд.'),
        ('Серии и подписки', 'Следите за сериями, ставьте на паузу или завершайте – и подписывайтесь: новые тома в день выхода попадают в отложенное или в список подарков.'),
        ('Напоминания', 'Срок возврата, лимит Spotify перед продлением, новый кредит Audible и новые тома – без сервера, на Android даже при закрытом приложении.'),
        ('Импорт', 'Экспорт данных Spotify (ZIP), таблицы из Goodreads, StoryGraph и League of Comic Geeks и свои таблицы Excel – с предпросмотром «уже есть · новое · изменено».'),
        ('Отложенное, списки подарков и подарки', 'Собирайте книги на когда-нибудь, делитесь пожеланиями картинкой и текстом, запоминайте, кто подарил книгу, благодарите и рассказывайте.'),
        ('Статистика и успехи', 'Темп, календарь прослушивания, лучшее и итоги года, чтобы поделиться; уровни, значки и задания месяца помогают не сбавлять темп.'),
        ('Ваши данные остаются у вас', 'Хранятся на устройстве, по желанию – в скрытой папке приложения на вашем Google Диске.'),
        ('Русский, немецкий, английский', 'Всё приложение, включая руководство, таблицы и даты, на вашем языке.')],
  inst='Установка', instp='BuchZeit работает в браузере, и его можно добавить на главный экран как приложение: в Chrome через ⋮ → «Установить приложение», на iPhone в Safari через «Поделиться» → «На экран «Домой»».',
  foot='Открыть BuchZeit', fds='Конфиденциальность', fpriv='Частный бесплатный проект', ld='Бесплатный план чтения и прослушивания: книги и аудиокниги по месяцам, прогресс, отложенное, списки подарков, статистика и успехи.', os='(в браузере)'),
}
INFO_CSS = """:root{color-scheme:light dark;--ink:light-dark(#17172e,#ecebfa);--mute:light-dark(#5d5d78,#a6a5c2);--soft:light-dark(#f2f1fa,#1c1c36);--band:#2b2d7c;--acc:#ff6a4d}
*{box-sizing:border-box}
body{margin:0;font:17px/1.6 Manrope,system-ui,sans-serif;background:light-dark(#fff,#121225);color:var(--ink)}
.hero{background:var(--band);color:#fff;padding:14px 20px 52px;text-align:center}
.hero .lang{padding:0 0 26px;color:#fff}
.hero img{width:72px;height:72px;border-radius:18px}
h1{font-size:34px;line-height:1.15;margin:14px 0 6px;font-weight:800}
.tag{font-size:19px;font-weight:700;color:#ffc4b6;margin:0 0 14px}
.lead{max-width:560px;margin:0 auto 24px;opacity:.9}
.btn{display:inline-block;background:var(--acc);color:#1b0b07;font-weight:800;text-decoration:none;padding:14px 26px;border-radius:99px;font-size:18px}
main{max-width:980px;margin:0 auto;padding:8px 20px 40px}
h2{font-size:24px;margin:40px 0 12px}
.vid{max-width:420px;margin:0 auto}.vid video{width:100%;border-radius:20px;box-shadow:0 8px 24px rgba(0,0,0,.18);display:block;background:#000}
.shots{display:flex;gap:16px;overflow-x:auto;padding:8px 2px 16px;scroll-snap-type:x mandatory}
figure{margin:0;flex:0 0 220px;scroll-snap-align:start}
figure img{width:220px;height:auto;border-radius:20px;box-shadow:0 8px 24px rgba(0,0,0,.18);display:block}
figcaption{font-size:14px;color:var(--mute);margin-top:8px;text-align:center}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;padding:0;list-style:none}
.grid li{background:var(--soft);border-radius:16px;padding:16px 18px}
.grid b{display:block;font-size:17px;margin-bottom:4px}
.grid span{color:var(--mute);font-size:15px}
.cta{text-align:center;margin:44px 0 8px}
footer{text-align:center;font-size:14px;color:var(--mute);padding:20px}
footer a{color:inherit}
"""
SHOTS = ['plan', 'merkliste', 'statistik', 'erfolge']
def info(l):
    T = I[l]; alt, weiter = kopf('info', l)
    url = BASE + datei('info', l)
    img = lambda n: f'media/info/{l}/{n}.jpg'
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": T['ogt'], "alternateName": "BuchZeit", "url": BASE,
          "description": T['ld'], "applicationCategory": "LifestyleApplication", "operatingSystem": "Android, iOS, Windows, macOS, Linux " + T['os'],
          "inLanguage": ["de", "en", "ru"], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"},
          "screenshot": BASE + img('plan')}
    figs = '\n'.join(f'<figure><img src="{img(n)}" width="390" height="780" loading="lazy" alt="{a}"><figcaption>{c}</figcaption></figure>' for n, a, c in zip(SHOTS, T['alts'], T['caps']))
    grid = '\n'.join(f'<li><b>{b}</b><span>{s}</span></li>' for b, s in T['grid'])
    ogalt = ''.join(f'<meta property="og:locale:alternate" content="{OG[x]}">\n' for x in LANGS if x != l)
    return f"""<!DOCTYPE html>
<html lang="{l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{T['title']}</title>
<meta name="description" content="{T['desc']}">
<link rel="canonical" href="{url}">
{alt}{weiter}<meta name="theme-color" content="#2d2a7a">
<link rel="icon" type="image/png" href="icons/favicon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="{OG[l]}">
{ogalt}<meta property="og:title" content="{T['ogt']}">
<meta property="og:description" content="{T['ogd']}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{img('plan')}">
<style>
{fonts((400, 700, 800))}{INFO_CSS}{LANG_CSS}
</style>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False)}
</script>
</head>
<body>
<header class="hero">
{umschalter('info', l)}
<img src="icons/icon-192.png" alt="">
<h1>BuchZeit</h1>
<p class="tag">{T['tag']}</p>
<p class="lead">{T['lead']}</p>
<a class="btn" href="./">{T['open']}</a>
</header>
<main>
<h2>{T['vidh']}</h2>
<div class="vid"><video controls playsinline preload="none" poster="media/teaser.{l}.jpg" src="media/teaser.{l}.mp4" aria-label="{T['video']}"></video></div>
<h2>{T['look']}</h2>
<div class="shots">
{figs}
</div>
<p style="color:var(--mute);font-size:14px">{T['probe']}</p>

<h2>{T['can']}</h2>
<ul class="grid">
{grid}
</ul>

<h2>{T['inst']}</h2>
<p>{T['instp']}</p>

<p class="cta"><a class="btn" href="./">{T['open']}</a></p>
</main>
<footer><a href="./">{T['foot']}</a> · <a href="{datei('datenschutz', l)}">{T['fds']}</a> · {T['fpriv']}</footer>
</body>
</html>
"""

# ---------------- Datenschutz ----------------
D = {
 'de': dict(title='Datenschutz – BuchZeit', back='‹ Zurück zu BuchZeit', h1='Datenschutzhinweise', meta='BuchZeit – Dein Lese- und Hörplan · Planen – Dranbleiben – Abhaken · Stand: Dezember 2026', note='', body=None),
 'en': dict(title='Privacy – BuchZeit', back='‹ Back to BuchZeit', h1='Privacy notice', meta='BuchZeit – your reading and listening plan · Plan – Keep going – Tick off · As of December 2026',
  note='<p class="meta">This is a translation of the German privacy notice; if in doubt, the German version applies.</p>', body="""
<h2>Who is responsible?</h2>
<p>Daniel Lohse<br>Email: %KONTAKT%</p>
<p>BuchZeit (until December 2026: “Hörplan”) is a private, free and non-commercial project. There are no ads, no analysis of how you use it and no cookies.</p>

<h2>In short</h2>
<p>Your book data (books, progress, settings) is <b>not transferred to me</b>. It stays either only on your device or – if you switch it on yourself – in your own Google Drive. I have no access to it.</p>

<h2>Hosting of the site (GitHub Pages)</h2>
<p>The app is delivered via GitHub Pages, a service of GitHub, Inc. (USA). When you open it, GitHub processes technically necessary access data such as your IP address, time of access and browser details to deliver the site and protect it from abuse. Data may also be transferred to the USA. I have no access to these logs. The legal basis is the legitimate interest in secure hosting (Art. 6(1)(f) GDPR). More in the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">GitHub privacy statement</a>.</p>

<h2>Storage on your device</h2>
<p>The app stores your data in your browser’s storage (Local Storage) and keeps the app files in the cache so that it also works offline. This data does not leave your device. You can delete it at any time by removing the site data in your browser – save your data first via “Backup”.</p>

<h2>Text recognition for screenshots</h2>
<p>Screenshots you choose for importing or for your progress are analysed <b>right on your device</b>. They are neither uploaded nor stored. Tables from other apps (Goodreads, StoryGraph, League of Comic Geeks) and your Spotify data export are also only read on your device.</p>

<h2>Sync via Google Drive (optional)</h2>
<p>If you choose “Connect Google Drive” in the settings, you sign in with Google (Google Identity Services, Google Ireland Limited). The app only gets the right to a <b>hidden app folder</b> in your Drive (permission “drive.appdata”) and stores a file with your BuchZeit data there. This file is written and read via the Google Drive API. The app has no access to other files in your Drive. The connection runs directly between your browser and Google; nothing passes through my systems.</p>
<p>The data retrieved via Google Drive is used solely to back up and sync your own BuchZeit plan and is neither passed on to third parties nor used for advertising or any other purpose, including training AI models. The use complies with the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
<p>The legal basis is your consent (Art. 6(1)(a) GDPR), which you can withdraw at any time: in the app via “Disconnect” or in your Google account under <a href="https://myaccount.google.com/connections" rel="noopener">third-party connections</a>. The <a href="https://policies.google.com/privacy?hl=en" rel="noopener">Google privacy policy</a> also applies. Data may also be transferred to the USA.</p>

<h2 id="suche">Book search and barcode scanning (optional)</h2>
<p><b>Camera:</b> When you tap “Scan barcode”, your browser asks for the camera. The camera image is searched for a barcode <b>only on your device</b>; it is neither stored nor uploaded. The same applies to a photo of the barcode. The camera switches off as soon as a code is recognised or you close the window.</p>
<p><b>Book data:</b> To look things up, the app sends the ISBN or your search term directly from your browser to <a href="https://openlibrary.org/privacy" rel="noopener">Open Library</a> (Internet Archive, USA) and, if nothing is found there, to the <a href="https://policies.google.com/privacy?hl=en" rel="noopener">Google Books API</a> (Google). Only the search term and the technically necessary access data (e.g. IP address) are transferred; your book list is not. Cover previews are loaded from these services. Data may also be transferred to the USA.</p>
<p><b>Comic issues:</b> For a UPC code the app shows the buttons “View on Metron” and “View on Comic Geeks”. Only when you tap one of them does the website <a href="https://metron.cloud" rel="noopener">metron.cloud</a> or <a href="https://leagueofcomicgeeks.com" rel="noopener">leagueofcomicgeeks.com</a> open with the code; their privacy policies apply there. The app itself does not query these services and stores no login data.</p>
<p>The legal basis is your consent by tapping the search (Art. 6(1)(a) GDPR).</p>

<h2>Your rights</h2>
<p>You have the right of access, rectification, erasure, restriction of processing, data portability and objection, as well as the right to lodge a complaint with a data protection supervisory authority. As I do not store any of your data myself, please also contact GitHub or Google directly with questions about the services above. For all other questions: %KONTAKT%.</p>
"""),
 'ru': dict(title='Конфиденциальность – BuchZeit', back='‹ Назад в BuchZeit', h1='Политика конфиденциальности', meta='BuchZeit – ваш план чтения и прослушивания · Планировать – продолжать – отмечать · Редакция: декабрь 2026',
  note='<p class="meta">Это перевод немецкой версии; в случае сомнений действует немецкий текст.</p>', body="""
<h2>Кто отвечает?</h2>
<p>Daniel Lohse (Даниэль Лозе)<br>Эл. почта: %KONTAKT%</p>
<p>BuchZeit (до декабря 2026: «Hörplan») – частный, бесплатный и некоммерческий проект. Здесь нет рекламы, нет анализа поведения пользователей и нет файлов cookie.</p>

<h2>Коротко</h2>
<p>Ваши данные о книгах (книги, прогресс, настройки) <b>мне не передаются</b>. Они хранятся только на вашем устройстве или – если вы сами это включите – в вашем собственном Google Диске. У меня нет к ним доступа.</p>

<h2>Размещение сайта (GitHub Pages)</h2>
<p>Приложение предоставляется через GitHub Pages – сервис GitHub, Inc. (США). При открытии GitHub обрабатывает технически необходимые данные доступа, например IP-адрес, время обращения и сведения о браузере, чтобы доставить страницу и защитить её от злоупотреблений. Данные могут передаваться и в США. У меня нет доступа к этим журналам. Правовое основание – законный интерес в надёжном размещении (ст. 6, п. 1, лит. f GDPR). Подробнее – в <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">заявлении о конфиденциальности GitHub</a>.</p>

<h2>Хранение на вашем устройстве</h2>
<p>Приложение хранит ваши данные в памяти браузера (Local Storage) и сохраняет файлы приложения в кеше, чтобы оно работало и без интернета. Эти данные не покидают ваше устройство. Их можно удалить в любой момент, удалив данные сайта в браузере, – перед этим сохраните данные через «Резервная копия».</p>

<h2>Распознавание текста на скриншотах</h2>
<p>Скриншоты, которые вы выбираете для импорта или прогресса, обрабатываются <b>прямо на вашем устройстве</b>. Они не загружаются и не сохраняются. Таблицы из других приложений (Goodreads, StoryGraph, League of Comic Geeks) и экспорт данных Spotify тоже читаются только на вашем устройстве.</p>

<h2>Синхронизация через Google Диск (по желанию)</h2>
<p>Если вы выберете в настройках «Подключить Google Диск», вы входите в Google (Google Identity Services, Google Ireland Limited). Приложение получает право только на <b>скрытую папку приложения</b> на вашем Диске (разрешение «drive.appdata») и хранит там файл с вашими данными BuchZeit. Этот файл записывается и читается через Google Drive API. К другим файлам на вашем Диске у приложения нет доступа. Соединение идёт напрямую между вашим браузером и Google; через мои системы ничего не проходит.</p>
<p>Данные, полученные через Google Диск, используются исключительно для резервного копирования и синхронизации вашего собственного плана BuchZeit и не передаются третьим лицам, не используются для рекламы или иных целей, в том числе для обучения моделей ИИ. Использование соответствует <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, включая требования об ограниченном использовании (Limited Use).</p>
<p>Правовое основание – ваше согласие (ст. 6, п. 1, лит. a GDPR), которое вы можете в любой момент отозвать: в приложении кнопкой «Отключить» или в аккаунте Google в разделе <a href="https://myaccount.google.com/connections" rel="noopener">сторонних подключений</a>. Дополнительно действует <a href="https://policies.google.com/privacy?hl=ru" rel="noopener">политика конфиденциальности Google</a>. Данные могут передаваться и в США.</p>

<h2 id="suche">Поиск книг и сканирование штрихкода (по желанию)</h2>
<p><b>Камера:</b> когда вы нажимаете «Сканировать штрихкод», браузер запрашивает камеру. Изображение с камеры ищется на штрихкод <b>только на вашем устройстве</b>; оно не сохраняется и не загружается. То же относится к фото штрихкода. Камера выключается, как только код распознан или вы закрыли окно.</p>
<p><b>Данные о книгах:</b> для поиска приложение отправляет ISBN или ваш запрос прямо из браузера в <a href="https://openlibrary.org/privacy" rel="noopener">Open Library</a> (Internet Archive, США), а если там ничего не найдено – в <a href="https://policies.google.com/privacy?hl=ru" rel="noopener">Google Books API</a> (Google). Передаются только запрос и технически необходимые данные доступа (например, IP-адрес); ваш список книг не передаётся. Миниатюры обложек загружаются с этих сервисов. Данные могут передаваться и в США.</p>
<p><b>Выпуски комиксов:</b> для кода UPC приложение показывает кнопки «Посмотреть в Metron» и «Посмотреть в Comic Geeks». Только когда вы нажмёте одну из них, откроется сайт <a href="https://metron.cloud" rel="noopener">metron.cloud</a> или <a href="https://leagueofcomicgeeks.com" rel="noopener">leagueofcomicgeeks.com</a> с этим кодом; там действуют их правила конфиденциальности. Само приложение эти сервисы не запрашивает и не хранит данные для входа.</p>
<p>Правовое основание – ваше согласие нажатием на поиск (ст. 6, п. 1, лит. a GDPR).</p>

<h2>Ваши права</h2>
<p>Вы имеете право на доступ, исправление, удаление, ограничение обработки, переносимость данных и возражение, а также право подать жалобу в надзорный орган по защите данных. Поскольку сам я ваших данных не храню, с вопросами о названных сервисах обращайтесь также напрямую в GitHub или Google. По всем остальным вопросам: %KONTAKT%.</p>
"""),
}
def datenschutz(l, de_body, kontakt):
    T = D[l]; alt, weiter = kopf('datenschutz', l)
    body = (T['body'] if T['body'] is not None else de_body).replace('%KONTAKT%', kontakt)
    return f"""<!DOCTYPE html>
<html lang="{l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{T['title']}</title>
<link rel="canonical" href="{BASE}{datei('datenschutz', l)}">
{alt}{weiter}<meta name="theme-color" content="#2d2a7a">
<link rel="icon" type="image/png" href="icons/favicon.png">
<style>
{fonts((400, 700))}:root{{color-scheme:light dark}}
body{{margin:0;font:16px/1.6 Manrope,system-ui,sans-serif;background:light-dark(#f6f5fb,#14132b);color:light-dark(#1c1b33,#ecebf7)}}
main{{max-width:720px;margin:0 auto;padding:24px 20px 60px}}
h1{{font-size:28px;line-height:1.2;margin:8px 0 4px}}
h2{{font-size:19px;margin:28px 0 6px}}
a{{color:light-dark(#2d2a7a,#c9c6ff)}}
.meta{{opacity:.75;font-size:14px}}
.back{{display:inline-block;margin-bottom:8px;font-weight:700;text-decoration:none}}
{LANG_CSS}.lang{{text-align:right;padding:0 0 8px}}
</style>
</head>
<body><main>
{umschalter('datenschutz', l)}
<a class="back" href="./">{T['back']}</a>
<h1>{T['h1']}</h1>
<p class="meta">{T['meta']}</p>
{T['note']}{body}</main></body>
</html>
"""

if __name__ == '__main__':
    import sys
    # Kontakt für die englische und russische Fassung: Umgebungsvariable BZ_KONTAKT (HTML, z. B. ein mailto-Link)
    kontakt = os.environ.get('BZ_KONTAKT', '')
    for l in LANGS:
        open(os.path.join(ROOT, datei('info', l)), 'w', encoding='utf-8').write(info(l))
    if kontakt:
        for l in ('en', 'ru'):
            open(os.path.join(ROOT, datei('datenschutz', l)), 'w', encoding='utf-8').write(datenschutz(l, '', kontakt))
    U = [f'  <url><loc>{BASE}</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>']
    for art, freq, prio in (('info', 'monthly', '0.8'), ('datenschutz', 'yearly', '0.3')):
        for l in LANGS:
            alts = ''.join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{BASE}{datei(art, x)}"/>' for x in LANGS)
            alts += f'<xhtml:link rel="alternate" hreflang="x-default" href="{BASE}{datei(art, "en")}"/>'
            U.append(f'  <url><loc>{BASE}{datei(art, l)}</loc>{alts}<changefreq>{freq}</changefreq><priority>{prio}</priority></url>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + '\n'.join(U) + '\n</urlset>\n')
    print('ok', 'mit Datenschutz EN/RU' if kontakt else 'ohne Datenschutz EN/RU (BZ_KONTAKT fehlt)')
