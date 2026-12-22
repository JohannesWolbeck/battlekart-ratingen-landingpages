/* =========================================================
   Menü »Tickets« und Feld »Quick Infos« (Ben 01.12.2026:
   »Stadt eine Preise und Zeiten Seite zu machen würde ich das eher unter Tickets packen. Dazu wäre noch cool
   wenn an der Seite ein aufklappbares Feld für Quick Infos sind.«)
   Geladen vom Gerüst (_geruest/seite.html) und von /gutschein/. Stile in /css/nav.css.
   Öffnungszeiten: Google-Profil, abgerufen 01.12.2026. Ändern sie sich, nur ZEITEN hier anpassen
   (und die Schema-Daten auf /ga/). Preise stehen bewusst nicht hier, sondern auf battlekart.com.
   ========================================================= */
(function () {
  'use strict';
  /* 0 = Sonntag … 6 = Samstag: [öffnet, schließt] in Stunden, null = geschlossen */
  var ZEITEN = { 0: [10, 21], 1: null, 2: [15, 21], 3: [15, 21], 4: [15, 21], 5: [15, 22], 6: [10, 22] };
  var TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var BUCHEN = 'https://www.battlekart.com/de/duesseldorf-ratingen/booking?confirmed=1';
  var PREISE = 'https://www.battlekart.com/de/duesseldorf-ratingen#practical-info';
  var ROUTE = 'https://www.google.com/maps/dir/?api=1&destination=51.305046,6.836556';
  window.BK_ZEITEN = ZEITEN;

  function jetzt() { return new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' })); }
  function heute() {
    var n = jetzt(), o = ZEITEN[n.getDay()], h = n.getHours() + n.getMinutes() / 60;
    if (o && h >= o[0] && h < o[1]) return 'Heute geöffnet bis ' + o[1] + ' Uhr';
    if (o && h < o[0]) return 'Heute ab ' + o[0] + ' Uhr geöffnet';
    for (var i = 1; i <= 7; i++) {
      var t = (n.getDay() + i) % 7;
      if (ZEITEN[t]) return 'Jetzt geschlossen, ' + (i === 1 ? 'morgen' : TAGE[t]) + ' ab ' + ZEITEN[t][0] + ' Uhr geöffnet';
    }
    return '';
  }

  /* ---------- Menü »Tickets« ---------- */
  function schliesseMenue(ausser) {
    document.querySelectorAll('.nav__auf[aria-expanded="true"]').forEach(function (b) {
      if (b !== ausser) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.querySelectorAll('.nav__auf').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var auf = b.getAttribute('aria-expanded') !== 'true';
      schliesseMenue(b);
      b.setAttribute('aria-expanded', String(auf));
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.nav__gruppe')) schliesseMenue(); });

  /* ---------- Quick Infos ---------- */
  var zeilen = [1, 2, 3, 4, 5, 6, 0].map(function (t) {
    var o = ZEITEN[t];
    return '<div' + (t === jetzt().getDay() ? ' class="ist-heute"' : '') + '><dt>' + TAGE[t] + '</dt><dd>' +
      (o ? o[0] + '–' + o[1] + ' Uhr' : 'geschlossen') + '</dd></div>';
  }).join('');

  var feld = document.createElement('div');
  feld.className = 'infos';
  feld.innerHTML =
    '<button type="button" class="infos__lasche" aria-expanded="false" aria-controls="infos-feld">Quick Infos</button>' +
    '<div class="infos__feld" id="infos-feld" role="dialog" aria-label="Quick Infos" hidden tabindex="-1">' +
      '<div class="infos__kopf"><p class="infos__titel">Quick Infos</p>' +
        '<button type="button" class="infos__zu" aria-label="Quick Infos schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>' +
      '<p class="infos__heute"></p>' +
      '<p class="infos__abschnitt">Öffnungszeiten</p>' +
      '<dl class="infos__zeiten">' + zeilen + '</dl>' +
      '<p class="infos__abschnitt">Fahren</p>' +
      '<ul class="infos__liste">' +
        '<li>Ab 1,45 m, kein Mindestalter</li>' +
        '<li>15 Minuten pro Spiel</li>' +
        '<li>Bis 12 Fahrer pro Rennen</li>' +
      '</ul>' +
      '<p class="infos__abschnitt">Anfahrt</p>' +
      '<p class="infos__text">Halskestraße 18, 40880 Ratingen<br>Kostenlose Parkplätze vor der Halle</p>' +
      '<p class="infos__links"><a class="js-track" data-cta="infos_route" href="' + ROUTE + '" target="_blank" rel="noopener">Route planen</a>' +
        '<a class="js-track" data-cta="infos_phone" href="tel:+492102445500">02102 445500</a>' +
        '<a class="js-track" data-cta="infos_preise" href="' + PREISE + '">Preise ansehen</a></p>' +
      '<div class="infos__buchen"><a class="btn btn--book btn--block js-book js-track" data-cta="infos_book" href="' + BUCHEN + '">Jetzt buchen</a></div>' +
    '</div>';
  document.body.appendChild(feld);

  var lasche = feld.querySelector('.infos__lasche'), panel = feld.querySelector('.infos__feld');
  var ausloeser = null;
  function oeffne(von) {
    ausloeser = von || lasche;
    schliesseMenue();
    feld.querySelector('.infos__heute').textContent = heute();
    panel.hidden = false;
    feld.classList.add('ist-offen');
    document.querySelectorAll('[aria-controls="infos-feld"]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    panel.focus();
  }
  function schliesse() {
    if (panel.hidden) return;
    panel.hidden = true;
    feld.classList.remove('ist-offen');
    document.querySelectorAll('[aria-controls="infos-feld"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (ausloeser) ausloeser.focus();
  }
  document.querySelectorAll('[aria-controls="infos-feld"]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.stopPropagation(); panel.hidden ? oeffne(b) : schliesse(); });
  });
  feld.querySelector('.infos__zu').addEventListener('click', schliesse);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { schliesse(); schliesseMenue(); } });
  document.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target)) schliesse(); });

  /* ---------- Live-Daten (Johannes 22.12.2026) ----------
     js/google.js auf allen Seiten nachladen. Es fragt erst, wenn die Quick Infos aufgehen (Öffnungszeiten mit NRW-Ferien,
     Feiertagen und Schließtagen) oder ein Abschnitt mit data-google-Haken in Sicht kommt (Bewertungen, Öffnungszeiten). */
  window.BK_INFOS_HEUTE = function () { feld.querySelector('.infos__heute').textContent = heute(); };
  var g = document.createElement('script');
  g.src = '/js/google.js';
  g.defer = true;
  document.head.appendChild(g);
})();
