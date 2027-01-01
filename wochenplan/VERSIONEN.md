# Wochenplan – Versionen

> Aufgegangen in Stundenliste 2.0.0 (2027-01-01): Der Wochenplan ist jetzt der Bereich „Planen“ in der gemeinsamen App. Der alte Link …/wochenplan/ leitet dorthin weiter. Einträge bleiben erhalten.

## 0.2.1 – 2027-01-01
- Frischblick-Fixes: Ausstehende Löschungen tauchen nach Verbindungsproblemen nicht wieder auf, eigene Zeitänderungen werden vom Abgleich nicht zurückgesetzt, ausstehende Änderungen werden beim Verbinden nachgesendet.
- Warnung vor Ändern/Austragen von Einträgen, die nicht auf diesem Gerät erstellt wurden; „Meine Einträge entfernen“ löscht nur eigene Geräte-Einträge.
- Warnung bei Eintrag in der Vergangenheit und bei eigener Überschneidung (auch Nacht vom Vortag).
- Kaputter Gerätespeicher: Rettungs-Kopie plus Warnung statt stillem Demo-Ersatz; unmögliche Daten/kaputte Farben werden verworfen.

## 0.2.0 – 2027-01-01
- Früh-, Spät- und Nachtfelder wachsen mit der Personenzahl: Auch 5 Personen in einer Schicht stehen komplett mit Name und Zeiten lesbar untereinander, ohne Überlappung oder versteckte Einträge (Handy und großer Bildschirm).
- Alle können sich gleichzeitig in dieselbe Schicht eintragen; der Team-Abgleich löscht eigene, noch nicht bestätigte Einträge nicht mehr.
- Optionale abweichende Zeit: „Ich kann nur bis …“ (auch späterer Start möglich), lesbar am Namen; ohne Änderung bleibt die volle Standardzeit.
- Ende vor Start wird bei Früh/Spät sichtbar abgelehnt, nur Nacht darf über Mitternacht gehen.
- Demo zeigt 5 Personen im Frühdienst, einmaliges „Das ist neu“.

## 0.1.0 – 2027-01-01
- Wochenübersicht Montag bis Sonntag mit Früh / Spät / Nacht, startet bei der nächsten Woche, ◀ ▶ wechselt die Woche.
- Tippen trägt einen mit vollem Namen und Personenfarbe ein; eigenes Feld erneut antippen öffnet Zeiten ändern / austragen, alles mit Rückgängig.
- Besetztes Feld: Frage „Zeiten verändern?“ – Ja öffnet Schieber + Direkteingabe, Nein trägt Standardzeiten ein (Früh 06:00–14:00, Spät 14:00–22:00, Nacht 22:00–06:00).
- 4–5 Personen pro Tag stapeln sich ohne Kollision; ungültige Zeiten (Start = Ende) werden sichtbar abgelehnt.
- Demo (Beispielwoche + interaktive Demo) klar von echten Einträgen getrennt, einmaliges „Das ist neu“.
- Team-Sync über Supabase vorbereitet (wochenplan.sql, gleicher Gruppen-Code wie Stundenliste); ohne SQL-Schritt läuft die App lokal auf dem Gerät.
- Nur Deutsch.
