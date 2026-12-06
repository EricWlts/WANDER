import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { toast } from "sonner";
import { initialLayoutFor } from "../editorPresets";
import { t } from "../I18n";
import { formOf } from "../journeyForm";
import { moduleNames, type Selection } from "../JournalCanvas";
import { placementsFor } from "../journalModel";
import { removeModuleFromDraft, selectionAfterModuleRemoval } from "../moduleDeletion";
import type { Chapter, Journey } from "../types";
import type { InsertSlot } from "./StageOverlay";
import type { useComposition } from "./useComposition";
import type { EditorTab } from "./useStageSelection";

/**
 * What you do to modules: add (at the „+“, after the selection or at the end), delete with
 * „Rückgängig“, duplicate, step through the history; and taking in fresh uploads.
 */
export function useModuleActions({
  comp,
  selected,
  select,
  insertAt,
  setInsertAt,
  setPicker,
  setTab,
  setAddTarget,
  cancelDrag,
  imageReturn,
}: {
  comp: ReturnType<typeof useComposition>;
  selected: Selection;
  select: Dispatch<SetStateAction<Selection>>;
  insertAt: InsertSlot | null;
  setInsertAt: (slot: InsertSlot | null) => void;
  setPicker: (open: boolean) => void;
  setTab: (tab: EditorTab) => void;
  setAddTarget: Dispatch<SetStateAction<number | null>>;
  cancelDrag: () => void;
  imageReturn: MutableRefObject<{ moduleId: number; inspectorY: number; placementId?: string } | null>;
}) {
  const { journey, draftRef, change, revision, saved, setJourney, undo, redo } = comp;
  function stepBack() {
    const next = undo();
    if (next) keepSelection(next.chapters);
    return !!next;
  }
  function stepForward() {
    const next = redo();
    if (next) keepSelection(next.chapters);
    return !!next;
  }
  function nextModuleId() {
    return (
      Math.min(
        -Date.now(),
        ...(draftRef.current?.chapters.map((c) => c.id) || []),
      ) - 1
    );
  }
  function add(kind: Chapter["kind"], slot: InsertSlot | null = insertAt) {
    if (!journey) return;
    const list = [...journey.chapters];
    // Where it goes: the „+“ on the stage, else right after the selected module, else at the end.
    let ref = slot
      ? list.find((c) => c.id === (slot.before ?? slot.after))
      : selected.type === "module"
        ? list.find((c) => c.id === selected.id)
        : undefined;
    let after = slot ? slot.before === null : true;
    if (kind === "chapter" && ref?.layout?.parent_id) {
      // Days never sit inside a day: the new day follows the day around the reference.
      ref = list.find((c) => c.id === ref?.layout?.parent_id) ?? ref;
      after = true;
    }
    let index = list.length;
    if (ref) {
      index = list.indexOf(ref) + (after ? 1 : 0);
      if (after && ref.kind === "chapter" && !slot)
        while (index < list.length && list[index].layout?.parent_id === ref.id) index++;
      if (after && ref.kind === "chapter" && slot)
        index = Math.max(index, ...list.map((c, i) => (c.layout?.parent_id === ref!.id ? i + 1 : 0)));
    }
    const day = kind !== "chapter" ? ref?.layout?.parent_id : undefined;
    const c: Chapter = {
      id: nextModuleId(),
      kind,
      title: kind === "chapter" && formOf(journey) !== "journey" ? t("Chapter", "Kapitel") : t(...moduleNames[kind]),
      date: kind === "chapter" ? journey.start_date : "",
      story: "",
      quote: "",
      position: journey.chapters.length,
      reveal: {
        effect: kind === "text" || kind === "quote" ? "none" : "fade",
        duration: 1000,
      },
      gallery_mode: "editorial",
      layout: {
        edition: "inherit",
        ...initialLayoutFor(kind),
        ...(day ? { parent_id: day } : {}),
        ...(kind === "pair" ? { columns: 2 } : {}),
        ...(kind === "wall" ? { wall_mode: "balanced" as const, gap: 12 } : {}),
        ...(kind === "hero" ? { parallax: true, title_style: "overlay" } : {}),
        show_title: ![
          "image",
          "pair",
          "rail",
          "filmstrip",
          "wall",
          "gallery",
        ].includes(kind),
      },
    };
    list.splice(index, 0, c);
    change({ chapters: list });
    select({ type: "module", id: c.id });
    setInsertAt(null);
    setPicker(false);
    setTab("settings");
  }
  function keepSelection(chapters: Chapter[]) {
    select((active) =>
      (active.type === "module" && !chapters.some((c) => c.id === active.id)) ||
      (active.type === "photo" && active.moduleId !== undefined && active.moduleId !== null &&
        !chapters.some((c) => c.id === active.moduleId))
        ? { type: "hero" }
        : active,
    );
  }
  function requestModuleRemoval(id: number, _trigger: HTMLElement | null, navigator = false) {
    remove(id, navigator);
  }
  function remove(id: number, navigator = false) {
    cancelDrag();
    const current = draftRef.current;
    if (!current) return;
    const visible = current.chapters.filter((c) => !c.layout?.parent_id).flatMap((c) =>
      [c, ...current.chapters.filter((child) => child.layout?.parent_id === c.id)],
    );
    const index = visible.findIndex((c) => c.id === id);
    const neighbor = visible[index + 1] || visible[index - 1];
    const next = removeModuleFromDraft(current, id);
    if (next !== current) {
      draftRef.current = next;
      change({ chapters: next.chapters, photos: next.photos });
      select((active) => selectionAfterModuleRemoval(active, id));
      if (imageReturn.current?.moduleId === id) imageReturn.current = null;
      setAddTarget((target) => target === id ? null : target);
      const after = revision.current;
      toast(t("Module deleted", "Modul gelöscht"), {
        id: "module-deleted",
        action: {
          label: t("Undo", "Rückgängig"),
          onClick: () => {
            if (revision.current === after) stepBack();
            else
              toast(t("Changed since – ⌘Z steps back one change at a time.", "Inzwischen geändert – ⌘Z geht Schritt für Schritt zurück."), {
                id: "module-deleted",
              });
          },
        },
      });
    }
    if (window.innerWidth < 760) setTab("modules");
    requestAnimationFrame(() => {
      const target = navigator && neighbor
        ? document.querySelector<HTMLButtonElement>(
            `.module-navigator [data-module-id="${neighbor.id}"] > .module-delete-button`,
          )
        : document.querySelector<HTMLButtonElement>(".module-navigator .cover-nav");
      target?.focus({ preventScroll: true });
    });
  }
  function duplicate(c: Chapter) {
    if (!journey) return;
    const copy = {
      ...c,
      id: nextModuleId(),
      layout: {
        ...c.layout,
        placements: placementsFor(c, journey).map((f) => ({
          ...f,
          id: crypto.randomUUID(),
        })),
      },
    };
    const list = [...journey.chapters];
    const children =
      c.kind === "chapter"
        ? journey.chapters
            .filter((child) => child.layout?.parent_id === c.id)
            .map((child, index) => ({
              ...child,
              id: copy.id - index - 1,
              layout: {
                ...child.layout,
                parent_id: copy.id,
                placements: placementsFor(child, journey).map((f) => ({
                  ...f,
                  id: crypto.randomUUID(),
                })),
              },
            }))
        : [];
    list.splice(list.findIndex((m) => m.id === c.id) + 1, 0, copy, ...children);
    change({ chapters: list });
    select({ type: "module", id: copy.id });
  }
  function uploaded(value: Journey) {
    saved.current = value;
    setJourney((j) =>
      j
        ? {
            ...j,
            photos: [
              ...j.photos,
              ...value.photos.filter((p) => !j.photos.some((old) => old.id === p.id)),
            ],
            chapters: j.chapters.map((c) => {
              const added = value.photos.filter(
                (p) =>
                  p.chapter_id === c.id &&
                  !j.photos.some((old) => old.id === p.id),
              );
              if (c.layout?.placements && added.length) {
                const server = value.chapters.find((m) => m.id === c.id);
                return {
                  ...c,
                  layout: {
                    ...c.layout,
                    placements: [
                      ...c.layout.placements,
                      ...(server?.layout?.placements || []).filter((f) =>
                        added.some((p) => p.id === f.photo_id),
                      ),
                    ],
                  },
                };
              }
              return c.layout?.photo_ids && added.length
                ? {
                    ...c,
                    layout: {
                      ...c.layout,
                      photo_ids: [
                        ...c.layout.photo_ids,
                        ...added.map((p) => p.id),
                      ],
                    },
                  }
                : c;
            }),
            cover_id: j.cover_id ?? value.cover_id,
            cover: j.cover || value.cover,
            composition_version: value.composition_version,
            has_unpublished_changes: value.has_unpublished_changes,
          }
        : value,
    );
  }
  return { stepBack, stepForward, nextModuleId, add, keepSelection, requestModuleRemoval, remove, duplicate, uploaded };
}
