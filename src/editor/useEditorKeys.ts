import { useCallback, useEffect, useRef } from "react";
import { stepVariant, type StylePreset } from "../editorPresets";
import type { Selection } from "../JournalCanvas";
import type { Chapter, Journey } from "../types";

/** Where arrow keys and ⌘Z belong to something else: typing, dialogs, controls with own arrows. */
export const OWN_KEYS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], dialog, .modal, [role="tablist"], [role="radiogroup"], [role="slider"], [role="listbox"], [role="menu"], .photo-rail-shell';

/** Arrow left/right browse the variants of the selected module. */
function variantKey(e: KeyboardEvent): 1 | -1 | null {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return null;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return null;
  const target = e.target instanceof Element ? e.target : null;
  if (target?.closest(OWN_KEYS)) return null;
  return e.key === "ArrowRight" ? 1 : -1;
}

type EditorKey = "panels" | "undo" | "redo" | "duplicate" | "delete" | "previous" | "next" | "up" | "down" | "escape";
/**
 * Editor shortcuts outside text fields and dialogs: ⌘Z / ⇧⌘Z, ⌘D, Delete, ↑/↓ (select), ⌥↑/⌥↓ (move),
 * Escape (one level up). ←/→, F and ⌘S are handled elsewhere.
 */
export function editorKey(e: KeyboardEvent): EditorKey | null {
  if (e.defaultPrevented) return null;
  const target = e.target instanceof Element ? e.target : null;
  if (target?.closest(OWN_KEYS)) return null;
  const mod = e.metaKey || e.ctrlKey,
    key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mod && !e.altKey) {
    if (e.code === "Backslash" || key === "\\") return "panels";
    if (key === "z") return e.shiftKey ? "redo" : "undo";
    if (key === "y" && !e.shiftKey) return "redo";
    if (key === "d" && !e.shiftKey) return "duplicate";
    return null;
  }
  if (mod || e.shiftKey) return null;
  if (key === "ArrowUp") return e.altKey ? "up" : "previous";
  if (key === "ArrowDown") return e.altKey ? "down" : "next";
  if (e.altKey) return null;
  if (key === "Delete" || key === "Backspace") return "delete";
  if (key === "Escape") return document.querySelector('[role="dialog"], dialog[open], .modal') ? null : "escape";
  return null;
}


export function motionIsOff() {
  return (
    document.documentElement.dataset.motion === "off" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Keyboard target for the preview (F toggles, Esc returns): never while typing or inside a dialog. */
function previewKey(e: KeyboardEvent): "toggle" | "exit" | null {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return null;
  const target = e.target instanceof Element ? e.target : null;
  if (target?.closest('[role="dialog"], dialog, .modal')) return null;
  if (e.key === "Escape") return document.querySelector('[role="dialog"], dialog[open], .modal') ? null : "exit";
  if (e.key !== "f" && e.key !== "F") return null;
  if (target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return null;
  return "toggle";
}

/** Modules in the order of the page: days with the modules inside them. */
export function pageOrder(chapters: Chapter[]) {
  return chapters
    .filter((c) => !c.layout?.parent_id || !chapters.some((p) => p.id === c.layout?.parent_id))
    .flatMap((c) => [c, ...chapters.filter((child) => child.layout?.parent_id === c.id)]);
}

export type KeyContext = {
  journey: Journey | null;
  selected: Selection;
  /** Editing (not the preview) is on screen. */
  active: boolean;
  previewing: boolean;
  dragging: boolean;
  undo: () => void;
  redo: () => void;
  duplicate: (module: Chapter) => void;
  remove: (id: number) => void;
  reorder: (id: number, dir: number) => void;
  select: (next: Selection) => void;
  returnToModule: () => void;
  togglePanels: () => void;
  switchVariant: (id: number, preset: StylePreset) => void;
  openPreview: () => void;
  closePreview: () => void;
};

/** Escape climbs the path in the right column: photo › module › day › story. */
function selectParent(k: KeyContext) {
  const { selected, journey } = k;
  if (selected.type === "photo" && selected.moduleId) {
    k.returnToModule();
    return true;
  }
  if (selected.type === "module") {
    const parent = journey?.chapters.find((c) => c.id === selected.id)?.layout?.parent_id;
    k.select(parent && journey?.chapters.some((c) => c.id === parent) ? { type: "module", id: parent } : { type: "hero" });
    return true;
  }
  if (selected.type === "photo" || selected.type === "intro") {
    k.select({ type: "hero" });
    return true;
  }
  return false;
}

function handleKey(k: KeyContext, e: KeyboardEvent) {
  const { journey, selected } = k;
  if (k.active && journey) {
    const action = editorKey(e);
    const current = selected.type === "module" ? journey.chapters.find((c) => c.id === selected.id) : undefined;
    let handled = false;
    if (action === "panels") {
      k.togglePanels();
      handled = true;
    } else if (action === "undo") {
      k.undo();
      handled = true;
    } else if (action === "redo") {
      k.redo();
      handled = true;
    } else if (action === "duplicate" && current) {
      k.duplicate(current);
      handled = true;
    } else if (action === "delete" && current) {
      k.remove(current.id);
      handled = true;
    } else if ((action === "up" || action === "down") && current) {
      k.reorder(current.id, action === "up" ? -1 : 1);
      handled = true;
    } else if (action === "previous" || action === "next") {
      const order = pageOrder(journey.chapters);
      const at = current
        ? order.findIndex((c) => c.id === current.id)
        : selected.type === "photo" && selected.moduleId
          ? order.findIndex((c) => c.id === selected.moduleId)
          : -1;
      const to = action === "next" ? at + 1 : at - 1;
      if (to >= 0 && to < order.length) k.select({ type: "module", id: order[to].id });
      else if (to < 0) k.select({ type: "hero" });
      handled = true;
    } else if (action === "escape" && !k.dragging) handled = selectParent(k);
    if (handled) {
      e.preventDefault();
      return;
    }
    const dir = variantKey(e);
    const next = current && dir ? stepVariant(current.layout, current.kind, dir) : null;
    if (current && next) {
      e.preventDefault();
      k.switchVariant(current.id, next);
      return;
    }
  }
  const preview = previewKey(e);
  if (!preview) return;
  if (preview === "exit") {
    if (k.previewing) k.closePreview();
    return;
  }
  e.preventDefault();
  if (k.previewing) k.closePreview();
  else k.openPreview();
}

/**
 * The editor's keyboard: shortcuts on the page and inside the stage (whose document forwards
 * its keys here). The context is read at key time, so it is always the newest.
 */
export function useEditorKeys(context: () => KeyContext) {
  const ref = useRef(context);
  ref.current = context;
  const onKey = useCallback((e: KeyboardEvent) => handleKey(ref.current(), e), []);
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);
  return onKey;
}
