import assert from "node:assert/strict";
import { test } from "node:test";
import { NOTE_LIMIT } from "../src/config.js";
import { NOTES, pickNote } from "../src/page/notes.js";

test("there are at least 300 different notes", () => {
  assert.ok(NOTES.length >= 300, `only ${NOTES.length}`);
  assert.equal(new Set(NOTES).size, NOTES.length);
});

test("every note fits a callout and reads clean", () => {
  for (const note of NOTES) {
    assert.ok(note.length > 0 && note.length <= NOTE_LIMIT, note);
    assert.equal(note, note.trim());
    assert.doesNotMatch(note, /—|\s{2,}|,\s*,/, note);
    assert.ok((note.match(/this one/g) ?? []).length <= 1, note);
  }
});

test("the same note is never offered twice in a row", () => {
  let last = "";
  for (let i = 0; i < 500; i++) {
    const next = pickNote(last);
    assert.notEqual(next, last);
    assert.ok(NOTES.includes(next));
    last = next;
  }
});
