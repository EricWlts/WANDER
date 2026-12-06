import type { MutableRefObject, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "../components";
import { pickerGroups } from "../editorPresets";
import { t } from "../I18n";
import { moduleNames } from "../JournalCanvas";
import type { Chapter, Journey } from "../types";
import type { InsertSlot } from "./StageOverlay";
import { publishChecks, type PublishCheck } from "./publishChecks";

function checkText(c: PublishCheck) {
  switch (c.key) {
    case "title":
      return c.ok ? t("Title set", "Titel gesetzt") : t("The story still has its placeholder title", "Die Geschichte hat noch den Platzhalter-Titel");
    case "cover":
      return c.ok ? t("Cover photograph chosen", "Titelbild gewählt") : t("No cover photograph yet", "Noch kein Titelbild gewählt");
    case "empty":
      return c.ok
        ? t("No empty modules", "Keine leeren Module")
        : c.count === 1
          ? t("1 module is empty", "1 Modul ist leer")
          : t(`${c.count} modules are empty`, `${c.count} Module sind leer`);
    case "waiting":
      return c.ok
        ? t("Every photograph has its place", "Alle Fotos haben ihren Platz")
        : c.count === 1
          ? t("1 photograph has no place yet (that is fine)", "1 Foto hat noch keinen Platz (das ist in Ordnung)")
          : t(`${c.count} photographs have no place yet (that is fine)`, `${c.count} Fotos haben noch keinen Platz (das ist in Ordnung)`);
  }
}

/** „Modul hinzufügen“, the review before publishing, and the questions on conflict and leaving. */
export function EditorDialogs(props: {
  j: Journey;
  picker: boolean;
  setPicker: (open: boolean) => void;
  setInsertAt: (slot: InsertSlot | null) => void;
  add: (kind: Chapter["kind"]) => void;
  publishReview: { content: string; revision: number } | null;
  setPublishReview: (review: { content: string; revision: number } | null) => void;
  reviewChanged: boolean;
  saving: MutableRefObject<boolean>;
  revision: MutableRefObject<number>;
  draftRef: MutableRefObject<Journey | null>;
  busy: boolean;
  backgroundSaving: boolean;
  uploadBusy: boolean;
  conflicted: boolean;
  error: string;
  setError: (message: string) => void;
  save: (publish?: boolean) => Promise<Journey | null>;
  overwriteAsk: boolean;
  setOverwriteAsk: (open: boolean) => void;
  keepMyVersion: () => Promise<void>;
  pending: string;
  setPending: (path: string) => void;
  discard: boolean;
  setDiscard: (open: boolean) => void;
  discardChanges: () => Promise<"blocked" | "failed" | "done">;
  onJump: (target: NonNullable<PublishCheck["target"]>) => void;
}) {
  const { j, picker, setPicker, setInsertAt, add, publishReview, setPublishReview, reviewChanged, saving, revision, draftRef, busy, backgroundSaving, uploadBusy, conflicted, error, setError, save, overwriteAsk, setOverwriteAsk, keepMyVersion, pending, setPending, discard, setDiscard, discardChanges, onJump } = props;
  const checks = publishReview ? publishChecks(j) : [];
  const blocked = checks.some((c) => !c.ok && c.blocking);
  const navigate = useNavigate();
  const pickerCard = (key: Chapter["kind"]) => {
    const names = moduleNames[key];
    const use = {
      chapter: t("Opens a day with a heading", "Eröffnet einen Tag mit Überschrift"),
      text: t("A few words between photographs", "Ein paar Worte zwischen den Fotos"),
      quote: t("One line that stays", "Ein Satz, der bleibt"),
      hero: t("Opens with a defining photograph", "Eröffnet mit einem prägenden Foto"),
      image: t("One photograph, given room", "Ein Foto, dem Raum gehört"),
      pair: t("Two photographs in conversation", "Zwei Fotos im Zwiegespräch"),
      rail: t("Explore at your own pace", "Im eigenen Tempo entdecken"),
      wall: t("Several photos, calmly side by side", "Mehrere Fotos, ruhig nebeneinander"),
      gallery: t("A browsable collection", "Eine blätterbare Sammlung"),
      filmstrip: t("A moving, atmospheric band", "Ein bewegtes Band als Akzent"),
    }[key];
    const shapes: Record<Chapter["kind"], ReactNode> = {
      chapter: (
        <>
          <text x="6" y="30" fontSize="26" fontFamily="Instrument Serif, serif" fill="currentColor" opacity="0.7">1</text>
          <path d="M28 22h46M28 30h30" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
        </>
      ),
      text: (
        <path d="M8 10h64M8 18h64M8 26h64M8 34h40" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
      ),
      quote: (
        <text x="6" y="40" fontSize="44" fontFamily="Instrument Serif, serif" fill="currentColor" opacity="0.6">“</text>
      ),
      hero: (
        <>
          <rect x="2" y="3" width="76" height="36" fill="currentColor" opacity="0.22" />
          <path d="M10 30h34" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
        </>
      ),
      image: <rect x="22" y="4" width="36" height="34" fill="currentColor" opacity="0.28" />,
      pair: (
        <>
          <rect x="6" y="6" width="32" height="30" fill="currentColor" opacity="0.28" />
          <rect x="42" y="6" width="32" height="30" fill="currentColor" opacity="0.18" />
        </>
      ),
      rail: (
        <>
          <rect x="4" y="9" width="22" height="24" fill="currentColor" opacity="0.28" />
          <rect x="29" y="9" width="22" height="24" fill="currentColor" opacity="0.2" />
          <rect x="54" y="9" width="22" height="24" fill="currentColor" opacity="0.12" />
        </>
      ),
      wall: (
        <g fill="currentColor">
          <rect x="4" y="4" width="30" height="16" opacity="0.28" />
          <rect x="37" y="4" width="39" height="16" opacity="0.18" />
          <rect x="4" y="23" width="42" height="16" opacity="0.2" />
          <rect x="49" y="23" width="27" height="16" opacity="0.3" />
        </g>
      ),
      gallery: (
        <g fill="currentColor">
          <rect x="6" y="5" width="20" height="14" opacity="0.28" />
          <rect x="30" y="5" width="20" height="14" opacity="0.2" />
          <rect x="54" y="5" width="20" height="14" opacity="0.28" />
          <rect x="6" y="23" width="20" height="14" opacity="0.2" />
          <rect x="30" y="23" width="20" height="14" opacity="0.28" />
          <rect x="54" y="23" width="20" height="14" opacity="0.2" />
        </g>
      ),
      filmstrip: (
        <g fill="currentColor">
          <rect x="-6" y="11" width="24" height="20" opacity="0.28" />
          <rect x="21" y="11" width="24" height="20" opacity="0.2" />
          <rect x="48" y="11" width="24" height="20" opacity="0.28" />
          <rect x="75" y="11" width="24" height="20" opacity="0.2" />
        </g>
      ),
    };
    return (
      <button key={key} type="button" className="mp-card" onClick={() => add(key)}>
        <svg className="mp-thumb" viewBox="0 0 80 42" aria-hidden="true" focusable="false">
          {shapes[key]}
        </svg>
        <strong>{t(...names)}</strong>
        <small>{use}</small>
      </button>
    );
  };
  return (
    <>
      {picker && (
        <Modal
          title={t("Add module", "Modul hinzufügen")}
          onClose={() => {
            setPicker(false);
            setInsertAt(null);
          }}
          className="module-picker module-picker-v2"
        >
          <h2>{t("Add module", "Modul hinzufügen")}</h2>
          <div className="mp-groups">
            {pickerGroups.map((g) => (
              <section key={g.id} className="mp-group">
                <h3>{t(...g.title)}</h3>
                <div className={`mp-grid mp-grid-${g.kinds.length}`}>{g.kinds.map(pickerCard)}</div>
              </section>
            ))}
          </div>
        </Modal>
      )}
      {publishReview && (
        <Modal
          key="review"
          title={t("Review before publishing", "Vor Veröffentlichung prüfen")}
          className="publish-review"
          onClose={() => {
            if (saving.current || busy) return;
            setPublishReview(null);
          }}
        >
          <span className="eyebrow">
            {t("CURRENT LOCAL DRAFT", "AKTUELLER LOKALER ENTWURF")}
          </span>
          <h2>{j.title}</h2>
                <ul className="publish-checks">
                  {checks.map((c) => (
                    <li key={c.key} data-ok={c.ok ? "" : undefined} data-blocking={!c.ok && c.blocking ? "" : undefined}>
                      <span className="publish-check-mark" aria-hidden="true">{c.ok ? "✓" : c.blocking ? "!" : "·"}</span>
                      <span>{checkText(c)}</span>
                      {!c.ok && c.target && (
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => {
                            setPublishReview(null);
                            onJump(c.target!);
                          }}
                        >
                          {t("Go there", "Hinführen")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {j.published && (
                  <p className="publish-link">
                    {t("Address", "Adresse")}:{" "}
                    <a href={`/journeys/${j.slug}`} target="_blank" rel="noopener">
                      {`${window.location.host}/journeys/${j.slug}`}
                    </a>
                  </p>
                )}
                <p>
                  {t(
                    "Saving keeps your working draft private. Publishing replaces the visitor version with this reviewed draft. Later edits stay in the draft until you publish again.",
                    "Speichern hält deinen Arbeitsentwurf privat. Veröffentlichen ersetzt die Besucherversion durch diesen geprüften Entwurf. Spätere Änderungen bleiben bis zur nächsten Veröffentlichung im Entwurf.",
                  )}
                </p>
                {reviewChanged && (
                  <p className="publish-review-update" role="status">
                    {t(
                      "Your draft changed during review. The summary is up to date. Review this version again before publishing.",
                      "Dein Entwurf hat sich während der Kontrolle geändert. Die Übersicht ist aktuell. Prüfe diese Fassung erneut vor dem Veröffentlichen.",
                    )}
                  </p>
                )}
                {(busy || backgroundSaving || uploadBusy) && (
                  <p role="status">
                    {t(
                      "Wait until saving or uploading has finished.",
                      "Warte, bis Speichern oder Hochladen abgeschlossen ist.",
                    )}
                  </p>
                )}
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <div className="confirm-actions">
                  <button
                    className="button button-outline"
                    disabled={busy}
                    onClick={() => setPublishReview(null)}
                  >
                    {t("Cancel", "Abbrechen")}
                  </button>
                  <button
                    className="button"
                    disabled={busy || backgroundSaving || uploadBusy || blocked}
                    onClick={() => {
                      if (
                        blocked ||
                        saving.current ||
                        busy ||
                        backgroundSaving ||
                        uploadBusy
                      )
                        return;
                      const content = JSON.stringify(draftRef.current);
                      if (
                        publishReview.content !== content ||
                        publishReview.revision !== revision.current
                      ) {
                        setPublishReview({
                          content,
                          revision: revision.current,
                        });
                        return;
                      }
                      void save(true);
                    }}
                  >
                    {busy
                      ? t("Publishing…", "Wird veröffentlicht…")
                      : reviewChanged
                        ? t("Review updated version", "Aktuelle Fassung prüfen")
                        : t(
                            "Publish this version",
                            "Diese Fassung veröffentlichen",
                          )}
                  </button>
                </div>
        </Modal>
      )}
      {overwriteAsk && conflicted && (
        <Modal
          title={t("Keep my version", "Meine Version behalten")}
          onClose={() => setOverwriteAsk(false)}
        >
          <h2>{t("Overwrite the other version?", "Die andere Version überschreiben?")}</h2>
          <p>
            {t(
              "Saving your version replaces the changes made elsewhere since you opened this story. They cannot be restored afterwards.",
              "Wenn du deine Version speicherst, werden die Änderungen überschrieben, die seit dem Öffnen woanders gemacht wurden. Sie lassen sich danach nicht wiederherstellen.",
            )}
          </p>
          <div className="confirm-actions">
            <button className="button button-outline" onClick={() => setOverwriteAsk(false)}>
              {t("Cancel", "Abbrechen")}
            </button>
            <button
              className="button"
              onClick={() => {
                setOverwriteAsk(false);
                void keepMyVersion();
              }}
            >
              {t("Overwrite", "Überschreiben")}
            </button>
          </div>
        </Modal>
      )}
      {(pending || discard) && uploadBusy && (
        <Modal
          title={t("Upload in progress", "Upload läuft")}
          onClose={() => {
            setPending("");
            setDiscard(false);
          }}
        >
          <h2>{t("Leave while uploading?", "Während des Uploads verlassen?")}</h2>
          <p>
            {t("An upload is still running.", "Ein Upload läuft noch.")}{" "}
            {t(
              "If you leave now, it may be interrupted.",
              "Wenn du jetzt gehst, kann er abbrechen.",
            )}
          </p>
          <div className="confirm-actions">
            <button
              className="button"
              onClick={() => {
                setPending("");
                setDiscard(false);
              }}
            >
              {t("Stay here", "Hier bleiben")}
            </button>
            {pending && (
              <button
                className="button button-outline"
                onClick={() => {
                  const next = pending;
                  setPending("");
                  setDiscard(false);
                  navigate(next);
                }}
              >
                {t("Leave anyway", "Trotzdem verlassen")}
              </button>
            )}
          </div>
        </Modal>
      )}
      {(pending || discard) && !uploadBusy && (
        <Modal
          title={t("Unsaved changes", "Ungespeicherte Änderungen")}
          onClose={() => {
            setPending("");
            setDiscard(false);
          }}
        >
          <h2>{t("Keep this moment?", "Diesen Stand behalten?")}</h2>
          <p>
            {t(
              "Save your draft before leaving, or discard the open changes.",
              "Speichere den Entwurf vor dem Verlassen oder verwirf die offenen Änderungen.",
            )}
          </p>
          <div className="confirm-actions">
            <button
              className="button"
              onClick={async () => {
                if (await save()) {
                  const next = pending;
                  setPending("");
                  setDiscard(false);
                  if (next) navigate(next);
                }
              }}
            >
              {t("Save & continue", "Speichern & weiter")}
            </button>
            <button
              className="button button-outline"
              disabled={busy || backgroundSaving || uploadBusy}
              onClick={async () => {
                const outcome = await discardChanges();
                if (outcome === "blocked") return;
                if (outcome === "failed") {
                  setError(t("The local draft could not be discarded.", "Der lokale Entwurf konnte nicht verworfen werden."));
                  setDiscard(false);
                  return;
                }
                const next = pending;
                setPending("");
                setDiscard(false);
                if (next) navigate(next);
              }}
            >
              {t("Discard changes", "Änderungen verwerfen")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
