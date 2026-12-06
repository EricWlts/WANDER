import { isPlaceholderTitleOfAnyForm } from "../journeyForm.ts";
import { modulePhotos, waitingPhotos } from "../journalModel.ts";
import type { Chapter, Journey } from "../types";

export type PublishCheck = {
  key: "title" | "cover" | "empty" | "waiting";
  ok: boolean;
  /** A failed blocking check stops publishing; a hint only informs. */
  blocking: boolean;
  count?: number;
  /** Where the jump leads: the story, a module, or the light table. */
  target: { type: "title" } | { type: "cover" } | { type: "module"; id: number } | { type: "table" } | null;
};

const PHOTO_KINDS: Chapter["kind"][] = ["hero", "image", "pair", "rail", "wall", "gallery", "filmstrip"];

/** A module that would show nothing to a visitor. */
export function isEmptyModule(c: Chapter, j: Journey): boolean {
  if (PHOTO_KINDS.includes(c.kind)) {
    if (c.kind === "filmstrip" && c.layout?.all_photos === true) return j.photos.length === 0;
    return modulePhotos(c, j).length === 0;
  }
  if (c.kind === "text") return !c.story?.trim() && !(c.layout?.show_title !== false && c.title?.trim());
  if (c.kind === "quote") return !c.quote?.trim() && !c.story?.trim();
  return false;
}

/** The short review before publishing: title, cover, empty modules, photographs without a place. */
export function publishChecks(j: Journey): PublishCheck[] {
  const empty = j.chapters.filter((c) => isEmptyModule(c, j));
  const waiting = waitingPhotos(j);
  const cover = j.cover_id !== null && j.photos.some((p) => p.id === j.cover_id);
  return [
    { key: "title", ok: !isPlaceholderTitleOfAnyForm(j.title), blocking: true, target: { type: "title" } },
    { key: "cover", ok: cover, blocking: true, target: { type: "cover" } },
    {
      key: "empty",
      ok: empty.length === 0,
      blocking: false,
      count: empty.length,
      target: empty[0] ? { type: "module", id: empty[0].id } : null,
    },
    { key: "waiting", ok: waiting.length === 0, blocking: false, count: waiting.length, target: { type: "table" } },
  ];
}
