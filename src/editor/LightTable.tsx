import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Plus, Upload as UploadIcon } from "lucide-react";
import { t } from "../I18n";
import type { Photo } from "../types";

/**
 * „Leuchttisch“ unter der Bühne: the photographs that have no place yet, as a dark contact sheet.
 * Select (click, ⇧-click for a range), drag onto the stage, or insert after the selected module.
 */
export function LightTable({
  photos,
  open,
  setOpen,
  canInsert,
  onInsert,
  onDrag,
  onDrop,
  upload,
}: {
  photos: Photo[];
  open: boolean;
  setOpen: (open: boolean) => void;
  canInsert: boolean;
  onInsert: (ids: number[]) => void;
  /** Position of a dragged set of photographs (client coordinates), or null when it ends. */
  onDrag: (drag: { ids: number[]; x: number; y: number } | null) => void;
  /** Released over the stage: the host decides what it becomes. */
  onDrop: (ids: number[], x: number, y: number) => void;
  upload: ReactNode;
}) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [uploading, setUploading] = useState(false);
  const anchor = useRef<number | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; pointerId: number; active: boolean; ids: number[] } | null>(null);
  const empty = photos.length === 0;
  // Photographs that found a place leave the selection.
  useEffect(() => {
    setChosen((ids) => {
      const next = ids.filter((id) => photos.some((p) => p.id === id));
      return next.length === ids.length ? ids : next;
    });
  }, [photos]);
  // A table without photographs closes; a returning photograph does not reopen it by itself.
  useEffect(() => {
    if (empty && open && !uploading) setOpen(false);
  }, [empty]);
  function pick(id: number, range: boolean) {
    const at = photos.findIndex((p) => p.id === id);
    if (range && anchor.current !== null) {
      const from = photos.findIndex((p) => p.id === anchor.current);
      if (from >= 0) {
        const [a, b] = from < at ? [from, at] : [at, from];
        const span = photos.slice(a, b + 1).map((p) => p.id);
        setChosen((ids) => [...ids.filter((x) => !span.includes(x)), ...span]);
        return;
      }
    }
    anchor.current = id;
    setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
  const ordered = (ids: number[]) => photos.filter((p) => ids.includes(p.id)).map((p) => p.id);
  const down = (e: ReactPointerEvent<HTMLButtonElement>, id: number) => {
    if (e.button !== 0) return;
    gesture.current = {
      id,
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      active: false,
      ids: chosen.includes(id) ? ordered(chosen) : [id],
    };
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (!g.active) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
      g.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    onDrag({ ids: g.ids, x: e.clientX, y: e.clientY });
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.pointerId !== e.pointerId) return;
    if (g.active) {
      onDrag(null);
      onDrop(g.ids, e.clientX, e.clientY);
    } else pick(g.id, e.shiftKey);
  };
  const cancel = () => {
    if (gesture.current?.active) onDrag(null);
    gesture.current = null;
  };
  const count = photos.length;
  return (
    <section className={`light-table ${open ? "is-open" : ""}`} aria-label={t("Light table", "Leuchttisch")}>
      <header className="light-table-head">
        <button type="button" className="light-table-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
          <span>
            {empty
              ? t("Every photograph has its place", "Alle Fotos haben ihren Platz")
              : count === 1
                ? t("1 photograph is waiting", "1 Foto wartet noch")
                : t(`${count} photographs are waiting`, `${count} Fotos warten noch`)}
          </span>
        </button>
        {open && chosen.length > 0 && (
          <button
            type="button"
            className="light-table-action"
            disabled={!canInsert}
            onClick={() => {
              onInsert(ordered(chosen));
              setChosen([]);
            }}
          >
            <Plus size={15} aria-hidden="true" />
            {t("Insert after selected module", "Nach gewähltem Modul einfügen")}
            <small>{chosen.length}</small>
          </button>
        )}
        <button
          type="button"
          className="light-table-action"
          aria-expanded={uploading}
          onClick={() => {
            setUploading(!uploading);
            if (!open) setOpen(true);
          }}
        >
          <UploadIcon size={15} aria-hidden="true" />
          {t("Upload", "Hochladen")}
        </button>
      </header>
      {open && uploading && <div className="light-table-upload">{upload}</div>}
      {open && !empty && (
        <div className="light-table-sheet" role="listbox" aria-multiselectable="true" aria-label={t("Photographs without a place", "Fotos ohne Platz")}>
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={chosen.includes(p.id)}
              aria-label={`${t("Photograph", "Foto")} ${i + 1}`}
              className="light-table-frame"
              style={{ aspectRatio: p.width && p.height ? `${p.width} / ${p.height}` : undefined }}
              onPointerDown={(e) => down(e, p.id)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={cancel}
              onLostPointerCapture={cancel}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  pick(p.id, e.shiftKey);
                }
              }}
            >
              <img src={p.url} srcSet={p.srcset || undefined} sizes="120px" alt="" loading="lazy" decoding="async" draggable={false} />
              <span className="light-table-no">{String(i + 1).padStart(2, "0")}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
