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

**Was es macht**
- `api/google.js` (Vercel-Funktion, `GET /api/google`) holt aus dem Google-Profil Note, Anzahl der Bewertungen, die »Bewertung der Woche« und die Öffnungszeiten.
- Bewertung der Woche: die neueste Bewertung mit mindestens 4 Sternen und Text unter den bis zu fünf, die Google liefert (nach Relevanz). Sie wechselt montags.
- Öffnungszeiten der nächsten sieben Tage, je Tag in dieser Reihenfolge: Sonderöffnungszeiten im Google-Profil, feste Schließtage (`GESCHLOSSEN`, wie `api/anfrage.js`), NRW-Feiertag oder NRW-Schulferien (dann Ferienzeiten), sonst die regulären Zeiten von Google.
- `js/google.js` setzt die Daten ein, erst wenn Bewertungen oder Öffnungszeiten in Sicht kommen. `js/infos.js` lädt es auf allen Seiten mit Gerüst (und /gutschein/), die Seiten unter `/ga/` mit Bewertungen oder Öffnungszeiten (`/ga/ratingen/`, `/ga/kart/`, `/ga/gutscheine/`) binden es selbst ein.
- Wo es wirkt (Fork-Branch `kernaenderungen-bestehende-seiten`, 22.12.2026, nur wo der Abschnitt schon da war):
  - Bewertungen mit Stern und Live-Daten (`data-google="bewertungen"`): Ortsseiten, Startseite, JGA, Teamevent, Geburtstag, Über uns, /ga/ratingen/. Stil in `css/seite.css`.
  - Öffnungszeiten-Abschnitt mit Woche (`data-google="zeiten"`): Ortsseiten und /ga/ratingen/.
  - Quick Infos und »Heute geöffnet« (`#today-open` auf /ga/kart/ und /ga/gutscheine/): `GET /api/google?nur=zeiten`. Dieser Aufruf fragt Google **nicht**, sondern liefert die festen Zeiten mit NRW-Ferien, Feiertagen und Schließtagen (bis Mitternacht im CDN). Abgerufen wird erst, wenn die Quick Infos aufgehen bzw. die Zeile in Sicht kommt. Abweichende Tage stehen in den Quick Infos mit Datum.
- Ohne Schlüssel oder wenn Google nicht antwortet: feste Zeiten plus Ferien und Feiertage, die Bewertungen bleiben wie in `_geruest/stimmen.json`. Der feste Text steht immer im HTML (wichtig für KI-Suchen ohne JavaScript).

**Einrichtung (einmalig, Admin)**
1. Google Cloud Console: Projekt wählen oder anlegen und ein Abrechnungskonto verknüpfen. Die Places API läuft nur mit aktivierter Abrechnung.
2. »Places API (New)« aktivieren (nicht die alte »Places API«).
3. API-Schlüssel anlegen (Google Maps Platform → Schlüssel und Anmeldedaten):
   - API-Einschränkung: nur »Places API (New)«.
   - Anwendungseinschränkung: geht hier nicht sinnvoll, weil Vercel-Funktionen wechselnde IP-Adressen haben. Der Schlüssel bleibt darum nur auf dem Server (Vercel-Variable), nie im Browser, nie im Repo.
4. Kontingent begrenzen: Google Maps Platform → Kontingente → Places API (New), Abrufe für Place Details pro Tag auf **32** setzen (1.000 kostenlose Abrufe im Monat geteilt durch 31, Empfehlung von Google). Dazu eine Budget-Warnung in der Cloud-Abrechnung. Ein Budget allein stoppt keine Kosten.
5. Vercel → Projekt → Settings → Environment Variables:
   - `GOOGLE_PLACES_KEY` = der Schlüssel (Production und Preview)
   - `GOOGLE_PLACE_ID` (optional) = Place-ID des Profils, Standard `ChIJm8oliZbJuEcRxrACm8RJ8fE`
   Danach neu deployen.
6. Test: `https://battlekart-ratingen.de/api/google` muss `"quelle":"google"` und unter `bewertungen` Note und Anzahl zeigen. Steht dort `"quelle":"fest"`, Schlüssel, Freischaltung und Kontingent prüfen. Die Vercel-Logs nennen den Statuscode von Google (»Google-Daten: …«).

**Kosten** (Google-Preisliste, Stand 22.12.2026)
- Ein Abruf mit Bewertungen zählt als »Place Details Enterprise + Atmosphere«: 1.000 Abrufe im Monat kostenlos, danach 25 US-Dollar je 1.000.
- Jeder Seitenaufruf, bei dem Bewertungen oder ein Öffnungszeiten-Abschnitt in Sicht kommen, ist ein Abruf (Zwischenspeichern ist nicht erlaubt, siehe unten). Das gilt für alle Seiten mit Bewertungen zusammen, auch Startseite und /ga/ratingen/. Mit 32 pro Tag bleibt es kostenlos. Ist das Kontingent aufgebraucht, antwortet Google mit 429 und die Seiten zeigen für den Rest des Tages die festen Werte (Ferien und Feiertage stimmen trotzdem). Quick Infos und »Heute geöffnet« zählen nicht mit.
- Wer mehr Live-Abrufe will, hebt das Tageskontingent an und zahlt ab dem 1.001. Abruf im Monat.

**Google-Vorgaben (schon eingebaut, Richtlinien der Places API, Stand 22.12.2026)**
- Kein Zwischenspeichern: Die Nutzungsbedingungen erlauben das nur für die Place-ID. Antwort mit Google-Daten: `Cache-Control: private, no-store`. Antwort ohne Google-Daten: eine Stunde im CDN.
- Quelle: Text »Google Maps« (`translate="no"`) unter den Bewertungen und bei den Öffnungszeiten.
- Bewertung: Autor mit Link zum Profil, Link »auf Google Maps ansehen« zur Bewertung, Satz dazu, wie die Bewertung ausgewählt wird.
- Kein Autorenbild, damit der Browser nichts von Google-Servern lädt. Texte von Google nur als Text, nie als HTML.

**Datenschutz**
- Der Browser fragt nur die eigene Funktion `/api/google`. Google wird vom Server aus gefragt, ohne Daten der Besucher. Google-Links öffnen sich erst beim Klick. Bitte trotzdem prüfen, ob die Datenschutzerklärung einen Satz dazu braucht.

**Gesperrte Dateien**
- `js/google.js` (neu) und `js/infos.js` (Nachlader am Dateiende) liegen in `js/`. Die PR-Prüfung meldet sie, du gibst als Admin frei. `api/google.js` ist nicht gesperrt.

**Pflege**
- NRW-Ferien stehen bis April 2030 in `api/google.js` (Quelle: Schulministerium NRW, Ferienordnung). Danach ergänzen. Feiertage werden berechnet.
- Feste Schließtage (`GESCHLOSSEN`) zusammen mit `api/anfrage.js` pflegen.
- Feste Zeiten (`REGULAER`, `FERIEN_ZEITEN`) gelten nur ohne Google-Daten. Ändern sie sich, auch den festen Text in `_inhalt/<ortsseite>.html` und `js/infos.js` anpassen.
- Bewertungsblock der Ortsseiten: `<div data-google="bewertungen">` um `<bk-vertrauen>`. Stern vor der Note und Quellenzeile per Stil im Inhalt.
