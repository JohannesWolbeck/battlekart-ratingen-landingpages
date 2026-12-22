# BattleKart Düsseldorf-Ratingen – Google-Ads-Landingpage

Entwurf, nicht für die Google-Suche gedacht (`noindex`). Ziel der Seite: Buchung.

- `ga/kart/index.html` – Kart-Seite inkl. Preisrechner (bis 11.11.2026 `index.html`). Anzeigen-Varianten über `?anlass=jga | geburtstag | firma | weihnachtsfeier | freunde`.
- `ga/gutscheine/index.html` – Gutschein-Seite für die Gutschein-Kampagne (noindex), Ziel: Gutschein kaufen. Überschrift je Anzeigengruppe über `?gruppe=kart | gamer | erlebnis | lastminute`. Klick auf »Gutschein kaufen« meldet die Conversion »LP Klick Gutschein kaufen« (Label `gutschein` in `BK_ADS`, seit 16.11.2026).
- `impressum.html`, `datenschutz.html` – Vorlagen, Stellen mit [ANPASSEN] vor dem Livegang füllen.
- `fonts/`, `img/` – Schriften und Bilder lokal (kein Abruf bei Google Fonts).
- Tracking: Google Tag Manager lädt erst mit eingetragener ID (`window.BK_GTM_ID`) und nach Einwilligung (Consent Mode v2).

Stand: 15.10.2026

## Unterseiten

SEO-Unterseiten liegen als `/<slug>/index.html` und werden aus Tamys HTML gebaut: `node werkzeuge/bauen.mjs --slug gutschein --quelle tamy.html` nimmt nur den Inhalt (`<main>`, sonst `<body>`, ohne Skripte, Header und Footer) und setzt ihn in `_geruest/seite.html` ein (Kopf, Tracking, Einwilligung, Header, Footer; CSS in `css/seite.css`). Danach `node werkzeuge/pruefen.mjs gutschein/index.html` und erst bei `"ok": true` committen. `sitemap.xml` und `robots.txt` schreibt bauen.mjs jedes Mal neu; `index.html` (Ads-Landingpage, `noindex`) bleibt unberührt.
Alle Ads-Seiten liegen unter `/ga/` (Bens Vorgabe 11.11.2026), damit `/` frei wird für die Startseite.
Übergang: `vercel.json` zeigt `/` per Rewrite (keine Weiterleitung, Adresse bleibt) auf `/ga/kart/`, damit die laufenden
Anzeigen mit Zieladresse `battlekart-ratingen.de/?anlass=…` weiterlaufen. Erst die Zieladressen in Google Ads auf
`/ga/kart/?anlass=…` umstellen, dann den Rewrite durch die Startseite ersetzen.
Bilder und Schriften immer mit absolutem Pfad (`/img/…`, `/fonts/…`).

Stand: 11.11.2026

## Anlass-Seiten (seit 19.11.2026)

Strategie: `battlekart-ratingen.de` rankt nicht gegen `battlekart.com/de/duesseldorf-ratingen`. Hier stehen nur einzelne
Seiten für Anlässe und Geschenke, jede führt zum Buchen oder Gutscheinkauf auf battlekart.com. Keine Seite zielt auf
»Kartbahn Düsseldorf«, »BattleKart Düsseldorf« oder Kart-Preise. Preise und Öffnungszeiten werden verlinkt, nicht
abgeschrieben.

**Keine eigene Startseite (Ben, 19.11.2026; abgelöst am 30.11.2026, siehe »Startseite und Menü« unten).** Alles, was eine Startseite wäre, geht zu battlekart.com:
- `/` leitet auf `https://www.battlekart.com/de/duesseldorf-ratingen` um (`vercel.json`, vorläufige Weiterleitung).
  Ausnahme: Kommt der Aufruf mit `anlass`, `gclid`, `gbraid`, `wbraid` oder `utm_source`, wird weiter die Ads-Seite
  `/ga/kart/` ausgeliefert, damit Anzeigen mit der alten Zieladresse `/?anlass=…` weiterlaufen. Sobald alle Anzeigen
  auf `/ga/kart/` zeigen, kann die Ausnahme weg.
- Logo und Kopfzeile führen zu battlekart.com. Die Kopfzeile hat dieselben Punkte wie dort: Gut zu wissen, Spielmodi,
  Veranstaltungen, Geschenkkarten, F.A.Q., Kontakt (`css/nav.css`, Links im Gerüst und in `gutschein/index.html`).
- Untereinander verlinkt sind die eigenen Seiten im Fuß und im Abschnitt »Auch für«.
- Die Ads-Seiten unter `/ga/` haben kein Menü.

| Adresse | Quelle | Bauen |
|---|---|---|
| `/jga/` | `_inhalt/jga.html` | `node werkzeuge/bauen.mjs --slug jga --quelle _inhalt/jga.html` |
| `/teamevent/` | `_inhalt/teamevent.html` | `node werkzeuge/bauen.mjs --slug teamevent --quelle _inhalt/teamevent.html` |
| `/geburtstag/` | `_inhalt/geburtstag.html` | `node werkzeuge/bauen.mjs --slug geburtstag --quelle _inhalt/geburtstag.html` |
| `/gutschein/` | `gutschein/index.html` (eigenständige Seite mit Rechner, von Hand gepflegt) | – |

- Texte ändern: Datei in `_inhalt/` bearbeiten, bauen, `node werkzeuge/pruefen.mjs <slug>/index.html`.
- Strukturdaten: `<script type="application/ld+json">` in der Quelle bleibt beim Bauen erhalten (Fragen der Seite).

Stand: 19.11.2026

## Über uns, Impressum, Datenschutz, Bewertungen (seit 30.11.2026)

| Adresse | Quelle |
|---|---|
| `/ueber-uns/` | `_inhalt/ueber-uns.html` (Betreiber, Team, Halle, Bewertungen, Kontakt; nur im Fuß verlinkt, Kopfzeile bleibt wie battlekart.com) |
| `/impressum/` | `_inhalt/impressum.html` (Betreiber BattleKart Ratingen GmbH, Angaben von Johannes in der Notion-Karte, 03.12.2026) |
| `/datenschutz/` | `_inhalt/datenschutz.html` (Entwurf nach Stand der Technik; vor Livegang rechtlich prüfen lassen) |

- Bewertungsblock: `<bk-vertrauen [stimmen="team|freunde"] [ohne-betreiber] [hell]></bk-vertrauen>` im Inhalt setzt
  `_geruest/vertrauen.html` ein. Sterne, Anzahl und Zitate stehen in `_geruest/stimmen.json` (wörtlich aus dem
  Google-Profil, Kürzungen mit […]); `<bk-sterne></bk-sterne>` und `<bk-anzahl></bk-anzahl>` geben die Werte einzeln aus.
  Neue Zahl: stimmen.json ändern, alle Seiten neu bauen.
- Impressum, Datenschutz und AGB im Fuß aller Seiten (auch /gutschein/ und /ga/) zeigen auf die eigenen Seiten bzw. die AGB von battlekart.com.
- `pruefen.mjs` verlangt auf /impressum/ und /datenschutz/ keinen Buchungsknopf.

Stand: 30.11.2026

## Startseite und Menü (seit 30.11.2026 abends, ersetzt »Keine eigene Startseite« vom 19.11.)

Ben, 30.11.2026: Die Domain bekommt eine Startseite für Gruppen und Anlässe, das Menü führt auf die eigenen Seiten.

- `/` zeigt per Rewrite `start/index.html` (Quelle `_inhalt/start.html`, bauen mit `--slug start --pfad /`, prüfen mit
  `node werkzeuge/pruefen.mjs start/index.html --pfad /`). Thema: Gruppen und Anlässe, keine Begriffe der Sperrliste.
- Aufrufe von `/` mit `anlass`, `gclid`, `gbraid`, `wbraid` oder `utm_source` bekommen weiter die Ads-Seite `/ga/kart/`
  (noindex im HTML). Die Weiterleitung von `/` auf battlekart.com gibt es nicht mehr.
- Kopfzeile: Logo → `/`, Menü JGA, Teamevent, Geburtstag, Gutschein, Über uns, »Preise & Zeiten« (battlekart.com),
  Telefon, »Jetzt buchen« (battlekart.com). bauen.mjs setzt `aria-current="page"` auf den Menüpunkt der Seite.
  /gutschein/ hat dieselbe Kopfzeile von Hand.

Stand: 30.11.2026

## Startseite ausgebaut (30.11.2026)

Bausteine (Skripte im Gerüst, jedes prüft, ob seine Elemente da sind; ohne JavaScript bleibt alles lesbar):
- `.kopf__video[data-video][data-video-breit]`: Video im Seitenkopf (Start, Über uns), lädt nur bei passender Verbindung.
- `.anlass-leiste`: mitlaufende Leiste der Anlässe (nur Desktop), markiert den Abschnitt im Bild (`aria-current`).
- `#planer`: Gruppenplaner, rechnet nur mit festen Angaben (bis 12 pro Rennen, 15 Min. pro Spiel), keine Preise.
- `#modi`: Spielmodi-Wähler (Tabs), die sieben Spiele in Ratingen laut battlekart.com.
Bewegung nur, wo sie etwas zeigt oder bedient wird; keine Einblend-Effekte (Bens Gestaltungsregeln); bei reduzierter Bewegung aus.

## Ratgeber als Blog (30.11.2026)

Ben: »Das sollen ja Beiträge werden, also Blogs die wir hinzufügen und auf der Startseite sollen die neusten sein«.
- Beitrag = `_inhalt/ratgeber/<name>.html` → `/ratgeber/<name>/`. Im Kopf der Quelle: `<title>`, `<meta name="description">`,
  `<meta name="datum" content="JJJJ-MM-TT">`, `<meta name="teaser">`, `<meta name="bild">`, `<meta name="bild-alt">`; im Text `<h1>` und `<bk-datum></bk-datum>`.
  Vorlage: `_inhalt/ratgeber/vor-dem-ersten-rennen.html`.
- Danach `node werkzeuge/ratgeber.mjs`: baut Übersicht `/ratgeber/`, alle Beiträge und die Startseite und prüft jede Seite.
- Startseite `#gut-zu-wissen` zeigt die drei neuesten (`<bk-ratgeber anzahl="3">`), `/ratgeber/` alle, unter jedem Beitrag »Mehr im Ratgeber« (`<bk-ratgeber weitere>`, erst ab zwei Beiträgen).
- Strukturdaten automatisch: BlogPosting je Beitrag; FAQPage aus `<div class="ratgeber__frage"><h3>Frage</h3><p>…</p></div>`.
- Kein Datum über Überschriften (Bens Regel: keine Eyebrows); auf Karten steht es unten neben »Weiterlesen«.
- Themen nur mit Nachfrage (Keyword-Sheet) und belegten Angaben; Sperrliste der Domain gilt auch hier. Keine Preise, keine Altersangaben.

## Reels der Halle (01.12.2026)

Ben 01.12.2026: »Ich würde dann direkt Reels auf den Seiten zeigen. Nicht direkt abspielen, aber die Verbindung zeigen, wir sind ja auf Insta, Facebook und Tiktok sehr aktiv vertreten«

- Im Bewertungsblock (`<bk-vertrauen>`) stehen unter den Google-Stimmen vier Reels als Vorschaubild (Handy: zwei) und die Knöpfe zu Instagram, TikTok und Facebook. Kein Einbettungscode, keine Cookies: die Bilder liegen in `img/reels/`, jedes verlinkt auf das Reel.
- Auffrischen: `node werkzeuge/reels.mjs` (holt die neuesten Reels über Apify, wenige Cent), danach `node werkzeuge/ratgeber.mjs` und die übrigen Seiten neu bauen.
- Reels mit Preisen oder Rabatten in der Beschreibung fliegen automatisch raus. Steht ein Preis nur im Vorschaubild, die ID in `_geruest/reels.json` unter `ausschliessen` eintragen. Nach jedem Lauf die Bilder ansehen.
- Auswahl je Seite: Anlass-Thema der Seite zuerst (`stimmen="team"` → Firmenfeier, `stimmen="freunde"` → Gruppen), Reels eines anderen Anlasses und Date-Reels bleiben weg, sonst nach Aufrufen. `<bk-vertrauen ohne-reels>` lässt den Teil weg.

## Tickets im Menü und Quick Infos (01.12.2026)

Ben 01.12.2026: »Stadt eine Preise und Zeiten Seite zu machen würde ich das eher unter Tickets packen. Dazu wäre noch cool wenn an der Seite ein aufklappbares Feld für Quick Infos sind.«

- Menü: »Tickets« klappt auf (Online buchen, Preise & Öffnungszeiten auf battlekart.com, Gutschein). Gleich im Gerüst und in `gutschein/index.html`.
- Quick Infos: Lasche am rechten Rand, am Handy der i-Knopf in der unteren Leiste. Inhalt und Öffnungszeiten stehen nur in `js/infos.js` (Stile in `css/nav.css`). Keine Preise, nur der Link zu battlekart.com.
- Öffnungszeiten (Google-Profil 01.12.2026): Mo geschlossen, Di–Do 15–21, Fr 15–22, Sa 10–22, So 10–21. Ändern sie sich: `js/infos.js`, `var OPEN` im Gerüst, in `gutschein/` und `ga/`, Schema-Daten in `ga/`.

## Live-Daten von Google auf den Ortsseiten (22.12.2026, Johannes, Fork-Branch `seo-ortsseiten-prio1`)

- `api/google.js` (Vercel-Funktion, `GET /api/google`): Note, Anzahl und »Bewertung der Woche« aus dem Google-Profil, dazu die Öffnungszeiten der nächsten sieben Tage. Reihenfolge je Tag: Sonderöffnungszeiten im Google-Profil, feste Schließtage (wie `api/anfrage.js`), NRW-Feiertag oder NRW-Schulferien (dann Ferienzeiten), sonst reguläre Zeiten von Google. Ferienordnung NRW bis April 2030 eingetragen, Feiertage werden berechnet.
- Einrichtung: in der Google Cloud »Places API (New)« freischalten, API-Schlüssel nur für diese API zulassen, in Vercel als `GOOGLE_PLACES_KEY` eintragen und neu deployen. Antwort liegt einen Tag im CDN (wenige Abrufe im Monat). Ohne Schlüssel kommen nur die festen Zeiten plus Ferien und Feiertage, die Bewertungen bleiben wie in `stimmen.json`.
- `js/google.js` setzt die Daten ein. `js/infos.js` lädt es nur auf Seiten mit `data-google`-Haken nach (bisher nur die Ortsseiten), alle anderen Seiten bleiben unverändert. Ohne Antwort bleibt der feste Text stehen (wichtig für KI-Suchen, die kein Skript ausführen).
- Bewertungsblock der Ortsseiten: `<div data-google="bewertungen">` um `<bk-vertrauen>`, Stern vor der Note per Stil im Inhalt.
