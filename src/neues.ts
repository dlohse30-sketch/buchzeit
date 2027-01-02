/* BuchZeit – neues: „Neu in dieser Version“ nach einem Update und „Was ist neu“ zum Nachlesen.
   Bei jedem Update oben einen Eintrag ergänzen (v = BZ_VERSION). Ohne Punkte (p: []) erscheint kein Fenster.
   intern: true = rein technisch: kein Fenster nach dem Update, nur unter „Was ist neu“ → Technische Änderungen. */
import {vKey, vName} from './versionen.js';
import {GERAET} from './ablage.js';
import {sprache, t} from './sprache.js';
import {$, DEMO, S, esc} from './grundlagen.js';
import {closeSheet2, openSheet2, toast} from './fenster.js';
import {updCheck} from './geraet.js';
import {guideGo} from './anleitung.js';

export const NEWS = [
  {
    v: '2027.01.02.13',
    d: '2027-01-02',
    p: [
      {
        t: 'Hell oder dunkel: Unter Mehr → Darstellung wählst du Hell, Dunkel oder System. „System“ folgt wie bisher der Einstellung deines Handys.',
        en: 'Light or dark: under More → Display, choose light, dark or system. “System” follows your phone’s setting, as before.',
        ru: 'Светлая или тёмная тема: в разделе Ещё → Оформление выберите светлую, тёмную или системную. «Системная», как и раньше, следует настройкам телефона.',
        go: {tab: 'set', el: '#anbox'}
      },
      {
        t: 'Schriftgröße: vier Stufen mit 90, 100, 115 und 130 %. Die Wahl gilt nur auf diesem Gerät. Bilder zum Teilen bleiben unverändert.',
        en: 'Text size: four steps, 90, 100, 115 and 130%. The choice applies to this device only. Images for sharing stay the same.',
        ru: 'Размер шрифта: четыре ступени – 90, 100, 115 и 130 %. Выбор действует только на этом устройстве. Картинки для отправки не меняются.',
        go: {tab: 'set', el: '#anbox'}
      }
    ]
  },
  {
    v: '2027.01.02.12',
    d: '2027-01-02',
    p: [
      {
        t: 'Tier-Listen für jeden Zeitraum: „Gesamt“ gibt es jetzt auch für den aktuellen oder letzten Monat, das letzte Jahr, die letzten 12 Monate, alles oder einen eigenen Zeitraum. Unter „Bearbeiten“ geht das bei jeder Tier-Liste. Bitte aktualisiere alle deine Geräte und speichere danach eine neue Sicherung.',
        en: 'Tier lists for any period: “Overall” now also works for this or last month, last year, the last 12 months, everything or a custom period. Under “Edit” you can set it for every tier list. Please update all your devices and then save a new backup.',
        ru: 'Тир-листы за любой период: «Итог» теперь можно составить за этот или прошлый месяц, прошлый год, последние 12 месяцев, всё время или свой период. В «Изменить» это доступно для каждого тир-листа. Обновите, пожалуйста, все свои устройства и сохраните новую резервную копию.',
        go: {tab: 'stats'}
      },
      {
        t: 'Genres: neu sind Ratgeber, Comic & Manga und Lyrik & Theater. Dasselbe Genre in verschiedenen Sprachen („Krimi & Thriller“, „Crime & thriller“) zählt in Filtern und Tier-Listen jetzt als eins.',
        en: 'Genres: self-help, comics & manga and poetry & drama are new. The same genre in different languages (“Crime & thriller”, “Krimi & Thriller”) now counts as one in filters and tier lists.',
        ru: 'Жанры: добавлены саморазвитие, комиксы и манга, поэзия и драматургия. Один и тот же жанр на разных языках («Детектив и триллер», «Crime & thriller») теперь считается одним в фильтрах и тир-листах.'
      },
      {
        t: 'Infoseite und Datenschutz leiten nicht mehr von selbst in eine andere Sprache um. Oben steht stattdessen ein Hinweis mit Link.',
        en: 'The info and privacy pages no longer switch to another language by themselves. Instead, a note with a link appears at the top.',
        ru: 'Страницы с описанием и о конфиденциальности больше не переключаются на другой язык сами. Вместо этого вверху есть подсказка со ссылкой.'
      }
    ]
  },
  {
    v: '2027.01.02.11',
    d: '2027-01-02',
    p: [
      {
        t: 'Gekauft: Auf der Merkliste und im Buch-Fenster trägst du mit „🛒 Gekauft“ Preis, Datum und Händler ein oder löst ein Guthaben ein. Das Buch ist danach als vorhanden markiert.',
        en: 'Bought: on the wishlist and in the book window, “🛒 Bought” lets you enter price, date and shop or use a credit. The book is then marked as owned.',
        ru: 'Куплено: в отложенном и в окне книги кнопка «🛒 Куплено» позволяет указать цену, дату и магазин или списать кредит. После этого книга отмечена как имеющаяся.',
        go: {tab: 'wish', el: '[data-wkauf]'}
      },
      {
        t: 'QR-Code auf jedem Bild: Das Häkchen gibt es jetzt in allen Teilen-Fenstern, auch bei Collage, Danke und Wunschliste. Der Code steht oben rechts und nimmt den Büchern keinen Platz mehr weg. Die Monats-Collage zeigt auf Wunsch Titel und Autor unter den Covern.',
        en: 'QR code on every image: the tick is now in all share windows, including collage, thanks and gift list. The code sits at the top right and no longer takes space from the books. The monthly collage can show title and author below the covers.',
        ru: 'QR-код на каждой картинке: галочка теперь есть во всех окнах «Поделиться», в том числе для коллажа, благодарности и списка пожеланий. Код находится справа вверху и больше не отнимает место у книг. В коллаже месяца под обложками можно показать название и автора.'
      },
      {
        t: 'Ausgaben auswerten: In der Statistik zeigt „Auswertung“ die Ausgaben je Monat, die Kosten pro gehörter Stunde und was ein Guthaben im Schnitt kostet.',
        en: 'Spending breakdown: in stats, “Breakdown” shows spending per month, the cost per hour listened and what a credit costs on average.',
        ru: 'Анализ расходов: в статистике «Подробнее» показывает расходы по месяцам, стоимость часа прослушивания и среднюю цену кредита.',
        go: {tab: 'stats', el: '.ausg'}
      }
    ]
  },
  {
    v: '2027.01.02.10',
    d: '2027-01-02',
    p: [
      {
        t: 'Listen neu geordnet: oben „Alle Bücher“, darunter die Merkliste, dann Wünsche, Bekommen und Danke. Unter „Danke“ siehst du je Person, wo noch ein Danke oder eine Rückmeldung fehlt („Wie war’s?“, bisher „Erzählen“).',
        en: 'Lists reordered: “All books” at the top, then the wishlist, then wishes, received and thanks. Under “Thanks” you see for each person where a thank-you or a reply is still missing (“How was it?”, formerly “Tell”).',
        ru: 'Списки в новом порядке: сверху «Все книги», ниже отложенное, затем пожелания, полученное и «Спасибо». В разделе «Спасибо» видно по каждому человеку, кого ещё поблагодарить и кому рассказать, как вам книга.',
        go: {tab: 'wish', el: '#wmode'}
      },
      {
        t: 'Überall dieselben Filter: Alle Listen und der Plan haben jetzt Suche, „Filter“ und Knöpfe zum Entfernen. Filter lassen sich kombinieren, neu sind „Von wem“ und „Geschenkt im Jahr“.',
        en: 'The same filters everywhere: all lists and the plan now have search, “Filter” and buttons to remove them. Filters can be combined; new are “From whom” and “Received in”.',
        ru: 'Одинаковые фильтры везде: во всех списках и в плане теперь есть поиск, «Фильтр» и кнопки для сброса. Фильтры можно сочетать, новые – «От кого» и «Год подарка».',
        go: {tab: 'plan', el: '#planfl'}
      }
    ]
  },
  {
    v: '2027.01.02.9',
    d: '2027-01-02',
    p: [
      {
        t: 'Weitere Ausgaben: Nachkauf-Guthaben, Audible-Direktkäufe und andere Käufe lassen sich jetzt eintragen. Gehört ein Kauf zu einem Buch mit Preis, zählt er nur einmal.',
        en: 'Other spending: you can now enter extra credits, direct Audible purchases and other purchases. If a purchase belongs to a book with a price, it counts only once.',
        ru: 'Другие расходы: теперь можно вносить дополнительные кредиты, покупки в Audible и другие покупки. Если покупка относится к книге с ценой, она учитывается один раз.'
      },
      {
        t: 'Ehrlichere Prognose: Die Statistik rechnet jetzt mit deinem Tempo der letzten 14 oder 30 Tage, auch über den Jahreswechsel. Bei zu wenig Daten nennt sie kein Datum.',
        en: 'A more honest forecast: stats now use your pace over the last 14 or 30 days, across the turn of the year too. With too little data, no date is given.',
        ru: 'Более честный прогноз: статистика учитывает ваш темп за последние 14 или 30 дней, в том числе через Новый год. Если данных мало, дата не называется.',
        go: {tab: 'stats', el: '.fc'}
      },
      {
        t: 'Spotify-Stunden frei wählbar: Unter Mehr → Abos gibt es jetzt „nicht gebucht“, 12 und 15 Stunden, beides auch mit Hörbücher+, oder eine eigene Zahl.',
        en: 'Spotify hours to choose freely: under More → Subscriptions there is now “not subscribed”, 12 and 15 hours, both also with Audiobooks+, or your own number.',
        ru: 'Часы Spotify можно выбрать свободно: в разделе «Ещё» → «Подписки» теперь есть «не подключено», 12 и 15 часов, оба варианта также с Audiobooks+, или своё число.'
      },
      {
        t: 'Ähnliche Bücher: Beim Anlegen und beim Import weist die App darauf hin, wenn es ein Buch schon gibt, auch in der deutschen oder englischen Ausgabe. Gehört es zu einer deiner Reihen, schlägt sie Reihe und Band vor.',
        en: 'Similar books: when adding or importing, the app points out if you already have a book, including its German or English edition. If it belongs to one of your series, it suggests series and volume.',
        ru: 'Похожие книги: при добавлении и импорте приложение подсказывает, если книга уже есть, в том числе в немецком или английском издании. Если она относится к вашей серии, предлагаются серия и том.'
      }
    ]
  },
  {
    v: '2027.01.02.8',
    d: '2027-01-02',
    p: [
      {
        t: 'Als Bild teilen: Monatsplan, Rückblicke und Statistik gibt es jetzt als Story oder Quadrat, auf Wunsch mit QR-Code zur App. Notizen und eigene Listen sind nur dabei, wenn du das Häkchen setzt.',
        en: 'Share as image: your month plan, reviews and stats are now available as a story or a square, with a QR code to the app if you like. Notes and your own lists are only included if you tick the box.',
        ru: 'Поделиться картинкой: план месяца, итоги и статистика теперь доступны в формате истории или квадрата, при желании с QR-кодом приложения. Заметки и свои списки попадают туда, только если поставить галочку.',
        go: {tab: 'stats', el: '[data-export]'}
      }
    ]
  },
  {
    v: '2027.01.02.7',
    d: '2027-01-02',
    p: [
      {
        t: 'Neues Video und neue Infoseite: Beides zeigt jetzt den aktuellen Stand mit Menü ☰, „Alle Bücher“ und „Stand aktualisieren“. Auf der Infoseite steht auch, wie du Bücher aus Goodreads oder StoryGraph übernimmst.',
        en: 'New video and info page: both now show the current app with the ☰ menu, “All books” and “Update progress”. The info page also explains how to bring books over from Goodreads or StoryGraph.',
        ru: 'Новое видео и страница о приложении: теперь они показывают актуальную версию с меню ☰, разделом «Все книги» и окном «Обновить прогресс». На странице также описано, как перенести книги из Goodreads или StoryGraph.'
      }
    ]
  },
  {
    v: '2027.01.02.6',
    d: '2027-01-02',
    p: [
      {
        t: 'Übersichtlicheres Buch-Fenster: Oben steht, was du fast immer brauchst. Der Rest liegt in vier Gruppen zum Aufklappen, die zugeklappt schon zeigen, was drinsteht. Die App merkt sich, welche du offen lässt.',
        en: 'A clearer book window: the things you almost always need are at the top. The rest sits in four groups you can open; even when closed they show what is inside. The app remembers which ones you leave open.',
        ru: 'Более понятное окно книги: вверху то, что нужно почти всегда. Остальное собрано в четырёх раскрывающихся группах, которые и в свёрнутом виде показывают содержимое. Приложение запоминает, какие из них открыты.',
        go: {tab: 'plan', el: '#list .row'}
      }
    ]
  },
  {
    v: '2027.01.02.5',
    d: '2027-01-02',
    p: [
      {
        t: 'Screenshots vom Player: Die App liest jetzt auch Kapitel und Minuten im Track und weist darauf hin, wenn etwas nicht zum Buch passt. Klappt es nicht, hilft auf Tipp die eigene KI.',
        en: 'Player screenshots: the app now also reads the chapter and minutes into the track and points out when something doesn’t fit the book. If that fails, your own AI can help when you tap it.',
        ru: 'Скриншоты плеера: приложение теперь считывает также главу и минуты в треке и подсказывает, если что-то не подходит к книге. Если не получилось, по нажатию поможет ваш ИИ.',
        go: {tab: 'plan', el: '#sd-stand'}
      },
      {
        t: 'Feedback geben: Unter Mehr → Hilfe gibt es jetzt ein kurzes Formular. Die App sendet dabei keine Buch- oder Listendaten mit.',
        en: 'Give feedback: under More → Help there is now a short form. The app sends no book or list data with it.',
        ru: 'Оставить отзыв: в разделе «Ещё» → «Помощь» появилась короткая форма. Приложение не передаёт при этом данных о книгах и списках.',
        go: {tab: 'set', el: '#fbl'}
      },
      {
        t: 'Mehr Überblick: Ohne Internet steht oben, was gerade pausiert. Bei der Sicherung siehst du, wie alt sie ist, und kannst die Erinnerung abschalten.',
        en: 'A clearer picture: without internet, a line at the top shows what is paused. Next to the backup you see how old it is, and you can switch the reminder off.',
        ru: 'Больше ясности: без интернета строка вверху показывает, что на паузе. У резервной копии видно, сколько ей дней, и напоминание можно отключить.',
        go: {tab: 'set', el: '#bkerin'}
      }
    ]
  },
  {
    v: '2027.01.02.4',
    d: '2027-01-02',
    p: [
      {
        t: 'Stand aktualisieren: ein Fenster für alle laufenden Bücher, auch zum Lesen. Das zuletzt benutzte Buch ist vorausgewählt, „+15 Min.“ geht mit einem Tipp.',
        en: 'Update progress: one window for all books in progress, reading included. The last book you used is preselected, “+15 min” takes one tap.',
        ru: 'Обновить прогресс: одно окно для всех текущих книг, в том числе для чтения. Последняя книга выбрана заранее, «+15 мин» добавляется одним нажатием.',
        go: {tab: 'plan', el: '#sd-stand'}
      },
      {
        t: 'Kapitel, Track und Merkhilfe: Halte fest, in welchem Kapitel du bist und was gerade passiert ist. Aus der Kapitelzahl schätzt die App die Restzeit – übernommen wird die Schätzung nur, wenn du es willst.',
        en: 'Chapter, track and memory aid: note which chapter you are in and what just happened. The app estimates the time left from the chapter count – the estimate is only used if you want it.',
        ru: 'Глава, трек и памятка: отметьте, в какой вы главе и что только что произошло. По числу глав приложение оценивает остаток – оценка используется, только если вы согласны.',
        go: {tab: 'plan', el: '#sd-stand'}
      },
      {
        t: 'Werte aus Screenshots siehst du zuerst als Vorschlag mit vorher und nachher. Und einmalig bittet dich die App um eine neue Sicherung, damit die neuen Angaben dabei sind.',
        en: 'Values from screenshots now appear first as a suggestion with before and after. And once, the app asks you for a new backup so the new details are included.',
        ru: 'Значения со скриншотов теперь сначала показываются как предложение: было и станет. И один раз приложение попросит создать новую резервную копию, чтобы в неё вошли новые данные.',
        go: {tab: 'plan', el: '#sd-stand'}
      }
    ]
  },
  {
    v: '2027.01.02.3',
    d: '2027-01-02',
    p: [
      {
        t: 'Das Menü ☰ unten rechts ersetzt ＋, „Stand“ und „Umplanen“ und ist jetzt in jedem Bereich da: „Stand aktualisieren“, „Buch hinzufügen“ und was zum Bereich passt.',
        en: 'The ☰ menu at the bottom right replaces ＋, “Progress” and “Replan” and is now in every section: “Update progress”, “Add a book” and whatever fits the section.',
        ru: 'Меню ☰ внизу справа заменяет ＋, «Прогресс» и «Перепланировать» и теперь есть в каждом разделе: «Обновить прогресс», «Добавить книгу» и то, что подходит разделу.',
        go: {tab: 'plan', el: '#sd-stand'}
      },
      {
        t: 'Ein Kopf für alle Bereiche: Der blaue Bereich oben ist jetzt schmal und zeigt das Wichtigste in einer Zeile, im Plan zum Beispiel „noch 12 Std. · 40 Min. pro Tag“. Mit ▾ klappst du mehr auf, dort blätterst du auch durch die Monate.',
        en: 'One header for all sections: the blue area at the top is now slim and shows the essentials in one line, in the plan for example “12 hrs left · 40 min per day”. ▾ opens more, including moving through the months.',
        ru: 'Единая шапка для всех разделов: синяя область вверху стала узкой и показывает главное одной строкой, в плане, например, «осталось 12 ч · 40 мин в день». ▾ раскрывает подробности, там же листаются месяцы.',
        go: {tab: 'plan', el: '#hero'}
      },
      {
        t: 'Buch hinzufügen mit Ziel: Vor dem Suchen oder Eintippen wählst du den Monat oder die Merkliste.',
        en: 'Add a book with a target: before searching or typing you choose the month or the wishlist.',
        ru: 'Добавление книги с выбором места: перед поиском или вводом вы выбираете месяц или отложенное.',
        go: {tab: 'wish', el: '#sd-buch'}
      }
    ]
  },
  {
    v: '2027.01.02.2',
    d: '2027-01-02',
    p: [
      {
        t: 'Alle Bücher: Im Tab Listen siehst du unter „📚 Alle Bücher“ alles auf einmal – mit Suche und Filter nach Status, Jahr, Format, Genre, Liste, Reihe, Autor und Eindruck. Die Merkliste nutzt dieselbe Filterleiste.',
        en: 'All books: in the Lists tab, “📚 All books” shows everything at once – with search and filters for status, year, format, genre, list, series, author and impression. The wishlist uses the same filter bar.',
        ru: 'Все книги: во вкладке «Списки» раздел «📚 Все книги» показывает всё сразу – с поиском и фильтрами по статусу, году, формату, жанру, списку, серии, автору и впечатлению. Отложенное использует ту же панель фильтров.',
        go: {tab: 'wish', wm: 'all'}
      },
      {
        t: 'Fehlende Angaben und Cover: Ein Tipp zeigt Bücher ohne Länge, Genre, Cover oder Bewertung. „Cover suchen“ holt Bilder aus freien Katalogen, ein Tipp übernimmt. Gibt es keins, zeichnet die App einen Platzhalter.',
        en: 'Missing details and covers: one tap shows books without length, genre, cover or rating. “Find cover” gets pictures from free catalogues, one tap applies them. If there is none, the app draws a placeholder.',
        ru: 'Недостающие данные и обложки: одно нажатие показывает книги без длительности, жанра, обложки или оценки. «Найти обложку» берёт изображения из свободных каталогов, одно нажатие – и обложка на месте. Если её нет, приложение рисует заглушку.',
        go: {tab: 'wish', wm: 'all'}
      },
      {
        t: 'Bücher auswählen: Für Tier-Listen legst du fest, welche Bücher noch einzuordnen sind, und in „Meine Listen“ füllst du eine Liste mit Häkchen.',
        en: 'Select books: for tier lists you decide which books are still to be placed, and in “My lists” you fill a list by ticking books.',
        ru: 'Выбор книг: для тир-листов вы решаете, какие книги ещё распределить, а в «Моих списках» наполняете список галочками.',
        go: {tab: 'wish', el: '#lsov'}
      }
    ]
  },
  {
    v: '2027.01.02.1',
    d: '2027-01-02',
    p: [
      {
        t: 'Bitte alle Geräte aktualisieren: Der Abgleich über Google Drive schützt jetzt eigene Eindrücke, Listen und Cover vor Geräten mit einer alten Version. Schreibt noch ein altes Gerät mit, sagt BuchZeit dir Bescheid.',
        en: 'Please update all your devices: syncing via Google Drive now protects your own impressions, lists and covers from devices with an old version. If an old device still writes along, BuchZeit tells you.',
        ru: 'Обновите, пожалуйста, все устройства: синхронизация через Google Drive теперь защищает ваши впечатления, списки и обложки от устройств со старой версией. Если старое устройство ещё что-то записывает, BuchZeit сообщит вам.',
        go: {tab: 'set', el: '#datd'}
      },
      {
        t: 'Meine Listen: Benennst du eine Liste um, folgen auch Bücher von anderen Geräten, die noch den alten Namen tragen, und der Filter deiner Tier-Listen wandert mit. Gelöschte Listen bleiben gelöscht, bis du sie neu anlegst oder ↶ tippst.',
        en: 'My lists: when you rename a list, books from other devices that still carry the old name follow too, and the filter of your tier lists moves along. Deleted lists stay deleted until you create them again or tap ↶.',
        ru: 'Мои списки: если переименовать список, за ним последуют и книги с других устройств со старым названием, а фильтр тир-листов обновится сам. Удалённые списки остаются удалёнными, пока вы не создадите их заново или не нажмёте ↶.',
        go: {tab: 'wish', el: '#lsov'}
      },
      {
        t: 'Behoben: Ein eingetipptes eigenes Eindruck-Wort geht beim Speichern nicht mehr verloren. Im Erscheinungskalender bricht das Datum nicht mehr um, aufgeklappte Listen nutzen die volle Breite.',
        en: 'Fixed: an impression word you typed in is no longer lost when saving. Dates in the release calendar no longer break across lines, and opened lists use the full width.',
        ru: 'Исправлено: введённое слово-впечатление больше не теряется при сохранении. Даты в календаре выходов не переносятся по буквам, а раскрытые списки занимают всю ширину.'
      }
    ]
  },
  {
    v: '2026.12.30.9',
    d: '2026-12-30',
    p: [
      {
        t: 'KI-Hilfe erst ab 18: Google erlaubt die Gemini API nur Erwachsenen. Bestätige das einmal unter Mehr → „KI-Hilfe“; war sie schon an, geht es danach mit deinem Schlüssel weiter. Alles andere funktioniert ohne KI.',
        en: 'AI help only from 18: Google allows the Gemini API for adults only. Confirm this once under More → “AI help”; if it was already on, it then continues with your key. Everything else works without AI.',
        ru: 'Помощь ИИ только с 18 лет: Google разрешает Gemini API только взрослым. Подтвердите это один раз в «Ещё» → «Помощь ИИ»; если она уже была включена, всё продолжит работать с вашим ключом. Остальное работает без ИИ.',
        go: {tab: 'set', el: '#kid'}
      },
      {
        t: 'Neues Video, Infoseite und Datenschutzhinweise auf dem aktuellen Stand – mit „Meine Listen“, Tier-Listen und Erscheinungskalender.',
        en: 'New video, and the info page and privacy notice are up to date – with “My lists”, tier lists and the release calendar.',
        ru: 'Новое видео, а информационная страница и политика конфиденциальности обновлены – с «Моими списками», тир-листами и календарём выходов.',
        go: {tab: 'set', el: '#setvid'}
      }
    ]
  },
  {
    v: '2026.12.30.8',
    d: '2026-12-30',
    p: [
      {
        t: 'Erscheinungskalender: Im Tab Reihen öffnet „📆 Alle anzeigen“ unter „Bald erscheint“ alle kommenden Termine aus Plan, Merkliste und gefolgten Reihen nach Monaten – mit dem Hinweis, wo das Buch im Plan steht. Bände ohne Termin stehen gesammelt am Ende.',
        en: 'Release calendar: in the Series tab, “📆 Show all” under “Coming soon” lists all upcoming dates from your plan, wish list and followed series by month – with where each book sits in your plan. Volumes without a date are grouped at the end.',
        ru: 'Календарь выходов: во вкладке «Серии» кнопка «📆 Показать все» под «Скоро» показывает все предстоящие даты из плана, списка желаний и отслеживаемых серий по месяцам – и где книга стоит в плане. Тома без даты собраны в конце.',
        go: {tab: 'series'}
      },
      {
        t: 'Meine Listen: Aus „Tags / Regale“ werden eigene Listen – anlegen, umbenennen, sortieren und löschen im Tab Listen unter „🏷 Meine Listen“, ein Buch kann in mehreren Listen liegen. Deine bisherigen Tags sind gleich als Listen da.',
        en: 'My lists: “Tags / shelves” become your own lists – create, rename, sort and delete them in the Lists tab under “🏷 My lists”; a book can be on several lists. Your existing tags are already there as lists.',
        ru: 'Мои списки: «Теги / полки» стали своими списками – создавайте, переименовывайте, сортируйте и удаляйте их во вкладке «Списки» в разделе «🏷 Мои списки»; книга может быть в нескольких списках. Ваши прежние теги уже стали списками.',
        go: {tab: 'wish'}
      },
      {
        t: 'Eindrücke mit eigenen Wörtern: Neben „spannend“ oder „düster“ kannst du im Buch eigene Wörter wie „schnell“ oder „episch“ vergeben. In der Merkliste filterst du nach Eindruck, Format und Länge – auch kombiniert.',
        en: 'Impressions in your own words: besides “gripping” or “dark” you can add your own words such as “fast-paced” or “epic” to a book. On the wish list you can filter by impression, format and length – also combined.',
        ru: 'Впечатления своими словами: кроме «захватывающе» или «мрачно» можно добавить к книге свои слова, например «динамично» или «эпично». В списке желаний можно фильтровать по впечатлению, формату и длине – и вместе.'
      }
    ]
  },
  {
    v: '2026.12.30.7',
    d: '2026-12-30',
    p: [
      {
        t: '„🌐 Im Web nachsehen (KI)“ steht jetzt direkt unter dem Suchfeld. Ist das Feld noch leer, erscheint der Hinweis gleich am Knopf und der Cursor springt ins Suchfeld.',
        en: '“🌐 Look it up online (AI)” now sits right below the search field. If the field is still empty, the hint appears next to the button and the cursor jumps into the search field.',
        ru: 'Кнопка «🌐 Найти в интернете (ИИ)» теперь стоит прямо под полем поиска. Если поле ещё пустое, подсказка появляется рядом с кнопкой, а курсор переходит в поле поиска.'
      }
    ]
  },
  {
    v: '2026.12.30.6',
    d: '2026-12-30',
    p: [
      {
        t: 'Die KI-Hilfe hat jetzt einen eigenen Bereich in den Einstellungen – direkt nach „Daten & Sicherung“, mit Stand auf einen Blick (aus, aktiv · gespeichert …). Du findest sie auch über die Suche, z. B. mit „Gemini“.',
        en: 'AI help now has its own section in Settings – right after “Data & backup”, with its status at a glance (off, on · saved …). You can also find it with the search, e.g. “Gemini”.',
        ru: 'У помощи ИИ теперь свой раздел в настройках – сразу после «Данные и резервная копия», со статусом с первого взгляда (выкл., вкл. · сохранён …). Его можно найти и через поиск, например по слову «Gemini».',
        go: {tab: 'set'}
      },
      {
        t: '„Entwurf aus Bild“ geht jetzt auch direkt mit der Kamera: Im Fenster „Buch suchen“ stehen „📷 Kamera“ und „🖼️ Bild/Screenshot“ nebeneinander.',
        en: '“Draft from picture” now also works straight from the camera: the “Find a book” window shows “📷 Camera” and “🖼️ Picture/screenshot” side by side.',
        ru: '«Черновик по фото» теперь работает и прямо с камеры: в окне «Найти книгу» рядом стоят «📷 Камера» и «🖼️ Фото/скриншот».'
      }
    ]
  },
  {
    v: '2026.12.30.5',
    d: '2026-12-30',
    p: [
      {
        t: 'KI-Web-Suche (freiwillig, mit deinem eigenen Gemini-Schlüssel): Im Fenster „Buch suchen“ schaut „🌐 Im Web nachsehen (KI)“ per Google-Suche nach Stand, Terminen und Formaten (Print, E-Book, Hörbuch) eines Buchs oder einer Reihe – mit Quellen zum Nachprüfen. Nur auf deinen Tipp, gespeichert wird nichts.',
        en: 'AI web search (optional, with your own Gemini key): in the “Find a book” window, “🌐 Look it up online (AI)” uses Google Search to check the status, dates and formats (print, e-book, audiobook) of a book or series – with sources to check. Only when you tap; nothing is saved.',
        ru: 'Поиск ИИ в интернете (по желанию, со своим ключом Gemini): в окне «Найти книгу» кнопка «🌐 Найти в интернете (ИИ)» через поиск Google проверяет статус, даты и форматы (печать, электронная книга, аудиокнига) книги или серии – с источниками для проверки. Только по нажатию, ничего не сохраняется.',
        go: {tab: 'set'}
      },
      {
        t: 'KI-Hilfe: Auch die neueren Gemini-Schlüssel, die mit „AQ.“ beginnen, werden jetzt angenommen.',
        en: 'AI help: the newer Gemini keys starting with “AQ.” are now accepted too.',
        ru: 'Помощь ИИ: теперь принимаются и новые ключи Gemini, начинающиеся с «AQ.».'
      }
    ]
  },
  {
    v: '2026.12.30.4',
    d: '2026-12-30',
    p: [
      {
        t: 'Neu und freiwillig: KI-Hilfe mit deinem eigenen Gemini-Schlüssel. Im Fenster „Buch suchen“ füllt „🤖 Entwurf aus Bild“ das Buchformular aus einem Foto von Cover, Buchrücken oder Klappentext vor – du prüfst und speicherst selbst. Einschalten unter Mehr → Bücher holen → „KI-Hilfe“. Ohne Schlüssel bleibt alles wie bisher.',
        en: 'New and optional: AI help with your own Gemini key. In the “Find a book” window, “🤖 Draft from picture” fills in the book form from a photo of the cover, spine or blurb – you check and save it yourself. Turn it on under More → Add books → “AI help”. Without a key everything stays as before.',
        ru: 'Новое и по желанию: помощь ИИ с вашим собственным ключом Gemini. В окне «Найти книгу» кнопка «🤖 Черновик по фото» заполняет форму книги по фото обложки, корешка или аннотации – вы проверяете и сохраняете сами. Включить: Ещё → Добавить книги → «Помощь ИИ». Без ключа всё остаётся как раньше.',
        go: {tab: 'set'}
      }
    ]
  },
  {
    v: '2026.12.30.3',
    d: '2026-12-30',
    p: [
      {
        t: 'Nächsten Band finden: In jeder Reihe sucht „🔎 Band … im Katalog suchen“ den nächsten Band bei Google Books, Open Library und der Deutschen Nationalbibliothek – nur auf deinen Tipp. Passendes kommt auf die Merkliste oder eine Wunschliste; erscheint der Band erst noch, steht er gleich unter „Bald erscheint“.',
        en: 'Find the next book: in every series, “🔎 Find book … in catalogues” looks for the next book in Google Books, Open Library and the German National Library – only when you tap. Put a match on your wishlist or a gift list; if it isn’t out yet, it shows up under “Coming soon” right away.',
        ru: 'Найти следующий том: в каждой серии кнопка «🔎 Найти том … в каталогах» ищет следующий том в Google Books, Open Library и Немецкой национальной библиотеке – только по нажатию. Подходящий том добавляется в «Отложенное» или список подарков; если он ещё не вышел, он сразу появится в «Скоро».',
        go: {tab: 'series'}
      }
    ]
  },
  {
    v: '2026.12.30.2',
    d: '2026-12-30',
    p: [
      {
        t: 'Buchsuche per ISBN findet mehr: Kennen Open Library und Google Books ein Buch nicht, fragt BuchZeit zusätzlich die Deutsche Nationalbibliothek. Hängt ein Dienst, bricht die Suche nach wenigen Sekunden ab, statt zu warten.',
        en: 'ISBN search finds more: if Open Library and Google Books don’t know a book, BuchZeit also asks the German National Library. If a service hangs, the search stops after a few seconds instead of waiting.',
        ru: 'Поиск по ISBN находит больше: если Open Library и Google Books не знают книгу, BuchZeit дополнительно спрашивает Немецкую национальную библиотеку. Если сервис зависает, поиск прекращается через несколько секунд, а не ждёт.'
      },
      {
        t: 'Kein Cover gefunden? Bei Büchern zum Lesen – gedruckt, E-Book oder Kindle – kannst du direkt ein Foto aufnehmen oder einen Screenshot bzw. ein Bild wählen. Oder du speicherst ohne Cover.',
        en: 'No cover found? For books to read – print, e-book or Kindle – you can take a photo right away or choose a screenshot or picture. Or save without a cover.',
        ru: 'Обложка не найдена? Для книг для чтения – печатных, электронных или Kindle – можно сразу сделать фото или выбрать скриншот либо изображение. Или сохранить без обложки.'
      }
    ]
  },
  {
    v: '2026.12.30.1',
    d: '2026-12-30',
    intern: true,
    p: [
      {
        t: 'Technik: Screenshots werden vor der Texterkennung aufbereitet (Größe, Graustufen, Kontrast; bei Problemen das Original); Codes aus League of Comic Geeks haben eine eigene Heft-Regel (UPC, UPC mit Heft-Zusatz, ISBN); die Bilder zum Teilen kommen über einen Presenter und kennzeichnen geschätzte Werte mit „ca.“.',
        en: 'Technical: screenshots are prepared before text recognition (size, greyscale, contrast; the original if anything fails); codes from League of Comic Geeks have their own issue rule (UPC, UPC with issue add-on, ISBN); share images come from a presenter and mark estimated values with “approx.”.',
        ru: 'Техника: скриншоты подготавливаются перед распознаванием текста (размер, оттенки серого, контраст; при ошибке — оригинал); коды из League of Comic Geeks проверяются по своему правилу (UPC, UPC с добавкой выпуска, ISBN); картинки для отправки строятся через презентер и помечают оценочные значения «ок.».'
      }
    ]
  },
  {
    v: '2026.12.29.47',
    d: '2026-12-29',
    p: [
      {
        t: '„Beides“ zeigt jetzt ehrlich, was geschätzt ist: Solange der Lese-Timer dein Lesetempo noch nicht gemessen hat, steht im Verlauf „Lesen (geschätzt)“ und vor geschätzten Werten „ca.“.',
        en: '“Both” now shows honestly what is estimated: until the reading timer has measured your reading pace, the history says “Reading (estimated)” and estimated values start with “approx.”.',
        ru: '«Оба» теперь честно показывает, что оценено: пока таймер чтения не измерил ваш темп, в истории написано «Чтение (оценка)», а оценочные значения начинаются с «ок.».',
        go: {tab: 'stats'}
      },
      {
        t: 'Strengere ISBN-Prüfung beim Import aus Goodreads und StoryGraph: Es kommen nur noch ISBNs mit gültiger Prüfziffer an; fehlerhafte werden weggelassen, das Buch selbst wird trotzdem übernommen.',
        en: 'Stricter ISBN check when importing from Goodreads and StoryGraph: only ISBNs with a valid check digit are taken; faulty ones are left out, the book itself is still imported.',
        ru: 'Более строгая проверка ISBN при импорте из Goodreads и StoryGraph: принимаются только ISBN с правильной контрольной цифрой; ошибочные пропускаются, сама книга всё равно добавляется.'
      },
      {
        t: 'Technik aufgeräumt (sechs Schritte): Werte für ISBN, Fortschritt, Monat und Geld prüfen sich selbst; eigenes Ansichts-Profil; typisierte Ereignisse; austauschbare Bausteine für Erkennung, Umplanen und Import-Vorschau; Reihe und Ausgabe als eigene Teile; Speicher mit Schnappschuss und Migrationen.',
        en: 'Tidier code (six steps): self-checking values for ISBN, progress, month and money; a separate view profile; typed events; interchangeable parts for recognition, rescheduling and import preview; series and edition as parts of their own; storage with snapshot and migrations.',
        ru: 'Техника приведена в порядок (шесть шагов): самопроверяющиеся значения для ISBN, прогресса, месяца и денег; отдельный профиль вида; типизированные события; сменные блоки для распознавания, перепланирования и предпросмотра импорта; серия и издание как отдельные части; хранилище со снимком и миграциями.'
      }
    ]
  },
  {
    v: '2026.12.29.46',
    d: '2026-12-29',
    p: [
      {
        t: '＋ Hinzufügen aufgeräumt: zuerst „Buch suchen oder ISBN scannen“ und „Buch eintippen“, dann „Aus Audible übernehmen“; darunter unter „Fortschritt“ der Hörstand per Screenshot. Der 📷-Knopf neben der Suche ist weg – Screenshots gehen jetzt über ＋. Spotify-Screenshots erkennt die App bisher nur experimentell.',
        en: '＋ Add is tidier: first “Search for a book or scan ISBN” and “Type in a book”, then “Import from Audible”; below, under “Progress”, progress from a screenshot. The 📷 button next to the search is gone – screenshots now go through ＋. Spotify screenshots are only recognised experimentally so far.',
        ru: '＋ «Добавить» стало аккуратнее: сначала «Найти книгу или сканировать ISBN» и «Ввести книгу вручную», затем «Перенести из Audible»; ниже, в разделе «Прогресс», – прогресс со скриншота. Кнопки 📷 рядом с поиском больше нет – скриншоты теперь через ＋. Скриншоты Spotify пока распознаются только экспериментально.',
        go: {tab: 'plan', el: '#sd-buch'}
      },
      {
        t: 'Statistik aufgeräumt: oben nur noch eine schmale Zeile statt des Plan-Kopfs, Auswahl-Knöpfe brechen sauber um statt abgeschnitten zu werden, die Legende steht direkt am Diagramm und die Monatsachse überlappt nicht mehr.',
        en: 'Tidier statistics: just a slim bar at the top instead of the plan header, choice buttons wrap cleanly instead of being cut off, the legend sits right by the chart and the month axis no longer overlaps.',
        ru: 'Итоги стали аккуратнее: вверху только узкая строка вместо шапки плана, кнопки выбора переносятся, а не обрезаются, легенда стоит прямо у диаграммы, подписи месяцев больше не наезжают друг на друга.',
        go: {tab: 'stats'}
      }
    ]
  },
  {
    v: '2026.12.29.45',
    d: '2026-12-29',
    intern: true,
    p: [
      {
        t: 'Technik aufgeräumt: Plan, Statistik und Mehr sind eigene Ansichten mit eigenem, klar festgelegtem Zustand (Filter, Zeitraum, Unterpunkt). Für dich ändert sich nichts.',
        en: 'Tidier code: Plan, Statistics and More are separate views, each with its own clearly defined state (filters, period, section). Nothing changes for you.',
        ru: 'Техника приведена в порядок: План, Статистика и Ещё — отдельные представления со своим чётко заданным состоянием (фильтры, период, раздел). Для вас ничего не меняется.'
      }
    ]
  },
  {
    v: '2026.12.29.44',
    d: '2026-12-29',
    intern: true,
    p: [
      {
        t: 'Technik aufgeräumt: Hinweise und Touren haben eine eigene Klasse, die Bereiche der App melden sich gegenseitig über Ereignisse, die Gestaltung der Tier-Listen und Touren hat eigene Namen. Für dich ändert sich nichts.',
        en: 'Tidier code: hints and tours have their own class, the parts of the app inform each other through events, and the styles of tier lists and tours have their own names. Nothing changes for you.',
        ru: 'Техника приведена в порядок: подсказки и туры получили собственный класс, части приложения сообщают друг другу о событиях, у оформления тир-листов и туров свои имена. Для вас ничего не меняется.'
      }
    ]
  },
  {
    v: '2026.12.29.43',
    d: '2026-12-29',
    p: [
      {
        t: 'Touren noch einmal von vorn: Gleich startet die große Tour – am Ende zeigt sie, wo du Touren an- und ausschaltest und wiederholst. Danach stellt sich jeder Bereich beim ersten Öffnen kurz vor.',
        en: 'Tours from the start once more: the big tour starts in a moment – at the end it shows where to switch tours on or off and repeat them. After that, each area introduces itself the first time you open it.',
        ru: 'Туры ещё раз с начала: сейчас запустится большой тур – в конце он покажет, где включать, выключать и повторять туры. Затем каждый раздел коротко представится при первом открытии.'
      },
      {
        t: 'In den Fenstern ＋, Buch, Stand, Umplanen und Import steht die ersten Male „💡 Zeig mir, wie es geht“ – antippen für eine kurze Tour im Fenster.',
        en: 'The first few times, the ＋, book, progress, reschedule and import windows show “💡 Show me how it works” – tap it for a short tour inside the window.',
        ru: 'В окнах ＋, «Книга», «Прогресс», «Перепланировать» и «Импорт» первые разы есть «💡 Покажите, как это работает» – нажмите для короткого тура прямо в окне.'
      }
    ]
  },
  {
    v: '2026.12.29.42',
    d: '2026-12-29',
    p: [
      {
        t: 'Kurze Touren: Öffnest du einen Bereich zum ersten Mal – oder kommt eine neue Funktion dazu –, zeigt dir eine Mini-Tour in ein bis drei Schritten, wie er geht. Gleich startet außerdem die große Tour noch einmal, jetzt mit den Tier-Listen.',
        en: 'Quick tours: when you open an area for the first time – or a new feature arrives – a mini tour of one to three steps shows how it works. The big tour also runs once more in a moment, now with the tier lists.',
        ru: 'Короткие туры: когда вы впервые открываете раздел – или появляется новая функция, – мини-тур из одного–трёх шагов покажет, как им пользоваться. А ещё сейчас снова запустится большой тур, теперь с тир-листами.'
      },
      {
        t: 'Unter Mehr → Hilfe → Touren: große Tour starten, kurze Touren an- oder ausschalten und alle Touren zurücksetzen.',
        en: 'Under More → Help → Tours: start the big tour, switch quick tours on or off and reset all tours.',
        ru: 'В Ещё → Помощь → Туры: начать большой тур, включить или выключить короткие туры и сбросить все туры.',
        go: {tab: 'set', open: 'Hilfe'}
      }
    ]
  },
  {
    v: '2026.12.29.41',
    d: '2026-12-29',
    p: [
      {
        t: 'Neu: Tier-Listen unter Statistik → 🏅 Tiers. Ordne fertige Bücher, Sprecher, Autoren oder Reihen nach eigenen Kriterien ein – „Gesamt“ startet aus deinen Sternen, Reihen S–D lassen sich umbenennen, und jede Liste lässt sich als Bild teilen. Nach dem Abhaken kannst du ein Buch gleich einordnen.',
        en: 'New: tier lists under Stats → 🏅 Tiers. Rank finished books, narrators, authors or series by your own criteria – “Overall” starts from your stars, the S–D rows can be renamed, and every list can be shared as an image. After ticking off a book you can rank it right away.',
        ru: 'Новое: тир-листы в Итоги → 🏅 Тиры. Распределяйте завершённые книги, чтецов, авторов или серии по своим критериям – «Итог» начинается по вашим звёздам, ряды S–D можно переименовать, а каждым списком можно поделиться картинкой. После отметки книги её можно сразу распределить.',
        go: {tab: 'stats', ssub: 'tier'}
      },
      {
        t: 'Mit Beispieldaten startet jetzt auch die Tour – und zwei Beispiel-Tier-Listen sind schon dabei.',
        en: 'With sample data the tour now starts too – and two sample tier lists are already included.',
        ru: 'С примером данных теперь тоже запускается тур – и уже есть два примера тир-листов.'
      }
    ]
  },
  {
    v: '2026.12.29.40',
    d: '2026-12-29',
    intern: true,
    p: [
      {
        t: 'Infoseite „Über BuchZeit“ übersichtlicher: Kacheln und Funktionen zum Aufklappen, häufige Fragen, Installieren nach Gerät; neuer Link „Mit Beispieldaten ansehen“.',
        en: 'Clearer “About BuchZeit” page: tiles and features that expand, frequently asked questions, install by device; new link “Look around with sample data”.',
        ru: 'Страница «О BuchZeit» стала нагляднее: раскрывающиеся плитки и функции, частые вопросы, установка по устройствам; новая ссылка «Посмотреть на примере».'
      }
    ]
  },
  {
    v: '2026.12.29.39',
    d: '2026-12-29',
    p: [
      {
        t: 'Neu: eine kurze Tour durch die App. Sie startet gleich einmal von selbst und zeigt nur, was in deiner Ansicht eingeschaltet ist. „Überspringen“ geht jederzeit, wiederholen unter Mehr → Hilfe → „Tour starten“.',
        en: 'New: a short tour of the app. It starts once by itself in a moment and only shows what is switched on in your view. “Skip” works at any time; take it again under More → Help → “Start tour”.',
        ru: 'Новое: короткий тур по приложению. Он сейчас один раз запустится сам и покажет только то, что включено в вашем виде. «Пропустить» можно в любой момент, повторить – Ещё → Помощь → «Начать тур».'
      }
    ]
  },
  {
    v: '2026.12.29.38',
    d: '2026-12-29',
    p: [
      {
        t: 'Einstellungen übersichtlicher: sechs Bereiche – Für dich, Bücher holen, Daten & Sicherung, Abos, Erinnerungen & Extras und Hilfe. Jeder zeigt eingeklappt den aktuellen Stand, die Sprache steht ganz oben, und die Suche findet auch Wörter wie „Backup“.',
        en: 'Clearer settings: six areas – For you, Add books, Data & backup, Subscriptions, Reminders & extras and Help. Each shows its current state when collapsed, the language is at the very top, and the search also finds words like “backup”.',
        ru: 'Настройки стали нагляднее: шесть разделов – Для вас, Добавить книги, Данные и резервная копия, Подписки, Напоминания и дополнительно, Помощь. В свёрнутом виде каждый показывает текущее состояние, язык – в самом верху, а поиск находит и слова вроде «бэкап».',
        go: {tab: 'set'}
      },
      {
        t: 'Der Reiter heißt jetzt 📋 Listen – darin 🔖 Merkliste, 🎁 Wünsche, 💝 Bekommen und 💬 Erzählen. Ausgewählte Knöpfe sind hellblau mit ✓ statt schwarz.',
        en: 'The tab is now called 📋 Lists – with 🔖 Wishlist, 🎁 Wishes, 💝 Received and 💬 Tell. Selected buttons are light blue with ✓ instead of black.',
        ru: 'Вкладка теперь называется 📋 Списки – в ней 🔖 Отложенное, 🎁 Пожелания, 💝 Получено и 💬 Рассказать. Выбранные кнопки – светло-синие с ✓ вместо чёрных.',
        go: {tab: 'wish'}
      },
      {
        t: 'Leichterer Einstieg: eine Willkommensseite, eine kürzere Einrichtung mit dem ersten Buch (beim Lesen in Seiten), „Erste Schritte“ in jeder Ansicht zum Ausblenden, kurze Hinweise beim ersten Besuch eines Reiters und eine erklärende leere Statistik.',
        en: 'An easier start: a welcome page, a shorter setup with your first book (in pages when reading), “First steps” in every view that you can hide, short hints on your first visit to a tab and an empty stats page that explains itself.',
        ru: 'Проще начать: страница приветствия, более короткая настройка с первой книгой (для чтения – в страницах), «Первые шаги» в любом виде, которые можно скрыть, короткие подсказки при первом посещении вкладки и пустые итоги с пояснением.'
      },
      {
        t: 'Im Einfach-Modus erscheint der Monatsrückblick nicht mehr von selbst – er gehört zu den Erfolgen.',
        en: 'In simple mode the monthly recap no longer pops up by itself – it belongs to the rewards.',
        ru: 'В простом режиме итоги месяца больше не появляются сами – они относятся к успехам.'
      }
    ]
  },
  {
    v: '2026.12.29.37',
    d: '2026-12-29',
    p: [
      {
        t: 'Behoben: Wurde ein fertiges Buch zurückgesetzt und wieder abgehakt, verschwand seine Hörzeit von dem Tag, an dem du gehört hast, und tauchte am Tag des erneuten Abhakens wieder auf. Jetzt bleibt der Hörkalender unverändert und das Buch behält sein ursprüngliches Fertig-Datum. Tipp: Fehlt dir ein Tag, kannst du ihn im Hörkalender mit „Korrigieren“ nachtragen.',
        en: 'Fixed: when a finished book was reset and ticked off again, its listening time vanished from the day you listened and reappeared on the day you ticked it again. Now the listening calendar stays unchanged and the book keeps its original finish date. Tip: if a day is missing, add it with “Correct” in the listening calendar.',
        ru: 'Исправлено: если завершённую книгу сбрасывали и снова отмечали, время прослушивания исчезало из дня, когда вы слушали, и появлялось в день повторной отметки. Теперь календарь прослушивания не меняется, а книга сохраняет исходную дату завершения. Совет: если день пропал, добавьте его в календаре через «Исправить».',
        go: {tab: 'stats'}
      },
      {
        t: 'Tage-Aufgaben zeigen jetzt, ab wann gezählt wird („seit 14.12.“), und unter „Welche Tage?“ jeden Tag – auch die, an denen nichts eingetragen ist.',
        en: 'Day tasks now show from when they count (“since 14 Dec”) and list every day under “Which days?” – including days with nothing recorded.',
        ru: 'Задания на дни теперь показывают, с какого дня идёт счёт («с 14.12»), а в «Какие дни?» – каждый день, в том числе пустые.',
        go: {tab: 'ach'}
      },
      {
        t: 'Hörzeit an den richtigen Tag: Beim Korrigieren eines Tages kann das Mehr vom nächsten Hörtag genommen werden. Und lagen seit dem letzten Stand Tage ohne Hörzeit dazwischen, bietet die App an, die neue Hörzeit auf diese Tage zu verteilen.',
        en: 'Listening time on the right day: when correcting a day, the extra can be taken from the next listening day. And if there were days without listening time since the last progress, the app offers to spread the new time over them.',
        ru: 'Время прослушивания – в нужный день: при исправлении дня разницу можно взять из следующего дня. А если с прошлого прогресса были дни без времени, приложение предложит распределить новое время на них.'
      },
      {
        t: 'Statistik: Mit Büchern zum Hören und Lesen startet sie auf „Beides“ mit dem Buchkalender – deine Wahl am Schalter wird gemerkt.',
        en: 'Stats: with audiobooks and books it starts on “Both” with the book calendar – your choice at the switch is remembered.',
        ru: 'Итоги: если есть аудио- и обычные книги, открываются «Оба» с книжным календарём – ваш выбор запоминается.',
        go: {tab: 'stats'}
      },
      {
        t: 'Die Reiter unten zeigen jetzt alle ein Symbol und ein Wort: Plan, Merken, Statistik, Reihen, Erfolge und Mehr (statt nur ⚙️).',
        en: 'The tabs at the bottom now all show an icon and a word: Plan, Saved, Stats, Series, Rewards and More (instead of just ⚙️).',
        ru: 'Вкладки внизу теперь показывают значок и слово: План, Списки, Итоги, Серии, Успехи и Ещё (вместо одного ⚙️).'
      }
    ]
  },
  {
    v: '2026.12.29.36',
    d: '2026-12-29',
    p: [
      {
        t: '🧩 Neuer Modus „Benutzerdefiniert“: Plan, Merkliste und Statistik sind immer da – dazu schaltest du nur die Gruppen ein, die du brauchst, z. B. Reihen, Erfolge, Geschenke oder Abos.',
        en: '🧩 New “Custom” mode: plan, wishlist and stats are always there – and you switch on only the groups you need, e.g. series, achievements, gifts or subscriptions.',
        ru: '🧩 Новый режим «Свой выбор»: план, отложенное и итоги есть всегда – а вы включаете только нужные группы, например серии, успехи, подарки или подписки.',
        go: {tab: 'set', el: '#uibox'}
      },
      {
        t: 'Behoben: Wer beim neuen Buch sehr schnell in ein anderes Feld tippte, schrieb manchmal noch in den Titel.',
        en: 'Fixed: when adding a book and tapping another field very quickly, the text sometimes still went into the title.',
        ru: 'Исправлено: при добавлении книги и очень быстром переходе в другое поле текст иногда попадал в название.'
      }
    ]
  },
  {
    v: '2026.12.29.35',
    d: '2026-12-29',
    p: [
      {
        t: '📊 Statistik „Beides“: Hörzeit + Lesezeit = deine gesamte BuchZeit. Seiten rechnet die App über dein Lesetempo in Lesezeit um (Lese-Timer, sonst ca. 30 Seiten pro Stunde).',
        en: '📊 Stats “Both”: listening + reading = your total BookTime. The app turns pages into reading time using your pace (reading timer, otherwise about 30 pages per hour).',
        ru: '📊 Итоги «Оба»: прослушивание + чтение = ваше общее время с книгой. Страницы переводятся во время чтения по вашему темпу (таймер чтения, иначе ок. 30 страниц в час).',
        go: {tab: 'stats'}
      },
      {
        t: '📅 Buchkalender: Ein Tag zählt, wenn du gehört oder gelesen hast – beim Antippen siehst du beides getrennt. Dazu gestapelte Monats-Säulen und Wochentage über beides.',
        en: '📅 Book calendar: a day counts when you listened or read – tap it to see both separately. Plus stacked monthly columns and weekdays across both.',
        ru: '📅 Книжный календарь: день засчитывается, если вы слушали или читали – по нажатию видно и то, и другое. Плюс столбцы по месяцам и дни недели для обоих.'
      },
      {
        t: 'Highlights zeigen jetzt 🎧 oder 📖 an jedem Buch. Behoben: Fertige Bücher zum Lesen landeten früher teils als Minuten im Hörkalender.',
        en: 'Highlights now show 🎧 or 📖 on every book. Fixed: finished books to read sometimes ended up as minutes in the listening calendar.',
        ru: 'В «Лучшем» у каждой книги теперь 🎧 или 📖. Исправлено: завершённые книги для чтения иногда попадали минутами в календарь прослушивания.'
      }
    ]
  },
  {
    v: '2026.12.29.34',
    d: '2026-12-29',
    p: [
      {
        t: '🏷 Eigene Tags und Regale: im Buch unter „Mehr“ vergeben und im Plan danach filtern.',
        en: '🏷 Your own tags and shelves: add them in the book under “More” and filter the plan by them.',
        ru: '🏷 Свои теги и полки: добавляйте их в книге в разделе «Ещё» и фильтруйте по ним план.'
      },
      {
        t: '❝ Lieblingszitate: abtippen oder eine Buchseite fotografieren – und als Zitat-Karte teilen. Zitate tauchen auch bei „Weißt du noch?“ auf.',
        en: '❝ Favourite quotes: type them or photograph a page – and share them as a quote card. Quotes also show up in “Remember?”.',
        ru: '❝ Любимые цитаты: введите или сфотографируйте страницу – и поделитесь карточкой с цитатой. Цитаты появляются и в «Помните?».'
      },
      {
        t: '📖 Ausgabe: ISBN (mit Prüfung und 📷), bei E-Books Plattform und Bezug wie Kindle Unlimited, bei gedruckten Büchern Einband und Besonderheiten wie Farbschnitt oder Sammleredition. Bisher „Kindle“ wird automatisch zu E-Book auf Kindle.',
        en: '📖 Edition: ISBN (checked, with 📷), for e-books platform and source like Kindle Unlimited, for print the binding and extras like sprayed edges or collector’s editions. Former “Kindle” automatically becomes an e-book on Kindle.',
        ru: '📖 Издание: ISBN (с проверкой и 📷), для e-book – платформа и источник, например Kindle Unlimited, для печатных – переплёт и особенности вроде цветного обреза или коллекционного издания. Прежний «Kindle» автоматически становится e-book на Kindle.'
      },
      {
        t: '🖼️ Monats-Collage: Die Cover deiner fertigen Bücher eines Monats als Bild – in der Statistik beim Monat.',
        en: '🖼️ Monthly collage: the covers of your finished books of a month as one image – in stats for a month.',
        ru: '🖼️ Коллаж месяца: обложки завершённых за месяц книг одной картинкой – в итогах за месяц.',
        go: {tab: 'stats'}
      },
      {
        t: '📚 Stapel-Quest: Nimm dir vor, 3, 5 oder 10 eigene, noch nicht begonnene Bücher bis Quartalsende zu schaffen – unter Erfolge.',
        en: '📚 Stack quest: aim to finish 3, 5 or 10 books you own but haven’t started by the end of the quarter – under Achievements.',
        ru: '📚 Квест «стопка»: осильте 3, 5 или 10 своих неначатых книг до конца квартала – в «Успехах».',
        go: {tab: 'ach'}
      },
      {
        t: '🎲 Das Zufallsbuch hält die Reihenfolge von Reihen ein – auch wenn ein Band schon in der anderen Ausgabe gehört oder gelesen ist.',
        en: '🎲 The random book keeps series in order – also when a volume was already listened to or read in the other edition.',
        ru: '🎲 Случайная книга соблюдает порядок серий – даже если том уже прослушан или прочитан в другом издании.'
      },
      {
        t: '„Einfach“ ist jetzt wirklich einfach: nur Plan, Merkliste und Statistik – ohne Reihen, Geschenke, Abo-Hinweise und Profi-Optionen. Alles andere bleibt unter „Alle Funktionen“ erhalten.',
        en: '“Simple” is now really simple: only plan, wishlist and stats – without series, gifts, subscription hints and pro options. Everything else stays under “All features”.',
        ru: '«Простой» режим теперь действительно простой: только план, отложенное и итоги – без серий, подарков, подсказок по подпискам и профи-настроек. Всё остальное – во «Всех функциях».'
      }
    ]
  },
  {
    v: '2026.12.29.33',
    d: '2026-12-29',
    p: [
      {
        t: '🎲 Zufallsbuch: Du weißt nicht, was als Nächstes dran ist? In der Merkliste würfelt die App ein offenes Buch aus – auf Wunsch nur zum Hören oder nur zum Lesen.',
        en: '🎲 Random book: not sure what to pick next? In the list the app rolls an open book for you – optionally only audiobooks or only books.',
        ru: '🎲 Случайная книга: не знаете, что выбрать? В списке «Отложенное» приложение выберет неначатую книгу – по желанию только аудио или только для чтения.',
        go: {tab: 'wish', wm: 'list', el: '#zfknopf'}
      },
      {
        t: '🎯 Challenge: Setz dir unter Erfolge ein Jahresziel in Büchern und sieh, ob du vor oder hinter dem Plan bist.',
        en: '🎯 Challenge: set a yearly goal in books under Achievements and see whether you are ahead of or behind plan.',
        ru: '🎯 Челлендж: поставьте в «Успехах» цель на год в книгах и смотрите, опережаете ли вы план.',
        go: {tab: 'ach', el: '#vach .jz'}
      },
      {
        t: '⭐ Halbe Sterne, Eindrücke zum Antippen (spannend, berührend …) und eine Leitfrage für deine Gedanken zum Buch.',
        en: '⭐ Half stars, impressions to tap (gripping, moving …) and a guiding question for your thoughts on the book.',
        ru: '⭐ Половинки звёзд, впечатления одним нажатием (захватывающе, трогательно …) и наводящий вопрос для ваших мыслей о книге.'
      },
      {
        t: '💭 Weißt du noch? Ab und zu zeigt der Plan einen Gedanken, den du früher zu einem Buch notiert hast.',
        en: '💭 Remember? Now and then the plan shows a thought you once noted on a book.',
        ru: '💭 Помните? Время от времени план показывает мысль, которую вы когда-то записали о книге.'
      },
      {
        t: 'Merken aufgeräumt: Merkliste, Wünsche, Bekommen und Erzählen als Kacheln, die nie abgeschnitten werden; Bekommen und Erzählen sehen jetzt gleich aus, beide mit Jahresfilter.',
        en: 'Tidier saved books: list, wishes, received and tell as tiles that are never cut off; received and tell now look alike, both with a year filter.',
        ru: 'Порядок в «Отложенном»: список, пожелания, полученное и «рассказать» – плитками, которые не обрезаются; «Получено» и «Рассказать» теперь выглядят одинаково, у обоих фильтр по годам.',
        go: {tab: 'wish', wm: 'got'}
      },
      {
        t: 'Behoben: Wurde ein schon fertiges Buch noch einmal abgehakt (z. B. per Screenshot), bekam es das heutige Datum. Jetzt bleibt das ursprüngliche Fertig-Datum.',
        en: 'Fixed: ticking off a book that was already finished (e.g. via a screenshot) gave it today’s date. Now the original finish date stays.',
        ru: 'Исправлено: если уже завершённую книгу отмечали ещё раз (например, по скриншоту), она получала сегодняшнюю дату. Теперь исходная дата сохраняется.'
      }
    ]
  },
  {
    v: '2026.12.29.32',
    d: '2026-12-29',
    p: [
      {
        t: 'Stand per Screenshot: Die erkannte Restzeit landet jetzt zuverlässig in den Feldern – auch unter einer Stunde und wenn im Player nur der Sprecher zu lesen ist. Leere Felder zählen nie mehr als „fertig“.',
        en: 'Progress from a screenshot: the recognised time left now reliably lands in the fields – also under an hour and when the player only shows the narrator. Empty fields never count as “finished” any more.',
        ru: 'Прогресс по скриншоту: распознанный остаток теперь надёжно попадает в поля – и меньше часа, и когда в плеере виден только чтец. Пустые поля больше никогда не считаются «завершено».',
        go: {tab: 'plan', el: '#sd-stand'}
      },
      {
        t: 'Buchsuche: Das gefundene Cover kommt jetzt mit ins Buch.',
        en: 'Book search: the cover that was found now comes along with the book.',
        ru: 'Поиск книг: найденная обложка теперь сохраняется в книге.'
      }
    ]
  },
  {
    v: '2026.12.28.31',
    d: '2026-12-28',
    p: [
      {
        t: 'Plan oben kompakter: Suchfeld, Filter und 📷 in einer Zeile, die Filter klappen auf Tipp auf – so siehst du beim Öffnen gleich das erste Buch.',
        en: 'A more compact top of the plan: search, filter and 📷 in one row, filters open on tap – so you see the first book right away.',
        ru: 'Верх плана компактнее: поиск, фильтр и 📷 в одной строке, фильтры открываются по нажатию – первая книга видна сразу.',
        go: {tab: 'plan'}
      },
      {
        t: '„Ausprobieren“ zeigt jetzt auch Bücher zum Lesen – mit Beispieldaten auf Deutsch, Englisch oder Russisch.',
        en: '“Try it out” now also shows books to read – with sample data in English, German or Russian.',
        ru: '«Попробовать» теперь показывает и книги для чтения – с примерными данными на русском, немецком или английском.'
      },
      {
        t: 'Neues Video und neue Infoseite in drei Sprachen – mit allen Funktionen von Lesen bis Spotify-Import.',
        en: 'New video and new info page in three languages – with every feature from reading to the Spotify import.',
        ru: 'Новое видео и новая информационная страница на трёх языках – со всеми функциями от чтения до импорта Spotify.',
        go: {tab: 'set', el: '#setvid'}
      }
    ]
  },
  {
    v: '2026.12.28.30',
    d: '2026-12-28',
    p: [
      {
        t: 'Auf manchen Handys war die Seite etwas breiter als der Bildschirm – Fenster wie „Neu in dieser Version“ und der ＋-Knopf wurden rechts abgeschnitten. Behoben.',
        en: 'On some phones the page was slightly wider than the screen – windows like “New in this version” and the ＋ button were cut off on the right. Fixed.',
        ru: 'На некоторых телефонах страница была чуть шире экрана – окна вроде «Новое в этой версии» и кнопка ＋ обрезались справа. Исправлено.'
      }
    ]
  },
  {
    v: '2026.12.28.29',
    d: '2026-12-28',
    p: [
      {
        t: 'BuchZeit gibt es jetzt auch auf Russisch: ⚙ → unter „Mein Profil“ → Русский – mit Anleitung, Tabellen und russischen Datumsangaben. Englisch ist jetzt vollständig, auch die Anleitung.',
        en: 'BuchZeit is now available in Russian too: ⚙ → below “My profile” → Русский – with guide, tables and Russian dates. English is now complete, including the guide.',
        ru: 'BuchZeit теперь есть и на русском: ⚙ → под «Мой профиль» → Русский – с руководством, таблицами и русскими датами. Английская версия теперь тоже полная, включая руководство.',
        go: {tab: 'set', el: '#langbox'}
      },
      {
        t: 'Neu: Spotify-Datenexport laden (⚙ → Importieren). Gespeicherte Hörbücher kommen auf die Merkliste, gehörte in den Plan, die Hörtage in den Hörkalender.',
        en: 'New: load your Spotify data export (⚙ → Import). Saved audiobooks go on the wishlist, ones you listened to into the plan, listening days into the listening calendar.',
        ru: 'Новое: загрузка экспорта данных Spotify (⚙ → Импорт). Сохранённые аудиокниги попадают в отложенное, прослушанные – в план, дни прослушивания – в календарь.',
        go: {tab: 'set', el: '#impd'}
      },
      {
        t: 'Screenshots aus Audible und Spotify auf Englisch und aus Spotify auf Russisch werden gelesen; aus der Audible-Wunschliste übernimmt die App auf Wunsch dein Guthaben und den Tag des nächsten Guthabens.',
        en: 'Screenshots from Audible and Spotify in English and from Spotify in Russian are read; from the Audible wish list the app can take over your credits and the day of your next credit.',
        ru: 'Распознаются скриншоты Audible и Spotify на английском и Spotify на русском; из списка желаний Audible приложение по желанию берёт ваши кредиты и день следующего кредита.'
      },
      {
        t: 'Genres erscheinen in der gewählten Sprache; Mehrzahl und Datumsangaben passen sich der Sprache an; die Tab-Leiste und „Aufgaben 0 / 3“ passen jetzt auch auf schmale Bildschirme.',
        en: 'Genres appear in the chosen language; plurals and dates follow the language; the tab bar and “Tasks 0 / 3” now also fit narrow screens.',
        ru: 'Жанры показываются на выбранном языке; множественное число и даты следуют языку; панель вкладок и «Задания 0 / 3» теперь помещаются и на узких экранах.'
      }
    ]
  },
  {
    v: '2026.12.28.28',
    d: '2026-12-28',
    p: [
      {
        t: 'Englisch, Teil 2: Wunschliste mit Teilen, Danke und Erzählen, Erfolge mit Stufen, Abzeichen und Monatsaufgaben, Reihen, Erinnerungen, Abos, Tempo und Umplanen sowie der Screenshot-Import sind jetzt übersetzt.',
        en: 'English, part 2: gift list with sharing, thanks and telling, achievements with levels, badges and monthly tasks, series, reminders, subscriptions, pace and rescheduling and the screenshot import are now translated.',
        go: {tab: 'ach'}
      },
      {
        t: 'Nachrichten für WhatsApp (Wunschliste, Danke, Erzählen) kommen in der gewählten Sprache.',
        en: 'Messages for WhatsApp (gift list, thanks, telling) come in the chosen language.'
      }
    ]
  },
  {
    v: '2026.12.28.27',
    d: '2026-12-28',
    p: [
      {
        t: 'BuchZeit gibt es jetzt auch auf Englisch: ⚙ → unter „Mein Profil“ → Deutsch / English. Beim ersten Start nimmt die App die Sprache deines Browsers. Übersetzt sind schon Plan, Statistik, Einstellungen, Buch bearbeiten, Stand, Lesen, Einrichtung und Merkliste – der Rest folgt.',
        en: 'BuchZeit is now available in English too: ⚙ → below “My profile” → Deutsch / English. On first start the app uses your browser’s language. Plan, stats, settings, editing, progress, reading, setup and wishlist are translated – the rest follows soon.',
        go: {tab: 'set', el: '#langbox'}
      },
      {
        t: 'Tabellen (⚙ → Ausgeben → Tabelle) kommen in der gewählten Sprache und lassen sich in beiden Sprachen wieder laden.',
        en: 'Tables (⚙ → Export → table) come in the chosen language and can be loaded again in either language.'
      }
    ]
  },
  {
    v: '2026.12.28.26',
    d: '2026-12-28',
    p: [
      {
        t: 'Aufgeräumt: Einstellungen in Gruppen mit Suchfeld, „Mein Profil“ zeigt schon zugeklappt deine Werte; „Zurücksetzen“ ganz unten, „Was ist neu“ neben „Nach Updates suchen“.',
        go: {tab: 'set'}
      },
      {
        t: 'Oben nur noch ein Knopf „Stand“ – bei Hören und Lesen mit Umschalter, die App merkt sich, was du zuletzt hattest.'
      },
      {
        t: 'Plan kompakter: „Als Nächstes“ und Stufe in einer Zeile, Details zu, Monate mit Hören und Lesen mit kleinen Zwischenüberschriften.'
      },
      {t: '„Aktualisieren“ lädt die neue Version jetzt zuverlässig.'}
    ]
  },
  {
    v: '2026.12.28.25',
    d: '2026-12-28',
    p: [
      {
        t: 'Erinnerungen (⚙ → Erinnerungen): Leihfrist, Spotify vor der Erneuerung, Audible-Guthaben und neue Bände – ohne Server; auf Android als installierte App auch bei geschlossener App.',
        go: {tab: 'set', open: 'Erinnerungen'}
      },
      {
        t: 'Reihen folgen: neue Bände kommen am Erscheinungstag auf Merkliste oder Wunschliste; oben im Tab Reihen „Bald erscheint“ mit Kalender-Eintrag.',
        go: {tab: 'series'}
      },
      {t: 'Lese-Timer: Start und Stopp beim Lesen – die App misst dein Lesetempo in Seiten pro Stunde.'},
      {
        t: 'Preis & Ausgaben: Preis im Buch, Abo-Kosten für Audible und Spotify, „💶 Ausgaben“ in der Statistik.',
        go: {tab: 'stats'}
      }
    ]
  },
  {
    v: '2026.12.28.24',
    d: '2026-12-28',
    p: [
      {
        t: 'ISBN scannen: ＋ → „ISBN scannen oder Buch suchen“ – Strichcode scannen oder fotografieren, Buch mit einem Tippen einplanen, merken oder auf eine Wunschliste legen.'
      },
      {t: 'Auch Suche nach Titel oder Autor, mit „Habe ich das schon?“.'},
      {
        t: 'Comic-Hefte mit UPC-Code: automatische Titelsuche und Knöpfe „Bei Metron ansehen“ / „Bei Comic Geeks ansehen“.'
      }
    ]
  },
  {
    v: '2026.12.28.23',
    d: '2026-12-28',
    p: [
      {
        t: 'Umzug aus anderen Apps: Die CSV-Datei aus Goodreads, StoryGraph oder League of Comic Geeks einfach unter ⚙ → Ausgeben → „Tabelle laden“ öffnen.',
        go: {tab: 'set', open: 'Ausgeben'}
      },
      {
        t: 'Vorher siehst du „schon vorhanden · neu · geändert“ – ohne Dubletten, und nichts Eigenes wird überschrieben.'
      },
      {t: 'Comic-Hefte mit Serie, Heftnummer und Erscheinungsdatum; die eigene Tabelle hat jetzt Spalten fürs Lesen.'}
    ]
  },
  {
    v: '2026.12.28.22',
    d: '2026-12-28',
    p: [
      {
        t: 'Bücherei und Geliehen: Rückgabedatum mit „In den Kalender“ (Erinnerung 2 Tage vorher). Leihbücher kommen beim Umplanen nach vorn, kurz vorher erscheint ein Hinweis im Plan.'
      },
      {
        t: '„Habe ich das schon?“ – die Suche zeigt sofort, ob ein Titel schon gehört, gelesen, geplant oder auf einer Liste ist.'
      },
      {t: 'Reihen-Merker: Die Notiz von Band 1 erscheint, wenn du Band 2 öffnest.'},
      {t: 'Die Einrichtung fragt jetzt „Hörst du, liest du oder beides?“ und stellt die App passend ein.'},
      {t: 'Quartals- und Monatszeilen zeigen Stunden und Seiten getrennt.'}
    ]
  },
  {
    v: '2026.12.28.21',
    d: '2026-12-28',
    p: [
      {t: 'Statistik für Hören, Lesen oder beides – Stunden und Seiten getrennt, dazu „gedruckt · E-Book · Hörbuch“.'},
      {
        t: 'Eigene Lese-Stufen (von „Erste Seiten“ bis „Lese-Legende“) und neue Abzeichen fürs Lesen, auch für Lesetage in Folge.'
      },
      {t: 'Danke- und Erzählen-Texte, Wunschlisten und Merkliste sprechen jetzt auch von gelesenen Büchern.'},
      {
        t: 'Monatsaufgaben auch fürs Lesen: ⚙ → Erfolge → „Monatsaufgaben für“ Hören, Lesen oder beides (gilt ab nächstem Monat). Neu sind z. B. Seitenziel, Lesetage und „Buch zu Ende“.'
      }
    ]
  },
  {
    v: '2026.12.28.20',
    d: '2026-12-28',
    p: [
      {
        t: 'Lesen im Plan: Jeder Monat zeigt unter den Hör-Zahlen eine eigene Zeile „📖 Lesen“ mit Seiten und Seiten pro Tag.'
      },
      {t: '„Umplanen“ verteilt Bücher zum Lesen mit deinem Lesetempo – gemessen aus dem Lesetagebuch.'},
      {t: 'Bei laufenden Büchern steht jetzt „fertig ca. …“ – auch bei Hörbüchern.'},
      {t: 'Neuer Filter über dem Plan: Alle / Hören / Lesen.'}
    ]
  },
  {
    v: '2026.12.28.19',
    d: '2026-12-28',
    p: [
      {
        t: 'Bücher zum Lesen: Beim Anlegen „📖 Lesen“ wählen – mit Seitenzahl, Übersetzer und eigenen Quellen (Kindle, Bücherei, Gekauft, Geliehen).'
      },
      {t: 'E-Books: Stand wahlweise in Seiten oder in Prozent – die App rechnet um.'},
      {
        t: 'Neu oben: „Gelesen“ – trag „bis Seite …“, „+ … Seiten“ oder „bis … %“ ein. Die Seiten kommen ins Lesetagebuch.'
      },
      {t: 'Der Plan mit eigener Lese-Spur und Lesetempo folgt in der nächsten Version.'}
    ]
  },
  {
    v: '2026.12.28.18',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Etappe 13: aufgeräumt – alte Code-Namen aus der Hörplan-Zeit ersetzt, Werkzeuge der automatischen Prüfung aktualisiert, Beschreibung für Entwickler neu.'
      }
    ]
  },
  {
    v: '2026.12.28.17',
    d: '2026-12-28',
    p: [
      {
        t: 'Kurzbefehle: Halte das BuchZeit-Symbol auf dem Startbildschirm gedrückt – dann geht es direkt zu Plan, Merkliste oder Statistik.'
      }
    ]
  },
  {
    v: '2026.12.28.16',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 11d: Kein stilles any mehr – der TypeScript-Compiler prüft jetzt jede Stelle streng (noImplicitAny).'
      }
    ]
  },
  {
    v: '2026.12.28.15',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 11c: Der Kern der App (Datenmodell, Speicher, Planer, Statistik, Fenster, Grundlagen) hat vollständige TypeScript-Typen; ein Test sorgt dafür, dass das so bleibt.'
      }
    ]
  },
  {
    v: '2026.12.28.14',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 11b: Der ganze Code ist jetzt TypeScript (.ts) und wird vom TypeScript-Compiler geprüft und übersetzt.'
      }
    ]
  },
  {
    v: '2026.12.28.13',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 11a: Die App wird jetzt gebaut – der Code liegt in src/, der TypeScript-Compiler übersetzt ihn 1:1, veröffentlicht wird das Ergebnis. Für dich ändert sich nichts.'
      }
    ]
  },
  {
    v: '2026.12.28.12',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 10: Umplanen und Statistik rechnen in eigenen Bausteinen, die ohne Browser geprüft werden. Der Plan hat je Medium eine eigene Spur mit eigenem Tempo, die Statistik zählt Hören und Lesen getrennt.'
      }
    ]
  },
  {
    v: '2026.12.28.11',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 9: Stufen, Abzeichen und Monatsaufgaben sind eigene Objekte. Texte wie „Std. hören“ kommen vom Medium, und ein Buch kann seine Lesezeit schätzen (Seiten pro Stunde) – Vorbereitung für Bücher zum Lesen.'
      }
    ]
  },
  {
    v: '2026.12.28.10',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 8: Jeder Reiter (Plan, Merkliste, Statistik, Reihen, Erfolge, Einstellungen) ist eine eigene Ansicht, die sich selbst zeichnet; gezeichnet wird nur, was gerade zu sehen ist. Die Länge eines Titels kommt vom Medium – Vorbereitung für Bücher zum Lesen.'
      }
    ]
  },
  {
    v: '2026.12.28.9',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 7: Alle Teilen-Bilder haben eine gemeinsame Grundlage (Karte), und die Teilen-Fenster (Danke, Erzählen, Wunschliste, Rückblick) teilen sich „Kopieren, Teilen, Speichern“.'
      }
    ]
  },
  {
    v: '2026.12.28.8',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 6: Teilen, Kopieren, Dateien speichern und die Google-Anmeldung laufen jetzt über eine gemeinsame Plattform-Schicht – Vorbereitung für eine mögliche App im Play Store.'
      }
    ]
  },
  {
    v: '2026.12.28.7',
    d: '2026-12-28',
    p: [
      {
        t: 'Neue Infoseite „Über BuchZeit“ mit Bildern und allen Funktionen – zum Weiterempfehlen. Der Link steht unten auf jeder Seite, neben „Datenschutz“.'
      }
    ]
  },
  {
    v: '2026.12.28.6',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Aufgeräumt: Reste vom alten Namen „Hörplan“ auf dem Gerät und die alten Dateien in Google Drive sind entfernt.'
      }
    ]
  },
  {
    v: '2026.12.28.5',
    d: '2026-12-28',
    p: [
      {
        t: 'Aus „Hörplan“ wird „BuchZeit – Dein Lese- und Hörplan“: Planen – Dranbleiben – Abhaken. Deine Daten, die Drive-Verbindung und die Cover sind übernommen.'
      },
      {
        t: 'Neue Namen auch für Sicherungen und Bilder (buchzeit-…). Ältere Sicherungen „hoerplan-…“ lassen sich weiter laden.'
      }
    ]
  },
  {
    v: '2026.12.28.4',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube: lesbare Feldnamen – jedes Buch hat jetzt „umfang“ und „stand“ (vorher „min“ und „heard“), Datenformat 4. Ältere Sicherungen lassen sich weiter laden.'
      }
    ]
  },
  {
    v: '2026.12.28.3',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 5: Vorbereitung fürs Lesen – jedes Buch kennt sein Medium (Hören oder Lesen) mit eigener Einheit und eigenem Tempo.'
      }
    ]
  },
  {
    v: '2026.12.28.2',
    d: '2026-12-28',
    p: [
      {
        t: 'Google-Anmeldung nur noch bei Bedarf: keine Anmelde-Leiste mehr beim Öffnen. Ist die Anmeldung abgelaufen, sammelt die App deine Änderungen auf dem Gerät, bis du abgleichst.',
        go: {tab: 'set', open: 'Speichern'}
      },
      {
        t: 'Neuer Hinweis „noch nicht gesichert“ nach 48 Stunden oder 20 Änderungen – mit „Jetzt abgleichen“ bzw. „Sicherung speichern“. Ein Drive-Abgleich zählt als Sicherung.'
      }
    ]
  },
  {
    v: '2026.12.28.2',
    d: '2026-12-28',
    intern: true,
    p: [
      {
        t: 'Unter der Haube, Schritt 4: Speichern, Rückgängig und Abgleich sind jetzt ein Objekt „Speicher“ mit Ereignissen.'
      }
    ]
  },
  {
    v: '2026.12.28.1',
    d: '2026-12-28',
    p: [
      {
        t: 'Neue Versionsnummern: Jahr.Monat.Tag.Nummer, z. B. 2026.12.28.1 – so bleiben sie kurz.'
      },
      {
        t: '⚙ → „Nach Updates suchen“: prüft sofort, ob es eine neue Version gibt.',
        go: {tab: 'set'}
      },
      {
        t: 'Rein technische Änderungen erscheinen nicht mehr nach dem Update, sondern nur noch unter „Was ist neu“ → „Technische Änderungen“.'
      }
    ]
  },
  {
    v: '2026-12-28-40',
    intern: true,
    d: '2026-12-28',
    p: [
      {
        t: 'Unter der Haube, Schritt 3: Alles, was die App speichert, ist jetzt ein Objekt „Bibliothek“ mit klaren Regeln fürs Laden und Zusammenführen. Für dich ändert sich nichts.'
      }
    ]
  },
  {
    v: '2026-12-28-39',
    intern: true,
    d: '2026-12-28',
    p: [
      {
        t: 'Unter der Haube: Der Code wird jetzt bei jeder Änderung automatisch auf Typfehler geprüft, und ungenutzter Code ist entfernt. Für dich ändert sich nichts.'
      }
    ]
  },
  {
    v: '2026-12-27-38',
    intern: true,
    d: '2026-12-27',
    p: [
      {
        t: 'Unter der Haube, Schritt 2: Auch Wunschlisten sind jetzt Objekte einer eigenen Klasse. Für dich ändert sich nichts.'
      }
    ]
  },
  {
    v: '2026-12-27-37',
    intern: true,
    d: '2026-12-27',
    p: [
      {
        t: 'Unter der Haube: Bücher sind in der App jetzt Objekte einer eigenen Klasse – der erste Schritt der Umstellung auf Objektorientierung. Für dich ändert sich nichts, deine Daten bleiben gleich.'
      }
    ]
  },
  {
    v: '2026-12-27-36',
    d: '2026-12-27',
    p: [
      {
        t: 'Eigene Ansicht „💬 Erzählen“ unter 🔖: alle gehörten Geschenke nach Personen, Offenes zuerst, darunter „erzählt am …“. Die Zahl im Knopf zeigt, was noch offen ist.',
        go: {tab: 'wish', wm: 'tell'}
      }
    ]
  },
  {
    v: '2026-12-27-35',
    d: '2026-12-27',
    p: [
      {
        t: 'Erzählen: Hast du ein geschenktes Buch fertig gehört, fragt die App, ob du der schenkenden Person erzählen willst, wie es war – mit Bild (Cover und Sterne) und einem Text zum Anpassen.'
      },
      {
        t: 'Unter 🔖 → Bekommen gibt es „💬 Erzählen“ für gehörte Geschenke, und erzählte Bücher sind mit „💬 erzählt“ markiert. Die Erinnerung lässt sich unter ⚙ abschalten.',
        go: {tab: 'wish', wm: 'got'}
      }
    ]
  },
  {
    v: '2026-12-26-34',
    d: '2026-12-26',
    p: [
      {
        t: 'Hörstand per Screenshot klappt wieder mit dem neuen Audible-Player: Er zeigt nur das Kapitel, nicht den Buchtitel. Die App erkennt das Buch jetzt am Autor bzw. Sprecher oder nimmt das oben gewählte Buch.'
      }
    ]
  },
  {
    v: '2026-12-23-33',
    d: '2026-12-23',
    p: [
      {
        t: 'Suche unter 🔖: ein Feld für Merkliste, Wünsche und Bekommen. Dazu Filter für die Merkliste: 🎁 Wunsch, Gekauft, Noch nicht gekauft.',
        go: {tab: 'wish', wm: 'list'}
      },
      {t: 'Findet die Suche im Plan etwas auf der Merkliste, zeigt sie „Treffer auf der Merkliste ›“.'}
    ]
  },
  {
    v: '2026-12-23-32',
    d: '2026-12-23',
    p: [
      {
        t: 'Wunschlisten ohne „Standard“: Jede Liste ist für eine Person, auf ihr steht nur, was du einhakst. Neue Wünsche kommen auf keine Liste.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Nichts doppelt schenken: Nach dem Teilen fragt die App „Liste verschickt?“. Steht ein Buch schon auf einer verschickten Liste, zeigt sie ⚠ und fragt vor dem Teilen nach.'
      }
    ]
  },
  {
    v: '2026-12-23-31',
    d: '2026-12-23',
    p: [
      {
        t: 'Neu: „Einfach“ oder „Alle Funktionen“ (⚙ → Ansicht). Neue Nutzer·innen starten mit dem Wichtigsten, Reihen erscheinen von selbst. Bei dir bleibt alles, wie es ist.',
        go: {tab: 'set', el: '#uibox'}
      },
      {
        t: 'Die Einrichtung führt jetzt Schritt für Schritt: Quelle samt Guthaben bzw. Spotify-Stunden, Hörzeit, erste Bücher mit Vorschau und Sicherung mit Google Drive.'
      },
      {t: 'Neues Video (1:45) mit Einrichtung, Geschenken und Danke.', go: {tab: 'set', open: 'Was kann BuchZeit?'}}
    ]
  },
  {
    v: '2026-12-23-30',
    d: '2026-12-23',
    p: [
      {
        t: '💝 Danke wie bei der Wunschliste: Bücher abwählen, nur einen Geschenktag nehmen oder „Noch ohne Danke“ – mit Bild und Text samt eigener Anrede.',
        go: {tab: 'wish', wm: 'got'}
      },
      {
        t: 'Die App merkt sich, wofür du dich schon bedankt hast („Danke gesagt?“ nach dem Teilen). Diese Bücher sind beim nächsten Danke nicht mehr vorgewählt; unter „Bekommen“ steht „💝 bedankt“ und in der Tabelle „Bedankt am“.'
      }
    ]
  },
  {
    v: '2026-12-23-29',
    d: '2026-12-23',
    p: [
      {
        t: '💝 Bekommen: Unter 🔖 siehst du jetzt, wer dir welche Hörbücher geschenkt hat – nach Personen, auf Wunsch nur ein Jahr, mit Stand „gehört“ oder „läuft“.',
        go: {tab: 'wish', wm: 'got'}
      },
      {
        t: '„💝 Danke-Bild“ schickt ein Dankeschön mit allen Geschenken einer Person, z. B. per WhatsApp.'
      },
      {
        t: 'Beim „Geschenkt bekommen“ schlägt die App bekannte Namen vor und fragt nach dem Datum; im Buch lässt sich beides mit „ändern“ korrigieren. Die Suche im Plan findet auch den Namen, die Tabelle hat die Spalten „Geschenk von“ und „Geschenkt am“.'
      }
    ]
  },
  {
    v: '2026-12-23-28',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Eine beim Teilen neu angelegte, umbenannte oder gelöschte Wunschliste erschien unter „Deine Listen“ erst später. Jetzt stimmen die Listen und ihre Zahlen sofort.'
      }
    ]
  },
  {
    v: '2026-12-23-27',
    d: '2026-12-23',
    p: [
      {
        t: 'Ausprobieren zeigt jetzt alles: Die Beispieldaten haben Cover, eine Merkliste, Wünsche mit eigener Liste „Für Oma“, Gedanken bei den Highlights, Sprecher·innen und eine pausierte Reihe.',
        go: {tab: 'set', open: 'Ausprobieren'}
      },
      {
        t: 'Die Beispiel-Cover liegen in einem eigenen Speicher und kommen nie zu deinen echten Covern.'
      }
    ]
  },
  {
    v: '2026-12-23-26',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Nach „Aktualisieren“ erschien manchmal gleich noch einmal „Neue Version verfügbar“. Ist die wartende Version dieselbe, übernimmt die App sie jetzt still – es gibt nur noch einen Knopf.'
      }
    ]
  },
  {
    v: '2026-12-23-25',
    d: '2026-12-23',
    p: [
      {
        t: 'Neues Video „Was kann der Hörplan?“ (1:45): jetzt mit Covern, Merkliste, Wunschliste, Highlights und Ausgeben.',
        go: {tab: 'set', open: 'Was kann BuchZeit?'}
      },
      {
        t: 'Anleitung ergänzt: mehrere Screenshots, Player-Leiste, „Deine Listen“, fehlende Angaben beim Teilen und Cover über Google Drive.'
      },
      {
        t: 'Behoben: Bei „Meine Highlights“ wurde die Jahreszahl im Bild abgeschnitten.'
      }
    ]
  },
  {
    v: '2026-12-23-24',
    d: '2026-12-23',
    p: [
      {
        t: 'Ausgeben: Unter ⚙ → Ausgeben wählst du jetzt Plan, Merkliste, 🎁 Wünsche oder Alles – als Liste zum Drucken (auf Wunsch mit Covern) oder als Tabelle für Excel.',
        go: {tab: 'set', open: 'Ausgeben'}
      },
      {
        t: '„Tabelle laden“ versteht die neue Spalte „Bereich“: Bücher können so auf die Merkliste wandern, und Wunschlisten übernehmen Reihenfolge und Auswahl aus der Tabelle.'
      }
    ]
  },
  {
    v: '2026-12-23-23',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover-Dateien: Unter ⚙ → Sicherung → „Sicherung laden“ kannst du jetzt auch eine Datei laden, die nur Cover enthält. Sie ergänzt fehlende Cover und ändert sonst nichts an deinem Plan.'
      }
    ]
  },
  {
    v: '2026-12-23-22',
    d: '2026-12-23',
    p: [
      {
        t: 'Hörkalender: Einen Tag antippen und „Korrigieren“ – dort trägst du ein, wie viel du wirklich gehört hast (letzte 60 Tage). Die Korrektur gilt auch auf deinen anderen Geräten.',
        go: {tab: 'stats', ssub: 'ov'}
      },
      {
        t: 'Behoben: Steht in einem Screenshot „Fertig“, zählte die App das ganze Buch als heute gehört. Jetzt wird es nur abgehakt, ohne den Hörkalender zu verändern.'
      }
    ]
  },
  {
    v: '2026-12-23-21',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover jetzt auch im Plan – bei Büchern ohne Cover steht ein Platzhalter. Antippen öffnet das Buch. Ausschalten: ⚙ → Darstellung.',
        go: {tab: 'set', open: 'Darstellung'}
      },
      {t: 'Platz gespart: Statt „vorhanden“ steht jetzt ein Häkchen an der Quelle, z. B. „AUD ✓“.'}
    ]
  },
  {
    v: '2026-12-23-20',
    d: '2026-12-23',
    p: [
      {
        t: 'Ist der Titel in der Player-Leiste nicht lesbar, fragt die Vorschau, zu welchem laufenden Buch die Restzeit gehört – oder zu keinem.',
        go: {tab: 'plan', el: '#sd-buch'}
      }
    ]
  },
  {
    v: '2026-12-23-19',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Auf dem Screenshot einer Detailseite wurde die Restzeit aus der Player-Leiste unten manchmal dem Buch der Detailseite zugeordnet. Jetzt bekommt sie nur das Buch, das in der Leiste steht.'
      }
    ]
  },
  {
    v: '2026-12-23-18',
    d: '2026-12-23',
    p: [
      {
        t: 'Unter 🔖 → „🎁 Wünsche“ zeigt „Deine Listen“, welche Wunschlisten es gibt und wie viele Wünsche jeweils dabei sind – antippen öffnet die Liste zum Ansehen und Teilen.',
        go: {tab: 'wish', wm: 'gift'}
      }
    ]
  },
  {
    v: '2026-12-23-17',
    d: '2026-12-23',
    p: [
      {
        t: 'Import: Neue Bücher lassen sich jetzt direkt „auf die Merkliste“ legen (Auswahl unter „Neue Bücher einplanen“). Begonnene oder gehörte Bücher kommen trotzdem in den Plan.',
        go: {tab: 'plan', el: '#sd-buch'}
      }
    ]
  },
  {
    v: '2026-12-23-16',
    d: '2026-12-23',
    p: [
      {
        t: 'Mehrere Screenshots auf einmal: Jetzt wird jeder einzeln ausgewertet. Eine Detailseite darunter verdrängt die Bücher der anderen nicht mehr.',
        go: {tab: 'plan', el: '#sd-buch'}
      },
      {
        t: 'Eigene Wunschlisten, z. B. „Für Christina“: Beim Teilen eine Liste wählen oder anlegen, Bücher abwählen und die Reihenfolge ändern – jede Liste merkt sich das. Neue Wünsche sind in allen Listen dabei.',
        go: {tab: 'wish', wm: 'gift'}
      }
    ]
  },
  {
    v: '2026-12-23-15',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover: Beim Import einer Detailseite schneidet die App das Cover aus – du siehst es in der Vorschau und kannst den Ausschnitt anpassen.',
        go: {tab: 'plan', el: '#sd-buch'}
      },
      {
        t: 'Cover erscheinen in Merkliste, Wunschliste (auch im Bild für WhatsApp) und bei den Highlights. Im Buch: „Cover aus Screenshot“ zum Nachholen.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Cover werden über Google Drive auf allen Geräten abgeglichen. In die Sicherung kommen sie nur mit dem Häkchen „Mit Covern“.',
        go: {tab: 'set', open: 'Sicherung'}
      }
    ]
  },
  {
    v: '2026-12-23-14',
    d: '2026-12-23',
    p: [
      {
        t: 'Wunschliste: Lange Titel werden im Bild umbrochen statt abgeschnitten, Autor·in, Sprecher·in und Länge stehen immer vollständig da. Bis zu etwa 8 Bücher passen auf ein Bild.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Beim Teilen zeigt die App, welchen Wünschen Sprecher·in oder Länge fehlt – antippen öffnet das Buch zum Ergänzen.'
      }
    ]
  },
  {
    v: '2026-12-23-13',
    d: '2026-12-23',
    p: [
      {
        t: '🎁 Wunschliste: Im Buch „Auf meiner Wunschliste“ anhaken – bei jedem Buch, das du noch nicht hast. Unter 🔖 → „🎁 Wünsche“ siehst du alle.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: '„Wunschliste teilen“ schickt Bild und Text z. B. per WhatsApp – mit Sprecher, Länge, Links und dem Hinweis „bitte genau diese Ausgabe“. Die Reihenfolge kannst du vorher ändern.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Geschenk bekommen? Im Buch „🎁 Geschenkt bekommen“ tippen – das Buch gilt dann als vorhanden, auf Wunsch mit „von wem“.'
      }
    ]
  },
  {
    v: '2026-12-23-12',
    d: '2026-12-23',
    p: [
      {
        t: 'Nach jedem Update zeigt dieses Fenster, was neu ist. Nachlesen: ⚙ → Anleitung → „Was ist neu“.',
        go: {tab: 'set', open: 'Anleitung'}
      }
    ]
  },
  {
    v: '2026-12-23-11',
    d: '2026-12-23',
    p: [
      {
        t: '🔖 Merkliste: Bücher für irgendwann, ohne festen Monat. Sie zählen nicht im Plan, in der Statistik und bei den Erfolgen.',
        go: {tab: 'wish'}
      },
      {
        t: 'Umplanen kann Lücken aus der Merkliste füllen und einen Abstand zwischen Bänden einer Reihe einhalten.',
        go: {tab: 'plan', el: '#sd-umplanen'}
      },
      {t: 'Reihen lassen sich pausieren oder beenden – dann gibt es keine Hinweise mehr.', go: {tab: 'series'}},
      {
        t: 'Spotify: im Buch Hörbuch+, Album oder Gekauft wählen; nur Hörbuch+ zählt ins Kontingent. Dazu der Tag, an dem es sich erneuert, und eine Audible-Abo-Pause.',
        go: {tab: 'set', open: 'Abos'}
      },
      {
        t: 'Statistik: Hörtempo über 12 Monate, Wochentage und Highlights mit Bestenliste als Bild. Im Buch gibt es dafür das Feld „Gedanken / Lieblingsstelle“.',
        go: {tab: 'stats', ssub: 'hl'}
      }
    ]
  },
  {
    v: '2026-12-23-10',
    d: '2026-12-23',
    p: [
      {
        t: 'Säulen im Verlauf antippen zeigt geplante und gehörte Stunden; „Im Plan zeigen“ springt zum Monat.',
        go: {tab: 'stats', ssub: 'ver'}
      },
      {
        t: 'Google Drive: Bei Störungen versucht die App es später selbst noch einmal; eine beschädigte Drive-Datei wird erkannt und nicht überschrieben.',
        go: {tab: 'set', open: 'Speichern'}
      },
      {
        t: 'Warnung, wenn der Gerätespeicher voll ist; Escape schließt Fenster; beim Verschieben sagt die App an, wo das Buch jetzt steht.'
      }
    ]
  }
];
/* Versionsnummern vergleichbar machen.
   Neu (ab 28.12.2026): „2026.12.28.1“ – Datum, dann Nummer des Tages.
   Alt: „2026-12-23-11“ – Datum, dann laufende Nummer. Am selben Tag gilt die neue Form als jünger. */
export const SEEN = 'buchzeit.seen',
  BASE = '2026-12-23-9'; /* wer vor dem Hinweisfenster schon Daten hatte, sieht alles danach */
export const seenGet = () => {
  try {
    return GERAET.text(SEEN);
  } catch (e) {
    return null;
  }
};
export const seenSet = (v: string) => {
  try {
    GERAET.textSetzen(SEEN, v);
  } catch (e) {}
};
/* Einträge zum Nachlesen: die letzten 3 Monate, höchstens 10 */
export function newsRecent() {
  const t = new Date();
  t.setMonth(t.getMonth() - 3);
  const lim = t.toISOString().slice(0, 10);
  return NEWS.filter(n => newsUser(n) && n.d >= lim).slice(0, 10);
}
/* technische Änderungen der letzten 3 Monate (nur zum Nachlesen) */
export function newsTech() {
  const t = new Date();
  t.setMonth(t.getMonth() - 3);
  const lim = t.toISOString().slice(0, 10);
  return NEWS.filter(n => n.intern && n.p.length && n.d >= lim);
}
export function newsHTML(L: any) {
  let gi = 0;
  return L.map(
    (
      n: any
    ) => `${L.length > 1 ? `<h4 class="nv">${t('nw.version', {v: vName(n.v)})}</h4>` : `<p class="meta">${t('nw.version', {v: vName(n.v)})}</p>`}
    <ul class="news">${n.p
      .map((x: any) => {
        const k = gi++;
        NEWS_GO[k] = x.go;
        return `<li><span>${esc(newsText(x))}</span>${x.go ? ` <button type="button" class="lnk" data-ngo="${k}">${t('nw.zeigen')}</button>` : ''}</li>`;
      })
      .join('')}</ul>`
  ).join('');
}
export const NEWS_GO: any = [];
/** Text eines Punkts in der gewählten Sprache (Feld je Sprache, z. B. en; sonst der deutsche Text t) @param x */
export const newsText = (x: any): string => x[sprache()] ?? (sprache() === 'de' ? null : x.en) ?? x.t;
/* für dich sichtbare Neuerungen (ohne rein technische Versionen, intern: true) */
export const newsUser = (n: any) => n.p.length && !n.intern;
export function openNews(L: any, title: string, tech: any = []) {
  NEWS_GO.length = 0;
  const T = tech.length
    ? `<details class="ntech"><summary>${t('nw.tech')}</summary>${tech.map((n: any) => `<p class="meta"><b>${t('nw.version', {v: vName(n.v)})}:</b> ${esc(n.p.map(newsText).join(' '))}</p>`).join('')}</details>`
    : '';
  openSheet2(
    `<h3>${title}</h3>${newsHTML(L)}${T}<div class="acts"><button class="btn pri" data-close>${t('allg.weiter')}</button></div>`
  );
}
/* Nach einem Update einmal zeigen (nicht beim ersten Start, nicht im Probemodus) */
export function newsCheck() {
  const cur = self.BZ_VERSION || '';
  if (DEMO || !cur) return;
  let seen = seenGet();
  if (!seen) {
    if (!S.books.length) {
      seenSet(cur);
      return;
    }
    seen = BASE;
  }
  if (vKey(seen) >= vKey(cur)) return;
  const L = NEWS.filter(n => newsUser(n) && vKey(n.v) > vKey(seen) && vKey(n.v) <= vKey(cur)).slice(0, 10);
  if (!L.length) {
    seenSet(cur);
    return;
  }
  setTimeout(() => newsTry(L, cur)(0), 1500);
}
/* öffnen, sobald kein anderes Fenster offen ist */
export const newsTry = (L: any, cur: string) => {
  const tryOpen = (n: number) => {
    if (['#ov', '#ov2', '#cf'].some(x => !$(x).classList.contains('hide'))) {
      if (n < 120) setTimeout(() => tryOpen(n + 1), 1000);
      return;
    }
    seenSet(cur);
    openNews(L, t('nw.neu'));
  };
  return tryOpen;
};

export function init() {
  document.addEventListener('click', e => {
    if (e.target.closest('#updchk')) {
      toast(t('nw.suche'));
      updCheck(toast);
      return;
    }
    if (e.target.closest('#newsb')) {
      const L = newsRecent();
      openNews(L, t('nw.wasNeu'), newsTech());
      return;
    }
    const g = e.target.closest('[data-ngo]');
    if (!g) return;
    const go = NEWS_GO[+g.dataset.ngo];
    if (!go) return;
    closeSheet2();
    guideGo(go);
  });
  /* sofort beim Laden entscheiden (erster Start = noch keine Bücher), geöffnet wird etwas später */
  window.addEventListener('load', newsCheck);
}
