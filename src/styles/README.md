# WANDER – Styles

Alle Styles liegen in diesem Ordner, sortiert nach Bereichen der Seite.

```
base/        Grundlagen: Farben & Tokens, Schriften, HTML-Elemente, Bewegung
components/  Allgemeine Bausteine (Buttons, Dialoge, Felder …) und die Fokus-Ansicht
journal/     Reise-Inhalt (Module einer Geschichte) und Editor-Oberfläche
story/       Reiseseite rund um den Inhalt und die Kapitelleiste
pages/       Startseite, Archiv, Editionen, Über WANDER
layout/      Kopfzeile und Fußzeile
studio/      Nur im Studio: Übersicht, Editor, Assistent „Neue Geschichte“, Titelbild-/Editionen-Editor
```

## Die Reihenfolge ist die Kaskade

Geladen wird in genau einer Reihenfolge:

- **`src/main.tsx`** – alles, was auf jeder Seite gebraucht wird (Hauptpaket).
- **`src/Studio.tsx`** – die Dateien in `studio/`, erst wenn das Studio geöffnet wird.

Bei gleicher Spezifität gewinnt die später geladene Regel. Deshalb die Import-Reihenfolge nicht
umsortieren und keine CSS-Datei aus einer Komponente heraus importieren.

## Dateien mit `.late.css`

Manche Bereiche haben einen **zweiten Teil** (z. B. `pages/home.late.css`). Er enthält Regeln, die
bewusst Regeln aus anderen Bereichen überschreiben und deshalb später geladen werden müssen. Welche
Dateien vorher kommen müssen, steht im Kopf jeder `.late.css`.

Vereinzelt steht eine Regel in der Datei eines anderen Bereichs, weil sie genau an dieser Stelle der
Reihenfolge stehen muss. Sie ist mit `/* …: steht wegen der Ladereihenfolge hier */` markiert.

## Neue Regeln

1. In die Hauptdatei des Bereichs schreiben (z. B. `pages/archive.css`).
2. Muss die Regel etwas aus einer später geladenen Datei überschreiben, gehört sie in die
   `.late.css` des Bereichs oder bekommt eine höhere Spezifität.
3. Farben immer über die Tokens aus `base/tokens.css` (`var(--c-…)`), nie als feste Werte.
4. Bewegung immer abschalten bei `prefers-reduced-motion: reduce` und bei `html[data-motion="off"]`.
5. Lightning CSS (Build) verwirft `translate`, wenn in derselben Regel `transform` steht – nie beide in
   einer Regel kombinieren.

## Herkunft

Am 02.12.2026 aus 40 gewachsenen Dateien (`styles.css`, `refinement.css`, `*-polish.css`, `*-fixes.css` …)
in diese Struktur überführt. Die Regeln wurden dabei nur verschoben, nicht verändert. Jede Verschiebung
wurde maschinell geprüft: Für jedes Element ist dieselbe Regel weiterhin die gewinnende. Entfernt wurden
nur Selektoren mit Klassen, die im Code nirgends vorkommen und daher nie greifen konnten.
