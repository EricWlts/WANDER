<p align="center">
  <img src=".github/readme/home.jpg" alt="WANDER – Startseite: „Manche Momente bleiben.“ über einer Berglandschaft im Abendlicht" width="100%">
</p>

<h1 align="center">WANDER</h1>

<p align="center">
  <strong>Ein Fotojournal für Reisen, Momente und Sammlungen – erzählt wie in einem Magazin.</strong><br>
  <a href="https://ericwlts.github.io/WANDER/">Live ansehen</a> ·
  <a href="#zwei-editionen">Editionen</a> ·
  <a href="#so-entsteht-eine-geschichte">So entsteht eine Geschichte</a> ·
  <a href="#technik">Technik</a> ·
  <a href="#lokal-starten">Lokal starten</a>
</p>

---

## Die Idee

Wir fotografieren viel. Die schönsten Bilder gehen trotzdem unter: irgendwo zwischen viertausend anderen
auf dem Handy, ohne Zusammenhang und ohne Geschichte.

**WANDER gibt ihnen einen Platz.** Aus einer Handvoll Fotos wird in wenigen Minuten eine ruhige, editoriale
Bildstrecke mit großen Bildern, viel Weißraum und klarer Typografie. Sie liest sich wie eine Reportage, nicht
wie ein Feed.

<p align="center">
  <img src=".github/readme/home-lighttable.jpg" alt="Leuchttisch: vierzehn unsortierte Fotos, bereit für eine Geschichte" width="100%">
</p>

<p align="center"><em>Vierzehn Fotos. Irgendwo zwischen viertausend anderen. Daraus wird eine Geschichte.</em></p>

## Zwei Editionen

Jede Geschichte bekommt ihr Licht. Die Edition bestimmt Farbwelt, Bildrahmen, Typografie und Rhythmus.
Gestalten musst du dafür nichts, und sie lässt sich trotzdem Modul für Modul mischen.

<p align="center">
  <img src=".github/readme/editions.jpg" alt="Die Editionen: Erstes Licht (hell) und Letztes Licht (dunkel) nebeneinander" width="100%">
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/readme/story-light.jpg" alt="Erstes Licht: „Zwischen Schnee und Stille“, gerahmtes Titelbild über dem Berner Oberland">
      <p><strong>Erstes Licht</strong><br>Hell, gerahmt, still. Papierrand um die Bilder, Bildunterschriften in Serife, viel Luft.</p>
    </td>
    <td width="50%" valign="top">
      <img src=".github/readme/story-dark.jpg" alt="Letztes Licht: „Elf Sommertage auf Teneriffa.“, randloses dunkles Titelbild">
      <p><strong>Letztes Licht</strong><br>Dunkel, randlos, filmisch. Die Bilder laufen bis an den Rand, die Seite wird zur Leinwand.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/readme/story-light-inside.jpg" alt="Innenseite in Erstes Licht: Tagesüberschrift, Text und gerahmtes Bild am Genfersee">
    </td>
    <td width="50%" valign="top">
      <img src=".github/readme/story-dark-inside.jpg" alt="Innenseite in Letztes Licht: Bildpaar aus dem Flugzeugfenster">
    </td>
  </tr>
</table>

## So entsteht eine Geschichte

1. **Fotos hochladen.** Einfach hineinziehen, gern auch HEIC direkt vom iPhone.
2. **Licht wählen.** Erstes Licht oder Letztes Licht.
3. **Ordnen lassen.** Nach Tagen (aus den Aufnahmedaten) oder als einzelner Moment. Auf Wunsch schreibst du zu
   einzelnen Tagen ein paar Worte. Das lässt sich auch überspringen und später nachholen.
4. **Feinschliff im Studio.** Der Editor zeigt die Seite genau so, wie Besucher sie sehen. Texte bearbeitest du
   direkt im Bild, Module ziehst du an ihren Platz, und die Vorschau wechselt zwischen Desktop und Handy.
5. **Veröffentlichen.** Die Geschichte bekommt einen eigenen Link. Entwürfe bleiben privat, bis du sie freigibst.

**Bausteine:** Kapitel bzw. Tag, Titelbild, Einzelbild, Bildpaar, Fotowand, Bildreihe, laufender Filmstreifen,
Text und Zitat, jeweils mit eigenem Bildausschnitt pro Verwendung. Bewegung wie Einblenden oder Parallax ist
sorgfältig abgestimmt und lässt sich jederzeit ausschalten.

## Der Editor

Die Bühne ist der Editor: Du klickst ein Modul direkt in der Seite an, schreibst Texte an Ort und Stelle,
ziehst Module am Etikett an ihren Platz und fügst über das „+“ zwischen zwei Modulen genau dort Neues ein.
Alles ist sofort gespeichert und lässt sich rückgängig machen. Unter der Bühne liegt der Leuchttisch mit den
Fotos, die noch keinen Platz haben; von dort ziehst du sie auf ein Modul, aufs Titelbild oder zwischen zwei
Module. Am Handy sind Bühne, Module und Einstellungen ein Blatt von unten.

| Taste | Wirkung |
| --- | --- |
| ⌘Z / ⇧⌘Z | Rückgängig / Wiederholen (100 Schritte) |
| ↑ / ↓ | Voriges / nächstes Modul wählen |
| ⌥↑ / ⌥↓ | Modul verschieben |
| ← / → | Vorige / nächste Variante |
| ⌘D | Modul duplizieren |
| ⌫ | Modul löschen (mit „Rückgängig“) |
| Esc | Eine Ebene zurück (Foto › Modul › Geschichte) |
| ⌘\ | Seitenspalten ein- und ausblenden |
| F | Vorschau |
| ⌘S | Speichern |

**Aufbau:** `ModularEditor.tsx` hält den Zustand und verteilt ihn auf die Teile in `src/editor/`. Die Komposition
mit Verlauf, automatischem Speichern und Konflikterkennung liegt in `useComposition.ts` und
`compositionHistory.ts`; die Bühne (`EditorStage.tsx`, `Stage.tsx`, `StageOverlay.tsx`) zeigt die echte Seite
in einem iframe mit einer Bedienebene darüber, Liste und rechte Spalte sind `Navigator.tsx` und
`Inspector*.tsx`. Der Durchlauf `npm run e2e:editor` prüft das Ganze gegen eine eigene Testinstanz.

## Das Archiv

Alle Reisen als Magazin: Jede Geschichte ein breites Filmband, die jüngste groß als Titel.

<p align="center">
  <img src=".github/readme/archive.jpg" alt="Archiv: Reisen als breite Filmbänder untereinander" width="100%">
</p>

## Für das Handy gemacht

Mobile First: Jede Seite ist für 390 px gestaltet und wächst von dort. Kapitelleiste, Fokus-Ansicht und
Editor funktionieren auch am Handy.

<p align="center">
  <img src=".github/readme/mobile-home.jpg" alt="Startseite auf dem Handy" width="31%">
  &nbsp;
  <img src=".github/readme/mobile-story.jpg" alt="Reise in Erstes Licht auf dem Handy" width="31%">
  &nbsp;
  <img src=".github/readme/mobile-editions.jpg" alt="Die Editionen auf dem Handy" width="31%">
</p>

## Was WANDER nicht ist

Kein Feed. Keine Likes. Keine Werbung. Kein Algorithmus.
Veröffentlichte Geschichten sind nur über ihren Link erreichbar. Entwürfe bleiben privat, und beim Upload werden private Metadaten wie GPS-Koordinaten entfernt.

<p align="center">
  <img src=".github/readme/about.jpg" alt="Über WANDER: „Manche Momente bleiben. Hier finden sie ihren Platz.“" width="100%">
</p>

---

## Technik

| Bereich | Umsetzung |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite 8, React Router 7 |
| Backend | Python, Flask 3, Flask-SQLAlchemy, SQLite |
| Bilder | Pillow (mit HEIC-Unterstützung), WebP-Varianten 640 / 1280 / 2200 / 3840 px plus Vollauflösung |
| Gestaltung | Eigenes CSS ohne Framework, Instrument Serif und Manrope, Farb-Tokens für beide Editionen |
| Schaufenster | Statischer Export auf GitHub Pages (`npm run pages`) |
| Tests | Frontend-Tests mit `node --test`, Backend-Tests mit pytest, Ende-zu-Ende mit Playwright |

```mermaid
flowchart LR
  subgraph Browser
    P["Öffentliche Seiten<br/>Startseite · Archiv · Editionen · Reisen"]
    S["Studio<br/>Editor · Neue Geschichte · Titelbild"]
  end
  P -- "/api (lesen)" --> F["Flask-API"]
  S -- "/api (schreiben, CSRF-geschützt)" --> F
  F --> DB[("SQLite<br/>Reisen · Module · Fotos")]
  F --> IMG["Bild-Pipeline<br/>WebP-Varianten · Vollauflösung"]
  P -. "statischer Export" .-> GH["GitHub Pages<br/>Schaufenster"]
```

**Ein paar Entscheidungen dahinter**

- **Eine Darstellung für alles.** Besucherseite, Editor-Vorschau und Schaufenster nutzen dieselbe Komponente.
  Was du im Studio siehst, ist exakt das, was veröffentlicht wird.
- **Speichern ohne Verlust.** Der Editor speichert automatisch. Jede Änderung an Reise, Modulen und Bildern läuft
  in einer einzigen Datenbank-Transaktion: Entweder alles wird gespeichert oder nichts. Veröffentlicht wird nur
  ausdrücklich, als eigener Stand.
- **Ein Foto, viele Ausschnitte.** Bilder liegen einmal in der Sammlung einer Reise. Jede Verwendung in einem
  Modul hat ihren eigenen Ausschnitt, ohne neue Dateien.
- **Bildqualität vor Dateigröße.** Jedes Gerät bekommt per `srcset` die passende Größe,
  Bilder weiter unten laden erst beim Scrollen.
- **Ruhige Bewegung.** Alle Animationen laufen nur über `transform` und `opacity` und schalten sich ab, wenn
  das System reduzierte Bewegung wünscht oder man sie selbst ausschaltet.
- **Zweisprachig.** Die Oberfläche gibt es auf Deutsch und Englisch, die Inhalte bleiben in der Sprache des Autors.

### Projektstruktur

```
src/
  main.tsx, App.tsx          Einstieg, Routen, Kopf- und Fußzeile
  Public.tsx                 Startseite, Archiv, Über WANDER
  StoryExperience.tsx        Reiseseite, Editionen, Kapitelleiste
  JournalCanvas.tsx          Die Module einer Geschichte (öffentlich und im Editor)
  ModularEditor.tsx, editor/ Studio-Editor: Bühne, Liste, rechte Spalte, Verlauf, Leuchttisch
  NewJournal.tsx             Assistent „Neue Geschichte“
  styles/                    Alle Styles nach Bereichen (siehe src/styles/README.md)
backend/
  app.py                     API, Anmeldung, Uploads, Veröffentlichung
  models.py, migrations.py   Datenmodell und Migrationen mit Sicherung
  image_pipeline.py          Bildaufbereitung
tests/, backend/tests/, e2e/ Tests
```

## Lokal starten

Voraussetzungen: **Python 3.11+** und **Node.js 22.12+**.

```sh
sh setup.sh      # Python-Umgebung und Abhängigkeiten
npm start        # Frontend (Port 5173) und Backend (Port 5001)
```

Danach <http://127.0.0.1:5173> öffnen. Das Studio-Passwort erscheint beim allerersten Start im Terminal.
Zurücksetzen:

```sh
.venv/bin/python -m flask --app backend.app:create_app reset-password
```

| Befehl | Zweck |
| --- | --- |
| `npm test` | Backend-Tests |
| `npm run test:frontend` | Frontend-Tests |
| `npm run build` | Produktions-Build |
| `npm run pages` | Statisches Schaufenster nach `docs/` exportieren |

Optionale Einstellungen stehen in `.env.example`.

---

<p align="center">
  Alle Fotografien: Eric Wilts &amp; Dustin Brandl · Schriften: Instrument Serif, Manrope (SIL Open Font License)<br>
  <em>Manche Momente bleiben.</em>
</p>
