import { startTransition, useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { modulePhotos, type Selection } from "../JournalCanvas";
import { rootPhotos } from "../journalModel";
import type { Journey } from "../types";
import { motionIsOff } from "./useEditorKeys";

export type EditorTab = "canvas" | "modules" | "settings";

/**
 * Selecting things in the editor: from the stage, the list, the right column or the keyboard.
 * A click on the stage never moves the stage; a selection from elsewhere scrolls only the stage,
 * and only when the module is out of sight. A photo of a module remembers the module, so the
 * path (or Esc) leads back to it.
 */
export function useStageSelection({
  journey,
  selected,
  select,
  tab,
  setTab,
  previewReturn,
  sheetSnap,
}: {
  journey: Journey | null;
  selected: Selection;
  select: Dispatch<SetStateAction<Selection>>;
  tab: EditorTab;
  setTab: (tab: EditorTab) => void;
  previewReturn: number;
  /** Phone: the resting height of the sheet over the stage (half or full). */
  sheetSnap: number;
}) {
  const selectSource = useRef<"stage" | "panel">("panel");
  function selectFrom(source: "stage" | "panel", next: Selection) {
    selectSource.current = source;
    // A selection re-renders the settings column: as a transition it never blocks the next input.
    startTransition(() => select(next));
  }
  const imageReturn = useRef<{
      moduleId: number;
      inspectorY: number;
      placementId?: string;
    } | null>(null),
    restoring = useRef(false);
  function restoreModule() {
    const back = imageReturn.current;
    if (!back) return;
    restoring.current = true;
    select({ type: "module", id: back.moduleId });
    setTab("settings");
    requestAnimationFrame(() => {
      const panel = document.querySelector(".module-inspector");
      if (panel) panel.scrollTop = back.inspectorY;
      if (back.placementId)
        document
          .querySelector<HTMLButtonElement>(
            `[data-placement-id="${back.placementId}"]`,
          )
          ?.focus({ preventScroll: true });
    });
    imageReturn.current = null;
  }
  useEffect(() => {
    if (restoring.current) {
      restoring.current = false;
      return;
    }
    const source = selectSource.current;
    selectSource.current = "panel";
    if (source === "stage") return;
    // Phone: with the sheet at full height the stage is hidden; at half height it scrolls above it.
    if (innerWidth <= 760 && tab !== "canvas" && sheetSnap >= 1) return;
    const frame = requestAnimationFrame(() => {
      const doc =
        document.querySelector<HTMLIFrameElement>(
          ".preview-frame",
        )?.contentDocument;
      if (!doc) return;
      const moduleId =
        selected.type === "module"
          ? selected.id
          : selected.type === "photo"
            ? selected.moduleId
            : undefined;
      let target: Element | null =
        moduleId !== undefined
          ? doc.getElementById(`canvas-module-${moduleId}`)
          : doc.querySelector(
              selected.type === "intro"
                ? ".journal-intro"
                : selected.type === "photo" && selected.context === "loose"
                  ? ".journal-loose"
                  : selected.type === "photo" &&
                      selected.context === "filmstrip"
                    ? ".journal-canvas > .filmstrip-section"
                    : ".journal-cover",
            );
      if (
        target &&
        selected.type === "photo" &&
        selected.placementId &&
        moduleId !== undefined &&
        journey
      ) {
        const chapter = journey.chapters.find((c) => c.id === moduleId);
        const index = chapter
          ? modulePhotos(chapter, journey).findIndex(
              (p) => p.placement_id === selected.placementId,
            )
          : -1;
        const figures = Array.from(
          target.querySelectorAll(
            "figure, .film-group:not(.film-duplicate) > .film-frame",
          ),
        ).filter((figure) => figure.closest(".journal-module") === target);
        if (index >= 0) target = figures[index] || target;
      }
      if (
        target &&
        selected.type === "photo" &&
        selected.placementId &&
        !moduleId &&
        journey &&
        (selected.context === "loose" || selected.context === "filmstrip")
      ) {
        const index = rootPhotos(journey, selected.context).findIndex(
          (p) => p.placement_id === selected.placementId,
        );
        if (index >= 0)
          target =
            target.querySelectorAll(
              "figure, .film-group:not(.film-duplicate) > .film-frame",
            )[index] || target;
      }
      const win = doc.defaultView;
      if (!target || !win) return;
      // Only the stage scrolls, never the page around it, and only when the module is out of sight.
      const r = target.getBoundingClientRect();
      // The part of the stage the sheet leaves free, in the preview document's pixels.
      const sheet = innerWidth <= 760 && tab !== "canvas" ? document.querySelector(".editor-sheet") : null;
      const frame = win.frameElement?.getBoundingClientRect();
      const view =
        sheet && frame && frame.height
          ? Math.max(120, Math.min(win.innerHeight, ((sheet.getBoundingClientRect().top - frame.top) * win.innerHeight) / frame.height))
          : win.innerHeight;
      const seen = Math.min(r.bottom, view) - Math.max(r.top, 0);
      if (seen >= Math.min(r.height, view) * 0.6) return;
      const top = win.scrollY + r.top - (sheet ? 16 : r.height < view ? (view - r.height) / 2 : 48);
      win.scrollTo({ top: Math.max(0, top), behavior: motionIsOff() ? "instant" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, tab, previewReturn, sheetSnap]);
  const selectionKey =
    selected.type === "module"
      ? `m${selected.id}`
      : selected.type === "photo"
        ? `p${selected.placementId ?? selected.id}`
        : selected.type;
  useEffect(() => {
    // A new selection starts the right column at its top (returning from a photo restores it).
    document.querySelectorAll(".module-inspector, .module-inspector .inspector-body").forEach((el) => {
      el.scrollTop = 0;
    });
  }, [selectionKey]);
  /** Selecting a photo of a module remembers the module, so the path (or Esc) leads back to it. */
  const selectCanvas = (s: Selection, source: "stage" | "panel" = "panel") => {
    if (s.type === "photo" && s.moduleId && (selected.type !== "photo" || !imageReturn.current))
      imageReturn.current = {
        moduleId: s.moduleId,
        placementId: s.placementId,
        inspectorY: document.querySelector(".module-inspector")?.scrollTop || 0,
      };
    selectFrom(source, s);
    // Phone: a tap on the stage selects; „Bearbeiten“ opens the settings.
    if (!(source === "stage" && innerWidth <= 760)) startTransition(() => setTab("settings"));
  };
  function returnToModule() {
    const back = imageReturn.current;
    if (back && selected.type === "photo" && selected.moduleId === back.moduleId) restoreModule();
    else if (selected.type === "photo" && selected.moduleId) {
      imageReturn.current = null;
      select({ type: "module", id: selected.moduleId });
      setTab("settings");
    } else restoreModule();
  }
  return { selectFrom, selectCanvas, returnToModule, imageReturn };
}
