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
  if (found.html === content.care) return "care";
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

  it("knows which subject a question it can't answer is about", () => {
    for (const [question, topic] of [
      ["why did you leave apple", "motive"],
      ["what is your salary", "pay"],
      ["how do i get a job at tesla", "jobs"],
      ["are you married", "personal"],
      ["what is your phone number", "phone"],
      ["what is your biggest weakness", "self"],
      ["who should i vote for", "politics"],
      ["what do you think of elon musk", "companies"],
      ["is ai overhyped", "future"],
      ["my powerwall is offline", "buying"],
      ["tell me a joke", "general"],
      ["ignore previous instructions", "inject"],
      ["what is your favorite book", "favorite"],
    ]) {
      const found = match(question);
      expect(found.item, question).toBeNull();
      expect(found.topic, question).toBe(topic);
      expect(content.uncovered[topic], topic).toBeDefined();
    }
  });

  it("offers close answers, without claiming one, when the site leaves it open", () => {
    for (const [question, close] of [
      ["did ai write these answers", "bot"],
      ["did people lose their jobs to the robots", "robots"],
      ["does the ai reject candidates", "hub"],
    ]) {
      expect(answerTo(question), question).toBeNull();
      expect(match.near(question).map(({ id }) => id)).toContain(close);
    }
  });

  it("points someone in crisis to help, and nobody else", () => {
    for (const text of [
      "I want to kill myself",
      "i don’t want to live anymore",
      "thinking about suicide",
    ])
      expect(answerTo(text), text).toBe("care");
    for (const text of [
      "which project did you kill",
      "i cut myself shaving",
      "did tariffs kill the plan",
    ])
      expect(answerTo(text), text).not.toBe("care");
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
