import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { ApiError, api } from "../api";
import { t } from "../I18n";
import { modulePhotos, type Selection } from "../JournalCanvas";
import { photoDateRange, shouldAdoptDates, type DateRange } from "../journeyDates";
import { formOf } from "../journeyForm";
import { placementsFor, replaceSourceReferences, rootPhotos } from "../journalModel";
import type { Journey, Photo } from "../types";
import type { useComposition } from "./useComposition";

/**
 * The selected photograph and what you do with it: replace it, take it out of its module,
 * delete it for good (after saving), and the dates that follow the photographs.
 */
export function usePhotoActions({
  comp,
  selected,
  select,
  uploadBusy,
  replaceCover,
  setReplaceOpen,
  setReplaceCover,
  deletingPhoto,
  setDeletingPhoto,
  setDeleteError,
  returnToModule,
  notify,
}: {
  comp: ReturnType<typeof useComposition>;
  selected: Selection;
  select: Dispatch<SetStateAction<Selection>>;
  uploadBusy: boolean;
  replaceCover: boolean;
  setReplaceOpen: (open: boolean) => void;
  setReplaceCover: (cover: boolean) => void;
  deletingPhoto: Photo | null;
  setDeletingPhoto: (photo: Photo | null) => void;
  setDeleteError: (message: string) => void;
  returnToModule: () => void;
  notify: (message: string) => void;
}) {
  const {
    journey,
    change,
    layoutChange,
    saving,
    conflicted,
    revision,
    dirty,
    save,
    draftRef,
    saveFailure,
    setBusy,
    saved,
    setJourney,
    setDirty,
    markConflict,
    setError,
  } = comp;
  /** Only read inside actions, which run once the story is loaded. */
  const j = journey as Journey;
  const module =
    selected.type === "module"
      ? journey?.chapters.find((c) => c.id === selected.id)
      : undefined;
  const selectedPhoto =
    selected.type === "photo"
      ? journey?.photos.find((p) => p.id === selected.id)
      : undefined;
  const photoModule =
    selected.type === "photo" && selected.moduleId
      ? journey?.chapters.find((c) => c.id === selected.moduleId)
      : undefined;
  const photo =
    selectedPhoto && photoModule
      ? modulePhotos(photoModule, journey!).find((p) =>
          selected.type === "photo" && selected.placementId
            ? p.placement_id === selected.placementId
            : p.id === selectedPhoto.id,
        ) || selectedPhoto
      : selectedPhoto &&
          selected.type === "photo" &&
          (selected.context === "loose" || selected.context === "filmstrip")
        ? rootPhotos(journey!, selected.context).find(
            (p) => p.placement_id === selected.placementId,
          ) || selectedPhoto
        : selectedPhoto;
  function adoptPhotoDates(range: DateRange) {
    change({
      start_date: range.start,
      end_date: formOf(journey) === "moment" ? range.start : range.end,
      layout: { ...journey?.layout, dates_from_photos: true },
    });
  }
  const lastRange = useRef<DateRange | null | undefined>(undefined);
  useEffect(() => {
    if (!journey) return;
    const next = photoDateRange(journey.photos);
    const before = lastRange.current;
    lastRange.current = next;
    // First load only records the baseline; later photo changes may update the dates.
    if (before === undefined) {
      if (next && journey.layout?.dates_from_photos === true &&
          (journey.start_date !== next.start ||
            journey.end_date !== (formOf(journey) === "moment" ? next.start : next.end)))
        adoptPhotoDates(next);
      return;
    }
    if (next && shouldAdoptDates(journey.layout?.dates_from_photos, before, next))
      adoptPhotoDates(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey?.photos]);
  function replacePhoto(p: Photo, uploadedJourney?: Journey) {
    if (
      replaceCover ||
      selected.type === "hero" ||
      (selected.type === "photo" && selected.context === "cover")
    ) {
      change({ cover_id: p.id, cover: p });
      if (selected.type === "photo") select({ ...selected, id: p.id });
    } else if (selected.type === "photo" && photoModule) {
      const frames = placementsFor(photoModule, j);
      const target =
        selected.placementId ||
        frames.find((f) => f.photo_id === selected.id)?.id;
      layoutChange(photoModule.id, {
        placements: frames.map((f) =>
          f.id === target ? { ...f, photo_id: p.id, edits: {} } : f,
        ),
      });
      select({ ...selected, id: p.id, placementId: target });
    } else if (
      selected.type === "photo" &&
      (selected.context === "loose" || selected.context === "filmstrip")
    ) {
      const key =
        selected.context === "loose" ? "placements" : "filmstrip_placements";
      layoutChange(null, {
        [key]: rootPhotos(j, selected.context).map((f) => ({
          id: f.placement_id!,
          photo_id: f.placement_id === selected.placementId ? p.id : f.id,
          edits: f.placement_id === selected.placementId ? {} : f.edits,
        })),
      });
      select({ ...selected, id: p.id });
    } else if (selected.type === "photo") {
      const base = uploadedJourney
        ? {
            ...j,
            photos: uploadedJourney.photos.map(
              (p) => j.photos.find((old) => old.id === p.id) || p,
            ),
          }
        : j;
      change(replaceSourceReferences(base, selected.id, p.id));
      select({ ...selected, id: p.id });
    }
    setReplaceOpen(false);
    setReplaceCover(false);
  }
  function removePlacement() {
    if (selected.type !== "photo") return;
    if (photoModule) {
      layoutChange(photoModule.id, {
        placements: placementsFor(photoModule, j).filter(
          (f) => f.id !== selected.placementId,
        ),
      });
      returnToModule();
    } else if (
      selected.context === "loose" ||
      selected.context === "filmstrip"
    ) {
      const key =
        selected.context === "loose" ? "placements" : "filmstrip_placements";
      layoutChange(null, {
        [key]: rootPhotos(j, selected.context)
          .filter((p) => p.placement_id !== selected.placementId)
          .map((p) => ({
            id: p.placement_id!,
            photo_id: p.id,
            edits: p.edits,
          })),
      });
      select({ type: "hero" });
    }
  }
  async function deleteSource() {
    if (!deletingPhoto || saving.current || uploadBusy || conflicted) return;
    setDeleteError("");
    const beforeSave = revision.current;
    const base = dirty ? await save(false, true) : draftRef.current;
    if (!base) {
      // Deleting needs the saved version first; say why it stopped instead of doing nothing.
      setDeleteError(
        t("The photograph was not deleted because your changes could not be saved first: ", "Das Foto wurde nicht gelöscht, weil deine Änderungen vorher nicht gespeichert werden konnten: ") +
          (saveFailure.current || t("Please try again.", "Bitte versuche es noch einmal.")),
      );
      return;
    }
    if (revision.current !== beforeSave) {
      setDeleteError(t("Your story changed while saving. Please delete again.", "Deine Geschichte hat sich beim Speichern geändert. Bitte lösche noch einmal."));
      return;
    }
    setBusy(true);
    try {
      const next = await api<Journey>(`/photos/${deletingPhoto.id}`, {
        method: "DELETE",
        headers: {
          "X-Composition-Version": String(base.composition_version ?? 0),
          "X-Composition-Journey": base.slug,
        },
      });
      saved.current = next;
      setJourney(next);
      setDirty(false);
      setDeletingPhoto(null);
      if (selected.type === "photo" && selected.id === deletingPhoto.id) {
        if (selected.moduleId) returnToModule();
        else select({ type: "hero" });
      }
      notify(t("Photograph deleted.", "Foto gelöscht."));
    } catch (e) {
      if (e instanceof ApiError && e.code === "composition_conflict") {
        markConflict();
        setDeletingPhoto(null);
      } else {
        setDeleteError((e as Error).message);
        setError((e as Error).message);
      }
    } finally {
      setBusy(false);
    }
  }
  return { module, photo, photoModule, adoptPhotoDates, replacePhoto, removePlacement, deleteSource };
}
