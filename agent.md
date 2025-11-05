# Agent-Dokumentation: Events-Daten Aufteilung

## Übersicht

Die Events-Daten werden in monatliche Dateien aufgeteilt, um die Performance zu optimieren und die Wartung zu vereinfachen. Alle Dateien werden im `data/` Ordner gespeichert.

## Struktur

```
data/
  ├── events_data_permanent.json     # YouTube + Lecture2Go Videos (dauerhaft verfügbar)
  ├── events_data_YYYY_MM.json       # Monatliche Dateien (z.B. events_data_2025_11.json)
  └── ...
```

## Aufteilung der Daten

### Permanente Videos
- **YouTube-Videos**: Alle Videos mit `youtube` in der URL oder `yt/` in der Quelle
- **Lecture2Go-Videos**: Alle Videos mit `lecture2go` in der URL oder Quelle
- Diese werden in `events_data_permanent.json` gespeichert (dauerhaft verfügbar)

### Monatliche Dateien
- Alle anderen Events werden nach Monat aufgeteilt
- Format: `events_data_YYYY_MM.json` (z.B. `events_data_2025_11.json`)
- Nur Live-Events (Ringvorlesungen, etc.) die nicht permanent verfügbar sind

## Script zur Aufteilung
