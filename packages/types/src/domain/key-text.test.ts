import { describe, expect, it } from "vitest";
import { splitKeyText, splitMarkedText } from "./key-text.js";

function keysOf(text: string): string[] {
  return splitKeyText(text).flatMap((part) => (part.isKey ? part.text : []));
}

describe("splitKeyText", () => {
  it.each([
    ["Which *word* starts with E?", ["word"]],
    ["What comes after *7* and before *9*?", ["7", "9"]],
    ["Which word starts with E?", ["E"]],
    ["E দিয়ে কোন শব্দ শুরু?", ["E"]],
    ["A দিয়ে কোন শব্দ শুরু?", ["A"]],
    ["অ দিয়ে কোন শব্দ শুরু?", ["অ"]],
    ["Trace the letter A.", ["A"]],
    ["Which one goes with this: 38?", ["38"]],
    ["এর সঙ্গে কোনটি মেলে: আস্তাবল", ["আস্তাবল"]],
  ])("finds the key part of %j", (text, keys) => {
    expect(keysOf(text)).toEqual(keys);
  });

  it.each([
    "A bird has two wings. True?",
    "What do I drink?",
    "What is Cox's Bazar known for?",
    "মা ও বাবা কী করেন?",
    "এ ছবিতে কী আছে?",
    "What shape is this:",
    "Drag each one to where it belongs.",
  ])("leaves %j plain", (text) => {
    expect(keysOf(text)).toEqual([]);
  });

  it("keeps every character around the key part", () => {
    const text = "Which one goes with this: 38?";
    expect(
      splitKeyText(text)
        .map((part) => part.text)
        .join(""),
    ).toBe(text);
  });
});

describe("splitMarkedText", () => {
  it("guesses nothing", () => {
    expect(splitMarkedText("Say it: E")).toEqual([
      { text: "Say it: E", isKey: false },
    ]);
  });
});
