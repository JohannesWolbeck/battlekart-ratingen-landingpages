/* =========================================================
   PostHog für die SEO-Seiten (bereich = seo), seit 30.11.2026
   Gleiches EU-Projekt und gleiche Ereignisnamen wie /ga/posthog.js (Ads-Landingpages), damit ein Trichter
   beide Bereiche zeigt und sich über die Eigenschaft »bereich« sauber trennen lässt.

   Seit 03.12.2026 volle Erfassung OHNE Einwilligung wie auf den Ads-Seiten (Ben: »alles sammeln, ich übernehme
   das Risiko«): posthog-js mit Cookie/localStorage, Personenprofilen, Aufzeichnungen, Heatmaps, Autocapture.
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
    abweichung: !!messung.abweichung
  };
  ['utm_campaign', 'utm_source', 'utm_medium', 'utm_content'].forEach(function (name) {
    var value = params.get(name);
    if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) context[name] = value;
  });

  var gesendet = {};
  context.viewport = matchMedia('(max-width: 767px)').matches ? 'schmal' : 'breit';
  /* Offizieller Lade-Schnipsel von posthog-js (Warteschlange, bis array.js geladen ist) */
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags on onFeatureFlags onSessionId identify setPersonProperties group resetGroups reset get_distinct_id get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  window.posthog.init(projectToken, {
    api_host: ingestionHost,
    ui_host: 'https://eu.posthog.com',
    persistence: 'localStorage+cookie',
    person_profiles: 'always',
    autocapture: true,
    capture_pageview: true,
    capture_pageleave: true,
    capture_dead_clicks: true,
    enable_heatmaps: true,
    capture_performance: { web_vitals: true },
    disable_session_recording: false,
    session_recording: { maskAllInputs: true, recordCrossOriginIframes: false }
  });
  window.posthog.register(context);
  function capture(event, properties) {
    /* immer window.posthog nehmen: nach dem Laden ersetzt das SDK den Platzhalter */
    window.posthog.capture(event, properties || {}, { transport: 'sendBeacon' });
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
