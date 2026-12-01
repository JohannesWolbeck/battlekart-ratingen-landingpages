#!/usr/bin/env node
/*
 * Holt die neuesten Reels der Halle von Instagram und TikTok und legt sie für die Website ab.
 * Ben 01.12.2026: »Ich würde dann direkt Reels auf den Seiten zeigen. Nicht direkt abspielen, aber die Verbindung zeigen,
 * wir sind ja auf Insta, Facebook und Tiktok sehr aktiv vertreten«
 *
 * Ergebnis:
 *   _geruest/reels.json   Liste der Reels (Link, Vorschaubild, Alt-Text, Aufrufe, Themen)
 *   img/reels/<id>.webp   Vorschaubilder, selbst gehostet (kein Einbettungscode, keine Cookies von Instagram oder TikTok)
 * Angezeigt werden sie im Bewertungsblock (_geruest/vertrauen.html), bauen.mjs wählt vier je Seite.
 *
 * Regeln:
 *   - Reels mit Preisen, Rabatten oder Aktionen fliegen raus (Sperrliste der Domain: keine Preise als Thema).
 *   - Was in reels.json unter »ausschliessen« steht (Video-ID oder Instagram-Kürzel), bleibt draußen, auch nach dem nächsten Lauf.
 *   - Link geht auf Instagram, wenn das Reel dort auch läuft, sonst auf TikTok.
 *
 * Aufruf:  node werkzeuge/reels.mjs            danach node werkzeuge/ratgeber.mjs und die übrigen Seiten neu bauen
 * Schlüssel: APIFY_TOKEN aus der Umgebung oder /root/.config/apify/api.env (kostet je Lauf wenige Cent).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { WURZEL } from './html.mjs';

const KONTEN = {
  instagram: 'https://www.instagram.com/battlekart_dus_ratingen/',
  tiktok: 'https://www.tiktok.com/@battlekart_dus_ratingen',
  facebook: 'https://www.facebook.com/profile.php?id=61594739951197',
};
const PREIS = /rabatt|%|€|euro|preis|spar|pleite|black ?friday|studi|angebot|günstig|gratis|kostenlos/i;
const DATEI = path.join(WURZEL, '_geruest', 'reels.json');
const BILDER = path.join(WURZEL, 'img', 'reels');
const MAX = 12;

function abbruch(t) { console.error(`reels: ${t}`); process.exit(1); }

function schluessel() {
  if (process.env.APIFY_TOKEN) return process.env.APIFY_TOKEN;
  try {
    const z = fs.readFileSync('/root/.config/apify/api.env', 'utf8').match(/^APIFY_TOKEN=(.+)$/m);
    if (z) return z[1].trim();
  } catch {}
  abbruch('kein APIFY_TOKEN gefunden');
}

async function apify(akteur, eingabe) {
  const url = `https://api.apify.com/v2/acts/${akteur}/run-sync-get-dataset-items?token=${schluessel()}&timeout=240`;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(eingabe) });
  if (!r.ok) abbruch(`${akteur}: HTTP ${r.status}`);
  const d = await r.json();
  if (!Array.isArray(d)) abbruch(`${akteur}: unerwartete Antwort`);
  return d;
}

/* Erste Zeile der Beschreibung ohne Hashtags und Emojis, als Vergleichsschlüssel und Alt-Text */
function klartext(t = '') {
  return t.split('\n')[0]
    .replace(/#\S+/g, '')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, '')
    .replace(/([!?.])\1+/g, '$1')
    .replace(/\s+/g, ' ').trim();
}
const vergleich = (t) => klartext(t).toLowerCase().replace(/[^a-zäöüß0-9]/g, '').slice(0, 24);

function themen(t) {
  const s = t.toLowerCase();
  const th = [];
  /* nur Wörter, die den Anlass meinen (»#nieohnemeinteam« ist ein Meme, »Date« passt zu keiner Seite) */
  if (/firm|chef|weihnacht|kolleg|betrieb/.test(s)) th.push('team');
  if (/freund|gruppe|jga|junggesell|geburtstag|crew/.test(s)) th.push('freunde');
  if (/\bdate\b|date-idee|dateidee/.test(s)) th.push('paar');
  return th;
}

const alt = JSON.parse(fs.existsSync(DATEI) ? fs.readFileSync(DATEI, 'utf8') : '{}');
const aus = new Set(alt.ausschliessen || []);

const [tt, ig] = await Promise.all([
  apify('clockworks~tiktok-scraper', { profiles: ['battlekart_dus_ratingen'], resultsPerPage: 20, shouldDownloadCovers: false, shouldDownloadVideos: false }),
  apify('apify~instagram-scraper', { directUrls: [KONTEN.instagram], resultsType: 'posts', resultsLimit: 20 }),
]);

const igReels = ig.filter((p) => p.type === 'Video' && p.url && p.displayUrl);
const igNach = new Map(igReels.map((p) => [vergleich(p.caption), p]));
const reels = [];
const gesehen = new Set();

for (const v of tt.sort((a, b) => b.createTime - a.createTime)) {
  const text = v.text || '';
  const cover = v.videoMeta?.coverUrl;
  const p = igNach.get(vergleich(text));
  if (p) gesehen.add(p.shortCode); /* auch ausgeschlossene: sonst käme das Instagram-Gegenstück unten wieder rein */
  if (!cover || PREIS.test(text) || aus.has(String(v.id)) || (p && aus.has(p.shortCode))) continue;
  reels.push({
    id: String(v.id),
    plattform: p ? 'instagram' : 'tiktok',
    url: p ? p.url : v.webVideoUrl,
    bildquelle: p ? p.displayUrl : cover,
    text: klartext(text),
    datum: new Date(v.createTime * 1000).toISOString().slice(0, 10),
    aufrufe: v.playCount || 0,
    themen: themen(text),
  });
}
/* Reels, die nur auf Instagram laufen */
for (const p of igReels) {
  if (gesehen.has(p.shortCode) || PREIS.test(p.caption || '') || aus.has(p.shortCode)) continue;
  reels.push({
    id: p.shortCode, plattform: 'instagram', url: p.url, bildquelle: p.displayUrl, text: klartext(p.caption),
    datum: (p.timestamp || '').slice(0, 10), aufrufe: p.videoPlayCount || p.videoViewCount || 0, themen: themen(p.caption || ''),
  });
}

const auswahl = reels.sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, MAX);
if (auswahl.length < 4) abbruch(`nur ${auswahl.length} Reels ohne Preise gefunden, Datei bleibt wie sie ist`);

fs.mkdirSync(BILDER, { recursive: true });
const tmp = fs.mkdtempSync(path.join(BILDER, '.tmp-'));
try {
  for (const r of auswahl) {
    const ziel = path.join(BILDER, `${r.id}.webp`);
    if (!fs.existsSync(ziel)) {
      const roh = path.join(tmp, `${r.id}.jpg`);
      const antwort = await fetch(r.bildquelle);
      if (!antwort.ok) abbruch(`Bild für ${r.id}: HTTP ${antwort.status}`);
      fs.writeFileSync(roh, Buffer.from(await antwort.arrayBuffer()));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', roh,
        '-vf', 'scale=540:960:force_original_aspect_ratio=increase,crop=540:960', '-q:v', '78', ziel]);
    }
    r.bild = `/img/reels/${r.id}.webp`;
    delete r.bildquelle;
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
/* Vorschaubilder, die nicht mehr gebraucht werden, entfernen */
const behalten = new Set(auswahl.map((r) => `${r.id}.webp`));
for (const f of fs.readdirSync(BILDER)) if (f.endsWith('.webp') && !behalten.has(f)) fs.rmSync(path.join(BILDER, f));

const daten = {
  stand: new Date().toISOString().slice(0, 10),
  hinweis: 'Erzeugt von werkzeuge/reels.mjs. Nur »ausschliessen« von Hand pflegen (TikTok-ID oder Instagram-Kürzel).',
  konten: KONTEN,
  ausschliessen: [...aus],
  reels: auswahl,
};
fs.writeFileSync(DATEI, JSON.stringify(daten, null, 2) + '\n');
console.log(JSON.stringify({ reels: auswahl.length, instagram: auswahl.filter((r) => r.plattform === 'instagram').length, datei: path.relative(WURZEL, DATEI) }));
