import test from "node:test";
import assert from "node:assert/strict";
import { isEmptyModule, publishChecks } from "../src/editor/publishChecks.ts";
import type { Chapter, Journey, Photo } from "../src/types.ts";

const photo = (id: number) => ({ id, width: 3, height: 2, chapter_id: null }) as Photo;
const module = (id: number, kind: Chapter["kind"], photos: number[] = [], extra: Partial<Chapter> = {}) =>
  ({ id, kind, title: "", story: "", quote: "", layout: { placements: photos.map((p) => ({ id: `${id}-${p}`, photo_id: p })) }, ...extra }) as Chapter;
const story = (over: Partial<Journey> = {}) =>
  ({ title: "Sommer am Meer", cover_id: 1, cover: null, layout: {}, filmstrip_ids: [], photos: [photo(1), photo(2), photo(3)], chapters: [module(10, "pair", [2, 3])], ...over }) as Journey;
const byKey = (j: Journey) => Object.fromEntries(publishChecks(j).map((c) => [c.key, c]));

test("a finished story passes every check", () => {
  assert.ok(publishChecks(story()).every((c) => c.ok));
});

test("placeholder title and missing cover block publishing", () => {
  const c = byKey(story({ title: "", cover_id: null }));
  assert.equal(c.title.ok, false);
  assert.equal(c.title.blocking, true);
  assert.equal(c.cover.ok, false);
  assert.equal(c.cover.blocking, true);
});

test("empty modules and photographs without a place are hints with a jump", () => {
  const c = byKey(story({ chapters: [module(10, "pair", [2]), module(11, "image"), module(12, "text")] }));
  assert.equal(c.empty.ok, false);
  assert.equal(c.empty.blocking, false);
  assert.equal(c.empty.count, 2);
  assert.deepEqual(c.empty.target, { type: "module", id: 11 });
  assert.equal(c.waiting.count, 1);
  assert.equal(c.waiting.blocking, false);
});

test("what counts as empty", () => {
  const j = story();
  assert.equal(isEmptyModule(module(1, "text", [], { story: "Ein Tag." }), j), false);
  assert.equal(isEmptyModule(module(1, "quote"), j), true);
  assert.equal(isEmptyModule(module(1, "chapter"), j), false);
  assert.equal(isEmptyModule(module(1, "filmstrip", [], { layout: { all_photos: true } }), j), false);
});
