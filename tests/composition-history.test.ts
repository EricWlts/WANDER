import test from "node:test";
import assert from "node:assert/strict";
import {
  applySnapshot,
  emptyHistory,
  record,
  redo,
  remapHistory,
  snapshotOf,
  undo,
  COALESCE_MS,
  HISTORY_LIMIT,
} from "../src/editor/compositionHistory.ts";
import { chapterIdMap } from "../src/editor/compositionModel.ts";
import type { Chapter, Journey, Photo } from "../src/types.ts";

const photo = (id: number, chapter_id: number | null = null) =>
  ({ id, chapter_id, title: `P${id}`, url: `/p${id}.jpg`, edits: {} }) as Photo;
const module = (id: number, photos: number[] = [], parent_id?: number) =>
  ({
    id,
    kind: parent_id ? "image" : "pair",
    title: `M${id}`,
    layout: { parent_id, placements: photos.map((p) => ({ id: `f${id}-${p}`, photo_id: p })) },
  }) as Chapter;
const story = (over: Partial<Journey> = {}) =>
  ({
    id: 1,
    slug: "test",
    title: "Test",
    composition_version: 4,
    published: false,
    cover_id: 1,
    cover: photo(1),
    layout: {},
    photos: [photo(1), photo(2), photo(3)],
    chapters: [module(10, [1, 2]), module(11, [3])],
    ...over,
  }) as Journey;
const known = (j: Journey) => new Set(j.chapters.map((c) => c.id).filter((id) => id > 0));

test("a step records the state before the change; undo and redo walk back and forth", () => {
  const a = story();
  const b = { ...a, title: "Neu" };
  let h = record(emptyHistory, snapshotOf(a), "j:title", 0);
  const back = undo(h, snapshotOf(b))!;
  const restored = applySnapshot(b, back.snapshot, known(b), -1);
  assert.equal(restored.title, "Test");
  h = back.history;
  assert.equal(h.past.length, 0);
  assert.equal(h.future.length, 1);
  const forward = redo(h, snapshotOf(restored))!;
  assert.equal(applySnapshot(restored, forward.snapshot, known(b), -1).title, "Neu");
  assert.equal(forward.history.past.length, 1);
  assert.equal(undo(emptyHistory, snapshotOf(a)), null);
  assert.equal(redo(emptyHistory, snapshotOf(a)), null);
});

test("changes of the same field within the coalesce window are one step; a new change clears redo", () => {
  const s = snapshotOf(story());
  let h = record(emptyHistory, s, "m:10:layout:gap", 1000);
  h = record(h, s, "m:10:layout:gap", 1000 + COALESCE_MS - 1);
  h = record(h, s, "m:10:layout:gap", 1000 + 2 * COALESCE_MS - 2);
  assert.equal(h.past.length, 1);
  h = record(h, s, "m:10:layout:gap", 1000 + 4 * COALESCE_MS);
  assert.equal(h.past.length, 2);
  h = record(h, s, "m:11:layout:gap", 1000 + 4 * COALESCE_MS + 1);
  assert.equal(h.past.length, 3);
  h = record(h, s, null, 1000 + 4 * COALESCE_MS + 2);
  h = record(h, s, null, 1000 + 4 * COALESCE_MS + 3);
  assert.equal(h.past.length, 5);
  const back = undo(h, s)!;
  assert.equal(back.history.future.length, 1);
  assert.equal(record(back.history, s, "x", 0).future.length, 0);
});

test("the history keeps at most the limit", () => {
  let h = emptyHistory;
  for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = record(h, snapshotOf(story({ title: String(i) })), null, i);
  assert.equal(h.past.length, HISTORY_LIMIT);
  assert.equal(h.past[0].story.title, "20");
});

test("server fields always come from the current state", () => {
  const before = story();
  const now = { ...before, title: "Neu", composition_version: 9, published: true, has_unpublished_changes: true, slug: "neu" };
  const restored = applySnapshot(now, snapshotOf(before), known(now), -1);
  assert.equal(restored.title, "Test");
  assert.equal(restored.composition_version, 9);
  assert.equal(restored.published, true);
  assert.equal(restored.has_unpublished_changes, true);
  assert.equal(restored.slug, "neu");
});

test("a photograph deleted for good is never referenced again by undo", () => {
  const before = story();
  // Photo 1 (the cover, in module 10) was deleted on the server; photo 4 was uploaded.
  const now = story({
    photos: [photo(2), photo(3), photo(4)],
    cover_id: null,
    cover: null,
    chapters: [module(10, [2]), module(11, [3])],
    layout: { filmstrip_placements: [{ id: "s4", photo_id: 4 }] },
  });
  const old = { ...before, layout: { filmstrip_placements: [{ id: "s1", photo_id: 1 }, { id: "s2", photo_id: 2 }] } };
  const restored = applySnapshot(now, snapshotOf(old), known(now), -1);
  assert.deepEqual(restored.photos.map((p) => p.id), [2, 3, 4]);
  assert.equal(restored.cover_id, null);
  assert.equal(restored.cover, null);
  assert.deepEqual(restored.chapters[0].layout?.placements?.map((f) => f.photo_id), [2]);
  assert.deepEqual(restored.layout?.filmstrip_placements?.map((f) => f.photo_id), [2]);
  assert.equal(restored.photos[0].url, "/p2.jpg");
});

test("photo order and photo edits are part of the composition", () => {
  const before = story();
  const now = { ...before, photos: [{ ...photo(3), title: "Umbenannt" }, photo(1), photo(2)] };
  const restored = applySnapshot(now, snapshotOf(before), known(now), -1);
  assert.deepEqual(restored.photos.map((p) => p.id), [1, 2, 3]);
  assert.equal(restored.photos[2].title, "P3");
});

test("saving renames temporary module IDs in every step, so undo creates no duplicates", () => {
  const start = story();
  const added = { ...start, chapters: [...start.chapters, module(-5, [2]), module(-6, [3], -5)] };
  added.chapters[3] = { ...added.chapters[3], kind: "image" };
  added.chapters[2] = { ...added.chapters[2], kind: "chapter" };
  const typed = { ...added, title: "Getippt" };
  let h = record(emptyHistory, snapshotOf(start), null, 0);
  h = record(h, snapshotOf(added), null, 1);
  // The autosave answers with real IDs 50 and 51.
  const server = { ...typed, chapters: typed.chapters.map((c) => (c.id === -5 ? { ...c, id: 50 } : c.id === -6 ? { ...c, id: 51, layout: { ...c.layout, parent_id: 50 } } : c)) };
  h = remapHistory(h, chapterIdMap(typed.chapters, server.chapters));
  const back = undo(h, snapshotOf(server))!;
  const restored = applySnapshot(server, back.snapshot, known(server), -100);
  assert.deepEqual(restored.chapters.map((c) => c.id), [10, 11, 50, 51]);
  assert.equal(restored.chapters[3].layout?.parent_id, 50);
  assert.equal(restored.title, "Test");
  assert.equal(new Set(restored.chapters.map((c) => c.id)).size, restored.chapters.length);
});

test("a module deleted and saved since comes back with a fresh temporary ID", () => {
  const before = story({ photos: [photo(1), photo(2), photo(3, 11)], chapters: [module(10, [1, 2]), { ...module(11), kind: "chapter" }, module(12, [2], 11)] });
  const now = story({ chapters: [module(10, [1, 2])] });
  const restored = applySnapshot(now, snapshotOf(before), new Set([10]), -100);
  assert.deepEqual(restored.chapters.map((c) => c.id), [10, -100, -101]);
  assert.equal(restored.chapters[2].layout?.parent_id, -100);
  assert.equal(restored.photos[2].chapter_id, -100);
});

test("an unchanged snapshot keeps the chapters as they are", () => {
  const j = story();
  const restored = applySnapshot(j, snapshotOf(j), known(j), -1);
  assert.equal(restored.chapters[0], j.chapters[0]);
});
