import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { t } from "../I18n";
import { canRestoreRecovery } from "../recoveryModel";
import type { Journey } from "../types";
import type { useComposition } from "./useComposition";

/** Notices above the workspace: a conflict, a failed save, a missing backup, open local copies. */
export function EditorBanners({
  journey: j,
  comp,
  uploadBusy,
  onOverwrite,
  onLayoutIssue,
  onRestored,
}: {
  journey: Journey;
  comp: ReturnType<typeof useComposition>;
  uploadBusy: boolean;
  onOverwrite: () => void;
  onLayoutIssue: () => void;
  onRestored: () => void;
}) {
  const {
    conflicted,
    conflictBusy,
    busy,
    backgroundSaving,
    loadCurrentVersion,
    error,
    setError,
    layoutIssue,
    autoError,
    save,
    dirty,
    recoveryUnavailable,
    recoveries,
    restoreRecovery,
    discardRecovery,
  } = comp;
  const conflictBanner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (conflicted)
      conflictBanner.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [conflicted]);
  const conflictMessage = t(
    "This story was changed elsewhere since you opened it. Choose which version to continue with. If you load the current one, your edits stay available as a local copy.",
    "Diese Geschichte wurde seit dem Öffnen woanders geändert. Wähle, mit welcher Version du weitermachst. Lädst du die aktuelle, bleiben deine Änderungen als lokale Wiederherstellung erhalten.",
  );
  return (
    <>
      {conflicted && (
        <div className="editor-error" role="alert" ref={conflictBanner}>
          {conflictMessage}
          <button
            onClick={() => void loadCurrentVersion()}
            disabled={conflictBusy || busy || backgroundSaving || uploadBusy}
          >
            {t("Load current version", "Aktuelle Version laden")}
          </button>
          <button
            onClick={onOverwrite}
            disabled={conflictBusy || busy || backgroundSaving || uploadBusy}
          >
            {t("Keep my version", "Meine Version behalten")}
          </button>
        </div>
      )}
      {error && (
        <div className="editor-error" role="alert">
          {error}
          {layoutIssue?.moduleId != null && (
            <button onClick={onLayoutIssue}>
              {t("Go to module", "Zum Modul")}
            </button>
          )}
          {autoError && (
            <button
              onClick={() => void save()}
              disabled={busy || backgroundSaving}
            >
              {t("Retry saving", "Speichern erneut versuchen")}
            </button>
          )}
          <button
            onClick={() => setError("")}
            aria-label={t("Dismiss", "Schließen")}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {dirty && recoveryUnavailable && (
        <div className="editor-error" role="status">
          {t(
            "This browser could not back up your current changes. Save before leaving.",
            "Dieser Browser konnte deine aktuellen Änderungen nicht lokal sichern. Speichere vor dem Verlassen.",
          )}
        </div>
      )}
      {recoveries.map((recovery, index) => (
        <div className="recovery-banner" key={index}>
          {recoveries.length > 1 && <strong>{recovery.draft.title}</strong>}
          {canRestoreRecovery(recovery.draft, j) && !conflicted ? (
            <>
              {t(
                "Unfinished changes are available from your last session.",
                "Es gibt offene Änderungen aus deiner letzten Sitzung.",
              )}
              <button
                disabled={dirty || busy || backgroundSaving || uploadBusy}
                onClick={() => {
                  if (restoreRecovery(recovery)) onRestored();
                }}
              >
                {t("Restore", "Wiederherstellen")}
              </button>
            </>
          ) : (
            <>
              {t(
                "This device still holds an older version of this story. You can back it up or discard it.",
                "Auf diesem Gerät liegt noch eine ältere Fassung dieser Geschichte. Du kannst sie sichern oder verwerfen.",
              )}
              <button
                onClick={() => {
                  const url = URL.createObjectURL(new Blob([recovery.raw], { type: "application/json" }));
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = `${j.slug}-draft.json`;
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              >
                {t("Save a copy", "Fassung sichern")}
              </button>
            </>
          )}
          <button
            onClick={async () => {
              const cleared = await discardRecovery(recovery);
              if (!cleared)
                setError(t("The local draft could not be discarded.", "Der lokale Entwurf konnte nicht verworfen werden."));
            }}
          >
            {t("Discard", "Verwerfen")}
          </button>
        </div>
      ))}
    </>
  );
}
