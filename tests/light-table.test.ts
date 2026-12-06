import test from "node:test";
import assert from "node:assert/strict";
import { photoShape, suggestModules, waitingPhotos } from "../src/journalModel.ts";
import type { Chapter, Journey, Photo } from "../src/types.ts";

const photo = (id: number, width = 1500, height = 1000) => ({ id, width, height, chapter_id: null, position: id }) as Photo;
const module = (id: number, kind: Chapter["kind"], photos: number[], layout = {}) =>
  ({ id, kind, layout: { ...layout, placements: photos.map((p) => ({ id: `${id}-${p}`, photo_id: p })) } }) as Chapter;
const story = (over: Partial<Journey>) =>
  ({ photos: [1, 2, 3, 4, 5, 6].map((id) => photo(id)), chapters: [], cover_id: null, cover: null, layout: {}, filmstrip_ids: [], ...over }) as Journey;

test("waiting photos: not in a module, not the cover, not in a filmstrip", () => {
  const j = story({
    cover_id: 1,
    chapters: [module(10, "pair", [2, 3]), module(11, "filmstrip", [4])],
  });
  assert.deepEqual(waitingPhotos(j).map((p) => p.id), [5, 6]);
});

test("the story filmstrip counts as a place; an „all photographs“ strip does not", () => {
  const j = story({
    layout: { filmstrip_placements: [{ id: "s", photo_id: 6 }] },
    chapters: [module(11, "filmstrip", [], { all_photos: true })],
  });
  assert.deepEqual(waitingPhotos(j).map((p) => p.id), [1, 2, 3, 4, 5]);
});

test("all photos placed: nothing waits", () => {
  const j = story({ cover_id: 1, chapters: [module(10, "wall", [2, 3, 4, 5, 6])] });
  assert.equal(waitingPhotos(j).length, 0);
});

test("photo shape", () => {
  assert.equal(photoShape({ width: 1500, height: 1000 }), "landscape");
  assert.equal(photoShape({ width: 1000, height: 1500 }), "portrait");
  assert.equal(photoShape({ width: 1000, height: 1040 }), "square");
});

test("suggestion for the new module", () => {
  const land = (id: number) => photo(id, 1500, 1000);
  const port = (id: number) => photo(id, 1000, 1500);
  assert.deepEqual(suggestModules([]), []);
  assert.deepEqual(suggestModules([land(1)]), [{ kind: "image", photoIds: [1] }]);
  assert.deepEqual(suggestModules([land(1), land(2)]), [{ kind: "pair", photoIds: [1, 2] }]);
  assert.deepEqual(suggestModules([land(1), port(2)]), [
    { kind: "image", photoIds: [1] },
    { kind: "image", photoIds: [2] },
  ]);
  assert.deepEqual(suggestModules([land(1), port(2), land(3)]), [{ kind: "wall", photoIds: [1, 2, 3] }]);
  assert.deepEqual(suggestModules([port(1), port(2), port(3), port(4)]), [{ kind: "rail", photoIds: [1, 2, 3, 4] }]);
});
