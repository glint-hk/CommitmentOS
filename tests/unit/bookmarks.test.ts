import { expect, it } from "vitest";
import { bookmarkStorageKey, readBookmarks, toggleBookmark } from "../../src/demo/bookmarks";

const id = "11111111-1111-4111-8111-111111111111";

it("reads only distinct commitment IDs and handles damaged browser storage", () => {
  expect(readBookmarks({ getItem: () => JSON.stringify([id, id, "invalid", 4]) })).toEqual([id]);
  expect(readBookmarks({ getItem: () => "{" })).toEqual([]);
  expect(readBookmarks({ getItem: () => { throw new Error("blocked"); } })).toEqual([]);
  expect(bookmarkStorageKey).toBe("commitmentos.demo.bookmarks");
});

it("adds and removes a bookmark without mutating the prior list", () => {
  const original: string[] = [];
  const added = toggleBookmark(original, id);
  expect(added).toEqual([id]);
  expect(original).toEqual([]);
  expect(toggleBookmark(added, id)).toEqual([]);
});
