import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Modal, Picture } from "../components";
import { t } from "../I18n";
import type { Selection } from "../JournalCanvas";
import { placementsFor } from "../journalModel";
import { Upload } from "../Upload";
import type { Journey, Layout, Photo } from "../types";

/** The dialogs around photographs: add to a module, replace, the collection and deleting for good. */
export function PhotoDialogs(props: {
  j: Journey;
  addTarget: number | null;
  setAddTarget: (id: number | null) => void;
  chosenPhotos: number[];
  setChosenPhotos: Dispatch<SetStateAction<number[]>>;
  uploadPhotoIds: number[];
  askDeleteUploaded: (id: number) => void;
  busy: boolean;
  uploadBusy: boolean;
  backgroundSaving: boolean;
  conflicted: boolean;
  markConflict: () => void;
  setUploadBusy: (busy: boolean) => void;
  draftRef: MutableRefObject<Journey | null>;
  uploaded: (value: Journey) => void;
  layoutChange: (id: number | null, patch: Partial<Layout>) => void;
  change: (patch: Partial<Journey>) => void;
  replaceOpen: boolean;
  setReplaceOpen: (open: boolean) => void;
  setReplaceCover: (cover: boolean) => void;
  replacePhoto: (p: Photo, uploadedJourney?: Journey) => void;
  library: boolean;
  setLibrary: (open: boolean) => void;
  select: (s: Selection) => void;
  setTab: (tab: "canvas" | "modules" | "settings") => void;
  deletingPhoto: Photo | null;
  setDeletingPhoto: (p: Photo | null) => void;
  deleteError: string;
  deleteSource: () => void;
}) {
  const { j, addTarget, setAddTarget, chosenPhotos, setChosenPhotos, uploadPhotoIds, askDeleteUploaded, busy, uploadBusy, backgroundSaving, conflicted, markConflict, setUploadBusy, draftRef, uploaded, layoutChange, change, replaceOpen, setReplaceOpen, setReplaceCover, replacePhoto, library, setLibrary, select, setTab, deletingPhoto, setDeletingPhoto, deleteError, deleteSource } = props;
  return (
    <>
      {addTarget !== null &&
        (() => {
          const target = j.chapters.find((c) => c.id === addTarget);
          if (!target) return null;
          const single = ["image", "hero"].includes(target.kind);
          return (
            <Modal
              title={t("Choose / upload image", "Bild auswählen / hochladen")}
              className="collection-modal"
              onClose={() => {
                if (!uploadBusy) {
                  setAddTarget(null);
                  setChosenPhotos([]);
                }
              }}
            >
              <h2>{target.title}</h2>
              <Upload
                photoIds={uploadPhotoIds}
                onRemovePhoto={askDeleteUploaded}
                journeyId={j.id}
                multiple={!single}
                disabled={backgroundSaving || conflicted}
                composition={{ slug: j.slug, version: j.composition_version ?? 0 }}
                onConflict={markConflict}
                onBusy={setUploadBusy}
                onSave={(next) => {
                  const added = next.photos.filter(
                    (p) =>
                      !draftRef.current?.photos.some((old) => old.id === p.id),
                  );
                  uploaded(next);
                  setChosenPhotos((ids) =>
                    single
                      ? added.slice(-1).map((p) => p.id)
                      : [...ids, ...added.map((p) => p.id)],
                  );
                }}
              />
              <div className="collection-grid">
                {j.photos.map((p, i) => (
                  <button
                    key={p.id}
                    aria-label={`${t("Use photograph", "Foto verwenden")} ${i + 1}`}
                    aria-pressed={chosenPhotos.includes(p.id)}
                    className={chosenPhotos.includes(p.id) ? "selected" : ""}
                    onClick={() =>
                      setChosenPhotos((ids) =>
                        ids.includes(p.id)
                          ? ids.filter((id) => id !== p.id)
                          : single
                            ? [p.id]
                            : [...ids, p.id],
                      )
                    }
                  >
                    <Picture photo={p} sizes="240px" />
                    {chosenPhotos.includes(p.id) && (
                      <span>{chosenPhotos.indexOf(p.id) + 1}</span>
                    )}
                  </button>
                ))}
              </div>
              <button
                className="button"
                disabled={!chosenPhotos.length || uploadBusy}
                onClick={() => {
                  const current = draftRef.current;
                  const module = current?.chapters.find(
                    (c) => c.id === addTarget,
                  );
                  if (module && current)
                    layoutChange(module.id, {
                      placements: [
                        ...(single ? [] : placementsFor(module, current)),
                        ...chosenPhotos.map((photo_id) => ({
                          id: crypto.randomUUID(),
                          photo_id,
                        })),
                      ],
                    });
                  setAddTarget(null);
                  setChosenPhotos([]);
                }}
              >
                {t("Use selected photographs", "Ausgewählte Fotos verwenden")}
              </button>
            </Modal>
          );
        })()}
      {replaceOpen && (
        <Modal
          title={t("Choose / upload image", "Bild auswählen / hochladen")}
          onClose={() => {
            if (!uploadBusy) {
              setReplaceOpen(false);
              setReplaceCover(false);
            }
          }}
          className="collection-modal"
        >
          <h2>{t("A different frame.", "Ein anderer Blick.")}</h2>
          <p>
            {t(
              "Choose a source image. Repeated motifs reuse the same file.",
              "Wähle ein Ausgangsfoto. Wiederholte Motive verwenden dieselbe Datei.",
            )}
          </p>
          <Upload
            disabled={backgroundSaving || conflicted}
            composition={{ slug: j.slug, version: j.composition_version ?? 0 }}
            onConflict={markConflict}
            journeyId={j.id}
            multiple={false}
            onBusy={setUploadBusy}
            onSave={(next) => {
              const added = next.photos.find(
                (p) => !j.photos.some((old) => old.id === p.id),
              );
              uploaded(next);
              if (added) replacePhoto(added, next);
            }}
          />
          <div className="collection-grid">
            {j.photos.map((p, i) => (
              <button
                key={p.id}
                onClick={() => replacePhoto(p)}
                aria-label={`${t("Use photograph", "Foto verwenden")} ${i + 1}`}
              >
                <Picture photo={p} sizes="240px" />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {library && (
        <Modal
          title={t("Photographs", "Fotosammlung")}
          onClose={() => {
            if (!uploadBusy) setLibrary(false);
          }}
          className="collection-modal"
        >
          <h2>{t("The photographs.", "Die Fotosammlung.")}</h2>
          <p>
            {t(
              "One collection for every day and module.",
              "Eine Sammlung für alle Tage und Module.",
            )}
          </p>
          <Upload
            photoIds={uploadPhotoIds}
            onRemovePhoto={askDeleteUploaded}
            disabled={backgroundSaving || conflicted}
            composition={{ slug: j.slug, version: j.composition_version ?? 0 }}
            onConflict={markConflict}
            journeyId={j.id}
            onSave={uploaded}
            onBusy={setUploadBusy}
          />
          <div className="collection-grid">
            {j.photos.map((p, i) => (
              <div className="collection-item" key={p.id}>
                <button
                  className="collection-photo"
                  onClick={() => {
                    select({ type: "photo", id: p.id });
                    setLibrary(false);
                    setTab("settings");
                  }}
                  aria-label={
                    t("Edit photograph", "Foto bearbeiten") + ` ${i + 1}`
                  }
                >
                  <Picture photo={p} sizes="240px" />
                  <span>{String(i + 1).padStart(2, "0")}</span>
                </button>
                <div className="collection-order">
                  <button
                    className="collection-delete danger-action"
                    disabled={busy || backgroundSaving || uploadBusy}
                    aria-label={`${t("Delete photograph", "Foto löschen")} ${i + 1}`}
                    title={t("Delete photograph", "Foto löschen")}
                    onClick={() => setDeletingPhoto(p)}
                  >
                    <Trash2 size={17} />
                  </button>
                  <button
                    disabled={i === 0}
                    aria-label={t("Move image earlier", "Bild nach vorne")}
                    onClick={() => {
                      const list = [...j.photos];
                      [list[i], list[i - 1]] = [list[i - 1], list[i]];
                      change({ photos: list });
                    }}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    disabled={i === j.photos.length - 1}
                    aria-label={t("Move image later", "Bild nach hinten")}
                    onClick={() => {
                      const list = [...j.photos];
                      [list[i], list[i + 1]] = [list[i + 1], list[i]];
                      change({ photos: list });
                    }}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {deletingPhoto && (
        <Modal
          title={t("Delete photograph?", "Foto löschen?")}
          onClose={() => {
            if (!busy) setDeletingPhoto(null);
          }}
        >
          <h2>{t("Delete this photograph?", "Dieses Foto löschen?")}</h2>
          {deleteError && (
            <p role="alert" className="form-error">
              {deleteError}
            </p>
          )}
          <Picture
            photo={deletingPhoto}
            sizes="360px"
            className="delete-photo-preview"
          />
          <p>
            {t(
              "This permanently removes the image from the collection, all modules and the published version. Other photographs remain unchanged.",
              "Das Bild wird endgültig aus der Fotosammlung, allen Modulen und der veröffentlichten Version gelöscht. Andere Fotos bleiben erhalten.",
            )}
          </p>
          <div className="confirm-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() => setDeletingPhoto(null)}
            >
              {t("Cancel", "Abbrechen")}
            </button>
            <button
              className="button danger-button"
              disabled={busy || backgroundSaving || uploadBusy}
              onClick={() => void deleteSource()}
            >
              <Trash2 size={16} />
              {t("Permanently delete photograph", "Foto endgültig löschen")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
