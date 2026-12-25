import { describe, expect, it } from "vitest";
import { buildAnswers } from "@/content/answers";
import { chatData } from "@/lib/chat/data";
import { createMatcher } from "@/lib/chat/match.mjs";
import { matchCases } from "./fixtures/chat-questions";

const data = chatData();
const content = buildAnswers(data);
const match = createMatcher(content, data);

function answerTo(question: string): string | null {
  const found = match(question);
  if (found.near) return "reply";
  if (found.html) return /Anytime/.test(found.html) ? "thanks" : "book";
  if (found.cat !== undefined) return "book";
  return found.item?.id ?? null;
}

describe("typed questions", () => {
  it("opens the right answer for the recorded questions", () => {
    const misses = matchCases.flatMap(([question, expected]) => {
      const got = answerTo(question);
      const wanted: (string | null)[] = expected?.split("|") ?? [null];
      return wanted.includes(got)
        ? []
        : [`${question}: wanted ${expected}, got ${got}`];
    });
    // New answers can shift a few. Look at the list before raising this.
    expect(misses.length, misses.join("\n")).toBeLessThanOrEqual(4);
  });

  it("never answers what Jarrod has not answered", () => {
    for (const question of [
      "what is your salary",
      "why did you leave apple",
      "why did you quit waymo",
      "what do you think of elon musk",
      "are you religious",
      "do you have kids",
      "what is your home address",
    ]) {
      expect(answerTo(question), question).toBeNull();
    }
  });

  it("finds every answer from its own question", () => {
    for (const { id, q } of content.answers) {
      expect(answerTo(q), q).toBe(id);
    }
  });

  it("copes with empty, very long and odd input", () => {
    for (const text of [
      "",
      "   ",
      "?".repeat(300),
      "<b>hi</b>",
      "🙂",
      "a ".repeat(150),
    ]) {
      expect(() => match(text)).not.toThrow();
      expect(() => match.near(text)).not.toThrow();
    }
  });
});
