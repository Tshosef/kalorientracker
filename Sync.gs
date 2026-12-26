/**
 * Abgleich zwischen der Kalorientracker-App und dem Blatt "Tagebuch".
 * Gehört in die Google-Tabelle: Erweiterungen > Apps Script > neue Skriptdatei "Sync".
 * Geändert werden nur Verbrannt, Gegessen, Gewicht und Kommentar, nie die Formeln.
 *
 * Das Skript darf nur auf diese eine Tabelle zugreifen:
 * @OnlyCurrentDoc
 */
var SYNC_BLATT = 'Tagebuch';

/** Einmal ausführen. Der Schlüssel steht danach im Ausführungsprotokoll. */
function syncEinrichten() {
  var p = PropertiesService.getScriptProperties(), k = p.getProperty('SYNC_KEY');
  if (!k) { k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40); p.setProperty('SYNC_KEY', k); }
  var t = syncLesen_();
  Logger.log('Gefunden: ' + Object.keys(t.zeile).length + ' Tage im Blatt ' + SYNC_BLATT);
  Logger.log('Schlüssel für die App: ' + k);
}

/** Macht den alten Schlüssel ungültig, z. B. wenn das Handy weg ist. Danach syncEinrichten ausführen. */
function syncSchluesselLoeschen() { PropertiesService.getScriptProperties().deleteProperty('SYNC_KEY'); }

function doGet() { return ContentService.createTextOutput('Der Abgleich läuft. Trage diese Adresse in der App ein.'); }

function doPost(e) {
  var antwort;
  try { antwort = syncAbgleich_(JSON.parse(e.postData.contents)); }
  catch (f) { antwort = { ok: false, fehler: 'skript', text: String(f && f.message || f) }; }
  return ContentService.createTextOutput(JSON.stringify(antwort)).setMimeType(ContentService.MimeType.JSON);
}

function syncAbgleich_(a) {
  var k = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  if (!k || a.key !== k) return { ok: false, fehler: 'schluessel' };
  var sperre = LockService.getScriptLock();
  if (!sperre.tryLock(20000)) return { ok: false, fehler: 'belegt' };
  try {
    var t = syncLesen_(), konflikte = [], tage = a.aenderungen || {}, namen = Object.keys(tage).sort();
    if (namen.length > 1000) throw new Error('Zu viele Änderungen auf einmal');
    namen.forEach(function (d) {
      if (!/^\d{4}-\d\d-\d\d$/.test(d)) throw new Error('Ungültiges Datum');
      var neu = syncPruefen_(tage[d].neu), alt = syncPruefen_(tage[d].alt);
      var geaendert = ['b', 'e', 'w', 'k'].filter(function (f) { return neu[f] !== alt[f]; });
      if (!geaendert.length) return;
      if (!t.zeile[d]) { if (geaendert.every(function (f) { return neu[f] === null; })) return; syncAnhaengen_(t, d); }
      geaendert.forEach(function (f) {
        var ist = t.werte[d][f];
        if (ist === neu[f]) return;
        // Am PC wurde derselbe Wert geändert: Tabelle bleibt, die App fragt nach
        if (ist !== alt[f]) { konflikte.push({ d: d, f: f, tabelle: ist, app: neu[f] }); return; }
        var zelle = t.blatt.getRange(t.zeile[d], t.spalte[f]);
        if (neu[f] === null) zelle.clearContent();
        else if (f === 'k') zelle.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(neu[f]).build()); // nie als Formel
        else zelle.setValue(neu[f]);
        t.werte[d][f] = neu[f];
      });
    });
    SpreadsheetApp.flush();
    var aus = {};
    Object.keys(t.werte).forEach(function (d) {
      var x = t.werte[d], y = { b: zahl(x.b), e: zahl(x.e), w: zahl(x.w), k: x.k };
      if (y.b !== null || y.e !== null || y.w !== null || y.k !== null) aus[d] = y;
    });
    return { ok: true, titel: t.titel, tage: aus, konflikte: konflikte };
  } finally { sperre.releaseLock(); }
  function zahl(v) { return typeof v === 'number' ? v : null; }
}

function syncLesen_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), blatt = ss.getSheetByName(SYNC_BLATT);
  if (!blatt) throw new Error('Das Blatt "' + SYNC_BLATT + '" fehlt');
  var zone = ss.getSpreadsheetTimeZone(), v = blatt.getDataRange().getValues(), spalte = null, kopf = 0;
  for (var r = 0; r < Math.min(10, v.length) && !spalte; r++) {
    var s = {};
    v[r].forEach(function (h, i) {
      h = String(h).toLowerCase().trim();
      var f = /^datum/.test(h) ? 'd' : /^verbrannt/.test(h) ? 'b' : /^gegessen/.test(h) ? 'e' : /^gewicht/.test(h) ? 'w' : /^kommentar/.test(h) ? 'k' : '';
      if (f && !s[f]) s[f] = i + 1;
    });
    if (s.d && s.b && s.e && s.w && s.k) { spalte = s; kopf = r; }
  }
  if (!spalte) throw new Error('Spalten Datum, Verbrannt, Gegessen, Gewicht und Kommentar nicht gefunden');
  var zeile = {}, werte = {}, ende = 0;
  for (var i = kopf + 1; i < v.length; i++) {
    var c = v[i][spalte.d - 1]; if (!(c instanceof Date)) continue;
    var d = Utilities.formatDate(c, zone, 'yyyy-MM-dd'); if (zeile[d]) continue;
    zeile[d] = i + 1; ende = i + 1; werte[d] = {};
    ['b', 'e', 'w'].forEach(function (f) { var x = v[i][spalte[f] - 1]; werte[d][f] = x === '' ? null : typeof x === 'number' ? (f === 'w' ? x : Math.round(x)) : String(x); });
    werte[d].k = String(v[i][spalte.k - 1]).trim() || null;
  }
  if (!ende) throw new Error('Keine Tage im Blatt "' + SYNC_BLATT + '" gefunden');
  return { blatt: blatt, titel: ss.getName(), zone: zone, spalte: spalte, zeile: zeile, werte: werte, ende: ende };
}

function syncPruefen_(x) {
  x = x || {};
  function n(v, von, bis) { if (v === null || v === undefined) return null; if (typeof v !== 'number' || !(v >= von && v <= bis)) throw new Error('Ungültiger Wert'); return v; }
  var k = x.k === null || x.k === undefined ? '' : String(x.k).trim();
  if (k.length > 5000) throw new Error('Kommentar zu lang');
  return { b: n(x.b, 0, 99999), e: n(x.e, 0, 99999), w: n(x.w, 20, 400), k: k || null };
}

/** Verlängert das Tagebuch bis zum Tag d und übernimmt Format und Formeln der letzten Zeile. */
function syncAnhaengen_(t, d) {
  var letzter = Object.keys(t.zeile).sort().pop();
  if (d < letzter) throw new Error('Für ' + d + ' gibt es keine Zeile im Blatt "' + SYNC_BLATT + '"');
  for (var n = 0; letzter < d; n++) {
    if (n > 800) throw new Error('Das Datum liegt zu weit in der Zukunft');
    var z = new Date(letzter + 'T12:00:00Z'); z.setUTCDate(z.getUTCDate() + 1); letzter = z.toISOString().slice(0, 10);
    var r = t.ende + 1, breite = t.blatt.getLastColumn();
    if (r > t.blatt.getMaxRows()) t.blatt.insertRowAfter(t.ende);
    if (t.blatt.getRange(r, t.spalte.d).getValue() !== '') throw new Error('Unter dem Tagebuch ist kein Platz für neue Tage');
    t.blatt.getRange(t.ende, 1, 1, breite).copyTo(t.blatt.getRange(r, 1, 1, breite));
    t.blatt.getRange(r, t.spalte.d).setValue(Utilities.parseDate(letzter, t.zone, 'yyyy-MM-dd'));
    ['b', 'e', 'w', 'k'].forEach(function (f) { t.blatt.getRange(r, t.spalte[f]).clearContent(); });
    t.zeile[letzter] = r; t.ende = r; t.werte[letzter] = { b: null, e: null, w: null, k: null };
  }
}
