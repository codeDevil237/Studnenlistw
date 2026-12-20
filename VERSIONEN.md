# Stunden-App — Versionsverlauf

Schema (Semantic Versioning, von Bobby am 2026-12-19 für alle Projekte
gewünscht): große Zahl = Umbruch, mittlere = neue Funktion,
kleine = Fix/Verbesserung. Der `?v=`-Parameter im Prüf-Link ist nur
gegen den Zwischenspeicher und getrennt von der App-Version.
Versionsnummer + Verlauf stehen seit 1.3.0 auch in der App.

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
