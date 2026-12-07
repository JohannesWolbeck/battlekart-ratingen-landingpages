/* =========================================================
   PostHog für die Ads-Landingpages (/ga/kart/, /ga/gutscheine/), EU-Projekt »Plaseo« (364540)

   Seit 03.12.2026 volle Erfassung OHNE Einwilligung (Ben: »Ich möchte alles sammeln, auch wenn es eigentlich
   eine Einwilligung braucht, ich übernehme das Risiko«). Volles posthog-js: Wiedererkennung über Cookie und
   localStorage, anonyme Personenprofile, Aufzeichnungen (Eingabefelder maskiert), Heatmaps, Autocapture,
   Frust- und Leer-Klicks, Web Vitals. IP verwirft das Projekt weiter (anonymize_ips).
   Das Banner fragt nur nach dem Google-Tag.

   Ereignisse
     bk_landing_view      Aufruf (mit utm_term = Suchbegriff aus der Anzeige)
     bk_section_view      Abschnitt zu sehen (abschnitt, nr, sekunden seit Aufruf), je Abschnitt einmal
     bk_faq_open          FAQ-Frage aufgeklappt (frage, nr)
     bk_price_tab         Preistabelle umgeschaltet (tab)
     bk_calculator_used   Preisrechner zum ersten Mal bedient
     bk_booking_click     Klick »Jetzt buchen« (cta, calculator_used + Rechnerwerte)
     bk_gift_shop_click   Klick zum Gutscheinshop (dto.)
     bk_call_click / bk_inquiry_click / bk_route_click / bk_mail_click
     dazu von posthog-js: $pageview, $pageleave, $autocapture, $rageclick, $dead_click, $web_vitals, Heatmaps,
     Aufzeichnungen. Alle Ereignisse tragen bereich/kanal/seite/variant/utm_* als Super-Properties.
     bk_page_leave        Seite verborgen/verlassen: aktive_sekunden, scroll_max, abschnitte, faq, Rechnerwerte,
                          gebucht, Ladezeit (lcp_ms, cls). Kann je Besuch mehrfach kommen (Tab-Wechsel):
                          in Auswertungen je $session_id den Höchstwert nehmen.
   ========================================================= */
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
    variant: variants.includes(variant) ? variant : (isKart ? 'standard' : 'kart')
  };
  /* Trennung Ads/SEO (seit 30.11.2026): bereich = welche Seite (hier immer ads), kanal = woher, aus /js/kanal.js */
  const messung = window.BK_MESSUNG || {};
  context.bereich = 'ads';
  context.seite = messung.seite || location.pathname;
  context.kanal = messung.kanal || 'unbekannt';
  for (const name of ['utm_campaign', 'utm_source', 'utm_medium', 'utm_content', 'utm_term']) {
    const value = params.get(name);
    if (value && /^[\p{L}\p{N} _.+-]{1,120}$/u.test(value)) context[name] = value.replace(/\+/g, ' ');
  }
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

  const start = performance.now();
  function capture(event, properties, beimVerlassen) {
    /* Klicks auf Ziele und das Verlassen per sendBeacon, damit sie beim Seitenwechsel nicht verloren gehen */
    /* immer window.posthog nehmen: nach dem Laden ersetzt das SDK den Platzhalter */
    window.posthog.capture(event, properties || {}, beimVerlassen ? { transport: 'sendBeacon' } : undefined);
  }
  function sekunden() { return Math.round((performance.now() - start) / 1000); }
  function kurz(text, n) { return (text || '').replace(/\s+/g, ' ').trim().slice(0, n || 60); }

  capture('bk_landing_view');

  /* ---------- Abschnitte: wie weit kommen Besucher, wo hören sie auf ---------- */
  const sections = Array.from(document.querySelectorAll('section')).filter(function (s) { return !s.hidden; });
  function abschnittName(s) {
    if (!s) return '';
    const id = s.id || s.getAttribute('aria-labelledby') || '';
    return id.replace(/-title$/, '') || ('abschnitt-' + (sections.indexOf(s) + 1));
  }
  const gesehen = [];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        const name = abschnittName(en.target);
        io.unobserve(en.target);
        if (gesehen.includes(name)) return;
        gesehen.push(name);
        capture('bk_section_view', { abschnitt: name, nr: sections.indexOf(en.target) + 1, sekunden: sekunden() });
      });
    }, { threshold: 0, rootMargin: '0px 0px -45% 0px' }); /* zählt, wenn der Abschnitt die obere Bildschirmhälfte erreicht */
    sections.forEach(function (s) { io.observe(s); });
  }
  let scrollMax = 0;
  function scrollAnteil() {
    const hoehe = document.documentElement.scrollHeight - innerHeight;
    return hoehe > 0 ? Math.min(100, Math.round(scrollY / hoehe * 100)) : 100;
  }
  addEventListener('scroll', function () { scrollMax = Math.max(scrollMax, scrollAnteil()); }, { passive: true });

  /* ---------- Aktive Zeit (nur solange der Tab sichtbar ist) ---------- */
  let aktivMs = 0, sichtbarSeit = document.visibilityState === 'visible' ? performance.now() : null;

  /* ---------- Preisrechner ---------- */
  let calculatorUsed = false;
  function zahl(sel) {
    const el = document.querySelector(sel);
    if (!el) return null;
    const m = ((el.firstChild && el.firstChild.textContent) || el.textContent || '').match(/\d+/);
    return m ? Number(m[0]) : null;
  }
  function rechner() {
    const spiele = document.querySelector('#games [aria-checked="true"]');
    const total = document.querySelector('#c-total');
    const euro = total ? Number(((total.textContent.match(/[\d.]+/) || [''])[0]).replace('.', '')) : null;
    const a = zahl('#a-out'), k = zahl('#k-out');
    return {
      calculator_used: calculatorUsed,
      erwachsene: a, kinder: k, personen: (a || 0) + (k || 0),
      spiele: spiele ? Number(spiele.dataset.games) : null,
      preis_eur: euro || null
    };
  }

  /* ---------- FAQ und Preistabelle ---------- */
  const faqs = Array.from(document.querySelectorAll('details'));
  const faqOffen = [];
  document.addEventListener('toggle', function (e) {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.open) return;
    const summary = d.querySelector('summary');
    const frage = kurz(summary && summary.textContent, 80);
    if (!faqOffen.includes(frage)) faqOffen.push(frage);
    capture('bk_faq_open', { frage, nr: faqs.indexOf(d) + 1, sekunden: sekunden() });
  }, true);

  /* ---------- Klicks auf Ziele (Heatmap und Frust-Klicks macht posthog-js) ---------- */
  let gebucht = false;
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !(e.target instanceof Element)) return;
    const t = e.target;
    const abschnitt = abschnittName(t.closest('section')) || (t.closest('header') ? 'kopf' : t.closest('footer') ? 'fuss' : '');

    if (!calculatorUsed && t.closest('#a-plus, #a-minus, #k-plus, #k-minus, #games button')) {
      calculatorUsed = true;
      capture('bk_calculator_used', { abschnitt });
    }
    const tab = t.closest('[role="tab"]');
    if (tab) capture('bk_price_tab', { tab: kurz(tab.textContent, 30) });

    const a = t.closest('a[href]');
    const href = a ? a.getAttribute('href') || '' : '';
    let ziel = null;
    if (a && a.classList.contains('js-book')) ziel = 'bk_booking_click';
    else if (a && /battlekart\.com.*\/giftcards/.test(href)) ziel = 'bk_gift_shop_click';
    else if (href.indexOf('tel:') === 0) ziel = 'bk_call_click';
    else if (href.indexOf('mailto:') === 0) ziel = 'bk_mail_click';
    else if (href.indexOf('formulier-b2b') > -1) ziel = 'bk_inquiry_click';
    else if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl/.test(href)) ziel = 'bk_route_click';
    if (ziel) {
      if (ziel === 'bk_booking_click' || ziel === 'bk_gift_shop_click') gebucht = true;
      capture(ziel, Object.assign({ cta: a.dataset.cta || '', abschnitt, sekunden: sekunden() }, rechner()), true);
    }

  });

  /* ---------- Ladezeit (Core Web Vitals) ---------- */
  let lcp = null, cls = 0;
  try {
    new PerformanceObserver(function (l) { const en = l.getEntries(); if (en.length) lcp = Math.round(en[en.length - 1].startTime); })
      .observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (en) { if (!en.hadRecentInput) cls += en.value; }); })
      .observe({ type: 'layout-shift', buffered: true });
  } catch (err) { /* Safari kennt LCP nicht, dann bleibt der Wert leer */ }

  /* ---------- Verlassen ---------- */
  let leaveNr = 0;
  function verlassen() {
    if (sichtbarSeit !== null) { aktivMs += performance.now() - sichtbarSeit; sichtbarSeit = null; }
    leaveNr += 1;
    const nav = performance.getEntriesByType('navigation')[0];
    capture('bk_page_leave', Object.assign({
      aktive_sekunden: Math.round(aktivMs / 1000),
      gesamt_sekunden: sekunden(),
      scroll_max: Math.max(scrollMax, scrollAnteil()),
      abschnitte_gesehen: gesehen.length,
      letzter_abschnitt: gesehen[gesehen.length - 1] || '',
      faq_offen: faqOffen.length,
      faq_fragen: faqOffen.join(' | ').slice(0, 400),
      gebucht,
      verlassen_nr: leaveNr,
      lcp_ms: lcp,
      cls: Math.round(cls * 1000) / 1000,
      ladezeit_ms: nav ? Math.round(nav.loadEventEnd || nav.domContentLoadedEventEnd) : null
    }, rechner()), true);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') verlassen();
    else sichtbarSeit = performance.now();
  });
})();
