/* Live-Daten von Google für die Ortsseiten (Vercel-Funktion, GET /api/google), Johannes 22.12.2026
   Liefert Note, Anzahl und die »Bewertung der Woche« aus dem Google-Profil sowie die Öffnungszeiten der nächsten
   sieben Tage. Geladen von js/google.js, das nur auf Seiten mit data-google-Haken läuft.

   Einrichtung in Vercel (Settings → Environment Variables), danach neu deployen:
     GOOGLE_PLACES_KEY   API-Schlüssel aus der Google Cloud, »Places API (New)« freigeschaltet,
                         Schlüssel nur für diese API zulassen (erforderlich für Google-Daten)
     GOOGLE_PLACE_ID     optional, Standard: Profil BattleKart Düsseldorf-Ratingen
   Ohne Schlüssel antwortet die Funktion trotzdem: Öffnungszeiten aus den festen Werten unten (Stand Google-Profil
   01.12.2026) plus NRW-Ferien und -Feiertage, keine Bewertungen. Die Seite behält dann den Stand aus stimmen.json.

   Regeln (Johannes 22.12.2026):
   - Bewertungen: Note und Anzahl wie bei Google. »Bewertung der Woche«: die neueste Bewertung mit mindestens
     4 Sternen und Text, die vor Beginn der laufenden Woche (Montag 0 Uhr) geschrieben wurde. Sie wechselt also
     höchstens einmal pro Woche. Google gibt über die Schnittstelle bis zu fünf Bewertungen heraus.
   - Öffnungszeiten je Tag, in dieser Reihenfolge:
       1. Sonderöffnungszeiten aus dem Google-Profil für genau diesen Tag
       2. feste Schließtage (GESCHLOSSEN, gleiche Liste wie api/anfrage.js)
       3. NRW-Feiertag oder NRW-Schulferien: Ferienzeiten (FERIEN_ZEITEN)
       4. sonst die regulären Zeiten aus dem Google-Profil (ohne Schlüssel: REGULAER)
   Keine Zwischenspeicherung der Google-Daten: Die Nutzungsbedingungen der Places API erlauben das nur für die
   Place-ID (Stand 22.12.2026). Die Kosten begrenzt ein Tageskontingent in der Google Cloud (Empfehlung: 32 Abrufe
   pro Tag = kostenloses Monatskontingent von 1.000). Ist es erschöpft, antwortet Google mit 429 und die Funktion
   liefert die festen Werte. js/google.js fragt erst, wenn Bewertungen oder Öffnungszeiten in Sicht kommen.
   GET /api/google?nur=zeiten fragt Google gar nicht, sondern liefert nur die festen Zeiten mit NRW-Ferien, Feiertagen
   und Schließtagen. Das nutzen die Quick Infos und die Zeile »Heute geöffnet« auf Seiten ohne Bewertungen, damit das
   Google-Kontingent für Bewertungen und Öffnungszeiten-Abschnitte bleibt.
   Keine Abhängigkeiten, keine Speicherung. Anleitung für die Einrichtung: README, Abschnitt »Live-Daten von Google«. */
'use strict';

const PLACE_ID = process.env.GOOGLE_PLACE_ID || 'ChIJm8oliZbJuEcRxrACm8RJ8fE';
const FELDER = 'rating,userRatingCount,reviews,regularOpeningHours,currentOpeningHours,googleMapsUri';

/* Zeiten als [öffnet, schließt] in Minuten ab Mitternacht, null = geschlossen. 0 = Sonntag … 6 = Samstag */
const REGULAER = { 0: [600, 1260], 1: null, 2: [900, 1260], 3: [900, 1260], 4: [900, 1260], 5: [900, 1320], 6: [600, 1320] };
const FERIEN_ZEITEN = { 0: [600, 1260], 1: [600, 1260], 2: [600, 1260], 3: [600, 1260], 4: [600, 1260], 5: [600, 1320], 6: [600, 1320] };
const GESCHLOSSEN = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01'];

/* Schulferien NRW, erster und letzter Ferientag. Quelle: Ferienordnung des Schulministeriums NRW
   (schulministerium.nrw/service/ferienordnung-nrw-bis-2029-30, abgerufen 22.12.2026). Gilt bis April 2030,
   danach die nächste Ferienordnung hier eintragen. */
const FERIEN = [
  ['2026-10-17', '2026-10-31', 'Herbstferien'],
  ['2026-12-23', '2027-01-06', 'Weihnachtsferien'],
  ['2027-03-22', '2027-04-03', 'Osterferien'],
  ['2027-05-18', '2027-05-18', 'Pfingstferien'],
  ['2027-07-19', '2027-08-31', 'Sommerferien'],
  ['2027-10-23', '2027-11-06', 'Herbstferien'],
  ['2027-12-24', '2028-01-08', 'Weihnachtsferien'],
  ['2028-04-10', '2028-04-22', 'Osterferien'],
  ['2028-07-10', '2028-08-22', 'Sommerferien'],
  ['2028-10-23', '2028-11-04', 'Herbstferien'],
  ['2028-12-21', '2029-01-05', 'Weihnachtsferien'],
  ['2029-03-26', '2029-04-07', 'Osterferien'],
  ['2029-05-22', '2029-05-22', 'Pfingstferien'],
  ['2029-07-02', '2029-08-14', 'Sommerferien'],
  ['2029-10-15', '2029-10-27', 'Herbstferien'],
  ['2029-12-20', '2030-01-04', 'Weihnachtsferien'],
  ['2030-04-15', '2030-04-27', 'Osterferien'],
];

const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/* ---------- Datum (alles in Berliner Zeit, als JJJJ-MM-TT) ---------- */
const iso = (j, m, t) => `${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
const heuteBerlin = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
function sekundenBisMitternacht() { // Berliner Zeit, damit ein Zwischenspeicher nie über den Tageswechsel reicht
  const [h, m, s] = new Date().toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour12: false }).split(':').map(Number);
  return Math.max(60, 86400 - (h * 3600 + m * 60 + s));
}
function plusTage(isoDatum, n) {
  const d = new Date(isoDatum + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const wochentag = (isoDatum) => new Date(isoDatum + 'T12:00:00Z').getUTCDay();

/* Gesetzliche Feiertage NRW, Ostern nach der Gaußschen Osterformel (anonymer gregorianischer Algorithmus) */
function feiertage(j) {
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31), tag = ((h + l - 7 * m + 114) % 31) + 1;
  const ostern = iso(j, monat, tag);
  return {
    [iso(j, 1, 1)]: 'Neujahr',
    [plusTage(ostern, -2)]: 'Karfreitag',
    [plusTage(ostern, 1)]: 'Ostermontag',
    [iso(j, 5, 1)]: 'Tag der Arbeit',
    [plusTage(ostern, 39)]: 'Christi Himmelfahrt',
    [plusTage(ostern, 50)]: 'Pfingstmontag',
    [plusTage(ostern, 60)]: 'Fronleichnam',
    [iso(j, 10, 3)]: 'Tag der Deutschen Einheit',
    [iso(j, 11, 1)]: 'Allerheiligen',
    [iso(j, 12, 25)]: '1. Weihnachtstag',
    [iso(j, 12, 26)]: '2. Weihnachtstag',
  };
}
const ferienName = (d) => (FERIEN.find(([von, bis]) => d >= von && d <= bis) || [])[2] || null;

/* ---------- Google ---------- */
async function holeGoogle(schluessel) {
  const ab = new AbortController();
  const uhr = setTimeout(() => ab.abort(), 6000);
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(PLACE_ID)}?languageCode=de&regionCode=DE`, {
      headers: { 'X-Goog-Api-Key': schluessel, 'X-Goog-FieldMask': FELDER },
      signal: ab.signal,
    });
    if (!r.ok) throw new Error('Google antwortet mit ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(uhr);
  }
}

/* Google-Zeitraum → Minuten; Schließen nach Mitternacht zählt als 24 Uhr plus */
function spanne(p) {
  if (!p || !p.open) return null;
  const auf = (p.open.hour || 0) * 60 + (p.open.minute || 0);
  if (!p.close) return [0, 1440]; // rund um die Uhr
  let zu = (p.close.hour || 0) * 60 + (p.close.minute || 0);
  if (p.close.day !== p.open.day || zu <= auf) zu += 1440;
  return [auf, zu];
}

function regulaerAusGoogle(g) {
  const per = g && g.regularOpeningHours && g.regularOpeningHours.periods;
  if (!Array.isArray(per) || !per.length) return null;
  const z = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  per.forEach((p) => { if (p.open && typeof p.open.day === 'number') z[p.open.day] = spanne(p); });
  return z;
}

/* Sondertage aus currentOpeningHours: { 'JJJJ-MM-TT': [auf, zu] | null } */
function sondertageAusGoogle(g) {
  const c = g && g.currentOpeningHours;
  if (!c || !Array.isArray(c.specialDays) || !c.specialDays.length) return {};
  const tage = {};
  c.specialDays.forEach((s) => { if (s.date) tage[iso(s.date.year, s.date.month, s.date.day)] = null; });
  (c.periods || []).forEach((p) => {
    const d = p.open && p.open.date;
    if (!d) return;
    const k = iso(d.year, d.month, d.day);
    if (k in tage) tage[k] = spanne(p);
  });
  return tage;
}

function bewertungDerWoche(g, heute) {
  const liste = (g && Array.isArray(g.reviews) ? g.reviews : [])
    .map((r) => ({
      sterne: r.rating,
      zeit: r.publishTime || '',
      text: ((r.originalText && r.originalText.languageCode === 'de' ? r.originalText.text : (r.text && r.text.text)) || '').trim(),
      name: (r.authorAttribution && r.authorAttribution.displayName) || '',
      autorLink: (r.authorAttribution && r.authorAttribution.uri) || '',
      link: r.googleMapsUri || '',
    }))
    .filter((r) => r.sterne >= 4 && r.text && r.name)
    .sort((a, b) => (a.zeit < b.zeit ? 1 : -1));
  if (!liste.length) return null;
  const montag = plusTage(heute, -((wochentag(heute) + 6) % 7)); // Beginn der laufenden Woche
  const r = liste.find((x) => x.zeit.slice(0, 10) < montag) || liste[liste.length - 1];
  let text = r.text.replace(/\s+/g, ' ');
  if (text.length > 320) text = text.slice(0, 320).replace(/\s+\S*$/, '') + ' […]';
  const d = new Date(r.zeit);
  const monat = isNaN(d) ? '' : `${MONATE[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const https = (u) => (/^https:\/\//.test(u) ? u : '');
  return { sterne: r.sterne, text, name: r.name, monat, autorLink: https(r.autorLink), link: https(r.link) };
}

/* ---------- Antwort ---------- */
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    return res.end(JSON.stringify({ ok: false }));
  }
  const schluessel = process.env.GOOGLE_PLACES_KEY;
  const nurZeiten = /[?&]nur=zeiten(&|$)/.test(req.url || '');
  let g = null;
  if (schluessel && !nurZeiten) {
    try { g = await holeGoogle(schluessel); } catch (fehler) { console.error('Google-Daten:', fehler.message); }
  }

  const heute = heuteBerlin();
  const regulaer = regulaerAusGoogle(g) || REGULAER;
  const sonder = sondertageAusGoogle(g);
  const tage = [];
  for (let n = 0; n < 7; n++) {
    const d = plusTage(heute, n), wt = wochentag(d);
    const feiertag = feiertage(Number(d.slice(0, 4)))[d] || null;
    const ferien = ferienName(d);
    let art = 'normal', name = null, zeit = regulaer[wt];
    if (d in sonder) { art = 'sonder'; zeit = sonder[d]; name = feiertag || ferien; }
    else if (GESCHLOSSEN.includes(d)) { art = 'geschlossen'; zeit = null; name = feiertag || ferien; }
    else if (feiertag) { art = 'feiertag'; zeit = FERIEN_ZEITEN[wt]; name = feiertag; }
    else if (ferien) { art = 'ferien'; zeit = FERIEN_ZEITEN[wt]; name = ferien; }
    tage.push({ datum: d, tag: TAGE[wt], art, name, zeit });
  }

  let bewertungen = null;
  if (g && typeof g.rating === 'number' && typeof g.userRatingCount === 'number') {
    bewertungen = {
      sterne: g.rating.toFixed(1).replace('.', ','),
      anzahl: g.userRatingCount,
      woche: bewertungDerWoche(g, heute),
      profil: /^https:\/\//.test(g.googleMapsUri || '') ? g.googleMapsUri : '',
    };
  }

  // Google-Daten nie zwischenspeichern (Nutzungsbedingungen). Feste Werte eine Stunde im CDN, das schont auch
  // das Kontingent, wenn Google gerade nicht antwortet.
  res.setHeader('Cache-Control', g ? 'private, no-store'
    : `public, max-age=0, s-maxage=${Math.min(3600, sekundenBisMitternacht())}`);
  res.statusCode = 200;
  return res.end(JSON.stringify({
    ok: true,
    quelle: g ? 'google' : 'fest',
    stand: heute,
    bewertungen,
    zeiten: { regulaer, ferien: FERIEN_ZEITEN, tage },
  }));
};
