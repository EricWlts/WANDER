import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { t } from "../I18n";
import { moduleDropTarget, moduleScrollSpeed, moduleTransferTarget } from "../moduleDrag";
import type { StageFrame } from "./Stage";

export type Box = { top: number; left: number; width: number; height: number };
/** A place between two modules where „+“ inserts. */
export type InsertSlot = { before: number | null; after: number | null };
export type StageDrop = { id: number; target: number; after: boolean; inside?: boolean };
/** The selected photograph of a module with a fixed format: its crop is dragged right in the picture. */
export type StageCrop = {
  moduleId: number;
  index: number;
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
};
type Slot = InsertSlot & { y: number; left: number; width: number };

const MODULE = '.journal-module[id^="canvas-module-"]';
const idOf = (el: Element) => Number(el.id.replace("canvas-module-", ""));
const isModule = (el: Element | null): el is HTMLElement => !!el?.matches?.(MODULE);

function nextModule(el: Element) {
  let n = el.nextElementSibling;
  while (n && !isModule(n)) n = n.nextElementSibling;
  return n;
}
function previousModule(el: Element) {
  let n = el.previousElementSibling;
  while (n && !isModule(n)) n = n.previousElementSibling;
  return n;
}

/** All insertion places of the canvas, in the coordinates of the preview document's viewport. */
function slotsOf(doc: Document): Slot[] {
  const slots: Slot[] = [];
  for (const m of Array.from(doc.querySelectorAll<HTMLElement>(MODULE))) {
    const r = m.getBoundingClientRect();
    const prev = previousModule(m);
    const y = prev ? (prev.getBoundingClientRect().bottom + r.top) / 2 : r.top;
    slots.push({ y, left: r.left, width: r.width, before: idOf(m), after: prev ? idOf(prev) : null });
    if (!nextModule(m)) slots.push({ y: r.bottom, left: r.left, width: r.width, before: null, after: idOf(m) });
  }
  return slots;
}

/** What photographs dropped at a point of the stage become. */
export type PhotoTarget =
  | { type: "slot"; slot: InsertSlot }
  | { type: "module"; id: number; single: boolean }
  | { type: "cover" };

/** Where on the stage a set of photographs from the light table would land, and what to outline. */
export function photoTargetAt(
  frame: StageFrame,
  clientX: number,
  clientY: number,
): { target: PhotoTarget; box: Box; line: boolean } | null {
  const { doc, scale, sheet } = frame;
  const s = sheet.getBoundingClientRect();
  if (clientX < s.left || clientX > s.right || clientY < Math.max(s.top, 0) || clientY > s.bottom) return null;
  const x = (clientX - s.left) / scale,
    y = (clientY - s.top) / scale;
  const toBox = (r: { top: number; left: number; width: number; height: number }): Box => ({
    top: r.top * scale,
    left: r.left * scale,
    width: r.width * scale,
    height: r.height * scale,
  });
  let best: Slot | null = null;
  for (const slot of slotsOf(doc)) {
    const d = Math.abs(slot.y - y);
    if (d < 18 && (!best || d < Math.abs(best.y - y))) best = slot;
  }
  if (best)
    return {
      target: { type: "slot", slot: { before: best.before, after: best.after } },
      box: toBox({ top: best.y, left: best.left, width: best.width, height: 0 }),
      line: true,
    };
  const hit = doc.elementFromPoint(x, y);
  const module = hit?.closest(MODULE);
  if (module) {
    if (module.matches(".module-text, .module-quote")) return null;
    return {
      target: { type: "module", id: idOf(module), single: module.matches(".module-image, .module-hero") },
      box: toBox(module.getBoundingClientRect()),
      line: false,
    };
  }
  const cover = hit?.closest(".journal-cover");
  if (cover) return { target: { type: "cover" }, box: toBox(cover.getBoundingClientRect()), line: false };
  return null;
}

/**
 * Everything you touch on the stage, in a layer above the preview: label, move, duplicate,
 * delete and the variant arrows of the selected module, the „+“ between modules and the line
 * where a dragged module lands. Fixed size, never scaled with the preview, never cut off.
 */
export function StageOverlay({
  frame,
  selectedId,
  revision,
  labelOf,
  variant,
  canUp,
  canDown,
  compact,
  onUp,
  onDown,
  onDuplicate,
  onRemove,
  onStep,
  onInsert,
  onMove,
  onSelect,
  crop,
  photoDrop,
}: {
  crop: StageCrop | null;
  /** A drag from the light table: where it would land, and the ghost under the pointer. */
  photoDrop: { box: Box | null; line: boolean; x: number; y: number; count: number; label: string | null } | null;
  frame: StageFrame;
  selectedId: number | null;
  revision: unknown;
  labelOf: (id: number) => string | null;
  variant: { index: number; count: number; name: string; customised: boolean } | null;
  canUp: boolean;
  canDown: boolean;
  compact: boolean;
  onUp: () => void;
  onDown: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onStep: (dir: 1 | -1) => void;
  onInsert: (slot: InsertSlot) => void;
  onMove: (drop: StageDrop) => void;
  onSelect: (id: number) => void;
}) {
  const { doc, win, scale, sheet } = frame;
  const [sel, setSel] = useState<Box | null>(null);
  const [hover, setHover] = useState<{ id: number; box: Box } | null>(null);
  const [gap, setGap] = useState<Slot | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; line: Box | null } | null>(null);
  const [cropBox, setCropBox] = useState<Box | null>(null);
  const cropDrag = useRef<{ x: number; y: number; px: number; py: number; pointerId: number } | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  /** The pointer rests on the „+“ (outside the preview): the line stays until it leaves. */
  const onPlus = useRef(false);
  const leaveTimer = useRef(0);
  const hovered = useRef<number | null>(null);
  const dragging = useRef<{ id: number; pointerId: number; x: number; y: number; sx: number; sy: number; drop: StageDrop | null } | null>(null);
  const frameId = useRef(0);
  const box = (r: DOMRect | { top: number; left: number; width: number; height: number }): Box => ({
    top: r.top * scale,
    left: r.left * scale,
    width: r.width * scale,
    height: r.height * scale,
  });
  const measure = () => {
    cancelAnimationFrame(frameId.current);
    frameId.current = requestAnimationFrame(() => {
      const el = selectedId === null ? null : doc.getElementById(`canvas-module-${selectedId}`);
      setSel(el ? box(el.getBoundingClientRect()) : null);
      const host = crop ? doc.getElementById(`canvas-module-${crop.moduleId}`) : null;
      const figure = host
        ? Array.from(host.querySelectorAll("figure, .film-group:not(.film-duplicate) > .film-frame")).filter(
            (f) => f.closest(MODULE) === host,
          )[crop!.index]
        : null;
      const picture = figure?.querySelector("img") ?? figure;
      setCropBox(picture ? box(picture.getBoundingClientRect()) : null);
      const h = hovered.current;
      const hel = h === null || h === selectedId ? null : doc.getElementById(`canvas-module-${h}`);
      setHover(hel && h !== null ? { id: h, box: box(hel.getBoundingClientRect()) } : null);
      const p = pointer.current;
      if (!p || dragging.current) return setGap(null);
      let best: Slot | null = null;
      for (const slot of slotsOf(doc)) {
        const d = Math.abs(slot.y - p.y);
        if (d < 16 && (!best || d < Math.abs(best.y - p.y))) best = slot;
      }
      setGap((g) =>
        g && best && g.before === best.before && g.after === best.after && g.y === best.y ? g : best,
      );
    });
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => {
    const run = () => measureRef.current();
    const move = (e: PointerEvent) => {
      window.clearTimeout(leaveTimer.current);
      pointer.current = { x: e.clientX, y: e.clientY };
      const module = (e.target as Element | null)?.closest?.(MODULE);
      hovered.current = module ? idOf(module) : null;
      run();
    };
    // Leaving the preview towards the „+“ must not take the „+“ away: wait a moment, then clear.
    const leave = () => {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = window.setTimeout(() => {
        if (onPlus.current) return;
        pointer.current = null;
        hovered.current = null;
        run();
      }, 160);
    };
    const observer = new ResizeObserver(run);
    observer.observe(doc.body);
    win.addEventListener("scroll", run, { passive: true });
    win.addEventListener("resize", run);
    doc.addEventListener("pointermove", move, { passive: true });
    doc.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frameId.current);
      window.clearTimeout(leaveTimer.current);
      observer.disconnect();
      win.removeEventListener("scroll", run);
      win.removeEventListener("resize", run);
      doc.removeEventListener("pointermove", move);
      doc.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [doc, win]);
  useEffect(() => measure(), [selectedId, revision, scale, crop?.moduleId, crop?.index]);

  // ── Dragging a module on the stage: the same slots as in the list (moduleDrag.ts). ──
  function dropAt(id: number, y: number, x: number): { drop: StageDrop | null; line: Box | null } {
    const source = doc.getElementById(`canvas-module-${id}`);
    if (!source) return { drop: null, line: null };
    const chapterSource = source.classList.contains("module-chapter");
    const rows = Array.from(doc.querySelectorAll<HTMLElement>(MODULE))
      .filter((m) => m !== source && !source.contains(m))
      .filter((m) => !chapterSource || !m.parentElement?.closest(MODULE))
      .map((m) => {
        const chapter = m.classList.contains("module-chapter");
        const head = chapter && !chapterSource ? m.querySelector(".module-day-heading") : null;
        const r = (head || m).getBoundingClientRect();
        const parent = m.parentElement?.closest(MODULE);
        return { id: idOf(m), top: r.top, bottom: r.bottom, left: r.left, chapter, parent: parent ? idOf(parent) : null };
      });
    const target: StageDrop | null = chapterSource ? moduleDropTarget(rows, id, y) : moduleTransferTarget(rows, id, y, x);
    if (!target) return { drop: null, line: null };
    const el = doc.getElementById(`canvas-module-${target.target}`);
    if (!el) return { drop: target, line: null };
    const head = target.inside ? el.querySelector(".module-day-heading") : null;
    const r = (head || el).getBoundingClientRect();
    const lineY = target.inside || target.after ? r.bottom : r.top;
    return { drop: target, line: box({ top: lineY, left: r.left, width: r.width, height: 0 }) };
  }
  function toDoc(e: { clientX: number; clientY: number }) {
    const s = sheet.getBoundingClientRect();
    return { x: (e.clientX - s.left) / scale, y: (e.clientY - s.top) / scale };
  }
  function startDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    if (selectedId === null || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = { id: selectedId, pointerId: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, drop: null };
    setGap(null);
    let previous = performance.now();
    const tick = (now: number) => {
      const d = dragging.current;
      if (!d) return;
      const s = sheet.getBoundingClientRect();
      const top = Math.max(s.top, 0),
        bottom = Math.min(s.bottom, window.innerHeight);
      const speed = moduleScrollSpeed(d.y, top, bottom);
      if (speed) win.scrollBy({ top: (speed * 2.5 * Math.min(32, now - previous)) / 1000 / scale, behavior: "instant" });
      previous = now;
      if (Math.hypot(d.x - d.sx, d.y - d.sy) < 6) {
        requestAnimationFrame(tick);
        return;
      }
      const p = toDoc({ clientX: d.x, clientY: d.y });
      const { drop, line } = dropAt(d.id, p.y, p.x);
      d.drop = drop;
      setDrag({ id: d.id, x: d.x - s.left, y: d.y - s.top, line });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function moveDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = dragging.current;
    if (!d || d.pointerId !== e.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
  }
  function endDrag(e: ReactPointerEvent<HTMLButtonElement>, commit: boolean) {
    const d = dragging.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragging.current = null;
    setDrag(null);
    // A click on the grip is no move: only a real drag commits the shown place.
    if (commit && d.drop && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) >= 6) onMove(d.drop);
  }
  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dragging.current) {
        e.preventDefault();
        e.stopPropagation();
        dragging.current = null;
        setDrag(null);
      }
    };
    window.addEventListener("keydown", cancel, true);
    doc.addEventListener("keydown", cancel, true);
    return () => {
      window.removeEventListener("keydown", cancel, true);
      doc.removeEventListener("keydown", cancel, true);
    };
  }, [doc]);

  const view = win.innerHeight * scale;
  const label = selectedId === null ? null : labelOf(selectedId);
  // The toolbar stays in sight while the module is: it rests at the top edge of the stage.
  const barTop = sel ? Math.min(Math.max(sel.top + 8, 8), Math.max(8, sel.top + sel.height - 44)) : 0;
  const shown = !!sel && sel.top + sel.height > 40 && sel.top < view - 40;
  return (
    <div className="stage-layer" aria-hidden={false}>
      {hover && !drag && (
        <button
          type="button"
          className="stage-hover-label"
          style={{ top: Math.max(hover.box.top + 8, 8), left: hover.box.left + 8 }}
          onClick={() => onSelect(hover.id)}
          onPointerEnter={() => {
            onPlus.current = true;
            window.clearTimeout(leaveTimer.current);
          }}
          onPointerLeave={() => {
            onPlus.current = false;
          }}
          tabIndex={-1}
        >
          {labelOf(hover.id)}
        </button>
      )}
      {gap && !drag && !photoDrop && (
        <div
          className="stage-insert"
          style={{ top: gap.y * scale, left: gap.left * scale, width: gap.width * scale }}
          onPointerEnter={() => {
            onPlus.current = true;
            window.clearTimeout(leaveTimer.current);
          }}
          onPointerLeave={() => {
            onPlus.current = false;
            leaveTimer.current = window.setTimeout(() => {
              pointer.current = null;
              setGap(null);
            }, 160);
          }}
        >
          <button
            type="button"
            aria-label={t("Insert module here", "Hier Modul einfügen")}
            title={t("Insert module here", "Hier Modul einfügen")}
            onClick={() => {
              onInsert({ before: gap.before, after: gap.after });
              onPlus.current = false;
            }}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {crop && cropBox && (
        <div
          className="stage-crop"
          role="group"
          aria-label={t("Drag to adjust the crop", "Ziehen, um den Ausschnitt anzupassen")}
          title={t("Drag to adjust the crop", "Ziehen, um den Ausschnitt anzupassen")}
          style={{ top: cropBox.top, left: cropBox.left, width: cropBox.width, height: cropBox.height }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            cropDrag.current = { x: e.clientX, y: e.clientY, px: crop.x, py: crop.y, pointerId: e.pointerId };
          }}
          onPointerMove={(e) => {
            const d = cropDrag.current;
            if (!d || d.pointerId !== e.pointerId) return;
            const clamp = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
            crop.onChange(
              clamp(d.px - ((e.clientX - d.x) / cropBox.width) * 100),
              clamp(d.py - ((e.clientY - d.y) / cropBox.height) * 100),
            );
          }}
          onPointerUp={() => (cropDrag.current = null)}
          onPointerCancel={() => (cropDrag.current = null)}
        >
          <span className="stage-crop-focus" style={{ left: `${crop.x}%`, top: `${crop.y}%` }} />
        </div>
      )}
      {sel && shown && label && (
        <div
          className={`stage-toolbar ${compact ? "is-compact" : ""}`}
          role="toolbar"
          aria-label={t("Module actions", "Modulaktionen")}
          style={{ top: barTop, left: sel.left + 8, width: Math.max(0, sel.width - 16) }}
        >
          <div className="stage-toolbar-main">
            <button
              type="button"
              className="stage-grip"
              aria-label={`${t("Move module", "Modul verschieben")}: ${label}`}
              title={t("Drag to move (⌥↑ ⌥↓)", "Ziehen zum Verschieben (⌥↑ ⌥↓)")}
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, true)}
              onPointerCancel={(e) => endDrag(e, false)}
            >
              <GripVertical size={15} aria-hidden="true" />
              <span>{label}</span>
            </button>
            <button type="button" disabled={!canUp} aria-label={t("Move up", "Nach oben")} title={t("Move up (⌥↑)", "Nach oben (⌥↑)")} onClick={onUp}>
              <ArrowUp size={15} aria-hidden="true" />
            </button>
            <button type="button" disabled={!canDown} aria-label={t("Move down", "Nach unten")} title={t("Move down (⌥↓)", "Nach unten (⌥↓)")} onClick={onDown}>
              <ArrowDown size={15} aria-hidden="true" />
            </button>
            <button type="button" aria-label={t("Duplicate module", "Modul duplizieren")} title={t("Duplicate (⌘D)", "Duplizieren (⌘D)")} onClick={onDuplicate}>
              <Copy size={15} aria-hidden="true" />
            </button>
            <button type="button" className="stage-delete" aria-label={t("Delete module", "Modul löschen")} title={t("Delete (⌫)", "Löschen (⌫)")} onClick={onRemove}>
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
          {variant && variant.count > 1 && (
            <div className="stage-variants" role="group" aria-label={t("Variants", "Varianten")}>
              <button type="button" aria-label={t("Previous variant", "Vorige Variante")} title={t("Previous variant (←)", "Vorige Variante (←)")} onClick={() => onStep(-1)}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span role="status">
                {t(`${variant.index + 1} of ${variant.count}`, `${variant.index + 1} von ${variant.count}`)}
                <em>{variant.customised ? t("Customised", "Angepasst") : variant.name}</em>
              </span>
              <button type="button" aria-label={t("Next variant", "Nächste Variante")} title={t("Next variant (→)", "Nächste Variante (→)")} onClick={() => onStep(1)}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
      {photoDrop?.box &&
        (photoDrop.line ? (
          <div className="stage-drop-line" style={{ top: photoDrop.box.top, left: photoDrop.box.left, width: photoDrop.box.width }} />
        ) : (
          <div
            className="stage-photo-target"
            style={{ top: photoDrop.box.top, left: photoDrop.box.left, width: photoDrop.box.width, height: photoDrop.box.height }}
          >
            {photoDrop.label && <span>{photoDrop.label}</span>}
          </div>
        ))}
      {photoDrop && (
        <div className="stage-drag-ghost" style={{ top: photoDrop.y, left: photoDrop.x }}>
          {photoDrop.count === 1 ? t("1 photograph", "1 Foto") : t(`${photoDrop.count} photographs`, `${photoDrop.count} Fotos`)}
        </div>
      )}
      {drag?.line && (
        <div className="stage-drop-line" style={{ top: drag.line.top, left: drag.line.left, width: drag.line.width }} />
      )}
      {drag && (
        <div className="stage-drag-ghost" style={{ top: drag.y, left: drag.x }}>
          {labelOf(drag.id)}
        </div>
      )}
    </div>
  );
}
