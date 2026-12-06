import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Modal, Picture } from "../components";
import { t } from "../I18n";
import { waitingPhotos } from "../journalModel";
import type { Journey, Photo } from "../types";

/**
 * „Fotosammlung“: every photograph of the story, dark like „Modul hinzufügen“, in an even grid.
 * Drag to reorder (Alt+arrows with the keyboard); photographs without a place are marked and can
 * be shown on their own.
 */
export function LibraryDialog({
  journey: j,
  upload,
  busy,
  onClose,
  onEdit,
  onDelete,
  onReorder,
}: {
  journey: Journey;
  upload: ReactNode;
  busy: boolean;
  onClose: () => void;
  onEdit: (photo: Photo) => void;
  onDelete: (photo: Photo) => void;
  onReorder: (photos: Photo[]) => void;
}) {
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  const waiting = new Set(waitingPhotos(j).map((p) => p.id));
  const shown = onlyWaiting ? j.photos.filter((p) => waiting.has(p.id)) : j.photos;
  const grid = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number; pointerId: number; active: boolean } | null>(null);
  const [drag, setDrag] = useState<{ id: number; target: number | null } | null>(null);
  const move = (id: number, to: number) => {
    const list = j.photos.filter((p) => p.id !== id);
    const photo = j.photos.find((p) => p.id === id);
    if (!photo) return;
    list.splice(Math.max(0, Math.min(list.length, to)), 0, photo);
    if (list.some((p, i) => p !== j.photos[i])) onReorder(list);
  };
  const targetAt = (x: number, y: number) => {
    const item = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-photo-id]");
    return item && grid.current?.contains(item) ? Number(item.dataset.photoId) : null;
  };
  const down = (e: ReactPointerEvent<HTMLButtonElement>, id: number) => {
    if (e.button !== 0) return;
    gesture.current = { id, x: e.clientX, y: e.clientY, pointerId: e.pointerId, active: false };
  };
  const pointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (!g.active) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
      g.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDrag({ id: g.id, target: targetAt(e.clientX, e.clientY) });
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>, photo: Photo) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.pointerId !== e.pointerId) return;
    if (!g.active) return onEdit(photo);
    const target = targetAt(e.clientX, e.clientY);
    setDrag(null);
    if (target !== null && target !== g.id) move(g.id, j.photos.findIndex((p) => p.id === target));
  };
  const keys = (e: KeyboardEvent<HTMLButtonElement>, index: number, photo: Photo) => {
    if (!e.altKey || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    move(photo.id, index + dir);
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLButtonElement>(`[data-photo-id="${photo.id}"] .collection-photo`)?.focus(),
    );
  };
  return (
    <Modal title={t("Photographs", "Fotosammlung")} onClose={onClose} className="collection-modal library-dialog">
      <h2>{t("The photographs.", "Die Fotosammlung.")}</h2>
      <p>
        {t(
          "One collection for every day and module. Drag to reorder; Alt + arrow keys work too.",
          "Eine Sammlung für alle Tage und Module. Ziehen zum Sortieren; Alt + Pfeiltasten gehen auch.",
        )}
      </p>
      {upload}
      <div className="library-filter" role="group" aria-label={t("Show", "Zeigen")}>
        <button type="button" aria-pressed={!onlyWaiting} onClick={() => setOnlyWaiting(false)}>
          {t("All", "Alle")} <small>{j.photos.length}</small>
        </button>
        <button type="button" aria-pressed={onlyWaiting} onClick={() => setOnlyWaiting(true)}>
          {t("Not used yet", "Noch nicht verwendet")} <small>{waiting.size}</small>
        </button>
      </div>
      <div className="library-grid" ref={grid}>
        {shown.map((p) => {
          const index = j.photos.indexOf(p);
          return (
            <div
              key={p.id}
              data-photo-id={p.id}
              className={`library-item ${drag?.id === p.id ? "is-dragged" : ""} ${drag?.target === p.id && drag.id !== p.id ? "is-target" : ""}`}
            >
              <button
                type="button"
                className="collection-photo"
                aria-label={`${t("Edit photograph", "Foto bearbeiten")} ${index + 1}`}
                aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
                onPointerDown={(e) => down(e, p.id)}
                onPointerMove={pointerMove}
                onPointerUp={(e) => up(e, p)}
                onPointerCancel={() => {
                  gesture.current = null;
                  setDrag(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onEdit(p);
                  } else keys(e, index, p);
                }}
              >
                <Picture photo={p} sizes="200px" />
                <span className="library-no">{String(index + 1).padStart(2, "0")}</span>
                {waiting.has(p.id) && <span className="library-unused">{t("Not used yet", "Noch nicht verwendet")}</span>}
              </button>
              <button
                type="button"
                className="library-delete"
                disabled={busy}
                aria-label={`${t("Delete photograph", "Foto löschen")} ${index + 1}`}
                title={t("Delete photograph", "Foto löschen")}
                onClick={() => onDelete(p)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
