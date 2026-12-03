/* =========================================================
   PostHog für die SEO-Seiten (bereich = seo), seit 30.11.2026
   Gleiches EU-Projekt und gleiche Ereignisnamen wie /ga/posthog.js (Ads-Landingpages), damit ein Trichter
   beide Bereiche zeigt und sich über die Eigenschaft »bereich« sauber trennen lässt.

   Seit 03.12.2026 ohne Einwilligung (Ben: »PostHog alles zählen lassen«): keine Cookies, kein localStorage,
   keine Personenprofile, keine Geodaten, IP wird im Projekt verworfen, Besuchs-ID nur im Speicher der Seite.
   Anders als auf den Ads-Seiten lädt hier kein Google-Tag: SEO-Seiten melden nichts an Google Ads.

   Ereignisse: bk_landing_view, bk_scroll (tiefe 50/90), bk_booking_click, bk_gift_shop_click,
               bk_call_click, bk_inquiry_click, bk_route_click
   ========================================================= */
(function () {
  'use strict';
  var projectToken = 'phc_yqTFHTEuhVjbJSFLvkw8cLeKj27bZqnyg9H8FyAbxrZU';
  var ingestionHost = 'https://eu.i.posthog.com';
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

  var visitId = crypto.randomUUID(), gesendet = {};
  context.viewport = matchMedia('(max-width: 767px)').matches ? 'schmal' : 'breit';
  function capture(event, properties) {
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

  /* Lesetiefe: wie weit kommen Besucher auf einer langen Anlass-Seite */
  function pruefeScroll() {
    var hoehe = document.documentElement.scrollHeight - innerHeight;
    if (hoehe <= 0) return;
    var anteil = scrollY / hoehe;
    if (anteil >= 0.5) einmal('bk_scroll', { tiefe: 50 });
    if (anteil >= 0.9) einmal('bk_scroll', { tiefe: 90 });
  }
  addEventListener('scroll', pruefeScroll, { passive: true });

  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !(e.target instanceof Element)) return;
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

  capture('bk_landing_view');
  pruefeScroll();
})();
