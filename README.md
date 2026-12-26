# Kalorientracker

Web-App für verbrannte und gegessene Kalorien, Gewicht und Kommentare pro Tag. Sie läuft nach dem ersten Öffnen offline. Einträge liegen auf dem Gerät und, wenn verbunden, in der eigenen Google-Tabelle. Dieses Repository enthält nur die App.

**Lade hier weder Excel-Dateien noch den Schlüssel oder die Web-App-Adresse hoch:** Das Repository ist öffentlich.

## Einrichten

1. Alle Dateien direkt in die oberste Ebene des Repositorys hochladen.
2. Unter **Settings → Pages** als Quelle **Deploy from a branch**, Branch **main**, Ordner **/ (root)** wählen und speichern.
3. Nach ein paar Minuten `https://DEIN-NAME.github.io/REPO-NAME/` in Chrome öffnen und über das Menü installieren.

## Mit der Google-Tabelle verbinden

1. In der Tabelle **Erweiterungen → Apps Script** öffnen, eine neue Skriptdatei `Sync` anlegen und den Inhalt von `Sync.gs` einfügen. Vorhandene Skripte bleiben stehen.
2. Oben die Funktion `syncEinrichten` auswählen, ausführen und den Zugriff erlauben. Der Schlüssel steht danach im Ausführungsprotokoll.
3. **Bereitstellen → Neue Bereitstellung → Web-App**, ausführen als **Ich**, Zugriff **Jeder**. Die Adresse mit `/exec` am Ende kopieren.
4. In der App unter **Daten** Adresse und Schlüssel eintragen.

Wird `Sync.gs` später geändert: **Bereitstellungen verwalten → Bearbeiten → Neue Version**, dann bleibt die Adresse gleich.

Schlüssel ersetzen: `syncSchluesselLoeschen` und danach `syncEinrichten` ausführen.

## Aktualisieren

Geänderte Dateien hochladen. Die App lädt sie im Hintergrund und zeigt sie beim übernächsten Öffnen. Die Einträge bleiben erhalten, solange die Adresse gleich bleibt.

## Fremde Bestandteile

- [ExcelJS](https://github.com/exceljs/exceljs) 4.4.0, MIT-Lizenz
- [Barlow](https://github.com/jpt/barlow), SIL Open Font License 1.1
