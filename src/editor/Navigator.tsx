import { memo, useMemo, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { GripVertical, Images, LayoutGrid, Plus, Quote, Sparkles, Trash2, Type } from "lucide-react";
import { dateLabel } from "../components";
import { t } from "../I18n";
import { moduleNames, modulePhotos } from "../JournalCanvas";
import type { Chapter, Journey, Photo } from "../types";
import type { DragTarget } from "./useModuleDrag";

/** Name of a module in lists and notices: its title, or the module type when it has none. */
export const moduleLabel = (c: Chapter) => c.title.trim() || t(...moduleNames[c.kind]);

type RowEvents = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  onLostPointerCapture: (e: PointerEvent<HTMLElement>) => void;
  onClickCapture: (e: MouseEvent<HTMLElement>) => void;
  onContextMenu: (e: MouseEvent<HTMLElement>) => void;
};
type HandleEvents = {
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
};
/** What the rows call; kept in a ref so that memoised rows always reach the newest handlers. */
export type NavigatorActions = {
  rowDragProps: (id: number) => RowEvents;
  dragHandleProps: (id: number) => HandleEvents;
  selectModule: (id: number) => void;
  selectCover: () => void;
  remove: (id: number, trigger: HTMLElement) => void;
  add: () => void;
  openLibrary: () => void;
  designStory: () => void;
};
type Live = { current: NavigatorActions };

/** Small contact sheet of a module's real photographs for the screenplay list. */
function NavThumbs({ module, pool }: { module: Chapter; pool: Journey }) {
  const shown = modulePhotos(module, pool).slice(0, 3);
  return (
    <span className={`nav-thumbs nav-thumbs-${Math.max(shown.length, 1)}`} aria-hidden="true">
      {shown.length ? (
        shown.map((p) => (
          <img key={p.placement_id ?? p.id} src={p.url} srcSet={p.srcset || undefined} sizes="48px" alt="" loading="lazy" decoding="async" />
        ))
      ) : module.kind === "quote" ? (
        <Quote size={14} />
      ) : (
        <Type size={14} />
      )}
    </span>
  );
}

type RowState = {
  active: number | null;
  dragging: number | null;
  drag: DragTarget;
  fresh: number[];
};

const NavRow = memo(
  function NavRow({
    module: c,
    kids,
    pool,
    dayNumber,
    state,
    live,
  }: {
    module: Chapter;
    kids: Chapter[];
    pool: Journey;
    dayNumber: number;
    state: RowState;
    live: Live;
  }) {
    const id = c.id;
    // Stable handlers that forward to the drag hook's newest ones.
    const row = useMemo(() => {
      const names = ["onPointerDown", "onPointerMove", "onPointerUp", "onPointerCancel", "onLostPointerCapture", "onClickCapture", "onContextMenu"] as const;
      return Object.fromEntries(
        names.map((n) => [n, (e: never) => (live.current.rowDragProps(id)[n] as (e: never) => void)(e)]),
      ) as unknown as RowEvents;
    }, [id, live]);
    const handle = useMemo<HandleEvents>(
      () => ({
        onClick: (e) => live.current.dragHandleProps(id).onClick(e),
        onKeyDown: (e) => live.current.dragHandleProps(id).onKeyDown(e),
      }),
      [id, live],
    );
    const fresh = state.fresh.indexOf(id);
    const drop = state.drag?.target === id ? (state.drag.inside ? "module-drop-inside" : state.drag.after ? "module-drop-after" : "module-drop-before") : "";
    return (
      <div
        data-module-id={id}
        style={fresh >= 0 ? ({ "--fresh-index": fresh } as CSSProperties) : undefined}
        {...row}
        className={`module-nav-item ${fresh >= 0 ? "story-draft-fresh" : ""} ${state.dragging === id ? "module-dragging" : ""} ${drop}`}
      >
        <button
          type="button"
          className="module-drag-handle"
          aria-label={`${t("Move module", "Modul verschieben")}: ${moduleLabel(c)}`}
          title={t("Drag to reorder; use Up/Down keys", "Zum Verschieben ziehen; Pfeiltasten oben/unten verwenden")}
          aria-describedby="module-reorder-help"
          {...handle}
        >
          <GripVertical size={16} />
        </button>
        <button
          title={`${t(...moduleNames[c.kind])} · ${moduleLabel(c)}`}
          className={`module-nav-select ${c.kind === "chapter" ? "is-day" : "is-shot"} ${state.active === id ? "active" : ""}`}
          onClick={() => live.current.selectModule(id)}
        >
          {c.kind === "chapter" ? (
            <span className="nav-day">
              <span className="nav-day-no">{String(dayNumber).padStart(2, "0")}</span>
              <strong>{moduleLabel(c)}</strong>
              {/^\d{4}-\d{2}-\d{2}$/.test(c.date) && <small>{dateLabel(c.date, { day: "numeric", month: "short" })}</small>}
            </span>
          ) : (
            <>
              <NavThumbs module={c} pool={pool} />
              <strong className="nav-shot-name">{moduleLabel(c)}</strong>
            </>
          )}
        </button>
        <button
          type="button"
          className="module-delete-button"
          aria-label={`${t("Delete module", "Modul löschen")}: ${moduleLabel(c)}`}
          title={t("Delete module", "Modul löschen")}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            live.current.remove(id, e.currentTarget);
          }}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
        {c.kind === "chapter" && (
          <div className="module-nav-children">
            {kids.map((kid) => (
              <NavRow key={kid.id} module={kid} kids={NO_KIDS} pool={pool} dayNumber={0} state={state} live={live} />
            ))}
          </div>
        )}
      </div>
    );
  },
  (a, b) => {
    if (a.module !== b.module || a.pool !== b.pool || a.dayNumber !== b.dayNumber || a.live !== b.live) return false;
    if (a.kids.length !== b.kids.length || a.kids.some((k, i) => k !== b.kids[i])) return false;
    // Only the rows the drag, the selection or the fresh marks concern re-render.
    const ids = [a.module.id, ...a.kids.map((k) => k.id)];
    const touches = (s: RowState) =>
      ids.map((id) => `${s.active === id}${s.dragging === id}${s.drag?.target === id ? `${s.drag.after}${s.drag.inside}` : ""}${s.fresh.indexOf(id)}`).join();
    return touches(a.state) === touches(b.state);
  },
);
const NO_KIDS: Chapter[] = [];

/** „Deine Geschichte“: the screenplay of the story on the left. */
export const Navigator = memo(function Navigator({
  chapters,
  photos,
  coverActive,
  state,
  photoCount,
  canDesign,
  moveAnnouncement,
  actions,
}: {
  chapters: Chapter[];
  photos: Photo[];
  coverActive: boolean;
  state: RowState;
  photoCount: number;
  canDesign: boolean;
  moveAnnouncement: string;
  actions: NavigatorActions;
}) {
  const live = useRef(actions);
  live.current = actions;
  const pool = useMemo(() => ({ photos }) as Journey, [photos]);
  const days = new Map(chapters.filter((c) => c.kind === "chapter").map((c, i) => [c.id, i + 1]));
  const roots = chapters.filter((c) => !c.layout?.parent_id);
  return (
    <aside className="module-navigator">
      <p id="module-reorder-help" className="sr-only">
        {t(
          "Drag the handle to reorder or move into a chapter. Up and Down keys reorder within the group. Escape cancels dragging. Chapter placement is also available in module settings.",
          "Am Griff ziehen, um umzusortieren oder in ein Kapitel zu verschieben. Pfeiltasten oben und unten sortieren innerhalb der Gruppe. Escape bricht das Ziehen ab. Die Kapitelzuordnung ist auch in den Moduleinstellungen verfügbar.",
        )}
      </p>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {moveAnnouncement}
      </p>
      <div className="panel-heading">
        <span>{t("Your story", "Deine Geschichte")}</span>
        <LayoutGrid size={17} />
      </div>
      <button
        type="button"
        className="story-draft-button"
        disabled={!canDesign}
        aria-describedby={photoCount < 2 ? "story-draft-hint" : undefined}
        onClick={() => live.current.designStory()}
      >
        <Sparkles size={17} aria-hidden="true" />
        {t("Design story", "Story gestalten")}
      </button>
      {photoCount < 2 && (
        <small id="story-draft-hint" className="story-draft-hint">
          {t("Add at least two photographs to create a draft.", "Lade mindestens zwei Fotos hoch, um einen Entwurf zu erstellen.")}
        </small>
      )}
      <button className="library-button" onClick={() => live.current.openLibrary()}>
        <Images size={17} />
        {t("Photographs", "Fotosammlung")}
        <span>{photoCount}</span>
      </button>
      <button className={`cover-nav ${coverActive ? "active" : ""}`} onClick={() => live.current.selectCover()}>
        {t("Story cover", "Titelbild")}
      </button>
      {roots.map((c) => {
        const kids = c.kind === "chapter" ? chapters.filter((k) => k.layout?.parent_id === c.id) : NO_KIDS;
        return (
          <NavRow
            key={c.id}
            module={c}
            kids={kids.length ? kids : NO_KIDS}
            pool={pool}
            dayNumber={days.get(c.id) ?? 1}
            state={state}
            live={live}
          />
        );
      })}
      <button
        className="add-module-button"
        title={t("Adds after the selected module", "Fügt nach dem gewählten Modul ein")}
        onClick={() => live.current.add()}
      >
        <Plus size={17} />
        {t("Add module", "Modul hinzufügen")}
      </button>
    </aside>
  );
});
