/* Anfrageformular der Kampagnenseite /ga/ratingen/ (Vercel-Funktion, Versand über Resend)
   Nimmt die Anfrage als JSON an, prüft sie und schickt sie per Resend HTTP-API an das Center.
   Einrichtung in Vercel (Settings → Environment Variables), danach neu deployen:
     RESEND_API_KEY       API-Key aus Resend (erforderlich)
     ANFRAGE_ABSENDER     optional: verifizierte Absenderadresse bei Resend
                          (Standard: BattleKart Anfrage <anfrage@battlekart-ratingen.de>)
     ANFRAGE_EMPFAENGER   optional: Empfänger (Standard: info@duesseldorf-ratingen.battlekart.com)
   Ohne RESEND_API_KEY antwortet die Funktion mit 503. Die Seite öffnet dann das Mailprogramm mit allen Angaben.
   Keine Abhängigkeiten (nur Node-Bordmittel), keine Speicherung: Die Anfrage geht nur per Mail raus. */
'use strict';

const RESEND_URL = 'https://api.resend.com/emails';
const ABSENDER_STANDARD = 'BattleKart Anfrage <anfrage@battlekart-ratingen.de>';
const EMPFAENGER_STANDARD = 'info@duesseldorf-ratingen.battlekart.com';
// Runden pro Spieler: 1 bis 6, je 15 Minuten (Johannes 11.12.2026)
const RUNDEN = {
  '1': '1 Runde (15 Min.)',
  '2': '2 Runden (30 Min.)',
  '3': '3 Runden (45 Min.)',
  '4': '4 Runden (60 Min.)',
  '5': '5 Runden (75 Min.)',
  '6': '6 Runden (90 Min.)',
};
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
    email: wert(d.email),
    spieler: wert(d.spieler),
    runden: wert(d.runden),
    datum: wert(d.datum),
    start: wert(d.start),
    seite: wert(d.seite),
  };
  if (!/^\/[a-z0-9/_-]{0,60}$/i.test(a.seite)) a.seite = '/ga/ratingen/';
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

function absenderFormat(roh) {
  const s = wert(roh);
  if (!s) return ABSENDER_STANDARD;
  return s.includes('<') ? s : 'BattleKart Anfrage <' + s + '>';
}

function mailDaten(a, absender, empfaenger) {
  const datum = datumLang(a.datum);
  const subject = 'Anfrage: ' + a.spieler + ' Spieler am ' + datum + ', ' + a.start + ' Uhr';
  const text = [
    'Neue Anfrage über ' + a.seite + ' (battlekart-ratingen.de)',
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
  return {
    from: absenderFormat(absender),
    to: [empfaenger],
    reply_to: a.email,
    subject,
    text,
  };
}

async function resendSenden(apiKey, payload) {
  const ctrl = new AbortController();
  const uhr = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    if (!r.ok) {
      let detail = '';
      try {
        const j = await r.json();
        detail = j && (j.message || j.name) ? ' (' + String(j.message || j.name).slice(0, 140) + ')' : '';
      } catch (e) { /* leer */ }
      throw new Error('Resend HTTP ' + r.status + detail);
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
  const apiKey = wert(e.RESEND_API_KEY);
  if (!apiKey) return antwort(res, 503, { ok: false, grund: 'nicht-eingerichtet' });

  const empfaenger = wert(e.ANFRAGE_EMPFAENGER) || EMPFAENGER_STANDARD;
  try {
    await resendSenden(apiKey, mailDaten(geprueft.angaben, e.ANFRAGE_ABSENDER, empfaenger));
  } catch (fehler) {
    console.error('Anfrage: Versand fehlgeschlagen:', fehler.message); // ohne Angaben der Person
    return antwort(res, 502, { ok: false, grund: 'versand' });
  }
  return antwort(res, 200, { ok: true });
};
