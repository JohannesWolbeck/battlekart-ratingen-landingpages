#!/usr/bin/env node
/* Sicherheits- und Qualitätsprüfung für Pull Requests im BattleKart-Repo.
   1. Schützt Systemdateien (_geruest/, werkzeuge/, ga/, vercel.json usw.) bei Nicht-Admins.
   2. Verhindert Direkt-Edits an gebauten <slug>/index.html ohne Änderung in _inhalt/<slug>.html.
   3. Prüft Marken- und Preis-Sperrregeln in _inhalt/ (kein »Mario Kart«, keine Preise auf SEO-Seiten).
   4. Baut alle SEO-Seiten aus _inhalt/ neu und lässt werkzeuge/pruefen.mjs darüberlaufen. */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADMINS = new Set(['benbirichh', 'maxwib372']);
const autor = (process.env.PR_AUTHOR || '').trim().toLowerCase();
const istAdmin = !autor || ADMINS.has(autor);
const baseSha = (process.env.BASE_SHA || '').trim();
const headSha = (process.env.HEAD_SHA || '').trim();

const fehler = [];
const geprueft = [];

function geaenderteDateien() {
  if (!baseSha || !headSha) return [];
  try {
    const out = execFileSync('git', ['diff', '--name-only', `${baseSha}...${headSha}`], {
      cwd: WURZEL,
      encoding: 'utf8',
    });
    return out.split('\n').map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/* ---------- 1. Dateischutz für Nicht-Admins ---------- */
const geaendert = geaenderteDateien();
const geaendertSet = new Set(geaendert);

const GESPERRT_PREFIX = ['.github/', '_geruest/', 'werkzeuge/', 'js/', 'fonts/', 'ga/'];
const GESPERRT_EXAKT = new Set([
  'vercel.json', 'robots.txt', 'sitemap.xml', 'BingSiteAuth.xml',
  '.vercelignore', '.gitignore', '.nojekyll',
]);

if (!istAdmin && geaendert.length) {
  for (const d of geaendert) {
    if (GESPERRT_EXAKT.has(d) || GESPERRT_PREFIX.some((p) => d.startsWith(p))) {
      fehler.push(
        `Geschützte Systemdatei geändert: »${d}«. Bitte nur Inhalte in _inhalt/, Stile in css/ oder Bilder in img/ (bzw. gutschein/index.html) bearbeiten.`
      );
      continue;
    }
    /* Gebaute <slug>/index.html ohne passende Änderung in _inhalt/<slug>.html? */
    const m = d.match(/^(.+)\/index\.html$/);
    if (m && m[1] !== 'gutschein' && !m[1].startsWith('ga/')) {
      const quelle = `_inhalt/${m[1]}.html`;
      if (fs.existsSync(path.join(WURZEL, quelle)) && !geaendertSet.has(quelle)) {
        fehler.push(
          `»${d}« wurde direkt bearbeitet, wird aber automatisch aus »${quelle}« gebaut. Bitte deine Änderung in »${quelle}« eintragen, sonst geht sie beim nächsten Bau verloren.`
        );
      }
    }
    /* Neue Bilder in img/ dürfen max. 300 KB haben */
    if (d.startsWith('img/') && /\.(webp|avif|jpe?g|png|gif|svg)$/i.test(d)) {
      const voll = path.join(WURZEL, d);
      if (fs.existsSync(voll)) {
        const kb = Math.round(fs.statSync(voll).size / 1024);
        if (kb * 1024 > 300 * 1024) {
          fehler.push(`Bild »${d}« ist ${kb} KB groß (maximal 300 KB erlaubt). Bitte als WebP verkleinern.`);
        }
      }
    }
  }
}

/* ---------- 2. Inhaltliche Sperrregeln & Bau-Prüfung (falls _inhalt/ existiert) ---------- */
const inhaltOrdner = path.join(WURZEL, '_inhalt');
const ohneKommentare = (s) => s.replace(/<!--[\s\S]*?-->/g, '');
const ohneTags = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');

function sammelInhaltDateien(dir, rel = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...sammelInhaltDateien(p, r));
    else if (e.isFile() && e.name.endsWith('.html')) out.push(r);
  }
  return out.sort();
}

const RECHTLICH = new Set(['impressum.html', 'datenschutz.html']);

for (const rel of sammelInhaltDateien(inhaltOrdner)) {
  const roh = fs.readFileSync(path.join(inhaltOrdner, rel), 'utf8');
  const text = ohneTags(ohneKommentare(roh));

  const mario = text.match(/\bmario[\s-]*kart\b|\bnintendo\b/i);
  if (mario) {
    fehler.push(`_inhalt/${rel}: Verbotener Markenbegriff »${mario[0]}« gefunden (Franchise-Regel: Mario Kart / Nintendo nie nennen).`);
  }

  if (!RECHTLICH.has(rel)) {
    const preis = text.match(/\b\d+(?:[.,]\d{1,2})?\s*(?:€|eur\b|euro\b)/i);
    if (preis) {
      fehler.push(`_inhalt/${rel}: Preisangabe »${preis[0]}« gefunden. Auf SEO-Seiten stehen keine Preise – bitte auf battlekart.com verlinken.`);
    }
  }
}

/* ---------- 3. Seiten bauen & mit pruefen.mjs validieren ---------- */
const node = process.execPath;
const bauenSkript = path.join(WURZEL, 'werkzeuge', 'bauen.mjs');
const pruefenSkript = path.join(WURZEL, 'werkzeuge', 'pruefen.mjs');
const ratgeberSkript = path.join(WURZEL, 'werkzeuge', 'ratgeber.mjs');

if (fs.existsSync(inhaltOrdner)) {
  /* Ratgeber + Startseite zuerst (falls ratgeber.mjs existiert) */
  const hatRatgeber = fs.existsSync(ratgeberSkript) && fs.existsSync(path.join(inhaltOrdner, 'ratgeber'));
  if (hatRatgeber) {
    try {
      execFileSync(node, [ratgeberSkript], { cwd: WURZEL, encoding: 'utf8' });
      geprueft.push('ratgeber + start (via ratgeber.mjs)');
    } catch (e) {
      const zeilen = (e.stdout || e.message || '').trim().split('\n');
      for (const z of zeilen) {
        try {
          const j = JSON.parse(z);
          if (!j.gebaut || !j.geprueft) {
            for (const f of (Array.isArray(j.fehler) ? j.fehler : [j.fehler])) {
              if (f) fehler.push(`${j.seite}: ${f}`);
            }
          }
        } catch {
          if (z) fehler.push(`Ratgeber-Bau: ${z}`);
        }
      }
    }
  }

  /* Übrige Seiten in _inhalt/ (außer impressum, datenschutz, ratgeber, start wenn schon durch ratgeber.mjs) */
  for (const d of fs.readdirSync(inhaltOrdner)) {
    if (!d.endsWith('.html') || RECHTLICH.has(d) || d === 'ratgeber.html') continue;
    if (d === 'start.html' && hatRatgeber) continue;
    const slug = d.slice(0, -5);
    const pfadArg = slug === 'start' ? ['--pfad', '/'] : [];
    const quelle = path.join(inhaltOrdner, d);
    try {
      execFileSync(node, [bauenSkript, '--slug', slug, '--quelle', quelle, ...pfadArg], { cwd: WURZEL, encoding: 'utf8' });
    } catch (e) {
      fehler.push(`${slug} (Bauen): ${(e.stdout || e.message || '').trim()}`);
      continue;
    }
    try {
      execFileSync(node, [pruefenSkript, `${slug}/index.html`, ...pfadArg], { cwd: WURZEL, encoding: 'utf8' });
      geprueft.push(slug);
    } catch (e) {
      try {
        const p = JSON.parse(e.stdout || '{}');
        for (const f of p.fehler || []) fehler.push(`${slug}: ${f}`);
      } catch {
        fehler.push(`${slug} (Prüfung): ${(e.stdout || e.message || '').trim()}`);
      }
    }
  }
}

/* ---------- 4. Zusammenfassung ausgeben ---------- */
const ok = fehler.length === 0;
const md = [
  ok ? '### ✅ BattleKart Sicherheits- & SEO-Prüfung bestanden' : '### ❌ BattleKart Sicherheits- & SEO-Prüfung fehlgeschlagen',
  '',
];
if (geprueft.length) md.push(`Geprüfte Bereiche: \`${geprueft.join('`, `')}\``);
if (!ok) {
  md.push('', 'Bitte folgende Punkte korrigieren:', '');
  for (const f of fehler) md.push(`- ❌ ${f}`);
} else {
  md.push('', 'Alle technischen SEO-, Marken- und Dateischutz-Regeln sind erfüllt. Bereit zur Freigabe durch Ben.');
}

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
}
console.log(JSON.stringify({ ok, geprueft, fehler }, null, 2));
process.exit(ok ? 0 : 1);
