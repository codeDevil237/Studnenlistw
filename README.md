# Stundenliste

Gemeinsame Stundenliste ohne Login: Jede Person öffnet den Link, gibt einmal den
Gruppen-Code ein und trägt ihre Schicht ein. Kollisionen werden rot markiert,
Nachtschichten korrekt berechnet, Export als CSV / WhatsApp-Text / Druck-PDF.
Import aus kopiertem WhatsApp-Text oder Screenshot (Texterkennung auf dem Gerät),
mit Vorschau, Duplikat- und Kollisionsprüfung vor dem Übernehmen.

Ohne Einrichtung läuft die App im Demo-Modus nur auf dem eigenen Gerät.

## Kostenlos online stellen (ca. 10 Minuten)

### 1. Datenbank bei Supabase (kostenlos)
1. Auf supabase.com mit GitHub anmelden, neues Projekt anlegen (Free Plan, Region Frankfurt).
2. Links **SQL Editor** öffnen, Inhalt von `supabase.sql` einfügen.
3. In der SQL-Datei `DEIN-GRUPPEN-CODE` durch euren eigenen Code ersetzen und **Run** klicken.
4. **Settings → API**: `Project URL` und `anon public` Key kopieren.

### 2. Verbindung eintragen
In `config.js` URL und Key eintragen. Der anon-Key darf öffentlich sein:
Die Tabellen sind gesperrt, Zugriff geht nur über Funktionen mit Gruppen-Code.

### 3. Seite veröffentlichen (GitHub Pages, kostenlos)
1. Dieses Verzeichnis als GitHub-Repository hochladen (öffentlich, sonst braucht Pages ein Abo).
2. Im Repo: **Settings → Pages → Branch: main, Ordner: / (root)** speichern.
3. Nach ein bis zwei Minuten ist die App unter
   `https://<github-name>.github.io/<repo-name>/` erreichbar.
4. Link + Gruppen-Code in der Team-Gruppe teilen. Demo-Einträge danach in der App löschen.

## Sicherheit, ehrlich
- Wer Link **und** Gruppen-Code hat, kann eintragen, ändern und löschen. Das ist so gewollt,
  damit es ohne Konten funktioniert. Code nicht öffentlich posten.
- „Eingetragen am“ und „bearbeitet“ machen Änderungen nachvollziehbar.
- Keine Telefonnummern oder sonstige private Daten in Notizen schreiben.

## Tests
`node tests.js` prüft Kollisionen, Ablösung, Nachtschicht und Monatsgrenzen.
