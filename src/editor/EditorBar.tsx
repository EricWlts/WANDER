import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, Globe, Monitor, PanelLeft, PanelRight, Redo2, Smartphone, Undo2 } from "lucide-react";
import { retryDelayMs, retrySeconds } from "../autosaveRetry";
import { t } from "../I18n";
import type { Journey } from "../types";
import type { StageZoom } from "./Stage";

export type Panels = { nav: boolean; inspector: boolean; zoom: StageZoom; table: boolean };

/** The shortcuts behind „?“ in the editor bar. */
const SHORTCUTS: [string, string, string][] = [
  ["⌘Z", "Undo", "Rückgängig"],
  ["⇧⌘Z", "Redo", "Wiederholen"],
  ["↑ ↓", "Previous / next module", "Voriges / nächstes Modul"],
  ["⌥↑ ⌥↓", "Move module", "Modul verschieben"],
  ["← →", "Previous / next variant", "Vorige / nächste Variante"],
  ["⌘D", "Duplicate module", "Modul duplizieren"],
  ["⌘\\", "Show / hide side columns", "Seitenspalten ein / aus"],
  ["⌫", "Delete module", "Modul löschen"],
  ["Esc", "One level up", "Eine Ebene zurück"],
  ["F", "Preview", "Vorschau"],
  ["⌘S", "Save", "Speichern"],
];

/** Saving in a few words: „Gespeichert“, „Speichert …“, „Offline – wird nachgeholt“. */
export function saveStatus(s: {
  dirty: boolean;
  busy: boolean;
  backgroundSaving: boolean;
  uploadBusy: boolean;
  conflicted: boolean;
  autoError: boolean;
  online: boolean;
  failures: number;
}) {
  if (s.autoError) {
    if (!s.online) return t("Offline – will catch up", "Offline – wird nachgeholt");
    const retryIn = retryDelayMs({ failures: s.failures });
    if (s.backgroundSaving) return t("Saving…", "Speichert …");
    return s.dirty && !s.conflicted && !s.uploadBusy && retryIn !== null
      ? t(`Not saved – retrying in ${retrySeconds(retryIn)} s`, `Nicht gespeichert – neuer Versuch in ${retrySeconds(retryIn)} s`)
      : t("Not saved", "Nicht gespeichert");
  }
  if (s.backgroundSaving || s.busy || s.dirty) return t("Saving…", "Speichert …");
  return t("Saved", "Gespeichert");
}

/** The bar above the editor: title, saving, history, columns, device, preview and publishing. */
export function EditorBar({
  journey: j,
  onTitle,
  state,
  history,
  panels,
  setPanels,
  mobile,
  setMobile,
  previewing,
  openPreview,
  publish,
}: {
  journey: Journey;
  onTitle: (title: string) => void;
  state: Parameters<typeof saveStatus>[0];
  history: { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void };
  panels: Panels;
  setPanels: Dispatch<SetStateAction<Panels>>;
  mobile: boolean;
  setMobile: (mobile: boolean) => void;
  previewing: boolean;
  openPreview: () => void;
  publish: () => void;
}) {
  const { dirty, busy, backgroundSaving, uploadBusy, conflicted, autoError } = state;
  const status = saveStatus(state);
  const unpublished = j.published && (dirty || !!j.has_unpublished_changes);
  const [keysOpen, setKeysOpen] = useState(false);
  const keysBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!keysOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !keysBox.current?.contains(e.target as Node)) {
        if (e instanceof KeyboardEvent) e.preventDefault();
        setKeysOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close, true);
    };
  }, [keysOpen]);
  return (
      <header className="editor-bar">
        <div className="editor-identity">
          <Link
            to="/studio"
            aria-label={t("Back to studio", "Zurück zum Studio")}
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <input
              className="editor-title-input"
              aria-label={t("Story title", "Titel der Geschichte")}
              title={t("Click to rename", "Zum Umbenennen klicken")}
              placeholder={t("Untitled", "Ohne Titel")}
              maxLength={160}
              size={Math.max(6, Math.min(40, j.title.length + 1))}
              value={j.title}
              onChange={(e) => onTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
              }}
            />
            <span role="status">
              <i className={dirty || backgroundSaving ? "dirty" : autoError ? "failed" : ""} />
              {status}
            </span>
          </div>
        </div>
        <div className="editor-panels" role="group" aria-label={t("Panels", "Spalten")}>
          <button
            type="button"
            className="editor-icon-button"
            aria-pressed={panels.nav}
            aria-label={t("Module list", "Modulliste")}
            title={t("Module list (⌘\\ hides both)", "Modulliste (⌘\\ blendet beide aus)")}
            onClick={() => setPanels((p) => ({ ...p, nav: !p.nav }))}
          >
            <PanelLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="editor-icon-button"
            aria-pressed={panels.inspector}
            aria-label={t("Settings column", "Einstellungsspalte")}
            title={t("Settings column (⌘\\ hides both)", "Einstellungsspalte (⌘\\ blendet beide aus)")}
            onClick={() => setPanels((p) => ({ ...p, inspector: !p.inspector }))}
          >
            <PanelRight size={17} aria-hidden="true" />
          </button>
        </div>
        <div
          className="editor-devices"
          aria-label={t("Preview size", "Vorschaugröße")}
        >
          <button
            className={!mobile ? "active" : ""}
            aria-pressed={!mobile}
            aria-label={t("Desktop preview", "Desktopvorschau")}
            onClick={() => setMobile(false)}
          >
            <Monitor size={18} />
          </button>
          <button
            className={mobile ? "active" : ""}
            aria-pressed={mobile}
            aria-label={t("Mobile preview", "Mobile Vorschau")}
            onClick={() => setMobile(true)}
          >
            <Smartphone size={18} />
          </button>
        </div>
        <div className="editor-actions">
          <div className="editor-history" role="group" aria-label={t("History", "Verlauf")}>
            <button
              type="button"
              className="editor-icon-button"
              disabled={!history.canUndo}
              aria-label={t("Undo", "Rückgängig")}
              title={t("Undo (⌘Z)", "Rückgängig (⌘Z)")}
              onClick={() => history.undo()}
            >
              <Undo2 size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="editor-icon-button"
              disabled={!history.canRedo}
              aria-label={t("Redo", "Wiederholen")}
              title={t("Redo (⇧⌘Z)", "Wiederholen (⇧⌘Z)")}
              onClick={() => history.redo()}
            >
              <Redo2 size={17} aria-hidden="true" />
            </button>
          </div>
          <div className="editor-keys" ref={keysBox}>
            <button
              type="button"
              className="editor-icon-button editor-keys-toggle"
              aria-expanded={keysOpen}
              aria-controls="editor-keys-list"
              aria-label={t("Keyboard shortcuts", "Tastenkürzel")}
              title={t("Keyboard shortcuts", "Tastenkürzel")}
              onClick={() => setKeysOpen((open) => !open)}
            >
              ?
            </button>
            {keysOpen && (
              <div id="editor-keys-list" className="editor-keys-panel">
                <strong>{t("Keyboard shortcuts", "Tastenkürzel")}</strong>
                <dl>
                  {SHORTCUTS.map(([keys, en, de]) => (
                    <div key={keys}>
                      <dt>
                        <kbd>{keys}</kbd>
                      </dt>
                      <dd>{t(en, de)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
          <button
            type="button"
            className="editor-mode editor-preview-toggle"
            aria-pressed={previewing}
            title={t("Preview (F) · Esc returns", "Vorschau (F) · Esc kehrt zurück")}
            onClick={openPreview}
          >
            <Eye size={17} aria-hidden="true" />
            <span>{t("Preview", "Vorschau")}</span>
          </button>
          <button
            aria-label={
              unpublished
                ? t("Publish story · unpublished changes", "Geschichte veröffentlichen · unveröffentlichte Änderungen")
                : t("Publish story", "Geschichte veröffentlichen")
            }
            title={unpublished ? t("Changes not yet published", "Änderungen noch nicht veröffentlicht") : undefined}
            className="button editor-publish"
            disabled={busy || backgroundSaving || uploadBusy || conflicted}
            onClick={publish}
          >
            <Globe size={16} />
            <span>{t("Publish", "Veröffentlichen")}</span>
            {unpublished && <i className="publish-pending" aria-hidden="true" />}
          </button>
        </div>
      </header>
  );
}
