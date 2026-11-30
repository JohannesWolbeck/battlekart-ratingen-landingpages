/* =========================================================
   PostHog für die SEO-Seiten (bereich = seo), seit 30.11.2026
   Gleiches EU-Projekt und gleiche Ereignisnamen wie /ga/posthog.js (Ads-Landingpages), damit ein Trichter
   beide Bereiche zeigt und sich über die Eigenschaft »bereich« sauber trennen lässt.

   Datenschutz wie auf den Ads-Seiten: läuft erst nach »Akzeptieren« (Schlüssel bk_posthog_consent_v1),
   keine Cookies, keine Personenprofile, keine Geodaten, Besuchs-ID nur im Speicher der Seite.
   Anders als auf den Ads-Seiten lädt hier kein Google-Tag: SEO-Seiten melden nichts an Google Ads.

   Ereignisse: bk_landing_view, bk_scroll (tiefe 50/90), bk_booking_click, bk_gift_shop_click,
               bk_call_click, bk_inquiry_click, bk_route_click
   ========================================================= */
(function () {
  'use strict';
  var projectToken = 'phc_yqTFHTEuhVjbJSFLvkw8cLeKj27bZqnyg9H8FyAbxrZU';
  var ingestionHost = 'https://eu.i.posthog.com';
  var consentKey = 'bk_posthog_consent_v1';
  var params = new URLSearchParams(location.search);
  var messung = window.BK_MESSUNG || {};

  var context = {
    bereich: 'seo',
    seite: messung.seite || location.pathname,
    kanal: messung.kanal || 'unbekannt',
    abweichung: !!messung.abweichung,
    $geoip_disable: true,
    $process_person_profile: false
  };
  ['utm_campaign', 'utm_source', 'utm_medium', 'utm_content'].forEach(function (name) {
    var value = params.get(name);
    if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) context[name] = value;
  });

  var visitId = null, gesendet = {};
  function capture(event, properties) {
    if (!visitId) return;
    var body = JSON.stringify({
      api_key: projectToken, distinct_id: visitId, event: event,
      timestamp: new Date().toISOString(),
      properties: Object.assign({}, context, properties || {})
    });
    fetch(ingestionHost + '/i/v0/e/', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true
    }).catch(function () { /* Messung darf die Navigation nicht stören. */ });
  }
  function einmal(event, properties) {
    var schluessel = event + (properties && properties.tiefe ? properties.tiefe : '');
    if (gesendet[schluessel]) return;
    gesendet[schluessel] = true;
    capture(event, properties);
  }

  function readChoice() {
    try { return localStorage.getItem(consentKey); } catch (e) { return null; }
  }
  function setActive(granted) {
    if (!granted) { visitId = null; gesendet = {}; return; }
    if (visitId) return;
    visitId = crypto.randomUUID();
    context.viewport = matchMedia('(max-width: 767px)').matches ? 'schmal' : 'breit';
    capture('bk_landing_view');
    pruefeScroll();
  }
  window.bkPostHog = {
    needsChoice: function () { return readChoice() === null; },
    choose: function (choice) {
      try { localStorage.setItem(consentKey, choice); } catch (e) {}
      setActive(choice === 'granted');
    }
  };
  function restore() { setActive(readChoice() === 'granted'); }
  window.addEventListener('storage', restore);
  window.addEventListener('pageshow', function (e) { if (e.persisted) restore(); });

  /* Lesetiefe: wie weit kommen Besucher auf einer langen Anlass-Seite */
  function pruefeScroll() {
    if (!visitId) return;
    var hoehe = document.documentElement.scrollHeight - innerHeight;
    if (hoehe <= 0) return;
    var anteil = scrollY / hoehe;
    if (anteil >= 0.5) einmal('bk_scroll', { tiefe: 50 });
    if (anteil >= 0.9) einmal('bk_scroll', { tiefe: 90 });
  }
  addEventListener('scroll', pruefeScroll, { passive: true });

  document.addEventListener('click', function (e) {
    if (!visitId || !e.isTrusted || !(e.target instanceof Element)) return;
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '', event = null;
    if (a.classList.contains('js-book')) event = 'bk_booking_click';
    else if (href.indexOf('giftcards') > -1) event = 'bk_gift_shop_click';
    else if (href.indexOf('tel:') === 0) event = 'bk_call_click';
    else if (href.indexOf('formulier-b2b') > -1) event = 'bk_inquiry_click';
    else if (href.indexOf('google.com/maps') > -1) event = 'bk_route_click';
    if (event) einmal(event, { cta: a.dataset.cta || '' });
  });

  restore();
})();
