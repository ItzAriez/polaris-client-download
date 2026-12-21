# Polaris Client – Download

Öffentliche Download-Website für den Polaris Client. Zusätzlich liegen in `updates/` die signierten
Client-Updates: Alle Polaris Clients lesen sie direkt aus diesem Repository (GitHub), und der Owner Client
lädt neue Updates automatisch hier hoch. Sie enthält keine
Zugangsschlüssel, keine Spielerdaten und keine privaten Funktionen.

## Dateien

- `index.html` – Seitenstruktur
- `styles.css` – Darstellung im Stil des Client-Menüs
- `app.js` – Downloads, Theme und Update-Status (liest `updates/v1/bundle`)
- `config.js` – optionale Adresse eines Live-Dienstes (leer = nicht verwendet)
- `updates/` – signierte Client-Updates, nicht von Hand ändern

Updates werden im Owner Client erstellt und über **GitHub upload** automatisch in `updates/` veröffentlicht.

Polaris Client ist ein unabhängiges Projekt und steht in keiner Verbindung zu Kirka.io.
