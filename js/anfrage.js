/* Anfrageformular auf SEO- und Kampagnenseiten (Resend über /api/anfrage, Fallback Mailprogramm)
   Aktiviert sich nur, wenn ein <form id="anfrage"> auf der Seite steht. */
(function () {
  var form = document.getElementById('anfrage');
  if (!form) return;
  var ZIEL = 'info@duesseldorf-ratingen.battlekart.com';
  var GESCHLOSSEN = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01']; // wie in api/anfrage.js
  var feld = function (n) { return form.elements.namedItem(n); };
  var fehler = document.getElementById('anfrage-fehler');
  var dlg = document.getElementById('anfrage-danke');
  var knopf = form.querySelector('button[type="submit"]');
  var knopfText = knopf && knopf.querySelector('span');
  var heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  if (/^\d{4}-\d{2}-\d{2}$/.test(heute) && feld('datum')) feld('datum').min = heute;

  function pruefen() {
    var d = feld('datum');
    if (!d) return;
    d.setCustomValidity(GESCHLOSSEN.indexOf(d.value) > -1 ? 'An diesem Tag haben wir geschlossen. Sucht euch gern einen anderen aus.' : '');
  }
  if (feld('datum')) feld('datum').addEventListener('change', pruefen);

  function angaben() {
    var d = { seite: location.pathname || '/' };
    ['email', 'spieler', 'runden', 'datum', 'start', 'website'].forEach(function (n) {
      var el = feld(n);
      d[n] = el ? el.value.trim() : '';
    });
    return d;
  }
  function datumLang(iso) {
    var t = iso.split('-');
    return new Date(+t[0], +t[1] - 1, +t[2]).toLocaleDateString('de-DE', {
      weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
    });
  }
  function mailLink(d) {
    var rSel = feld('runden');
    var runden = rSel && rSel.options[rSel.selectedIndex] ? rSel.options[rSel.selectedIndex].text : d.runden;
    var text = [
      'Hallo BattleKart-Team,', '', 'wir möchten gern anfragen:', '',
      'E-Mail: ' + d.email, 'Datum: ' + datumLang(d.datum), 'Startzeit: ' + d.start + ' Uhr',
      'Anzahl Spieler: ' + d.spieler, 'Runden pro Spieler: ' + runden,
    ].join('\r\n');
    return 'mailto:' + ZIEL
      + '?subject=' + encodeURIComponent('Anfrage: ' + d.spieler + ' Spieler am ' + datumLang(d.datum) + ', ' + d.start + ' Uhr')
      + '&body=' + encodeURIComponent(text);
  }
  function zeigen(gesendet, d) {
    var titel = document.getElementById('danke-title');
    var txt = document.getElementById('danke-text');
    var m = document.getElementById('danke-mail');
    var ml = document.getElementById('danke-mail-link');
    if (titel) titel.textContent = gesendet ? 'Anfrage ist raus!' : 'Fast geschafft!';
    if (txt) {
      txt.textContent = gesendet
        ? 'Danke für eure Anfrage. Wir melden uns innerhalb von 48 Stunden bei euch.'
        : 'Danke für eure Anfrage. Sie steht fertig in eurem Mailprogramm: einmal auf Senden drücken, dann melden wir uns innerhalb von 48 Stunden.';
    }
    if (m) m.hidden = gesendet;
    if (!gesendet && ml) ml.href = mailLink(d);
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'lp_anfrage', lp_anfrage: gesendet ? 'gesendet' : 'mailprogramm', lp_players: +d.spieler });
    if (gesendet) {
      document.dispatchEvent(new CustomEvent('bk:anfrage', { detail: { cta: 'anfrage_senden' } }));
      form.reset();
    }
    if (dlg) {
      if (dlg.showModal) dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  }
  function perMail(d) {
    try { window.location.href = mailLink(d); } catch (e) {}
    zeigen(false, d);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    pruefen();
    if (!form.reportValidity()) return;
    var d = angaben();
    if (fehler) fehler.hidden = true;
    if (knopf) knopf.disabled = true;
    if (knopfText) knopfText.textContent = 'Wird gesendet …';
    var ctrl = window.AbortController ? new AbortController() : null;
    var uhr = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    var fertig = function () {
      clearTimeout(uhr);
      if (knopf) knopf.disabled = false;
      if (knopfText) knopfText.textContent = 'Anfrage senden';
    };
    fetch('/api/anfrage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(d),
      signal: ctrl ? ctrl.signal : undefined,
    })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (a) {
        fertig();
        if (a.status === 200 && a.j.ok) zeigen(true, d);
        else if (a.status === 400 && a.j.fehler && fehler) { fehler.textContent = a.j.fehler; fehler.hidden = false; }
        else perMail(d);
      }, function () { fertig(); perMail(d); });
  });
})();
