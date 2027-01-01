# Wochenplan – Versionen

## 0.1.0 – 2027-01-01
- Wochenübersicht Montag bis Sonntag mit Früh / Spät / Nacht, startet bei der nächsten Woche, ◀ ▶ wechselt die Woche.
- Tippen trägt einen mit vollem Namen und Personenfarbe ein; eigenes Feld erneut antippen öffnet Zeiten ändern / austragen, alles mit Rückgängig.
- Besetztes Feld: Frage „Zeiten verändern?“ – Ja öffnet Schieber + Direkteingabe, Nein trägt Standardzeiten ein (Früh 06:00–14:00, Spät 14:00–22:00, Nacht 22:00–06:00).
- 4–5 Personen pro Tag stapeln sich ohne Kollision; ungültige Zeiten (Start = Ende) werden sichtbar abgelehnt.
- Demo (Beispielwoche + interaktive Demo) klar von echten Einträgen getrennt, einmaliges „Das ist neu“.
- Team-Sync über Supabase vorbereitet (wochenplan.sql, gleicher Gruppen-Code wie Stundenliste); ohne SQL-Schritt läuft die App lokal auf dem Gerät.
- Nur Deutsch.
