import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildAnswers, escapeHtml, movedAnswers } from "@/content/answers";
import {
  findBannedFraming,
  getAnswerCopy,
  stripOfficialTitles,
} from "@/content/visitor-copy";
import { site } from "@/content/site";
import { chatData } from "@/lib/chat/data";
import { findPhraseHits, loadBannedPhrases } from "./banned-copy";

const data = chatData();
const content = buildAnswers(data);
const ids = new Set(content.answers.map(({ id }) => id));
const copy = getAnswerCopy();
/** Replies to questions without an answer. Visitors read these too. */
const replies = [
  ...Object.entries(content.uncovered).map(([id, { text }]) => ({ id, text })),
  { id: "care", text: content.care.replace(/<[^>]+>/g, " ") },
];

describe("chat answers", () => {
  it("gives every answer its own id, a topic and some text", () => {
    expect(ids.size).toBe(content.answers.length);
    const topics = new Set(content.topics.map(([key]) => key));
    for (const { id, t } of content.answers) {
      expect(id).toMatch(/^[a-z]+$/);
      expect(topics.has(t), id).toBe(true);
    }
    for (const { id, text } of copy) {
      expect(text.length, id).toBeGreaterThan(10);
    }
  });

  it("only suggests follow-ups and tour stops that exist", () => {
    for (const { id, f } of content.answers) {
      expect(f.length, id).toBeGreaterThan(0);
      expect(f, id).not.toContain(id);
      for (const next of f)
        expect(ids.has(next), `${id} -> ${next}`).toBe(true);
    }
    for (const [tour, stops] of Object.entries(content.tours)) {
      for (const stop of stops) {
        expect(ids.has(stop), `${tour} -> ${stop}`).toBe(true);
      }
    }
  });

  it("points replies and folded answers at answers that exist", () => {
    for (const [topic, { ids: offered }] of Object.entries(content.uncovered))
      for (const id of offered)
        expect(ids.has(id), `${topic} -> ${id}`).toBe(true);
    for (const [from, to] of Object.entries(movedAnswers)) {
      expect(ids.has(from), from).toBe(false);
      expect(ids.has(to), `${from} -> ${to}`).toBe(true);
    }
  });

  // rule:banned-copy
  // rule:no-em-dashes
  it("has no banned phrase or long dash", () => {
    const phrases = loadBannedPhrases(path.resolve(__dirname, ".."));
    for (const { id, q, text } of copy) {
      expect(findPhraseHits(`${q} ${text}`, phrases), id).toEqual([]);
    }
    for (const { id, text } of replies) {
      expect(findPhraseHits(text, phrases), id).toEqual([]);
    }
  });

  // rule:no-factory-framing
  it("keeps the framing rule outside official titles", () => {
    for (const { id, q, text } of copy) {
      expect(
        findBannedFraming(stripOfficialTitles(`${q} ${text}`)),
        id,
      ).toEqual([]);
    }
    for (const { id, text } of replies) {
      expect(findBannedFraming(text), id).toEqual([]);
    }
  });

  it("makes no claim about being available, and never links GitHub", () => {
    const all = [...copy, ...replies].map(({ text }) => text).join("\n");
    expect(all).not.toMatch(/open to work|open to new|available for|relocat/i);
    expect(JSON.stringify(content.answers)).not.toContain(
      site.contact.github ?? "github.com/",
    );
  });

  it("points to the newest essay once there is one, with its title escaped", () => {
    const { answers } = buildAnswers({
      ...data,
      latest: { title: "A <b>bold</b> title", href: "/writing/bold/" },
    });
    const html = answers.map(({ a }) => a).join("");
    expect(html).toContain(
      `<a href="/writing/bold/">${escapeHtml("A <b>bold</b> title")}</a>`,
    );
    expect(html).not.toContain("coming soon");
  });
});
