import type { Chapter, ImagePlacement, Journey, Layout, Photo } from "../types";

/**
 * „Rückgängig / Wiederholen“ for the whole composition: pure functions, no React.
 * A snapshot holds only what the author composes. Server fields (composition_version,
 * published, the set of photographs) always come from the current state when a snapshot
 * is put back, so undo never resurrects a deleted photograph or an old version number.
 */

const STORY_FIELDS = [
  "title",
  "subtitle",
  "location",
  "country",
  "start_date",
  "end_date",
  "introduction",
  "reflection",
  "closing",
  "description",
  "cover_id",
  "cover_focus",
  "layout",
  "story_template",
  "reveal_settings",
] as const;
type StoryField = (typeof STORY_FIELDS)[number];
type PhotoState = Pick<Photo, "id" | "edits" | "title" | "description" | "alt" | "featured" | "chapter_id">;

export type Snapshot = {
  story: Pick<Journey, StoryField>;
  chapters: Chapter[];
  photos: PhotoState[];
};

export type History = {
  past: Snapshot[];
  future: Snapshot[];
  /** Field of the last recorded change: repeated changes of it within COALESCE_MS are one step. */
  lastKey: string | null;
  lastAt: number;
};

export const HISTORY_LIMIT = 100;
export const COALESCE_MS = 600;
export const emptyHistory: History = { past: [], future: [], lastKey: null, lastAt: 0 };

export function snapshotOf(j: Journey): Snapshot {
  const story = {} as Record<StoryField, unknown>;
  for (const key of STORY_FIELDS) story[key] = j[key];
  return {
    story: story as Snapshot["story"],
    chapters: j.chapters,
    photos: j.photos.map(({ id, edits, title, description, alt, featured, chapter_id }) => ({
      id,
      edits,
      title,
      description,
      alt,
      featured,
      chapter_id,
    })),
  };
}

/** Records the state before a change. Changes of the same field in quick succession stay one step. */
export function record(
  h: History,
  before: Snapshot,
  key: string | null,
  now: number,
  limit = HISTORY_LIMIT,
): History {
  if (key !== null && key === h.lastKey && now - h.lastAt < COALESCE_MS)
    return { ...h, future: [], lastAt: now };
  return {
    past: [...h.past, before].slice(-limit),
    future: [],
    lastKey: key,
    lastAt: now,
  };
}

/** One step back: the snapshot to put back, and the history with the current state ahead of it. */
export function undo(h: History, current: Snapshot): { history: History; snapshot: Snapshot } | null {
  const snapshot = h.past[h.past.length - 1];
  if (!snapshot) return null;
  return {
    snapshot,
    history: { past: h.past.slice(0, -1), future: [current, ...h.future], lastKey: null, lastAt: 0 },
  };
}

export function redo(h: History, current: Snapshot): { history: History; snapshot: Snapshot } | null {
  const snapshot = h.future[0];
  if (!snapshot) return null;
  return {
    snapshot,
    history: { past: [...h.past, current], future: h.future.slice(1), lastKey: null, lastAt: 0 },
  };
}

const mapId = (id: number | null | undefined, idMap: Map<number, number>) =>
  id === null || id === undefined ? id : (idMap.get(id) ?? id);

function remapChapters(chapters: Chapter[], idMap: Map<number, number>): Chapter[] {
  return chapters.map((c) => {
    const id = idMap.get(c.id) ?? c.id;
    const parent = c.layout?.parent_id;
    const nextParent = parent === undefined ? undefined : mapId(parent, idMap);
    if (id === c.id && nextParent === parent) return c;
    return {
      ...c,
      id,
      layout: parent === undefined ? c.layout : { ...c.layout, parent_id: nextParent ?? undefined },
    };
  });
}

function remapSnapshot(s: Snapshot, idMap: Map<number, number>): Snapshot {
  return {
    ...s,
    chapters: remapChapters(s.chapters, idMap),
    photos: s.photos.map((p) => {
      const next = mapId(p.chapter_id, idMap) ?? null;
      return next === p.chapter_id ? p : { ...p, chapter_id: next };
    }),
  };
}

/** Saving gave temporary module IDs their real ones: every step of the history follows. */
export function remapHistory(h: History, idMap: Map<number, number>): History {
  if (![...idMap].some(([from, to]) => from !== to)) return h;
  return {
    ...h,
    past: h.past.map((s) => remapSnapshot(s, idMap)),
    future: h.future.map((s) => remapSnapshot(s, idMap)),
  };
}

const keepPlacements = (list: ImagePlacement[] | undefined, valid: Set<number>) =>
  list && list.some((f) => !valid.has(f.photo_id)) ? list.filter((f) => valid.has(f.photo_id)) : list;

function withoutMissingPhotos(layout: Layout | undefined, valid: Set<number>): Layout | undefined {
  if (!layout) return layout;
  const placements = keepPlacements(layout.placements, valid);
  const film = keepPlacements(layout.filmstrip_placements, valid);
  const ids =
    layout.photo_ids && layout.photo_ids.some((id) => !valid.has(id))
      ? layout.photo_ids.filter((id) => valid.has(id))
      : layout.photo_ids;
  if (placements === layout.placements && film === layout.filmstrip_placements && ids === layout.photo_ids)
    return layout;
  return {
    ...layout,
    ...(placements !== layout.placements ? { placements } : {}),
    ...(film !== layout.filmstrip_placements ? { filmstrip_placements: film } : {}),
    ...(ids !== layout.photo_ids ? { photo_ids: ids } : {}),
  };
}

/**
 * Puts a snapshot back onto the current story. `known` are the module IDs the server has:
 * a positive ID it no longer knows (deleted and saved since) becomes a fresh temporary ID,
 * so the next save creates the module again instead of being rejected.
 */
export function applySnapshot(
  current: Journey,
  s: Snapshot,
  known: Set<number>,
  firstFreshId: number,
): Journey {
  const live = new Map(current.photos.map((p) => [p.id, p]));
  const valid = new Set(live.keys());
  const inSnapshot = new Set(s.photos.map((p) => p.id));
  const photos: Photo[] = [
    ...s.photos.flatMap((state) => {
      const photo = live.get(state.id);
      return photo ? [{ ...photo, ...state }] : [];
    }),
    ...current.photos.filter((p) => !inSnapshot.has(p.id)),
  ];
  let fresh = firstFreshId;
  const renamed = new Map<number, number>();
  for (const c of s.chapters) if (c.id > 0 && !known.has(c.id)) renamed.set(c.id, fresh--);
  const chapters = remapChapters(s.chapters, renamed).map((c) => {
    const layout = withoutMissingPhotos(c.layout, valid);
    return layout === c.layout ? c : { ...c, layout: layout || {} };
  });
  const moduleIds = new Set(chapters.map((c) => c.id));
  const coverId = s.story.cover_id !== null && valid.has(s.story.cover_id) ? s.story.cover_id : null;
  return {
    ...current,
    ...s.story,
    layout: withoutMissingPhotos(s.story.layout, valid) ?? s.story.layout,
    cover_id: coverId,
    cover:
      coverId === null
        ? null
        : (photos.find((p) => p.id === coverId) ?? (coverId === current.cover_id ? current.cover : null)),
    chapters,
    photos: photos.map((p) => {
      const chapter = p.chapter_id === null ? null : (renamed.get(p.chapter_id) ?? p.chapter_id);
      const kept = chapter !== null && moduleIds.has(chapter) ? chapter : null;
      return kept === p.chapter_id ? p : { ...p, chapter_id: kept };
    }),
  };
}
