/* Anfrageformular der Kampagnenseite /ga/ratingen/ (Vercel-Funktion, Versand über Resend, Johannes 14.12.2026)
   Nimmt die Anfrage als JSON an, prüft sie und schickt sie über die Resend-API (https://resend.com) an das Center.
   Einrichtung:
     1. In Resend die Absender-Domain hinzufügen und per DNS bestätigen (Region am besten EU).
     2. In Resend einen API-Schlüssel nur mit Sende-Recht anlegen.
     3. In Vercel (Settings → Environment Variables) eintragen, danach neu deployen:
          RESEND_API_KEY       der Schlüssel (re_…)
          ANFRAGE_ABSENDER     Absender auf der bestätigten Domain, z. B. »BattleKart Anfrage <anfrage@example.de>«
          ANFRAGE_EMPFAENGER   optional: Empfänger (Standard: info@duesseldorf-ratingen.battlekart.com)
   Fehlt RESEND_API_KEY oder ANFRAGE_ABSENDER, antwortet die Funktion mit 503. Die Seite öffnet dann das Mailprogramm
   mit allen Angaben. Keine Abhängigkeiten (nur Node-Bordmittel), keine Speicherung: Die Anfrage geht nur per Mail raus. */
'use strict';

const EMPFAENGER_STANDARD = 'info@duesseldorf-ratingen.battlekart.com';
// Nur für lokale Tests mit einem Stellvertreter-Server, im Betrieb nicht setzen
const RESEND_URL = (process.env.RESEND_API_URL || 'https://api.resend.com').replace(/\/+$/, '') + '/emails';
// Runden pro Spieler: 1 bis 6, je 15 Minuten (Johannes 11.12.2026)
const RUNDEN = { '1': '1 Runde (15 Min.)', '2': '2 Runden (30 Min.)', '3': '3 Runden (45 Min.)',
  '4': '4 Runden (60 Min.)', '5': '5 Runden (75 Min.)', '6': '6 Runden (90 Min.)' };
// Geschlossene Tage (Johannes 11.12.2026), gleiche Liste wie im Formular-Skript der Seite
const GESCHLOSSEN = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01'];
const EMAIL = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]{2,}$/;

function antwort(res, status, daten) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(daten));
}

/* Körper lesen: Vercel liefert req.body schon geparst, sonst selbst lesen (max. 8 KB) */
async function koerper(req) {
  let b;
  try { b = req.body; } catch (e) { return null; }
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  let roh;
  if (typeof b === 'string' || Buffer.isBuffer(b)) {
    roh = String(b);
  } else {
    const teile = [];
    let laenge = 0;
    for await (const stueck of req) {
      laenge += stueck.length;
      if (laenge > 8192) return null;
      teile.push(stueck);
    }
    roh = Buffer.concat(teile).toString('utf8');
  }
  try { return JSON.parse(roh); } catch (e) { return null; }
}

const wert = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const heuteBerlin = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); // JJJJ-MM-TT

/* Prüfen: gibt { fehler } oder die bereinigten Angaben zurück */
function pruefen(d) {
  const a = {
    email: wert(d.email), spieler: wert(d.spieler), runden: wert(d.runden), datum: wert(d.datum), start: wert(d.start),
  };
  if (a.email.length > 120 || !EMAIL.test(a.email)) return { fehler: 'Bitte prüft die E-Mail-Adresse.' };
  const spieler = Number(a.spieler);
  if (!/^\d{1,3}$/.test(a.spieler) || spieler < 1 || spieler > 500) return { fehler: 'Bitte gebt die Anzahl der Spieler an (1 bis 500).' };
  if (!Object.prototype.hasOwnProperty.call(RUNDEN, a.runden)) return { fehler: 'Bitte wählt die Runden pro Spieler.' };
  const tag = new Date(a.datum + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.datum) || isNaN(tag) || tag.toISOString().slice(0, 10) !== a.datum) return { fehler: 'Bitte wählt ein Datum.' };
  const heute = heuteBerlin();
  const grenze = String(Number(heute.slice(0, 4)) + 2) + heute.slice(4);
  if (a.datum < heute || a.datum > grenze) return { fehler: 'Bitte wählt ein Datum ab heute.' };
  if (GESCHLOSSEN.includes(a.datum)) return { fehler: 'An diesem Tag haben wir geschlossen. Sucht euch gern einen anderen aus.' };
  // Startzeit 10:00 bis 21:30 in halben Stunden (Johannes 11.12.2026: nur Start, kein Ende)
  if (!/^(1\d|2[01]):(00|30)$/.test(a.start)) return { fehler: 'Bitte wählt eine Startzeit.' };
  a.spieler = spieler;
  return { angaben: a };
}

function datumLang(iso) {
  const [j, m, t] = iso.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, t, 12)).toLocaleDateString('de-DE', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
  });
}

function nachrichtBauen(a) {
  const datum = datumLang(a.datum);
  const betreff = 'Anfrage: ' + a.spieler + ' Spieler am ' + datum + ', ' + a.start + ' Uhr';
  const text = [
    'Neue Anfrage über die Kampagnenseite /ga/ratingen/',
    '',
    'E-Mail:             ' + a.email,
    'Datum:              ' + datum,
    'Startzeit:          ' + a.start + ' Uhr',
    'Anzahl Spieler:     ' + a.spieler,
    'Runden pro Spieler: ' + RUNDEN[a.runden],
    '',
    'Auf der Seite steht: Antwort innerhalb von 48 Stunden.',
    'Einfach auf diese Mail antworten, die Antwort geht direkt an ' + a.email + '.',
  ].join('\n');
  return { betreff, text };
}

/* Versand über die Resend-API (POST /emails), mit Zeitlimit */
async function resendSenden(o) {
  const ctrl = new AbortController();
  const uhr = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + o.schluessel, 'Content-Type': 'application/json', 'User-Agent': 'battlekart-anfrage' },
      body: JSON.stringify({ from: o.von, to: [o.an], reply_to: o.antwortAn, subject: o.betreff, text: o.text }),
      signal: ctrl.signal,
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      // nur Status und Fehlertext von Resend, nie Schlüssel oder Angaben der Person
      throw new Error('Resend ' + r.status + ': ' + String(j.name || '') + ' ' + String(j.message || '').slice(0, 160));
    }
  } finally {
    clearTimeout(uhr);
  }
}

module.exports = async function anfrage(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return antwort(res, 405, { ok: false });
  }
  // Nur Anfragen von der eigenen Seite
  const herkunft = req.headers.origin;
  if (herkunft) {
    let host = '';
    try { host = new URL(herkunft).host; } catch (e) { /* ungültig */ }
    if (host !== req.headers.host) return antwort(res, 403, { ok: false });
  }
  if (Number(req.headers['content-length'] || 0) > 8192) return antwort(res, 413, { ok: false });

  const d = await koerper(req);
  if (!d || typeof d !== 'object') return antwort(res, 400, { ok: false, fehler: 'Die Anfrage war leer. Bitte noch einmal versuchen.' });
  // Falle für Spam-Bots: Menschen sehen das Feld nicht. Bots bekommen »ok«, es wird nichts verschickt.
  if (wert(d.website)) return antwort(res, 200, { ok: true });

  const geprueft = pruefen(d);
  if (geprueft.fehler) return antwort(res, 400, { ok: false, fehler: geprueft.fehler });

  const e = process.env;
  if (!e.RESEND_API_KEY || !e.ANFRAGE_ABSENDER) return antwort(res, 503, { ok: false, grund: 'nicht-eingerichtet' });
  const { betreff, text } = nachrichtBauen(geprueft.angaben);
  try {
    await resendSenden({
      schluessel: e.RESEND_API_KEY, von: e.ANFRAGE_ABSENDER, an: e.ANFRAGE_EMPFAENGER || EMPFAENGER_STANDARD,
      antwortAn: geprueft.angaben.email, betreff, text,
    });
  } catch (fehler) {
    console.error('Anfrage: Versand fehlgeschlagen:', fehler.message); // ohne Angaben der Person
    return antwort(res, 502, { ok: false, grund: 'versand' });
  }
  return antwort(res, 200, { ok: true });
};
