/* =========================================================
   Kanal-Erkennung für battlekart-ratingen.de (seit 30.11.2026)

   Trennt Anzeigen und Suchmaschine dauerhaft an zwei Stellen:
     bereich  = WELCHE Seite: »ads« (Anzeigen-Landingpages unter /ga/, noindex) oder »seo« (Seiten für die
                Google-Suche). Steht fest im Skript-Tag der Seite (data-bereich), hängt nie vom Besucher ab.
     kanal    = WOHER der Besuch kam, aus Klick-ID, utm-Parametern und Verweis (Referrer).
   Normalfall: ads + google-ads (oder meta), seo + google-organisch. Alles andere ist eine Abweichung, die die
   Auswertung meldet (z. B. Anzeige zeigt auf eine SEO-Seite, oder eine /ga/-Seite wird organisch gefunden).

   Speichert nichts im Browser. Ergebnis liegt in window.BK_MESSUNG, die Zähler der Seiten lesen es.
   Die Liste der Kanäle muss zu KANAELE in /opt/reports/eingang/eingang.py passen.
   ========================================================= */
(function () {
  'use strict';
  var skript = document.currentScript;
  var q = new URLSearchParams(location.search);
  var bereich = (skript && skript.dataset.bereich) === 'ads' ? 'ads' : 'seo';
  var seite = (skript && skript.dataset.seite) || location.pathname;

  function hostVon(url) {
    try { return new URL(url).hostname.toLowerCase(); } catch (e) { return ''; }
  }

  function kanal() {
    var quelle = (q.get('utm_source') || '').toLowerCase();
    var medium = (q.get('utm_medium') || '').toLowerCase();
    if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) return 'google-ads';
    if (/^(cpc|ppc|paid|sea|paidsearch)$/.test(medium) && /google|^$/.test(quelle)) return 'google-ads';
    if (/^(gbp|gmb|google-business|google_business|maps)$/.test(quelle)) return 'gbp';
    if (q.get('fbclid') || /^(fb|ig|facebook|instagram|meta)$/.test(quelle)) return 'meta';
    if (quelle) return 'verweis';

    var r = hostVon(document.referrer);
    if (!r) return 'direkt';
    if (r === location.hostname) return 'intern';
    if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com)$/.test(r) ||
        r === 'gemini.google.com') return 'ki';
    if (/(^|\.)google\.[a-z.]+$/.test(r)) return 'google-organisch';
    if (/(^|\.)bing\.com$/.test(r)) return 'bing-organisch';
    if (/(^|\.)(duckduckgo\.com|ecosia\.org|yahoo\.com|qwant\.com|startpage\.com|search\.brave\.com)$/.test(r))
      return 'suche-sonstige';
    if (/(^|\.)(facebook\.com|instagram\.com)$/.test(r)) return 'meta';
    if (/(^|\.)(tiktok\.com|linkedin\.com|youtube\.com|t\.co|x\.com|pinterest\.[a-z.]+)$/.test(r)) return 'social';
    if (/(^|\.)battlekart\.com$/.test(r)) return 'battlekart.com';
    return 'verweis';
  }

  var k = kanal();
  window.BK_MESSUNG = {
    bereich: bereich,
    seite: seite,
    kanal: k,
    /* true, wenn Seite und Herkunft nicht zusammenpassen (Auswertung zeigt das als Warnung) */
    abweichung: (bereich === 'ads' && k !== 'google-ads' && k !== 'meta') || (bereich === 'seo' && k === 'google-ads')
  };
})();
