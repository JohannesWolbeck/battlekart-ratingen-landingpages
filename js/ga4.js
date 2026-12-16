/* =========================================================
   Google Analytics 4 auf battlekart-ratingen.de (seit 10.12.2026, Ben: »bis zum Kauf alles nachvollziehen«)

   Gleiche Property wie die Ratingen-Seiten auf battlekart.com: »BattleKart Ratingen (offiziell)«,
   Property 561811914, Mess-ID G-WB7H4KZDJL. Dort feuert die Buchungsstrecke den Kauf (`purchase`).
   Damit wird aus Besuch hier + Buchung dort ein Weg in einer Property.

   - Lädt nur auf battlekart-ratingen.de, nie auf Vercel-Vorschauen.
   - Consent Mode v2, Standard »abgelehnt«. gtag.js lädt erst nach »Akzeptieren« (Speicher: localStorage
     bk_consent, derselbe Schlüssel wie auf den Ads-Seiten unter /ga/).
   - Domainübergreifend: Links nach battlekart.com bekommen den Parameter _gl, damit die Sitzung mit
     Quelle und Einstiegsseite dort weiterläuft. Wirkt voll erst, wenn in GA4 unter Datenstream → Google-Tag →
     »Domains konfigurieren« beide Domains eingetragen sind.
   - Keine utm-Parameter an Links nach battlekart.com hängen: Sie starten dort eine neue Sitzung.
   - Ereignisse (Parameter: cta, bk_seite, bk_bereich, bk_kanal):
       bk_buchen_klick, bk_gutschein_klick, bk_anruf_klick, bk_anfrage_klick, bk_route_klick
     Für Auswertungen nach bk_* in GA4 als benutzerdefinierte Dimensionen (Ereignis) anlegen.
   - Ads-Seiten (/ga/): Dort lädt das Head-Skript gtag.js schon für Google Ads (window.bkTagLoaded).
     Dieses Skript hängt dann nur die GA4-Konfiguration an.
   Schnittstelle für das Cookie-Banner: window.bkGa4.wahl('granted' | 'denied')
   ========================================================= */
(function () {
  'use strict';
  var ID = 'G-WB7H4KZDJL';
  var DOMAINS = ['battlekart-ratingen.de', 'battlekart.com'];
  var aktiv = location.hostname === 'battlekart-ratingen.de';
  var M = window.BK_MESSUNG || {};
  if (!M.bereich) M.bereich = location.pathname.indexOf('/ga/') === 0 ? 'ads' : 'seo';
  var konfiguriert = false;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      analytics_storage: 'denied', wait_for_update: 500 });
  }

  function gespeichert() {
    try { return localStorage.getItem('bk_consent'); } catch (e) { return null; }
  }

  function an() {
    if (!aktiv || konfiguriert) return;
    konfiguriert = true;
    if (!window.bkTagLoaded) {
      /* SEO-Seiten: gtag.js selbst laden. Auf den Ads-Seiten hat das Head-Skript es schon geladen. */
      window.bkTagLoaded = true;
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
      document.head.appendChild(s);
      window.gtag('js', new Date());
    }
    window.gtag('set', 'linker', { domains: DOMAINS });
    window.gtag('config', ID, { bk_bereich: M.bereich || '', bk_kanal: M.kanal || '', bk_seite: M.seite || location.pathname });
  }

  function wahl(v) {
    try { localStorage.setItem('bk_consent', v); } catch (e) {}
    window.gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    if (v === 'granted') an();
  }

  window.bkGa4 = { wahl: wahl, an: an, braucheWahl: function () { return !gespeichert(); } };

  if (gespeichert() === 'granted') {
    window.gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
    an();
  }

  /* Klicks als GA4-Ereignisse. Ohne Einwilligung ist gtag.js nicht geladen, dann passiert hier nichts. */
  document.addEventListener('click', function (e) {
    if (!konfiguriert || !e.isTrusted || !(e.target instanceof Element)) return;
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '', name = null;
    if (a.classList.contains('js-book')) name = 'bk_buchen_klick';
    else if (href.indexOf('giftcards') > -1) name = 'bk_gutschein_klick';
    else if (href.indexOf('tel:') === 0) name = 'bk_anruf_klick';
    else if (href.indexOf('formulier-b2b') > -1) name = 'bk_anfrage_klick';
    else if (href.indexOf('google.com/maps') > -1) name = 'bk_route_klick';
    if (!name) return;
    window.gtag('event', name, { cta: a.dataset.cta || '', bk_seite: M.seite || location.pathname,
      bk_bereich: M.bereich || '', bk_kanal: M.kanal || '', transport_type: 'beacon', send_to: ID });
  }, true);

  /* Erfolgreiches Absenden des eingebetteten Anfrageformulars (/ga/ratingen/, /jga/) */
  document.addEventListener('bk:anfrage', function (e) {
    if (!konfiguriert) return;
    var cta = (e && e.detail && e.detail.cta) || 'anfrage_senden';
    window.gtag('event', 'bk_anfrage_klick', { cta: cta, bk_seite: M.seite || location.pathname,
      bk_bereich: M.bereich || '', bk_kanal: M.kanal || '', transport_type: 'beacon', send_to: ID });
  });
})();
