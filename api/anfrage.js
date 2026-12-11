/* Anfrageformular der Kampagnenseite /ga/ratingen/ (Vercel-Funktion, Johannes 11.12.2026)
   Nimmt die Anfrage als JSON an, prüft sie und schickt sie per SMTP an das Center.
   Einrichtung in Vercel (Settings → Environment Variables), danach neu deployen:
     SMTP_HOST            z. B. smtp.example.com
     SMTP_PORT            465 (direkt TLS) oder 587 (STARTTLS), Standard 465
     SMTP_TLS             optional: »direkt« oder »starttls« (Standard: 465 = direkt, sonst starttls)
     SMTP_USER, SMTP_PASS Zugang zum Postfach bzw. Maildienst
     ANFRAGE_ABSENDER     optional: Absenderadresse (Standard: SMTP_USER)
     ANFRAGE_EMPFAENGER   optional: Empfänger (Standard: info@duesseldorf-ratingen.battlekart.com)
   Ohne SMTP_HOST antwortet die Funktion mit 503. Die Seite öffnet dann das Mailprogramm mit allen Angaben.
   Keine Abhängigkeiten (nur Node-Bordmittel), keine Speicherung: Die Anfrage geht nur per Mail raus. */
'use strict';

const net = require('net');
const tls = require('tls');
const crypto = require('crypto');

const EMPFAENGER_STANDARD = 'info@duesseldorf-ratingen.battlekart.com';
const ANLAESSE = ['Geburtstag', 'Firmen-/Geschäftsausflug', 'Vereinsausflug', 'Schulausflug', 'JGA'];
// Runden pro Spieler: 1 bis 6, je 15 Minuten (Johannes 11.12.2026)
const RUNDEN = { '1': '1 Runde (15 Min.)', '2': '2 Runden (30 Min.)', '3': '3 Runden (45 Min.)',
  '4': '4 Runden (60 Min.)', '5': '5 Runden (75 Min.)', '6': '6 Runden (90 Min.)' };
// Geschlossene Tage (Johannes 11.12.2026), gleiche Liste wie im Formular-Skript der Seite
const GESCHLOSSEN = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01'];
const STEUERZEICHEN = /[\u0000-\u001f\u007f]/;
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
    name: wert(d.name), email: wert(d.email), spieler: wert(d.spieler), runden: wert(d.runden),
    datum: wert(d.datum), von: wert(d.von), bis: wert(d.bis), anlass: wert(d.anlass),
  };
  if (a.name.length < 2 || a.name.length > 80 || STEUERZEICHEN.test(a.name)) return { fehler: 'Bitte gebt euren Namen an.' };
  if (a.email.length > 120 || !EMAIL.test(a.email)) return { fehler: 'Bitte prüft die E-Mail-Adresse.' };
  const spieler = Number(a.spieler);
  if (!/^\d{1,3}$/.test(a.spieler) || spieler < 1 || spieler > 500) return { fehler: 'Bitte gebt die Anzahl der Spieler an (1 bis 500).' };
  if (!Object.prototype.hasOwnProperty.call(RUNDEN, a.runden)) return { fehler: 'Bitte wählt die Runden pro Spieler.' };
  if (!ANLAESSE.includes(a.anlass)) return { fehler: 'Bitte wählt einen Anlass.' };
  const tag = new Date(a.datum + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.datum) || isNaN(tag) || tag.toISOString().slice(0, 10) !== a.datum) return { fehler: 'Bitte wählt ein Datum.' };
  const heute = heuteBerlin();
  const grenze = String(Number(heute.slice(0, 4)) + 2) + heute.slice(4);
  if (a.datum < heute || a.datum > grenze) return { fehler: 'Bitte wählt ein Datum ab heute.' };
  if (GESCHLOSSEN.includes(a.datum)) return { fehler: 'An diesem Tag haben wir geschlossen. Sucht euch gern einen anderen aus.' };
  const zeit = /^(1\d|2[0-2]):(00|30)$/;
  if (!zeit.test(a.von) || !zeit.test(a.bis) || a.von < '10:00' || a.bis > '22:00' || a.bis <= a.von) return { fehler: 'Bitte prüft den Zeitraum.' };
  a.spieler = spieler;
  return { angaben: a };
}

/* Kopfzeilen mit Umlauten nach RFC 2047 */
const kopf = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=');
const umbrechen = (b64) => b64.replace(/.{1,76}/g, '$&\r\n').trim();

function datumLang(iso) {
  const [j, m, t] = iso.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, t, 12)).toLocaleDateString('de-DE', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
  });
}

function nachrichtBauen(a, absender, empfaenger) {
  const datum = datumLang(a.datum);
  const betreff = 'Anfrage ' + a.anlass + ': ' + a.spieler + ' Spieler am ' + datum + ' (' + a.name + ')';
  const text = [
    'Neue Anfrage über die Kampagnenseite /ga/ratingen/',
    '',
    'Name:               ' + a.name,
    'E-Mail:             ' + a.email,
    'Anlass:             ' + a.anlass,
    'Datum:              ' + datum,
    'Zeitraum:           ' + a.von + ' bis ' + a.bis + ' Uhr',
    'Anzahl Spieler:     ' + a.spieler,
    'Runden pro Spieler: ' + RUNDEN[a.runden],
    '',
    'Auf der Seite steht: Antwort innerhalb von 48 Stunden.',
    'Einfach auf diese Mail antworten, die Antwort geht direkt an ' + a.email + '.',
  ].join('\r\n');
  const domain = absender.split('@')[1] || 'localhost';
  return [
    'From: ' + kopf('BattleKart Anfrage') + ' <' + absender + '>',
    'To: <' + empfaenger + '>',
    'Reply-To: ' + kopf(a.name) + ' <' + a.email + '>',
    'Subject: ' + kopf(betreff),
    'Date: ' + new Date().toUTCString(),
    'Message-ID: <' + crypto.randomUUID() + '@' + domain + '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    umbrechen(Buffer.from(text, 'utf8').toString('base64')),
  ].join('\r\n');
}

/* Kleiner SMTP-Versand (TLS direkt oder STARTTLS, AUTH PLAIN/LOGIN), ohne Klartext-Anmeldung */
function smtpSenden(o) {
  return new Promise((erfuellt, abgelehnt) => {
    let sock = null, puffer = '', warte = null, fertig = false;
    const uhr = setTimeout(() => ende(new Error('SMTP: Zeitüberschreitung')), 15000);
    function ende(fehler) {
      if (fertig) return;
      fertig = true;
      clearTimeout(uhr);
      if (sock) sock.destroy();
      if (fehler) abgelehnt(fehler); else erfuellt();
    }
    function anbinden(s) {
      s.setEncoding('utf8');
      s.on('data', (d) => { puffer += d; weiter(); });
      s.on('error', ende);
      s.on('close', () => ende(new Error('SMTP: Verbindung vorzeitig beendet')));
    }
    function weiter() {
      if (!warte) return;
      const zeilen = puffer.split('\r\n');
      for (let i = 0; i < zeilen.length - 1; i++) {
        if (/^\d{3}( |$)/.test(zeilen[i])) {
          const text = zeilen.slice(0, i + 1).join('\n');
          puffer = zeilen.slice(i + 1).join('\r\n');
          const w = warte;
          warte = null;
          w({ code: Number(zeilen[i].slice(0, 3)), text });
          return;
        }
      }
    }
    const lesen = () => new Promise((r) => { warte = r; weiter(); });
    // name: nur für Fehlermeldungen, damit nie Zugangsdaten im Log landen
    async function befehl(zeile, erwartet, name) {
      if (zeile !== null) sock.write(zeile + '\r\n');
      const a = await lesen();
      if (!erwartet.includes(a.code)) throw new Error('SMTP ' + name + ': ' + a.text.slice(0, 160));
      return a;
    }
    (async () => {
      if (o.direkt) sock = tls.connect({ host: o.host, port: o.port, servername: o.host });
      else sock = net.connect({ host: o.host, port: o.port });
      anbinden(sock);
      await befehl(null, [220], 'Begrüßung');
      let ehlo = await befehl('EHLO battlekart-anfrage', [250], 'EHLO');
      if (!o.direkt) {
        if (!/^250[- ]STARTTLS/im.test(ehlo.text)) throw new Error('SMTP: Server bietet kein STARTTLS');
        await befehl('STARTTLS', [220], 'STARTTLS');
        const roh = sock;
        ['data', 'error', 'close'].forEach((e) => roh.removeAllListeners(e));
        sock = tls.connect({ socket: roh, servername: o.host });
        anbinden(sock);
        await new Promise((r, f) => { sock.once('secureConnect', r); sock.once('error', f); });
        ehlo = await befehl('EHLO battlekart-anfrage', [250], 'EHLO');
      }
      const auth = (ehlo.text.match(/^250[- ]AUTH[ =](.*)$/im) || [])[1] || '';
      if (/\bPLAIN\b/i.test(auth)) {
        await befehl('AUTH PLAIN ' + Buffer.from('\0' + o.user + '\0' + o.pass, 'utf8').toString('base64'), [235], 'AUTH');
      } else {
        await befehl('AUTH LOGIN', [334], 'AUTH');
        await befehl(Buffer.from(o.user, 'utf8').toString('base64'), [334], 'AUTH');
        await befehl(Buffer.from(o.pass, 'utf8').toString('base64'), [235], 'AUTH');
      }
      await befehl('MAIL FROM:<' + o.von + '>', [250], 'MAIL FROM');
      await befehl('RCPT TO:<' + o.an + '>', [250, 251], 'RCPT TO');
      await befehl('DATA', [354], 'DATA');
      await befehl(o.nachricht.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..') + '\r\n.', [250], 'Nachricht');
      sock.write('QUIT\r\n');
      ende();
    })().catch(ende);
  });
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
  if (!e.SMTP_HOST) return antwort(res, 503, { ok: false, grund: 'nicht-eingerichtet' });
  const port = Number(e.SMTP_PORT || 465);
  const absender = e.ANFRAGE_ABSENDER || e.SMTP_USER || '';
  const empfaenger = e.ANFRAGE_EMPFAENGER || EMPFAENGER_STANDARD;
  try {
    await smtpSenden({
      host: e.SMTP_HOST, port, direkt: e.SMTP_TLS ? e.SMTP_TLS === 'direkt' : port === 465,
      user: e.SMTP_USER || '', pass: e.SMTP_PASS || '', von: absender, an: empfaenger,
      nachricht: nachrichtBauen(geprueft.angaben, absender, empfaenger),
    });
  } catch (fehler) {
    console.error('Anfrage: Versand fehlgeschlagen:', fehler.message); // ohne Angaben der Person
    return antwort(res, 502, { ok: false, grund: 'versand' });
  }
  return antwort(res, 200, { ok: true });
};
