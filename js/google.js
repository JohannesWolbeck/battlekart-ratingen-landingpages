/* =========================================================
   Live-Daten von Google auf den Ortsseiten (Johannes 22.12.2026)
   Wird von js/infos.js nachgeladen, aber nur, wenn die Seite data-google-Haken hat. Holt /api/google und setzt ein:
   - Bewertungen (data-google="bewertungen"): Note, Anzahl und die »Bewertung der Woche« statt des ersten Zitats
   - Öffnungszeiten (data-google="zeiten"): reguläre Zeiten von Google, die nächsten sieben Tage mit NRW-Ferien,
     Feiertagen und Schließtagen, dazu die Quick Infos (window.BK_ZEITEN)
   Ohne Antwort bleibt der feste Text der Seite stehen. Texte von Google nur als Text einsetzen, nie als HTML.
   Google-Vorgaben: Quelle »Google Maps« (nicht übersetzen), Autor mit Link, Link zur Bewertung auf Google Maps,
   Hinweis, wie die Bewertung ausgewählt wird. Abruf erst, wenn Bewertungen oder Öffnungszeiten in Sicht kommen.
   ========================================================= */
(function () {
  'use strict';
  var TAGE_KURZ = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
  var TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  function el(tag, text, klasse) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (klasse) n.className = klasse;
    return n;
  }
  function uhr(min) { // 900 → »15«, 930 → »15:30«, 1440+ → nach Mitternacht
    var h = Math.floor(min / 60) % 24, m = min % 60;
    return m ? h + ':' + (m < 10 ? '0' : '') + m : String(h);
  }
  function spanne(z) { return z ? uhr(z[0]) + '–' + uhr(z[1]) + ' Uhr' : 'geschlossen'; }
  function datumText(iso) { var t = iso.split('-'); return t[2] + '.' + t[1] + '.'; }
  function maps() { var s = el('span', 'Google Maps'); s.setAttribute('translate', 'no'); return s; }
  function satz(teile) { // Text und Knoten zu einem Absatzinhalt
    var f = document.createDocumentFragment();
    teile.forEach(function (t) { f.appendChild(typeof t === 'string' ? document.createTextNode(t) : t); });
    return f;
  }

  /* ---------- Bewertungen ---------- */
  function bewertungen(b) {
    var box = document.querySelector('[data-google="bewertungen"]');
    if (!box || !b) return;
    var h2 = box.querySelector('#vertrauen-title'), lead = box.querySelector('.section__head .lead');
    if (h2 && b.sterne) h2.textContent = b.sterne + ' Sterne bei Google.';
    if (lead && b.anzahl) lead.textContent = b.anzahl + ' Bewertungen, drei davon:';
    var w = b.woche, karte = box.querySelector('.stimmen .stimme'), raster = box.querySelector('.stimmen');
    if (raster && !box.querySelector('.google-quelle')) {
      var q = el('p', null, 'google-quelle');
      q.appendChild(satz(w ? ['Note, Anzahl und die Bewertung der Woche live von ', maps(),
        '. Gezeigt wird die neueste Bewertung mit mindestens vier Sternen aus den Bewertungen, die Google als relevanteste liefert. Sie wechselt montags.']
        : ['Note und Anzahl live von ', maps(), '.']));
      raster.parentNode.insertBefore(q, raster.nextSibling);
    }
    if (!w || !karte) return;
    var neu = document.createElement('blockquote');
    neu.className = karte.className;
    neu.appendChild(el('p', 'Bewertung der Woche', 'stimme__neu'));
    neu.appendChild(el('p', '„' + w.text + '“'));
    var fuss = document.createElement('footer');
    if (w.autorLink) {
      var a = el('a', w.name);
      a.href = w.autorLink; a.target = '_blank'; a.rel = 'nofollow noopener';
      fuss.appendChild(a);
    } else {
      fuss.appendChild(document.createTextNode(w.name));
    }
    if (w.monat) fuss.appendChild(document.createTextNode(', ' + w.monat));
    if (w.link) {
      fuss.appendChild(document.createTextNode(' · '));
      var l = el('a');
      l.appendChild(satz(['auf ', maps(), ' ansehen']));
      l.href = w.link; l.target = '_blank'; l.rel = 'nofollow noopener';
      fuss.appendChild(l);
    }
    neu.appendChild(fuss);
    karte.parentNode.replaceChild(neu, karte);
  }

  /* ---------- Öffnungszeiten ---------- */
  function regulaer(liste, z) { // Montag zuerst, gleiche Nachbartage zusammenfassen
    if (!liste || !z) return;
    var folge = [1, 2, 3, 4, 5, 6, 0], gruppen = [];
    folge.forEach(function (t) {
      var text = spanne(z[t]), letzte = gruppen[gruppen.length - 1];
      if (letzte && letzte.text === text) letzte.bis = t; else gruppen.push({ von: t, bis: t, text: text });
    });
    liste.textContent = '';
    gruppen.forEach(function (g) {
      var li = document.createElement('li');
      li.appendChild(el('span', g.von === g.bis ? TAGE[g.von] : TAGE[g.von] + ' bis ' + TAGE[g.bis]));
      li.appendChild(el('b', g.text));
      liste.appendChild(li);
    });
  }

  function woche(karte, tage) {
    if (!karte || !tage || !tage.length) return;
    var liste = karte.querySelector('ul');
    liste.textContent = '';
    tage.forEach(function (d, i) {
      var li = document.createElement('li'), links = el('span', (i === 0 ? 'Heute, ' : '') + TAGE_KURZ[new Date(d.datum + 'T12:00:00Z').getUTCDay()] + ' ' + datumText(d.datum));
      if (d.name) links.appendChild(el('em', d.name));
      if (i === 0) li.className = 'ist-heute';
      li.appendChild(links);
      li.appendChild(el('b', spanne(d.zeit)));
      liste.appendChild(li);
    });
    karte.hidden = false;
  }

  function quickInfos(tage) { // Quick Infos (js/infos.js) auf die tatsächlichen Zeiten der nächsten sieben Tage setzen
    var z = window.BK_ZEITEN;
    if (!z || !tage) return;
    tage.forEach(function (d) {
      var wt = new Date(d.datum + 'T12:00:00Z').getUTCDay();
      if (!d.zeit) z[wt] = null;
      else if (d.zeit[0] % 60 === 0 && d.zeit[1] % 60 === 0) z[wt] = [d.zeit[0] / 60, d.zeit[1] / 60];
    });
    var dl = document.querySelector('.infos__zeiten');
    if (!dl) return;
    dl.querySelectorAll('div').forEach(function (zeile) {
      var dt = zeile.querySelector('dt'), dd = zeile.querySelector('dd'), t = dt ? TAGE.indexOf(dt.textContent) : -1;
      if (t >= 0 && dd) dd.textContent = z[t] ? z[t][0] + '–' + z[t][1] + ' Uhr' : 'geschlossen';
    });
  }

  function zeiten(z, quelle, stand) {
    var box = document.querySelector('[data-google="zeiten"]');
    if (!box || !z) return;
    if (quelle === 'google') regulaer(box.querySelector('[data-google="regulaer"]'), z.regulaer);
    woche(box.querySelector('[data-google="woche"]'), z.tage);
    quickInfos(z.tage);
    var hinweis = document.querySelector('[data-google="stand"]');
    if (hinweis && stand) {
      var tag = datumText(stand) + stand.slice(0, 4), rest = '. In den NRW-Ferien und an Feiertagen gelten die Ferienzeiten.';
      hinweis.textContent = '';
      hinweis.appendChild(satz(quelle === 'google' ? ['Öffnungszeiten laut ', maps(), ', Stand ' + tag + rest] : ['Stand: ' + tag + rest]));
    }
  }

  function lade() {
    fetch('/api/google', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ok) return;
        bewertungen(d.bewertungen);
        zeiten(d.zeiten, d.quelle, d.stand);
      })
      .catch(function () { /* fester Text bleibt */ });
  }

  // Erst abrufen, wenn Bewertungen oder Öffnungszeiten in Sicht kommen: spart Abrufe bei Google (Kontingent, Kosten)
  if (!window.fetch) return;
  var ziele = document.querySelectorAll('[data-google="bewertungen"], [data-google="zeiten"]');
  if (!ziele.length) return;
  if (!('IntersectionObserver' in window)) { lade(); return; }
  var beobachter = new IntersectionObserver(function (eintraege) {
    if (!eintraege.some(function (e) { return e.isIntersecting; })) return;
    beobachter.disconnect();
    lade();
  }, { rootMargin: '400px 0px' });
  ziele.forEach(function (z) { beobachter.observe(z); });
})();
