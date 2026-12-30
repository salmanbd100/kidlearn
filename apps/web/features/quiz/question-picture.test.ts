import { describe, expect, it } from "vitest";
import { splitPromptPicture } from "./question-picture";

describe("splitPromptPicture", () => {
  it("lifts out the thing the question is about", () => {
    expect(splitPromptPicture("Which one goes with this: 🚪 Door")).toEqual({
      question: "Which one goes with this:",
      picture: { emoji: "🚪", name: "Door" },
    });
  });

  it("gives the question mark back to the question", () => {
    expect(splitPromptPicture("এটি কী দিয়ে তৈরি: 🔑 চাবি?")).toEqual({
      question: "এটি কী দিয়ে তৈরি?",
      picture: { emoji: "🔑", name: "চাবি" },
    });
  });

  it("keeps a joined emoji whole", () => {
    expect(
      splitPromptPicture("What does this person do: 👩‍⚕️ Doctor?").picture,
    ).toEqual({ emoji: "👩‍⚕️", name: "Doctor" });
  });

  it("takes a picture with no name", () => {
    expect(splitPromptPicture("Which one goes with this: 🟦").picture).toEqual({
      emoji: "🟦",
      name: "",
    });
  });

  it("lifts out the groups a sum joins", () => {
    expect(
      splitPromptPicture(
        "2 birds sit in a tree. 3 more come. How many now: 🐦🐦 + 🐦🐦🐦?",
      ),
    ).toEqual({
      question: "2 birds sit in a tree. 3 more come. How many now?",
      groups: [
        ["🐦", "🐦"],
        ["🐦", "🐦", "🐦"],
      ],
    });
  });

  it("lifts out one group to count", () => {
    expect(splitPromptPicture("কয়টি আপেল: 🍎 🍎 🍎?")).toEqual({
      question: "কয়টি আপেল?",
      groups: [["🍎", "🍎", "🍎"]],
    });
  });

  it.each([
    "Is it 🍎🍎 or 🍎🍎🍎?",
    "How many now: 🐦🐦 + 🐦 birds?",
    "Is a 🚪 door a rectangle?",
    "Which one goes with this: a star",
  ])("leaves %s as it is written", (prompt) => {
    expect(splitPromptPicture(prompt)).toEqual({ question: prompt });
  });
});
