/* BuchZeit – guide and rules in English (Etappe 20). Same order and number of entries as the German texts in
   anleitung.ts; links (go) and the rules flag come from there. {placeholders} are filled in by the app. */
export const RULES_EN = [
  {
    t: 'Monthly tasks',
    p: [
      'Three tasks per month: the app sets two, you choose the third from three cards (normal, hard, extreme). You have {wahl} days, otherwise the app takes “normal”. Completed tasks stay completed. At the end of the month the result is frozen: later changes to books no longer affect tasks, draws or jokers. Books on the wishlist don’t count – not even if you schedule one in the middle of the month: the task “Finish the month plan” stays with the books planned at the start of the month.'
    ]
  },
  {
    t: 'Levels and month value',
    p: [
      'Goals are based on your average over the last 90 days: normal {f1}, hard {f2}, extreme {f3}. Points: normal 1, hard 2, extreme 3. The sum of the three tasks is the month value: {leicht} easy, {mittel} medium, {schwer} hard.'
    ]
  },
  {
    t: 'Joker draw',
    p: [
      'Every month you master without jokers brings a draw. The odds depend on the month value:',
      '{odds}',
      'Each draw is fixed for the month – reloading changes nothing.'
    ]
  },
  {
    t: 'Storage and upgrades',
    p: [
      'You can hold at most {capb} bronze, {caps} silver and {capg} gold. If the drawn kind is full, it becomes the next higher one. If gold is full too, the draw is lost.',
      '<span class="meta">Example: {capb} bronze in storage, you draw bronze → you get silver.</span>'
    ]
  },
  {
    t: 'Redraw',
    p: [
      'While the draw window is open, you can redraw with a bronze joker, up to {rr} times. The last result counts, even if it’s worse. Once you close the window, the result is fixed.'
    ]
  },
  {
    t: 'Gold guarantee',
    p: [
      'Counts hard months you managed without jokers whose first draw wasn’t gold. After {gar} such months, gold is guaranteed in the next hard month. As soon as you draw gold – also by redrawing – the counter starts again.'
    ]
  },
  {
    t: 'Using jokers',
    p: [
      '<b>Bronze</b> swaps an open task (not the month plan) for one that is as hard or harder – or repeats a draw. <b>Silver</b> rescues a month with exactly one task missing. <b>Gold</b> rescues a whole month. You decide on rescues until the end of the following month. A rescued month keeps the streak but brings no draw.'
    ]
  },
  {
    t: 'Pause',
    p: [
      'In More → Reminders & extras → Rewards you can pause achievements. Paused months don’t count: no tasks, no draw, the streak neither grows nor breaks, jokers and the gold guarantee are kept. Pausing and resuming apply from the next month, and in the first {wahl} days of a month also to the current one.'
    ]
  }
];

export const GUIDE_EN = [
  {
    t: 'First steps',
    k: 'Set up, or look around with sample data first.',
    s: [
      'Tap “Set up now” on the empty start page. After the welcome, the setup asks on one page whether you listen, read or both, where you listen (Audible credits optional) and how much per day. Then you add your first book (in pages when reading) and decide whether to back up with Google Drive.',
      'Add books from screenshots or type them in directly during setup. A preview shows how “Reschedule” spreads them over the months.',
      'After the setup a tour shows the most important places once. When you then open an area for the first time or a new feature arrives, a quick tour of one to three steps explains how it works. The first few times, the add-book, book, progress, reschedule and import windows show “💡 Show me how it works” for a short tour inside the window. Under More → Help → Tours you start the big tour, switch quick tours off or reset all tours – the last step of the big tour shows this too.',
      'Every step can be skipped, and the backup can be set to “Later”. At the top of the plan, “First steps” shows what’s still missing (add a book, record progress, tick off, back up) – “Hide” removes the card. On your first visit to Lists, Stats, Series and Rewards a short hint explains what happens there.'
    ],
    tip: [
      'Already on another device? Tap “Connect Google Drive” during setup – your plan then comes from there.',
      'To look around without your own data: More → Help → Try it out. Your plan stays untouched.',
      'After every update the app shows what’s new. To read it again: More → Help → Guide → “What’s new?” (purely technical changes are collapsed there). Updates come by themselves; to check right away: bottom of More → “Check for updates”. The version number is year.month.day.number.',
      'As an app on your home screen, BuchZeit starts faster and also works offline: More → Help → Add to home screen. Press and hold the icon for shortcuts to plan, wishlist and stats.'
    ]
  },
  {
    t: 'Simple or all features',
    k: 'Start with the essentials, switch on more any time.',
    s: [
      'After a fresh setup BuchZeit starts “Simple”: plan, wishlist 🔖 and stats. If you already had books, you keep seeing all features.',
      'To switch: More → For you → View → “Simple”, “Custom” or “All features”. With “Custom” you add nine groups one by one: series, achievements and game, wishes and gifts, detailed stats, subscriptions and credits, book details, discover, pro planning, reminders.',
      'Simple means: a book shows title, author, length, month, status and rating; the rest is under “More”. Stats show the overview and highlights, “More stats” the rest. Rare settings are under “More settings”.'
    ],
    tip: [
      'Series, achievements, celebrations, wishes and gifts are only available with “All features” – “Simple” shows just the plan, the wishlist and stats.',
      'After 10 books or a month, the app asks once whether you want to see more.',
      'Trying it out with sample data always shows all features. Afterwards your view is as before.'
    ]
  },
  {
    t: 'Adding books',
    k: 'From screenshots, pasted text, typed in or from Excel.',
    s: [
      'In Audible, take screenshots of your library, wishlist or a book page.',
      'Tap ☰ at the bottom right → “Add a book”, then “Import from Audible”, and choose the images – text recognition runs on your device.',
      'Check in the preview what will be applied, and confirm.',
      '☰ at the bottom right is in every section: “Update progress”, “Add a book” and whatever fits the section (“Replan” in the plan, “Random book” in the lists). With “Add a book” you first choose where the book goes – into a month or on the wishlist.',
      '☰ → “Add a book” → “Search for a book or scan ISBN”: scan (or photograph) the barcode on the back of the book, or type in the ISBN, title or author. For a hit, choose “Read” or “Audiobook” and put it into the month, on the wishlist or on a gift list with one tap.'
    ],
    tip: [
      'Spotify screenshots are only recognised experimentally so far – not always reliably. The Spotify data export under More → Add books works reliably.',
      '“All books” in the Lists tab shows everything at once, with search and “Filter” (status, year, genre, list …). “Missing details” finds books without length, genre, cover or rating; “Find cover” gets the picture from free catalogues.',
      'Comic issues often have a UPC code instead of an ISBN. The app then keeps searching by title and shows “View on Metron” and “View on Comic Geeks”. If it finds nothing, type in title and issue number (e.g. “Batman 125”).',
      'AI help (optional, from the age of 18, with your own Gemini key): More → Settings → “AI help” (right after “Data & backup”). Then the “Find a book” window shows “🤖 Draft from picture” with “📷 Camera” or “🖼️ Picture/screenshot”: cover, spine or blurb – the AI fills in the book form, you check and save it yourself. Without a key everything works as before.',
      'The book search asks Open Library or Google Books – only with the ISBN or your search term. The camera image stays on your device.',
      'Several screenshots at once are no problem: each is analysed on its own, even if lists and details pages are mixed.',
      'If recognition doesn’t work: use “Paste text” in More → Add books, for example with text from Google Lens.',
      'Covers: from a details page screenshot the app cuts out the cover (“Adjust crop” in the preview). In the book you can also do it later with “Cover from screenshot”. Covers are synced via Google Drive; they go into the backup only with “With covers”. Load a covers-only file via “Load backup” – it only adds missing covers.',
      'Editing books: tap a book. The essentials are at the top, everything else in four groups you can open. There you also find series, genre, narrator, rating (tap the same star twice for a half star), impressions to tap (also your own words like “fast-paced” or “epic”), thoughts with a guiding question, “My lists” (a book can be on several lists), favourite quotes (type them or photograph a page, share as a quote card), note, “English edition” and under “Edition” the ISBN, platform or binding and special features.',
      'Spotify books: choose “Audiobooks+”, “Album” or “Purchased” in the book. Only Audiobooks+ counts toward the monthly allowance. If the screenshot says “Album”, the import preselects it.',
      'Changing many books at once: More → Data & backup → Export → as a table, edit in Excel and bring it back with More → Add books → “Load table”.'
    ]
  },
  {
    t: 'Updating progress',
    k: 'How far you are – from a player screenshot or by hand.',
    s: [
      'Tap ☰ at the bottom right → “Update progress” (if you listen and read: choose “🎧 Listen” at the top of the window).',
      'Choose a screenshot of the player or the details page: the app reads the time left, matches the book and shows “before → after”. Nothing is entered until you tap “Apply”.',
      'Or enter the progress in the book yourself.'
    ],
    tip: [
      'From Audible and Spotify screenshots the app also reads the chapter and minutes into the track. If something doesn’t fit the book, a note appears. If it can’t read an image and you have set up AI help, “Read with AI” is offered – only when you tap it.',
      'Under “Chapter, track and memory aid” you note where you are. If it is a plain number, “+1 chapter” appears; with the total the app estimates the time left (“~ approx.”). An estimate only goes into the listening calendar if you use it as progress.',
      'Your listening calendar is built from your progress. Forgot a day? In the progress window choose the day under “Listened:”, up to 60 days back.',
      'On a details page, the time left in the player bar at the bottom only belongs to the book shown in the bar. If the title there isn’t readable, the preview asks which book in progress it belongs to – or none.',
      'A finished book is ticked off automatically. If a screenshot only says “Finished”, that doesn’t change the listening calendar. With “Listen again” in the book you listen to it a second time.'
    ]
  },
  {
    t: 'Books to read',
    k: 'Besides audiobooks, printed books and e-books too – with pages instead of hours.',
    s: [
      'When adding a book, choose “📖 Read” at the top. Instead of the length in hours you enter the number of pages, instead of the narrator the translator.',
      'For e-books tick “E-book”; if your reader only shows percent, choose “Enter progress in percent” – the app converts to pages.',
      'Read on? Tap ☰ → “Update progress” (with both, choose “📖 Read”) and enter “up to page …”, “+ … pages” or for an e-book “up to … %”. The pages go into your reading log.'
    ],
    tip: [
      'Source for reading: bought, Kindle Unlimited, subscription, library, borrowed or other. The platform (Kindle, Tolino …) is set for e-books under “Edition”; in the plan, “Kindle Unlimited” filters your KU books.',
      'Audiobooks and books to read are never added together: minutes stay minutes, pages stay pages.',
      'In the plan, each month shows its own “📖 Reading” line under the listening numbers. “Reschedule” spreads both tracks, each with its own pace – the app measures your reading pace from the reading log (at first the value you set). Above the plan, “Filter” lets you choose format, status, list and source, several at once if you like.',
      'Books in progress show “done approx. …” – estimated from your listening or reading pace.',
      'Stats: switch between “Listen”, “Read” and “Both” at the top (with both it starts on “Both”, your choice is remembered). “Both” turns pages into reading time using your pace (reading timer, otherwise about 30 pages per hour): listening + reading = BookTime – with a book calendar and stacked monthly columns. Achievements: separate reading levels by pages read and badges in the “Reading” group (pages, books, days in a row). Under Achievements → Overview you can set a yearly goal in books (Challenge) or start a stack quest with books you own but haven’t started. In stats, a month has a monthly collage.',
      'Monthly tasks for listening, reading or both: More → Reminders & extras → Rewards → “Monthly tasks for”. A change applies from next month. Reading tasks are e.g. a pages goal, reading days or finishing a book.',
      'Reading timer: in “Read today” tap “⏱ Start reading timer”. The time runs at the bottom; “Stop” asks for the page. From your sessions the app measures your reading pace in pages per hour.',
      'Reminders: switch on More → Reminders & extras → Reminders – for due dates, Spotify before renewal, Audible credits and new books of followed series. On Android as an installed app even when it’s closed, otherwise when you open it.',
      'Library or borrowed: “Due back on” appears under “More”. “📅 Add to calendar” saves a calendar file with a reminder 2 days before. “Reschedule” moves borrowed books forward, and from 3 days before a note appears in the plan.',
      '“Do I have this already?”: from three letters in the search, a box shows whether you’ve already listened to or read the title, whether it’s in the plan or on a list.',
      'Series notes: a note on book 1 (“Who was who?”) appears at the top when you open book 2.'
    ]
  },
  {
    t: 'Planning and rescheduling',
    k: 'Months, pace, daily workload and being ahead or behind.',
    s: [
      'At the top you see how much is left to listen this month and what that means per day.',
      '“Reschedule” spreads open books again from today – by measured pace, your own value per day or a target date.',
      'Look at the preview first, then apply.'
    ],
    tip: [
      'Books marked “Fixed in this month” stay where they are when rescheduling.',
      'In the preview you can require a gap between books of a series (1 or 2 other books in between) and let gaps be filled from the wishlist.',
      'With ⋮⋮ you drag a book to another place; with ‹ › in the expanded header you move through the months.',
      '“AUD ✓” or “SPO ✓” means: you already own the book. The cover is on the left (can be switched off under More → Reminders & extras → Display).',
      'An omnibus with several books? Tick “Omnibus – split” when importing or tap “Split” in the book. You can take the list of books with lengths from a screenshot or as text (e.g. from a web page). Each book is planned on its own, and the app spreads the time left from Audible automatically.',
      'Listening speed, Audible credits (also a membership pause), Spotify hours and the day they renew are set under More → For you and More → Subscriptions.',
      '↶ at the top undoes the last change.'
    ]
  },
  {
    t: 'Wishlist',
    k: 'Books for some day – without a fixed month.',
    s: [
      'In the 📋 Lists tab you collect books you’d like to listen to some day in the 🔖 wishlist.',
      'Change the order with ⋮⋮: the top is what you most want to listen to next.',
      '“Schedule …” brings a book into a month; in the book itself there’s “Move to wishlist”. Can’t decide? “🎲 Random book” rolls an open book for you.'
    ],
    tip: [
      'Search: the field above the list finds title, author, narrator, series and genre – under 📋 Lists in wishlist, wishes and received (there also who gave it). The search term stays when you switch.',
      'Wishlist filters: All, 🎁 Wish, Purchased, Not bought yet. When searching or filtering, the number still shows the real position; moving isn’t possible then.',
      'If the search in the plan only finds something on the wishlist, “… matches on the wishlist ›” appears at the top – tap it to jump there.',
      'Wishlist books don’t count in the plan, the stats, credits and allowance, or achievements. In series they do count.',
      'When importing: choose “🔖 on the wishlist” under “Schedule new books”.',
      'Many books at once: at the bottom of the wishlist, “Move books from the plan here” – e.g. everything from a certain month.',
      'When rescheduling, “Fill gaps from the wishlist” fills free time of 3 hours or more with the top matching book.',
      'For printing or Excel: More → Data & backup → Export → “Wishlist”. The list is grouped by series.'
    ]
  },
  {
    t: 'Gift list and gifts',
    k: 'Collect audiobook wishes, send them to your family and see who gave you what.',
    s: [
      'Tick “🎁 On my gift list” in a book – that works for any book you don’t own yet, in the plan or on the wishlist.',
      'Under 📋 Lists → “🎁 Wishes” you see all wishes.',
      '“Share gift list”: the first time the app asks “Who is the list for?”. Each list is for one person or group – it only holds what you tick. Change the order with ↑ ↓; “Share” opens e.g. WhatsApp.',
      'After sharing, the app asks “List sent?”. With “Yes” it remembers the date. If a book is already on a list you sent, it shows ⚠ and asks before sharing: “Remove” or “Share anyway” – so nothing is given twice.',
      'Received one? Tap “🎁 Received as a gift” in the book and enter who it was from and when, if you like. The book then counts as owned.',
      'Under 📋 Lists → “💝 Received” you see all gifts by person, with “Filter” also by year or from just one person. A thank-you as image and text to share is under “💬 Thanks”.',
      'Finished a gifted book? After ticking it off, the app asks “How was it?”. “Write a message” opens an image with cover and stars and a text you can still change – “What I especially liked” comes from your thoughts on the book.'
    ],
    tip: [
      'In the thank-you window you choose what you’re thanking for: “Not thanked yet”, a specific gift date or single books by tick. The app remembers the greeting per person.',
      'After sharing, the app asks “Said thanks?” – with “Yes” it remembers the books, and next time they’re not preselected. In the book you can also set or undo “thanked” by hand.',
      'Under 📋 Lists → “💬 Thanks” you see for each person first where a thank-you is still missing, then “How was it?” with the open replies, and below, folded up, what is done. In the “Reply” window the book you just finished is selected; add others by tick. “Show stars” removes the stars from image and text. Afterwards the app remembers the date. The reminder can be switched off under More → Reminders & extras → Display.',
      'When entering a name, the app suggests names you’ve used before; “christina” automatically becomes “Christina”. To change name or date later: tap “change” next to the gift in the book.',
      'In the plan, the search also finds who gave you a book. The table (More → Data & backup → Export) has the columns “Gift from” and “Gifted on”.',
      '“Your lists” shows all gift lists with the number of wishes, when they were sent and whether books are duplicated – tap to open the list to view and share.',
      'If a wish lacks narrator or length, the app shows this when sharing; tap to open the book and add it.',
      'The text includes narrator, length and a search link to Audible or Spotify – so people find exactly your edition. The note “Please exactly this edition” can be switched off.',
      'The app remembers the order for sharing; “Sort automatically” restores the basic order (wishlist first, then by month).',
      'More lists: choose “＋ New list …” at the top when sharing. New wishes go on no list – in the share window they appear under “New – not on any list yet”; “tick all” adds them in one go.',
      'For printing or as a table: More → Data & backup → Export → “🎁 Wishes” and choose “All wishes” or a list – in their order, with covers if you like.'
    ]
  },
  {
    t: 'Stats and listening calendar',
    k: 'Overview, history, breakdown and your listening days.',
    s: [
      'In the Stats tab, switch between overview, history and breakdown.',
      'Choose the period: month, quarter, year, all time or your own period.',
      'In the listening calendar tap a day to see how much you listened. If the value is wrong, tap “Correct” (last 60 days).',
      'Under history, tap a bar: planned and listened hours appear below it, and “Show in plan” jumps to the month.',
      'Under history, “Listening pace” shows your book hours per day over the last 12 months; under breakdown you see on which weekdays you listen most.',
      'Highlights shows your 4 and 5 star books with your thoughts – for a year also as a best-of list to share.',
      'Under 🏅 Tiers you rank finished books, narrators, authors or series in your own tier lists – one list per criterion (overall, suspense, ending, characters, narrators, covers, series or free). Tap and pick a row, or drag; “Overall” starts from your stars. Under “Edit” you rename the rows (2 to 7) and choose period (month, year, last 12 months or custom), series, genre, author or tag; “Share as image” turns it into a picture. The book window shows a book’s places, and after ticking off a book the message offers “Rank”.'
    ],
    tip: [
      'At the start of a month there’s a review of the previous month – also as an image to share.',
      '“Compare with previous period” shows whether you listened more or less.',
      'Spending: if you enter a price under “More” in a book or the subscription costs under More → Subscriptions, the overview shows “💶 Spending” for the period – with the average per finished book. Subscriptions count only up to the current month, paused Audible months not at all.',
      '“＋ Other spending” (in the spending box and under More → Subscriptions): enter extra credits, direct Audible purchases and other purchases with amount and date. If a purchase belongs to a book that already has a price, it counts only once.',
      '“🛒 Bought” for a book on the wishlist or in the book window: Audible with a credit, Audible with money or elsewhere, with price, date and shop. The book is then owned, ↶ takes everything back. “Breakdown” in the spending box shows spending per month, the cost per hour listened and what a credit costs on average.',
      'The blue box uses your pace over the last 14 or 30 days. If there is too little data, it gives no date.',
      '“🖼️ Share as image” turns your month plan, reviews and stats into an image, as a story or a square, with a QR code to the app if you like. Notes and your own lists are only included if you tick the box. In the plan the button is under “Details”.'
    ]
  },
  {
    t: 'Series',
    k: 'Progress of every series, filtered by in progress, planned, paused or completed.',
    s: [
      'Enter the series with its number in the book, e.g. “Inkworld 3”.',
      'In the Series tab you see how far you are in each series.',
      'The filters In progress, Planned, Paused and Completed keep things clear.'
    ],
    tip: [
      'If a book is missing from your plan, the series shows “missing from the plan”. Books on the wishlist don’t count as missing.',
      'Had enough of a series? Tap “Pause” or “End” in the series – then there are no more notes. You can move books still scheduled to the wishlist at the same time.',
      'Follow a series: choose “🔔 Follow → wishlist” or “→ gift list” in the series. An announced book (“Release date” in the book) goes there by itself on release day. “＋ Next book announced” creates it with series and number.',
      'At the top of the Series tab, “Coming soon” appears – “📆 Show all” opens the release calendar with all upcoming dates from your plan, wish list and followed series by month, and where each book sits in your plan – with 📅 for your calendar. Comic issues from League of Comic Geeks bring their release date along.',
      'Find the next book: in the series, tap “🔎 Find book … in catalogues”. BuchZeit asks Google Books, Open Library and the German National Library – only when you tap, no AI. Put a matching book on your wishlist or a gift list; if it isn’t out yet, it shows up under “Coming soon” right away. Only this device remembers when you last checked.'
    ]
  },
  {
    t: 'Achievements',
    k: 'Monthly tasks, jokers, badges and levels.',
    s: [
      'At the start of a month you choose your third task – the harder, the better the joker odds.',
      'If you complete all three tasks, you draw a joker.',
      'Badges and levels come by themselves with every finished book.'
    ],
    tip: [
      'ⓘ on the monthly tasks shows the rules with your personal status.',
      'Not in the mood for tasks? Pause or switch them off completely in More → Reminders & extras → Rewards.'
    ]
  },
  {
    t: 'Export, print and Excel',
    k: 'Plan, wishlist and wishes as a list or table.',
    s: [
      'More → Data & backup → Export: choose at the top what to export – plan, wishlist, 🎁 wishes (with several lists, the list below) or everything.',
      '“As list (print)” saves a page for printing: open it in the browser, then print or save as PDF. With “With covers” small covers are included.',
      '“As table (Excel)” saves a CSV file. The column “Area” says whether a book is in the plan, on the wishlist or on a gift list; “List” names the gift list.',
      'Edit in Excel, save as CSV and bring it back with “Load table”.',
      'Moving from another app: export your library as CSV in Goodreads, StoryGraph or League of Comic Geeks and open it here with “Load table”. The app recognises the format, shows “already there · new · changed” and only applies after “Apply”.'
    ],
    tip: [
      'From other apps: books you’ve read go into the month you finished them, “want to read” onto the wishlist, comic issues with a later release date into their release month. For books already there, the app only fills empty fields, moves the status forward and takes the rating.',
      'Books to read have their own columns in the table: medium, format, translator, due back, pages and “at page”. The column “Genre” comes in the chosen language and is recognised in every language.',
      'When loading, the column “Area” counts: “Wishlist” puts a book on the wishlist, “Plan” with year and month schedules it.',
      'For “Gift” rows the app takes the order and selection of the named gift list. Wishes without a row are no longer on that list afterwards; a new list name creates a new list, a new title a new wish on the wishlist.',
      'With “Everything”, a book that is also a wish appears twice in the table: once under plan or wishlist, once under gift.',
      'Older tables without the column “Area” can still be loaded. Tables in German, English and Russian can all be loaded.'
    ]
  },
  {
    t: 'Data and devices',
    k: 'On the device, in your Google Drive, as a backup.',
    s: [
      'Without anything else, your data stays only on this device.',
      'For phone and computer: More → Data & backup → Saving → “Connect Google Drive”, once on each device.',
      'Now and then More → Data & backup → Backup → “Save backup”.',
      'Google gives the app the sign-in for only about an hour. After that the app doesn’t ask by itself but collects your changes on the device. To sync: More → Data & backup → Saving → “Sign in with Google” or “Sync now”.',
      'After 48 hours or 20 changes without a backup, a note at the bottom reminds you: “Sync now” (with Drive) or “Save backup”. A Drive sync counts as a backup. “Later” reminds you again only after 24 hours.'
    ],
    tip: [
      'The app only sees its own hidden folder in your Drive. If Drive has a short outage, it tries again later by itself.',
      'Covers are synced via Google Drive. They only go into the backup with the tick “With covers”; load a covers-only file via “Load backup”.',
      'Start over: bottom of More → “Reset” (achievements, plan or everything).',
      'Finding settings: More is grouped into six areas (For you, Add books, Data & backup, Subscriptions, Reminders & extras, Help); each shows its current state when collapsed. The search field at the top, e.g. “Spotify” or “backup”, opens the right place directly.',
      'Plan, wishlist or wishes for printing or Excel: More → Data & backup → Export.',
      'Light or dark and the text size (90 to 130%): More → at the top → Display. The choice applies to this device only and is not part of the backup. Images for sharing always look the same.',
      'Language: More → at the very top → Deutsch, English or Русский. On first start the app uses your browser’s language. Tables from “Export” can be loaded again in any of these languages.'
    ]
  }
];
