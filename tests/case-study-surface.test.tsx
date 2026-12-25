import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseStudyBody, caseQuestions } from "@/components/sections/case-study";
import { buildAnswers } from "@/content/answers";
import { selectedWorkSlugs, site } from "@/content/site";
import { chatData } from "@/lib/chat/data";

describe("case study pages", () => {
  it("covers every selected-work card and case study", () => {
    expect(selectedWorkSlugs()).toEqual([
      "tesla-energy-ai-product",
      "tesla-energy-portfolio",
      "apple-iphone-india",
      "waymo-engineering-ops",
    ]);
    expect(site.selectedWork).toHaveLength(4);
  });

  it("tells every case study in the same order, then offers questions and the next one", () => {
    for (const item of site.selectedWork) {
      const html = renderToStaticMarkup(<CaseStudyBody item={item} />);
      const headings = [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map(
        ([, text]) => text,
      );
      expect(headings, item.slug).toEqual([
        "What was going on",
        "What shaped it",
        "What we decided",
        "What happened",
        "What I did",
        "Ask me about it",
      ]);
      expect(html.indexOf("Next case study"), item.slug).toBeGreaterThan(
        html.indexOf("Ask me about it"),
      );
    }
  });

  it("offers four questions per case study, each with an answer in the chat", () => {
    const ids = new Set(buildAnswers(chatData()).answers.map(({ id }) => id));
    expect(Object.keys(caseQuestions)).toEqual(selectedWorkSlugs());
    for (const questions of Object.values(caseQuestions)) {
      expect(questions).toHaveLength(4);
      for (const id of questions) expect(ids.has(id), id).toBe(true);
    }
  });

  it("marks constraints, decisions and the role as lists", () => {
    const html = renderToStaticMarkup(
      <CaseStudyBody item={site.selectedWork[0]} />,
    );
    expect(html.match(/<ul role="list"/g)).toHaveLength(3);
  });
});
