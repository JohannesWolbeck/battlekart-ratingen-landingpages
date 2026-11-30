#!/usr/bin/env node
/* =========================================================
   Unterseite aus Tamys HTML bauen
     node werkzeuge/bauen.mjs --slug gutschein --quelle ~/tamy/gutschein.html [--titel "…"] [--beschreibung "…"]
     node werkzeuge/bauen.mjs --slug uebersicht --quelle _inhalt/uebersicht.html --pfad /
       (--pfad: Adresse der Seite, wenn sie nicht /<slug>/ ist. Die Übersicht liegt in /uebersicht/, erscheint per
        Rewrite in vercel.json aber unter /. canonical und Sitemap nennen dann --pfad.)
     node werkzeuge/bauen.mjs --nur-sitemap      (nur sitemap.xml + robots.txt neu, z. B. nach dem Löschen einer Seite)
   - Aus Tamys Datei zählt nur der Inhalt: <main>, sonst <body>, sonst die ganze Datei (Fragment).
     Darin steckende <header>, <footer> und alle <script> fliegen raus, <style> und <section> bleiben.
     Ausnahme: <script type="application/ld+json"> (Strukturdaten, z. B. die Fragen der Seite) bleibt erhalten.
     <style> aus ihrem <head> wird vorn in den Inhalt übernommen.
   - Titel/Beschreibung aus ihrem <title> bzw. <meta name="description">, --titel/--beschreibung gehen vor.
   - Schreibt <slug>/index.html aus _geruest/seite.html, danach sitemap.xml und robots.txt neu.
   - Ausgabe: eine JSON-Zeile. Danach prüfen: node werkzeuge/pruefen.mjs <slug>/index.html
   ========================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { WURZEL, DOMAIN, GERUEST, KEINE_SEITEN, ohneKommentare, entferneElemente, inneres, titelAus, metaAus,
  escapeHtml, tags, text } from './html.mjs';

function argumente(liste) {
  const a = {};
  for (let i = 0; i < liste.length; i++) {
    const k = liste[i];
    if (!k.startsWith('--')) throw new Error(`Unbekanntes Argument: ${k}`);
    const name = k.slice(2);
    if (name === 'nur-sitemap') { a[name] = true; continue; }
    if (i + 1 >= liste.length || liste[i + 1].startsWith('--')) throw new Error(`--${name} braucht einen Wert`);
    a[name] = liste[++i];
  }
  return a;
}

function abbruch(meldung) {
  console.log(JSON.stringify({ ok: false, fehler: meldung }));
  process.exit(2);
}

/* Inhalt aus Tamys Datei holen und säubern */
function inhaltAus(roh) {
  const html = ohneKommentare(roh);
  let art = 'fragment', inhalt = inneres(html, 'main');
  if (inhalt !== null) art = 'main';
  else if ((inhalt = inneres(html, 'body')) !== null) art = 'body';
  else inhalt = entferneElemente(html, 'head')[0].replace(/<\/?(html|body)(?=[\s>])[^>]*>|<!doctype[^>]*>/gi, '');

  /* <style> aus ihrem <head> mitnehmen, sonst fehlt ihr Design */
  const kopf = inneres(html, 'head');
  const kopfStyles = kopf ? [...kopf.matchAll(/<style(?=[\s>])[^>]*>[\s\S]*?<\/style>/gi)].map((m) => m[0]) : [];

  /* Strukturdaten sind kein Skript, das läuft: vor dem Entfernen herausnehmen und am Ende wieder anhängen */
  const strukturdaten = [];
  inhalt = inhalt.replace(/<script(?=[\s>])[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, (m) => {
    strukturdaten.push(m); return '';
  });

  const entfernt = {};
  for (const t of ['script', 'header', 'footer']) [inhalt, entfernt[t]] = entferneElemente(inhalt, t);
  /* Reste wie <title>/<meta>/<link> aus einem Fragment gehören in den Kopf des Gerüsts, nicht in den Inhalt */
  inhalt = inhalt.replace(/<(title)(?=[\s>])[^>]*>[\s\S]*?<\/\1>|<(meta|link|base)(?=[\s>/])[^>]*>/gi, () => {
    entfernt.kopfreste = (entfernt.kopfreste || 0) + 1;
    return '';
  });
  inhalt = [...kopfStyles, inhalt.trim(), ...strukturdaten].join('\n');
  return { inhalt, art, entfernt, kopfStyles: kopfStyles.length };
}

/* Alle Unterordner mit index.html ohne noindex, die Wurzel nicht */
function seitenFinden(ordner = WURZEL, rel = '') {
  const seiten = [];
  for (const e of fs.readdirSync(ordner, { withFileTypes: true })) {
    if (!e.isDirectory() || KEINE_SEITEN.has(e.name) || e.name.startsWith('.')) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    const datei = path.join(ordner, e.name, 'index.html');
    if (fs.existsSync(datei)) {
      const robots = tags(ohneKommentare(fs.readFileSync(datei, 'utf8')), 'meta')
        .find((t) => (t.attr.name || '').toLowerCase() === 'robots');
      if (!/noindex/i.test(robots?.attr.content || '')) {
        /* Adresse der Seite = ihr canonical (die Übersicht liegt in /uebersicht/, heißt aber /) */
        const canonical = tags(ohneKommentare(fs.readFileSync(datei, 'utf8')), 'link')
          .find((t) => (t.attr.rel || '').toLowerCase().split(/\s+/).includes('canonical'))?.attr.href || '';
        seiten.push(canonical.startsWith(DOMAIN + '/') ? canonical.slice(DOMAIN.length) : `/${r}/`);
      }
    }
    seiten.push(...seitenFinden(path.join(ordner, e.name), r));
  }
  return [...new Set(seiten)].sort();
}

function sitemapUndRobots() {
  const seiten = seitenFinden();
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...seiten.map((p) => `  <url><loc>${escapeHtml(DOMAIN + p)}</loc></url>`),
    '</urlset>', ''].join('\n');
  fs.writeFileSync(path.join(WURZEL, 'sitemap.xml'), xml);
  fs.writeFileSync(path.join(WURZEL, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${DOMAIN}/sitemap.xml\n`);
  return seiten;
}

let a;
try { a = argumente(process.argv.slice(2)); } catch (e) { abbruch(e.message); }

if (a['nur-sitemap']) {
  const seiten = sitemapUndRobots();
  console.log(JSON.stringify({ ok: true, sitemap: seiten.map((p) => DOMAIN + p), robots: 'robots.txt' }));
  process.exit(0);
}

const slug = a.slug || '';
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) abbruch('--slug fehlt oder ist ungültig: nur a–z, 0–9 und Bindestriche, z. B. "gutschein" oder "teamevent-duesseldorf"');
if (KEINE_SEITEN.has(slug)) abbruch(`--slug "${slug}" ist ein Technik-Ordner und keine Seite`);
if (!a.quelle) abbruch('--quelle fehlt (Tamys HTML-Datei)');
const quelle = path.resolve(a.quelle);
if (!fs.existsSync(quelle)) abbruch(`Quelle nicht gefunden: ${quelle}`);

const roh = fs.readFileSync(quelle, 'utf8');
const { inhalt, art, entfernt, kopfStyles } = inhaltAus(roh);
const titel = a.titel ?? titelAus(roh);
const beschreibung = a.beschreibung ?? metaAus(roh, 'description');
const pfad = a.pfad ?? `/${slug}/`;
if (!/^\/(?:[a-z0-9-]+\/)*$/.test(pfad)) abbruch('--pfad muss mit / beginnen und enden, z. B. "/" oder "/jga/"');

const werte = { TITEL: escapeHtml(titel), BESCHREIBUNG: escapeHtml(beschreibung), PFAD: pfad };
/* Erst die Kopf-Platzhalter, zuletzt der Inhalt: Platzhalter in Tamys Text bleiben stehen und fallen in pruefen.mjs auf */
let seite = fs.readFileSync(GERUEST, 'utf8').replace(/\{\{(TITEL|BESCHREIBUNG|PFAD)\}\}/g, (_, k) => werte[k]);
seite = seite.replace('{{INHALT}}', () => mitRatgeberFragen(mitVertrauen(inhalt)));
/* Menüpunkt der aktuellen Seite markieren (nur im Hauptmenü) */
seite = seite.replace(/(<nav class="nav"[\s\S]*?<\/nav>)/, (nav) => nav.replace(`<a href="${pfad}">`, `<a href="${pfad}" aria-current="page">`));

/* Bewertungsblock (seit 30.11.2026): <bk-vertrauen [stimmen="team"] [ohne-betreiber] [hell]></bk-vertrauen> im Inhalt
   wird durch _geruest/vertrauen.html ersetzt, Zahlen und Zitate aus _geruest/stimmen.json. */
function mitVertrauen(html) {
  /* <bk-sterne></bk-sterne> und <bk-anzahl></bk-anzahl>: Google-Wert und Zahl der Bewertungen aus stimmen.json */
  const g = JSON.parse(fs.readFileSync(path.join(path.dirname(GERUEST), 'stimmen.json'), 'utf8'));
  html = html.replace(/<bk-sterne><\/bk-sterne>/g, g.sterne).replace(/<bk-anzahl><\/bk-anzahl>/g, String(g.anzahl));
  return html.replace(/<bk-vertrauen([^>]*)>\s*(?:<\/bk-vertrauen>)?/gi, (_, attr) => {
    const d = JSON.parse(fs.readFileSync(path.join(path.dirname(GERUEST), 'stimmen.json'), 'utf8'));
    const satz = (attr.match(/stimmen=["']([a-z]+)["']/) || [])[1] || 'standard';
    if (!d.saetze[satz]) abbruch(`<bk-vertrauen stimmen="${satz}">: diesen Satz gibt es in stimmen.json nicht`);
    const stimmen = d.saetze[satz].map((k) => {
      const z = d.zitate[k];
      return `      <blockquote class="card stimme"><p>„${escapeHtml(z.text)}“</p><footer>${escapeHtml(z.name)}, ${escapeHtml(z.monat)}</footer></blockquote>`;
    }).join('\n');
    const betreiber = /ohne-betreiber/.test(attr) ? '' : `    <p class="vertrauen__betreiber">${d.betreiber}</p>`;
    const vorlage = ohneKommentare(fs.readFileSync(path.join(path.dirname(GERUEST), 'vertrauen.html'), 'utf8')).trim();
    const klasse = /\bhell\b/.test(attr) ? 'section vertrauen' : 'section section--alt vertrauen';
    const werte = { STERNE: d.sterne, ANZAHL: String(d.anzahl), STIMMEN: stimmen, BETREIBER: betreiber, KLASSE: klasse };
    return vorlage.replace(/\{\{(STERNE|ANZAHL|STIMMEN|BETREIBER|KLASSE)\}\}/g, (__, k) => werte[k]);
  });
}

/* Ratgeber (seit 30.11.2026): Enthält der Inhalt <div class="ratgeber__frage"><h4>Frage</h4><p>Antwort</p></div>,
   entstehen die FAQ-Strukturdaten für Google daraus. Ein FAQPage-Block von Hand fliegt dann raus, damit sichtbarer
   Text und Strukturdaten nie auseinanderlaufen. Neue Frage = nur einen Block in _inhalt/ ergänzen. */
function mitRatgeberFragen(html) {
  const fragen = [...html.matchAll(/<div class="ratgeber__frage">\s*<h4[^>]*>([\s\S]*?)<\/h4>([\s\S]*?)<\/div>/g)]
    .map(([, f, a]) => ({ frage: text(f).replace(/\u00a0/g, ' '), antwort: text(a).replace(/\u00a0/g, ' ') }));
  if (!fragen.length) return html;
  const leer = fragen.find((x) => !x.frage || !x.antwort);
  if (leer) abbruch(`Ratgeber: Frage ohne Text oder Antwort (${leer.frage || 'ohne Frage'})`);
  html = html.replace(/<script(?=[\s>])[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    (m) => (/"@type"\s*:\s*"FAQPage"/.test(m) ? '' : m));
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: fragen.map((x) => ({
    '@type': 'Question', name: x.frage, acceptedAnswer: { '@type': 'Answer', text: x.antwort } })) };
  /* </ im JSON maskieren, damit kein Text das Skript beenden kann */
  return `${html.trimEnd()}\n<script type="application/ld+json">\n${JSON.stringify(ld, null, 1).replace(/<\//g, '<\\/')}\n</script>\n`;
}

const ziel = path.join(WURZEL, slug, 'index.html');
fs.mkdirSync(path.dirname(ziel), { recursive: true });
fs.writeFileSync(ziel, seite);
const seiten = sitemapUndRobots();

console.log(JSON.stringify({
  ok: true, seite: `${slug}/index.html`, url: DOMAIN + pfad, titel, beschreibung,
  inhalt_aus: art, style_aus_head: kopfStyles, entfernt,
  sitemap: seiten.map((p) => DOMAIN + p), robots: 'robots.txt',
  weiter: `node werkzeuge/pruefen.mjs ${slug}/index.html`,
}));
