# Stunden-App — Versionsverlauf

Schema (Semantic Versioning, von Bobby am 2026-12-19 für alle Projekte
gewünscht): große Zahl = Umbruch, mittlere = neue Funktion,
kleine = Fix/Verbesserung. Der `?v=`-Parameter im Prüf-Link ist nur
gegen den Zwischenspeicher und getrennt von der App-Version.
Versionsnummer + Verlauf stehen seit 1.3.0 auch in der App.
Seit 1.10.2 zeigt die App nur kurze Stichpunkte (max. 5 je Version);
die ausführliche Historie bleibt hier in dieser Datei erhalten.

## 2.4.1 — 2027-01-02 (Prüf-Link ?v=47)
- Chef-Plan-Karten jetzt wirklich weiß
- Schwarze dicke Schrift, gut lesbar
- Farbiger Punkt + Rand = Person
- Browser-Dunkelmodus dreht Farben nicht mehr um
- Patch, nur Darstellungs-Fix: Die Karten waren im Code weiß,
  Bobbys Browser (Brave) erzwang aber einen Dunkelmodus und
  drehte Weiß zu Schwarz. App meldet jetzt „nur hell“
  (color-scheme), Chef-Plan-Karten sind hart weiß/schwarz
  abgesichert, „Chef-Plan“ als schwarzes Schild lesbar.
  Grün OFFEN, Personenfarbe und „nachträglich übernommen“
  unverändert. Hilfe/Demo/„Das ist neu“ in 7 Sprachen.
  Keine echten Daten verändert.

## 2.4.0 — 2027-01-02 (Prüf-Link ?v=46)
- Chef-Plan jetzt im Wochenraster
- Echte Zeiten, Namen + Farben
- 🟢 OFFEN direkt antippbar
- Keine falschen Namens-Warnungen
- Namen wie Yusuf werden erkannt
- Minor, weil neue Anzeige + Zuordnung: Importierter Chef-Plan
  erscheint im Planen-Raster (weiß/schwarz, farbiger Punkt/Rand),
  eigene Verfügbarkeit in Personenfarbe, offene Schichten grün
  antippbar, nachträglich Übernommene in Personenfarbe mit
  Kennzeichnung. Namens-Warnung nur bei wirklich neuen Namen und
  höchstens einmal pro Name; bekannte Namen kommen aus Register +
  allen Einträgen. Ähnliche Namen (Yusuf -> Yousif Kaskous) werden
  eindeutig automatisch zugeordnet, bei Unsicherheit Vorschlag
  „Meinst du …?“ in der Vorschau. Autovervollständigung auch im
  Planen-Namensfeld. Hilfe/Demo/„Das ist neu“ in 7 Sprachen.
  Keine echten Daten verändert; bereits importierte Einträge
  erscheinen nach dem Update ohne Re-Import im Raster.
  Ergänzungen: Ganze Woche löschen (Vorschau Anzahl/Zeitraum,
  Bestätigung, Rückgängig), ✕ am eigenen Planen-Eintrag mit
  Bestätigung + Rückgängig, Änderungs-Verlauf für alle mit
  Gruppen-Code (erstellt/geändert/gelöscht, Import, Übernahme,
  Woche gelöscht, Farbe; Name selbst eingetragen, keine
  bewiesene Identität) über bestehende entries-Struktur
  (kind=audit), kein neues SQL.

## 2.3.0 — 2027-01-02 (Prüf-Link ?v=45)
- Chef-Plan jetzt oben in Planen
- Großer Knopf, Text oder Foto
- Offene Schichten direkt darunter
- Übernehmen wie bisher
- Minor, weil neuer Einstieg/Kombination: Bobby fand die
  Einfüge-Stelle für Amars Chef-Plan im Stunden-Bereich nicht.
  Jetzt steht ganz oben in „Planen“ ein großer Block
  „📋 Chef-Plan einfügen (offene Schichten)“ mit Textfeld für
  Amars WhatsApp-Text und Foto-Auswahl, Vorschau (Screenshot
  daneben, korrigierbar), Bestätigung und Übernehmen –
  derselbe geprüfte Ablauf wie bisher, OFFEN nie Person,
  Re-Import idempotent, Abweichungen alt→neu, fehlende nie
  automatisch gelöscht. Nach dem Import stehen die offenen
  Schichten direkt darunter in Planen zum Übernehmen (Name,
  Farbregeln, Boris Magenta, Schwarz LBH, Kollision warnt,
  Rückgängig). Der alte Import im Stunden-Bereich bleibt
  funktionsfähig. Hilfe/Demo und „Das ist neu“ zeigen den
  neuen Weg, alle neuen Texte in 7 Sprachen. Test mit Bobbys
  exaktem Text über den Planen-Weg: 23 Einträge, 4 offene
  Schichten. Keine echten Daten verändert.

## 2.2.1 — 2027-01-02 (Prüf-Link ?v=44)
- WhatsApp-Textplan geht wie Foto
- Kopfzeile 04.01- 10.01 kein Fehler
- *OFFEN* mit Sternchen erkannt
- Zeiten wie 6-14:30 und 21-6
- Patch, weil nur Parser-Fix: Amars schriftlicher WhatsApp-Plan
  wird exakt erkannt (23 Einträge, 4 offene Schichten). Die
  Wochen-Kopfzeile „04.01- 10.01“ erzeugt keinen Fehler mehr;
  Datumszeilen mit Wochentag, „*OFFEN*“, Zeiten ohne Minuten und
  mit Leerzeichen sowie Nachtschichten gehen. Hilfe, „Das ist
  neu“ und Verlauf in 7 Sprachen angepasst. Keine echten Daten
  verändert.

## 2.2.0 — 2027-01-02 (Prüf-Link ?v=43)
- Chef-Plan-Foto: OFFEN erkennen
- Offene Schichten oben sichtbar
- Übernehmen mit Name + Warnung
- Re-Import ohne Dubletten
- Rückgängig nach Übernehmen
- Minor, weil neue Funktion: Chef-Wochenplan als Foto/Screenshot
  oder Text importieren („Chef-Wochenplan (Soll)“), Zeilen mit
  OFFEN/unbesetzt werden strukturiert als offene Schichten
  erkannt (Datum, Wochentag, Zeiten, Schichtart), Vorschau mit
  Screenshot daneben, korrigierbar, erst nach Bestätigung
  gespeichert. OFFEN wird nie als Person angelegt (kein Register,
  keine Summen). Offene Schichten stehen oben in Stunden und
  Planen; Übernehmen mit Name/Farbe (Farbregeln wie bisher,
  Boris Magenta, Schwarz LBH) speichert den Ist-Eintrag, die
  offene Schicht verschwindet, Kollision mit eigenen Schichten
  warnt vorher, Rückgängig stellt sie wieder her. Re-Import:
  identische offene Schichten still übersprungen, Abweichungen
  alt→neu, fehlende nur gemeldet, nie automatisch gelöscht.
  Team-Sync über bestehende entries-Struktur (kind=plan),
  kein neues SQL nötig. Neue Texte in allen 7 Sprachen,
  Hilfe/Demo und „Das ist neu“ angepasst. Keine echten Daten
  verändert.

## 2.1.0 — 2027-01-01 (Prüf-Link ?v=42)
- Namen nur noch über ⋯-Menü löschen
- Löschen mit Bestätigung + Rückgängig
- Farbe nur wechseln, wenn sie frei ist
- Neue Farbe gilt in Stunden + Planen
- Boris Magenta bleibt geschützt
- Minor, weil Bedienung und Farbregeln neu sind: Kein direkt
  sichtbarer „Namen löschen“- oder „Farbe“-Knopf mehr im
  Personen-Register und keine Lösch-Knöpfe in der Master-
  Tabelle. Erst ⋯ neben dem Namen öffnet „Farbe ändern“ und
  „Namen löschen“. Löschen zeigt Name und Folgen, fragt
  deutlich nach und bietet Rückgängig; Einträge bleiben
  erhalten. Farbwechsel nur auf eine freie Farbe: vergebene
  Farben sind durchgestrichen/deaktiviert und werden mit
  Besitzer-Meldung abgelehnt statt überschrieben. Boris
  bleibt Magenta und kann es weder verlieren noch an andere
  abgeben, Schwarz bleibt LBH. Neue Farbe wirkt sofort in
  Register, Stunden-Übersicht/Timeline, Filter, Master und
  Planen-Feldern und wird über set_color fürs Team
  gespeichert; Planen-Einträge der Person werden mit
  aktualisiert. Kein neuer SQL-Schritt nötig. Neue Texte in
  allen 7 Sprachen, Hilfe/Demo und „Das ist neu“ angepasst.
  Keine echten Daten verändert.

## 2.0.0 — 2027-01-01 (Prüf-Link ?v=41)
- Planen + Stunden in einer App
- Wochenplan Mo–So Früh/Spät/Nacht
- Gleicher Code, Namen und Farben
- Erste Farbe bleibt, Boris Magenta
- Alter Wochenplan-Link leitet weiter
- Integration des Wochenplans (bis 0.2.1) als Bereich
  „Planen“ neben „Stunden“, zwei große Bereichs-Knöpfe
  oben, ein Link, ein Gruppen-Code. Bestehende Stunden-
  und Wochenplan-Einträge bleiben erhalten (gleiche
  Supabase-Tabellen/Funktionen, lokale wp_*-Schlüssel).
  Planen: Mo–So, Früh/Spät/Nacht, Start nächste Woche,
  Feld wächst bis 5+ Personen, „Zeiten verändern?“,
  optional „nur bis“/„erst ab“, Warnungen vor fremden
  Einträgen/Vergangenheit/Überschneidung, ausstehende
  Löschungen/Änderungen überleben Verbindungsabbrüche.
  Wer eine Farbe zuerst wählt, behält sie (klare Meldung
  statt Überschreiben); Boris ist Magenta in beiden
  Bereichen, andere Farben unverändert. Alle Planen-
  Texte in 7 Sprachen, Demo/Hilfe/„Das ist neu“
  angepasst. Alter Link …/wochenplan/ leitet auf die
  gemeinsame App (Bereich Planen) weiter.

## 1.14.2 — 2027-01-01 (Prüf-Link ?v=40)
- Register-Zahlen nur noch Fokus-Monat
- Schichtzahl steht mit Monat dabei
- Monatswechsel zählt neu, nichts mitgenommen
- Farben bleiben unverändert
- Bugfix nach Bobbys Screenshots: Das Personen-Register
  zählte Fokus- plus Vormonat, darum standen im Januar
  dieselben Zahlen wie im Dezember (Boris 18, Jamil 15,
  Malek 2). Jetzt zählt jede Schichtzahl nur den
  Fokus-Monat und steht mit Monat dabei (z. B. „18
  Schichten im Dezember 2026“, im Januar neu gezählt).
  Namen aus dem gezeigten Zeitraum bleiben im Register,
  Farben werden nicht geändert oder zurückgesetzt.
  Master-Summen zählen ebenfalls nur den Fokus-Monat;
  Abdeckung und Kollisionen nennen ihren Zeitraum
  (Fokus plus Vormonat bis 20.) ausdrücklich.
  Nachtschichten über Monatsgrenzen zählen einmal am
  Starttag. Neue Texte in allen 7 Sprachen, Hilfe/Demo
  und „Das ist neu“ angepasst. Keine echten Daten
  verändert.

## 1.14.1 — 2027-01-01 (Prüf-Link ?v=39)
- Kein Folgemonat mehr in der Übersicht
- Nur aktueller und vorheriger Monat
- Vorheriger bis 20. einsichtbar, mit Datum
- App startet immer ganz oben
- Bobbys Korrektur zur 1.14.0: Februar steht nicht mehr in
  der Übersicht, weil nicht vorgeplant wird. Immer nur
  Fokus-Monat (zuerst und groß) plus vorheriger Monat
  darunter, dieser nur bis zum 20. des Fokus-Monats und
  mit Beschriftung „bis zum 20. des nächsten Monats
  einsichtbar“ samt konkretem Datum (z. B. Dezember 2026
  bis 20.01.2027). Ab dem 21. nur noch der Fokus-Monat in
  der Standard-Übersicht, vorheriger über ◀ erreichbar,
  nichts wird gelöscht, kein leerer November. Zusätzlich
  Scroll-Start repariert: Die App startet beim Öffnen/
  Aktualisieren immer ganz oben statt in der Seitenmitte
  (Browser-Scroll-Restauration). Patch, weil es eine
  Korrektur der gerade eingeführten Darstellung ist.
  Neue Texte in allen 7 Sprachen, Hilfe/Demo und
  „Das ist neu“ angepasst. Keine echten Daten verändert.

## 1.14.0 — 2027-01-01 (Prüf-Link ?v=38)
- Aktueller Monat steht im Fokus
- Vorheriger Monat nur bis zum 20.
- Nächster Monat darunter, ruhiger
- Kein leerer November mehr
- Bobbys Korrektur zur 1.13.0: Die drei Monate liefen zu
  gleichrangig durch. Jetzt steht der aktuelle bzw. mit
  ◀ ▶ gewählte Fokus-Monat zuerst und groß in der
  Übersicht, der vorherige Monat bleibt nur bis zum 20.
  des Fokus-Monats darunter stehen (Dezember 2026 bis
  20.01.2027) und ist danach ausgeblendet, aber über ◀
  erreichbar – Daten werden nie gelöscht. Vor Dezember
  2026 wird nichts gezeigt, weil die App im Dezember
  angefangen hat (kein leerer November). Der nächste
  Monat bleibt bis zu seinem Ende sichtbar, optisch
  nachgeordnet. Summen/Abdeckung/Kollisionen/Register
  passen zum gezeigten Zeitraum, Nachtschichten über
  Monatsgrenzen zählen einmal am Starttag, persönliche
  Summen/Export bleiben Master-only, Export/Analyse
  bleiben beim Fokus-Monat. Neue Texte in allen
  7 Sprachen, Hilfe/Demo und „Das ist neu“ aktualisiert.
  Keine echten Daten verändert.

## 1.13.0 — 2027-01-01 (Prüf-Link ?v=36)
- Übersicht: letzter bis Ende nächster Monat
- Monats-Überschriften in der Liste
- Start-Fehler beim Update behoben
- App lädt fehlende Dateien neu
- Bobbys Vorgabe: In der Übersicht bleibt der letzte Monat
  bis zum Ende des nächsten Monats stehen (z. B. Dezember 2026
  bis Ende Februar 2027), mit Monats-Überschriften; ◀ ▶
  wechselt den mittleren Monat. Geladen wird der ganze
  Zeitraum, Summen/Abdeckung passen zum gezeigten Zeitraum,
  Nachtschichten über Monatsgrenzen zählen einmal am Starttag.
  Export/Analyse bleiben beim mittleren Monat.
- Bugfix: Beim Update konnte ein Cache-Mix (neue index.html,
  fehlende logic.js) mit „undefined is not an object
  (L.monthRange)“ abstürzen. Service Worker cached keine
  Fehlerantworten mehr, Fallback vergleicht ohne ?v=, und die
  App lädt bei fehlenden Dateien einmal automatisch neu statt
  kryptisch abzustürzen. Neue Texte in allen 7 Sprachen,
  Hilfe/Demo und „Das ist neu“ aktualisiert. Keine echten
  Daten verändert.

## 1.12.0 — 2026-12-31 (Prüf-Link ?v=35)
- Teamplan-Zeilen mit Namen gehen jetzt
- OFFEN ist keine Person mehr
- 31.02. und gleiche Zeiten abgelehnt
- Jahreswechsel landet im richtigen Jahr
- Boris/boris = eine Summe
- Frischblick-Audit auf Bobbys Wunsch: Import liest jetzt
  Teamplan-Zeilen wie „7-13:30 Boris“ und „Boris 05.12
  08:00-12:00“ (vorher ohne Namensfeld gar nicht, mit
  Namensfeld falsch zugeordnet). „OFFEN“ wird als offene
  Schicht gemeldet statt als Person eingetragen. Unmögliche
  Daten (31.02., 29.02. ohne Schaltjahr) und gleiche
  Start-/Endzeit (wäre still eine 24-Stunden-Schicht) werden
  im Import sichtbar abgelehnt und manuell blockiert.
  24:00 geht als Schichtende. Zettel über den Jahreswechsel
  (30.12. → 03.01.) landen im Folgejahr statt im selben.
  Summen führen „Boris“/„boris“ als eine Person zusammen.
  Neue Texte in allen 7 Sprachen, Hilfe/Demo und
  „Das ist neu“ aktualisiert. Keine echten Daten verändert.

## 1.11.0 — 2026-12-31 (Prüf-Link ?v=34)
- Militärzeiten ohne Doppelpunkt gehen jetzt
- z. B. 05.12 0800-1330 = 08:00–13:30
- Name fehlt? App fragt gezielt nach
- Übernommener Name steht in der Vorschau
- Hintergrund: Bobbys Screenshot mit 17 Zeilen wie
  „05.12 0800-1330“ wurde von der OCR korrekt gelesen, aber
  ohne Namen im Text und ohne gefülltes Namensfeld verwarf der
  Parser alle Zeilen als „nicht erkannt“. Jetzt liest der Import
  (Text + Screenshot-OCR) Militärzeiten inkl. Nachtschichten
  (2200-1000, 1430-0600), übernimmt den Namen aus dem
  Namensfeld / zuletzt benutzten Namen und zeigt ihn in der
  Vorschau; fehlt auch der, fragt die App gezielt nach dem
  Namen und führt ins Namensfeld. Ungültige Zeiten (2460,
  2360, 9999, fünfstellig) werden weiterhin strikt abgelehnt
  und sichtbar gemeldet. Neue Texte in allen 7 Sprachen,
  Hilfe/Demo und „Das ist neu“ aktualisiert.

## 1.10.2 — 2026-12-27 (Prüf-Link ?v=33)
- Version & Verlauf kompakt: nur Wichtigstes
- Kurze Stichpunkte statt langer Texte
- Neueste Version offen, ältere eingeklappt
- Ältere Version antippen zum Aufklappen
- „Alle anzeigen“ / „Alle einklappen“
- Alle Changelog-Texte in 7 Sprachen kurz gefasst; ausführliche
  Historie bleibt in dieser Datei. Keine Datenlogik geändert.

## 1.10.1 — 2026-12-27 (Prüf-Link ?v=32)
Schwebender Nach-oben-Knopf unten rechts (Bobbys Wunsch): erscheint
erst nach etwa 600 px Scrollen, ein Tipp bringt sanft an den
Seitenanfang (bei reduzierter Bewegung ohne Animation). Die Seite
hat unten Extra-Platz, damit der Knopf am Seitenende nichts
Auswählbares verdeckt; Dialoge und Bildansicht liegen darüber.
Alle Texte in 7 Sprachen, einmaliger „Das ist neu“-Hinweis.
Keine Datenlogik geändert.

## 1.10.0 — 2026-12-20 (Prüf-Link ?v=31)
Datenschutz: „Stunden pro Tag“ und Stundensummen je Person sind aus
der normalen Ansicht entfernt (Tageskopf nur noch Schichtanzahl,
keine Netto-Angaben, Detailansicht ohne Brutto/Pause/Netto,
Importvorschau ohne Stundenwerte). Für alle sichtbar bleiben die
Schichtzeiten zur Abstimmung. Stattdessen neue Abdeckungs-Statistik
ohne persönliche Stunden: Team/LBH/übrige Zeit als exakte Anteile
der 24-Stunden-Tage mit Team-Einsatz, eingesetzte Personen, offene
Kollisionen und längste Abdeckung am Stück. Stunden-Auswertung mit
Brutto/Pause/Netto, Netto-Balken, Tages-Summen und Export
(CSV/WhatsApp-Text/Drucken) nur noch im Master-Bereich und nur mit
Master-Code; ohne Code werden die Summen nicht ins DOM geschrieben
und der Export ist blockiert. Alle Texte in 7 Sprachen, einmaliger
„Das ist neu“-Hinweis.

## 1.9.0 — 2026-12-20 (Prüf-Link ?v=30)
Namensauswahl: Antippen des Namensfelds zeigt alle Register- und
Eintrags-Namen alphabetisch mit Farbpunkt, Schichtanzahl bzw.
„keine Einträge“ und Trefferzahl. Tippen filtert sofort nach
Anfangsbuchstaben (A zeigt nur A-Namen), Teiltreffer kommen ab
zwei Zeichen getrennt danach; Groß-/Kleinschreibung und Umlaute
sind tolerant (ä/a, ö/o, ü/u, ß/ss). Neuer Name bleibt über
„als neuen Namen verwenden“ möglich und landet beim Speichern im
Register; die App ersetzt nie automatisch einen ähnlichen Namen.
Dieselbe Auswahl gibt es im Import-Namensfeld, mit großen
Tippzielen und Tastatursteuerung (Pfeile, Enter, Escape).
Alle Texte in 7 Sprachen, einmaliger „Das ist neu“-Hinweis.

## 1.8.0 — 2026-12-20 (Prüf-Link ?v=29)
Personen-Register: Wer sich persönlich einträgt oder per Ist-Import
übernommen wird, bleibt mit Name und Farbe gespeichert, auch wenn
später alle Einträge gelöscht werden. Serverseitig ist die vorhandene
Tabelle person_colors das Register (automatisch per set_color),
lokal gibt es ein Register als Rückfall. Personenliste/Legende,
Namensvorschläge und Personenfilter zeigen Register-Namen auch ohne
Einträge im Monat, markiert mit „keine Einträge“ bzw. Schichtanzahl;
Statistik/Charts bleiben korrekt (0-Personen ohne Balken, Summen
unverändert). Nur der Button „Namen löschen“ entfernt einen Namen
aktiv aus dem Register, mit Bestätigung und Warnung, falls noch
Einträge vorhanden sind; Einträge werden dabei nicht automatisch
gelöscht. Chef-Plan-Namen werden nicht automatisch registriert.
Nach dem Löschen in der Schnell-Korrektur zeigt die App, dass der
Name im Register bleibt, mit Button zur Personenliste. Für das
serverseitige Namen-Löschen einmalig persons.sql in Supabase
ausführen (delete_person); fehlt die RPC, wird der Name lokal
ausgeblendet und ehrlich auf den SQL-Schritt hingewiesen.
Alle Texte in 7 Sprachen, einmaliger „Das ist neu“-Hinweis.

## 1.7.0 — 2026-12-20 (Prüf-Link ?v=28)
LBH · Lebenshilfe: Lücken zwischen Team-Schichten stehen als
schwarze Zeile mit Uhrzeiten und exakt proportionalem 24h-Balken
in der Tagesansicht, z. B. nach Nachtschicht 22:00–06:00 und
Frühschicht 06:00–13:30 als „LBH 13:30–22:00“ (8,5 Std. =
35,4167 % der Leiste) bis zur nächsten Nachtschicht. LBH ist die
Abkürzung für Lebenshilfe; der Auftraggeber füllt diese Lücken
mit Mitarbeitern der Lebenshilfe. Bewusst konservativ: Nur
Lücken zwischen erster und letzter Team-Schicht des Tages werden
als LBH markiert, vor der ersten und nach der letzten Schicht
steht kein LBH, Tage ganz ohne Team-Schicht bleiben „frei“.
Nachtschicht-Fortsetzungen aus dem Vortag zählen als Abdeckung,
Chef-Plan-Einträge nicht. Schwarz (und Fast-Schwarz) ist fest
für LBH reserviert: nicht in der Personen-Farbpalette, freie
Farbwahl lehnt Schwarz ab, früher schwarz gewählte Personen
bekommen ihre Palettenfarbe angezeigt. Legende und Hilfe erklären
LBH, Antippen einer LBH-Zeile öffnet die Erklärung. Master-
Analyse benennt offene Zeiten als LBH (ohne Doppelzählung),
CSV-/Text-Export weist LBH-Lücken getrennt und ohne
Stundenwerte aus; LBH zählt nie zu Personen-Summen oder
Netto-Gesamt. Alle Texte in 7 Sprachen, einmaliger
„Das ist neu“-Hinweis mit LBH-Beispiel.

## 1.6.1 — 2026-12-20 (Prüf-Link ?v=27)
Exakte 24-Stunden-Zeitleiste: Balken prozentual korrekt nach
left = Startminute/1440 und width = Segmentdauer/1440, ohne
Mindestbreite, ohne Pfeil-Badges auf dem Balken und ohne Ränder, die
das Segment verlängern. 12 Stunden füllen genau 50 % der Leiste.
Nachtschichten werden anteilig an beiden Tagen gezeigt, z. B.
21:00–09:00 als 12,5 % am Starttag (21–24 Uhr) und 37,5 % am
Folgetag (00–09 Uhr). Skala 00/06/12/18/24 sitzt im selben Raster
wie die Tageskarten (Datumsleiste + Schichtzeilen-Einzug) und liegt
dadurch exakt über den Leisten; Rasterlinien alle 2 Stunden,
stärkere Linien bei 06/12/18. Auch die Kollisions-Leiste zeigt
jetzt echte 24-Stunden-Kalendertage (bei Überschneidung über
Mitternacht beide Tage) statt eines gezoomten Fensters mit
Mindestbreite. Dazu Statistiken und Charts exakt geprüft:
Personen-/Tages-Summen aus exakten Minuten (Brutto − Pause = Netto,
Pausenabzug §4 ArbZG), neuer Netto-Balken je Person exakt
proportional zum größten Wert mit Prozentanteil an der
Netto-Gesamtsumme und gemeinsamer Skala, Nachtschichten zählen
genau einmal am Starttag (Tagesanzeige sagt jetzt „startende
Schichten · netto (Starttag)“, reine Fortsetzung wird als solche
beschriftet), offene Planzeit in der Master-Analyse als
Vereinigung ohne Doppelzählung bei überlappenden Plan-Schichten,
CSV-Stunden mit 4 Dezimalstellen statt gerundeter Zwischenwerte.
Einmaliger „Das ist neu“-Hinweis in allen 7 Sprachen.

## 1.6.0 — 2026-12-20 (Prüf-Link ?v=26)
Korrektur-Erkennung beim Import: Wird ein korrigierter Stundenzettel
erneut hochgeladen (Text oder Screenshot), gleicht die App jeden
Eintrag mit den vorhandenen ab und gruppiert die Vorschau klar:
✅ unverändert (wird übersprungen), ✏️ korrigiert mit großem
Alt → Neu (z. B. Alt: 22:00–06:00 → Neu: 23:00–07:00, standardmäßig
angekreuzt), ➕ neu und 🗑️ Einträge, die im neuen Zettel fehlen
(standardmäßig NICHT angekreuzt, Löschen nur nach ausdrücklicher
Auswahl). Oben Zusammenfassung in Alltagssprache („X unverändert,
Y korrigiert, Z neu, W fehlen im neuen Zettel“) plus große Knöpfe
„Alle Korrekturen übernehmen“, „Nur neue übernehmen“ und
„Abbrechen“. Vor dem Übernehmen Bestätigung mit Anzahl der
Änderungen/Löschungen und Liste der Korrekturen/Löschungen; danach
15 Sekunden Rückgängig, das den alten Stand wiederherstellt
(geänderte und gelöschte Einträge zurück, neue entfernt).
Fehlend-Erkennung konservativ: nur gleiche Person und Art, nur
innerhalb des vom Import abgedeckten Zeitraums und nur ab 3
Einträgen der Person im Zettel. Namensabgleich tolerant bei
Groß-/Kleinschreibung und Leerzeichen; unbekannte Schreibweisen
werden nicht geraten, sondern als neu mit Prüfhinweis gezeigt.
Kollisionen nach dem Übernehmen werden weiterhin rot und genau
erklärt und aktualisieren sich mit der Auswahl. Ist-Import fasst
Chef-Plan-Einträge nie an und umgekehrt. Einmaliger „Das ist
neu“-Hinweis mit Alt→Neu-Beispiel, Hilfe angepasst.
Dazu Sprachwechsel oben rechts („🌐 DE“): Deutsch (Standard),
Türkçe, العربية, 中文, Русский, English und Français mit
Eigennamen in der Auswahl. Gesamte sichtbare UI übersetzt
(Import, Eintragen, Tagesansicht, Kollisionen, Schnell-Korrektur,
Import-Korrektur-Vorschau, Zusammenfassung, Export,
Master-Analyse, Hilfe, „Das ist neu“, Versionsverlauf,
Bestätigungen und Fehler); Personennamen, Notizen/Bereiche und
importierte Inhalte bleiben unverändert. Auswahl wird auf dem
Gerät gemerkt, Datums-/Zahlenformate folgen der Sprache,
Arabisch wird als RTL dargestellt.
Dazu Bild-Abgleich beim Screenshot-Import: Das Originalbild
bleibt oben als festes, sticky Bildfenster über der Liste
sichtbar, Umschalter „Bild + Liste“ / „Nur Liste“ /
„Bild groß“ (Vollbild mit Tippen-Zoom, Pinch und Schieben,
Schließen ohne Zustandsverlust). Jeder erkannte Eintrag hat ein
„Geprüft“-Häkchen mit Fortschritt („3 von 8 geprüft“); bei
ungeprüften Einträgen fragt die App freundlich nach, blockiert
aber nicht. Erkannte Zeilen werden nur markiert, wenn die OCR
echte Positionen liefert. Das Bild bleibt nur lokal zum
Abgleichen auf dem Handy, wird nicht in die Datenbank
hochgeladen und nach Übernehmen/Abbrechen verworfen.

## 1.5.0 — 2026-12-20 (Prüf-Link ?v=25)
Schnell-Korrektur pro Person: In der Kollisionsliste und in der
Zusammenfassung öffnet „Einträge von [Name] korrigieren“ alle
Ist-Einträge der Person im gewählten Monat. Mehrfachauswahl mit
„Nur kollidierende auswählen“, „Alle auswählen“ und „Auswahl
aufheben“, einzelnes Ändern über den bestehenden Bearbeiten-Dialog,
„Ausgewählte löschen“ und „Alle Einträge von [Name] in diesem Monat
löschen“. Vor jedem Löschen Vorschau mit Anzahl und Zeiträumen plus
deutliche Bestätigung; danach 15 Sekunden Rückgängig-Button, der die
gelöschten Einträge wiederherstellt. Chef-Plan-Einträge werden dabei
niemals angezeigt oder gelöscht. Dazu schmale Datumsleiste links je
Tag (Tag groß, Monat/Wochentag klein, lesbar statt senkrecht
verdreht) und Farb-Fortsetzung der Nachtschicht über Mitternacht mit
↦ am Abend und ↪ am Folgetag in derselben Personenfarbe.
Einmaliger „Das ist neu“-Hinweis, Hilfe angepasst.

## 1.4.1 — 2026-12-20 (Prüf-Link ?v=24)
Lesbarkeits-Korrektur nach Bobbys Handy-Screenshot: Die Tagesansicht
ist jetzt eine ruhige Liste fast volle Bildschirmbreite. Je Schicht
eine eigene Zeile mit Farbpunkt/Farbstreifen, vollem Namen und
normalen Uhrzeiten als Text (z. B. 22:00–06:00 +1 Tag), darunter nur
ein dünner farbiger Zeitbalken ohne Emoji und ohne Text im Balken.
Nichts wird mit … abgeschnitten, überlappende Schichten stehen als
eigene Zeilen und verdecken sich nicht. Nachtschicht-Fortsetzung
morgens klar als „↪ bis 06:00“ beschriftet, nie mit der Startzeit
des Vorabends. Freie Tage eine schlanke Zeile. Kollision bleibt rot
gestreift + ⚠️ + genaue Erklärung per Tipp. Einmaliger
„Das ist neu“-Hinweis zur lesbaren Tagesansicht.

## 1.4.0 — 2026-12-20 (Prüf-Link ?v=23)
Kompakte Tages-Timeline als Hauptübersicht: Jeder Tag des Monats ist
eine schlanke Zeile mit Datum, darunter eine 00–24-Uhr-Achse mit
farbigen Schichtbalken je Person. Früh/Spät/Nacht sind mit
🌅/🌇/🌙 erkennbar, Nachtschichten laufen mit ↪/↦ sichtbar über
Mitternacht in den Folgetag. Überlappende Schichten bekommen eigene
Zeilen; das doppelt belegte Stück bleibt rot gestreift, der Tag trägt
eine ⚠️-Markierung. Antippen eines Balkens zeigt Details
(Brutto/Pause/Netto, Bereich/Notiz, Ändern/Löschen), Antippen einer
Kollision weiterhin die exakte Erklärung aus 1.3.0. Konfliktliste oben
kompakter. Einmaliger „Das ist neu“-Hinweis zur Tagesansicht.
Import-Block, Re-Upload-Regel, Chef-Plan nur in der Master-Analyse
und Pausenabzug unverändert.

## 1.3.0 — 2026-12-20 (Prüf-Link ?v=22)
Kollisionen werden als genaue Überschneidungspaare gezeigt: Datum,
beide Personen und Schichtzeiten, Bereich/Notiz, exaktes
Überschneidungsfenster und Dauer, gleiche Person/Doppeleintrag oder
zwei Personen, dazu ein Zeitstrahl mit rot markiertem Überlappungs-
segment. Konsistent in der Konfliktliste oben, an den Einträgen, in
der Warnung vor dem Speichern, in der Importvorschau und in der
Master-Analyse (Ist und Chef-Plan getrennt). Antippen springt zu den
betroffenen Einträgen und hebt sie hervor. Tagesgruppen und
Schichtkarten klarer: große Zeiten, Personenfarbe, Bereich als Chip,
Brutto/Pause/Netto als Kennzahlen. Versionsnummer + Verlauf in der
App, einmaliger „Das ist neu“-Hinweis mit kurzer Kollisionserklärung.
Ablösung Ende = Beginn bleibt keine Kollision, Nachtschichten laufen
korrekt über Mitternacht. Import-Block bleibt oben.

## Rückwirkend eingeordnet (aus der Bauhistorie)
- **1.0.0 — 2026-12-16:** Erste Live-Version auf GitHub Pages mit
  Supabase-Datenbank und Gruppen-Code: Schichten eintragen/importieren,
  Kollisionen, Pausenabzug nach Arbeitszeitgesetz, Auswertung.
- **1.1.0 — 2026-12-16/17:** Manuell wählbare Personenfarben, Import aus
  Text und Screenshots, Chef-Wochenplan nur in Bobbys Master-Analyse.
- **1.2.0 — 2026-12-19:** Re-Upload-Regel (überschreiben, Identisches
  still überspringen, nur Abweichung nachfragen), aufklappbare
  Einzel-Schicht-Rubrik, Metall-Look mit SecuriTeam-Logo und Firmenzeile.
  Prüf-Link-Stand damals: `?v=21`.
