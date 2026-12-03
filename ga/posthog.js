/* Öffentlicher Projektschlüssel und Ingestion-Host aus demselben BK-Projekt. */
(function () {
  'use strict';
  const projectToken = 'phc_yqTFHTEuhVjbJSFLvkw8cLeKj27bZqnyg9H8FyAbxrZU';
  const ingestionHost = 'https://eu.i.posthog.com';
  if (!projectToken || !ingestionHost) return;

  const page = document.currentScript.dataset.page;
  const params = new URLSearchParams(location.search);
  const isKart = page === 'kart';
  const variants = isKart
    ? ['jga', 'geburtstag', 'firma', 'weihnachtsfeier', 'gaming', 'freunde']
    : ['kart', 'gamer', 'erlebnis', 'lastminute'];
  const variant = params.get(isKart ? 'anlass' : 'gruppe');
  const context = {
    landing_page: page,
    variant: variants.includes(variant) ? variant : (isKart ? 'standard' : 'kart'),
    $geoip_disable: true,
    $process_person_profile: false
  };
  /* Trennung Ads/SEO (seit 30.11.2026): bereich = welche Seite (hier immer ads), kanal = woher, aus /js/kanal.js */
  const messung = window.BK_MESSUNG || {};
  context.bereich = 'ads';
  context.seite = messung.seite || location.pathname;
  context.kanal = messung.kanal || 'unbekannt';
  for (const name of ['utm_campaign', 'utm_source', 'utm_medium', 'utm_content']) {
    const value = params.get(name);
    if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) context[name] = value;
  }

  /* Seit 03.12.2026 (Ben: »PostHog alles zählen lassen«) ohne Einwilligung: keine Cookies, kein localStorage,
     keine Personenprofile, keine Geodaten, IP wird im Projekt verworfen. Die Besuchs-ID lebt nur im Speicher
     dieser Seite und ist beim nächsten Aufruf eine neue. Das Banner fragt nur noch nach dem Google-Tag. */
  const visitId = crypto.randomUUID();
  let calculatorUsed = false;
  context.viewport = matchMedia('(max-width: 767px)').matches ? 'schmal' : 'breit';
  function capture(event, properties) {
    const body = JSON.stringify({
      api_key: projectToken, distinct_id: visitId, event,
      timestamp: new Date().toISOString(),
      properties: Object.assign({}, context, properties)
    });
    fetch(ingestionHost + '/i/v0/e/', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body, keepalive: true
    }).catch(function () { /* Tracking darf die Navigation nicht unterbrechen. */ });
  }
  capture('bk_landing_view');

  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !(e.target instanceof Element)) return;
    if (!calculatorUsed && e.target.closest('#a-plus, #a-minus, #k-plus, #k-minus, #games button')) {
      calculatorUsed = true;
      capture('bk_calculator_used');
    }
    const link = e.target.closest('a.js-book, a[href*="battlekart.com"][href*="/giftcards"]');
    if (link) {
      capture(link.classList.contains('js-book') ? 'bk_booking_click' : 'bk_gift_shop_click', {
        cta: link.dataset.cta, calculator_used: calculatorUsed
      });
    }
  });
})();
