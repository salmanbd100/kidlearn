import { describe, expect, it } from "vitest";
import { readPictureList } from "./picture-list.js";

function read(body: string) {
  return readPictureList(body)?.map(({ start, end, ...item }) => item);
}

describe("readPictureList", () => {
  it("lifts out the letter, the picture and the word, in both languages", () => {
    const items = [
      { letter: "A", emoji: "🍎", name: "Apple" },
      { letter: "B", emoji: "⚽", name: "Ball" },
    ];
    expect(read("A: 🍎 Apple. B: ⚽ Ball.")).toEqual(items);
    expect(read("A: 🍎 Apple। B: ⚽ Ball।")).toEqual(items);
  });

  it("names a thing before what is said about it", () => {
    expect(read("🐦 Bird: nest. 👩‍⚕️ Doctor: treats sick people.")).toEqual([
      { emoji: "🐦", name: "Bird", detail: "nest" },
      { emoji: "👩‍⚕️", name: "Doctor", detail: "treats sick people" },
    ]);
    expect(read("I drink: 💧 water. Red: 🟥.")).toEqual([
      { emoji: "💧", name: "I drink", detail: "water" },
      { emoji: "🟥", name: "Red" },
    ]);
  });

  it("keeps an item with no picture, so the rest of an older list still draws", () => {
    expect(read("🌙 Moon: a satellite. Jupiter: the largest planet.")).toEqual([
      { emoji: "🌙", name: "Moon", detail: "a satellite" },
      { name: "Jupiter", detail: "the largest planet" },
    ]);
  });

  it("says where each item sits in the body", () => {
    const body = "A: 🍎 Apple. B: ⚽ Ball.";
    expect(
      readPictureList(body)?.map(({ start, end }) => body.slice(start, end)),
    ).toEqual(["A: 🍎 Apple.", "B: ⚽ Ball."]);
  });

  it.each([
    ["words with no emoji", "Each letter starts a word. Say it: A."],
    ["an emoji inside a sentence", "Is a 🚪 door flat? Yes it is."],
    ["a row to count", "Three apples: 🍎🍎🍎."],
    ["more than six", "A: 🍎 Apple. ".repeat(7)],
  ])("leaves %s as text", (_case, body) => {
    expect(read(body)).toBeUndefined();
  });
});
