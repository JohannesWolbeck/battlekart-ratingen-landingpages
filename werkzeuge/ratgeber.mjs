#!/usr/bin/env node
/* Ratgeber neu bauen: alle Beiträge aus _inhalt/ratgeber/, die Übersicht /ratgeber/ und die Startseite
   (sie zeigt die neuesten drei). Danach jede Seite mit pruefen.mjs prüfen.
     node werkzeuge/ratgeber.mjs
   Neuer Beitrag: _inhalt/ratgeber/<name>.html anlegen (Vorlage: ein bestehender Beitrag), dann dieses Skript. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { WURZEL } from './html.mjs';

const node = process.execPath;
const bauen = path.join(WURZEL, 'werkzeuge', 'bauen.mjs');
const pruefen = path.join(WURZEL, 'werkzeuge', 'pruefen.mjs');
const ordner = path.join(WURZEL, '_inhalt', 'ratgeber');
/* Übersicht zuerst: Beiträge verlinken auf /ratgeber/, und pruefen.mjs sucht die Datei */
const auftraege = [
  { slug: 'ratgeber', quelle: path.join(WURZEL, '_inhalt', 'ratgeber.html') },
  ...fs.readdirSync(ordner).filter((d) => d.endsWith('.html')).sort()
    .map((d) => ({ slug: `ratgeber/${d.slice(0, -5)}`, quelle: path.join(ordner, d) })),
  { slug: 'start', quelle: path.join(WURZEL, '_inhalt', 'start.html'), pfad: '/' },
];
let ok = true;
for (const a of auftraege) {
  const arg = ['--slug', a.slug, '--quelle', a.quelle, ...(a.pfad ? ['--pfad', a.pfad] : [])];
  let r;
  try { r = JSON.parse(execFileSync(node, [bauen, ...arg], { encoding: 'utf8' })); }
  catch (e) { r = JSON.parse(e.stdout || '{"ok":false,"fehler":"Bauen abgebrochen"}'); }
  let p = { ok: false };
  if (r.ok) {
    try { p = JSON.parse(execFileSync(node, [pruefen, `${a.slug}/index.html`, ...(a.pfad ? ['--pfad', a.pfad] : [])], { encoding: 'utf8' })); }
    catch (e) { p = JSON.parse(e.stdout || '{"ok":false}'); }
  }
  ok &&= r.ok && p.ok;
  console.log(JSON.stringify({ seite: a.slug, gebaut: r.ok, geprueft: p.ok, fehler: r.ok ? p.fehler : r.fehler }));
}
process.exit(ok ? 0 : 1);
