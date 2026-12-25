import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseStudyBody, caseQuestions } from "@/components/sections/case-study";
import { buildAnswers } from "@/content/answers";
import WorkPage from "@/app/work/page";
import { selectedWorkSlugs, site } from "@/content/site";
import { chatData } from "@/lib/chat/data";

const TAGS = [
  "AI Product",
  "Organizational Design",
  "Executive Alignment",
  "Capital Allocation",
  "Decision Models",
  "0→1 Launch",
  "Geographic Strategy",
  "Cross-Functional Delivery",
  "Operating Model",
  "Executive Cadence",
  "Decision Systems",
] as const;

const TEAM_BULLETS = [
  "Forward-deployed engineers embedded with Energy teams",
  "Product managers sequencing the use-case backlog",
  "Business sponsors who owned training the trainers",
  "Finance partners stress-testing cost and return assumptions",
  "Site and program leads accountable for execution",
  "Leadership sponsors who enforced the kill list",
  "Operations and quality partners closest to the work",
  "Commercial and planning stakeholders sizing demand",
  "Leadership reviewers on stage gates",
  "Engineering Operations partners who ran the cadence",
  "Function leads accountable for their slice of the plan",
  "Senior leaders who consumed the shared scoreboard",
] as const;

const TAG_ROW =
  /<div class="[^"]*flex-wrap[^"]*gap-x-3[^"]*">\s*(?:<span class="text-muted-foreground font-mono-label">[^<]+<\/span>\s*)+<\/div>/;
const TEAM_HEADING = /<p class="text-accent font-mono-label mb-3">Team<\/p>/;

function assertNoTagsOrTeam(html: string, label: string) {
  expect(html, `${label} has a tag row`).not.toMatch(TAG_ROW);
  expect(html, `${label} has a Team heading`).not.toMatch(TEAM_HEADING);
  for (const tag of TAGS) {
    expect(html, `${label} still shows tag ${tag}`).not.toContain(`>${tag}<`);
  }
  for (const bullet of TEAM_BULLETS) {
    expect(html, `${label} still shows Team copy`).not.toContain(bullet);
  }
}

describe("case study cards and pages drop tags and Team", () => {
  it("covers every selected-work card and case study", () => {
    expect(selectedWorkSlugs()).toEqual([
      "tesla-energy-ai-product",
      "tesla-energy-portfolio",
      "apple-iphone-india",
      "waymo-engineering-ops",
    ]);
    expect(site.selectedWork).toHaveLength(4);
  });

  it("renders no tag row on the case study list", () => {
    assertNoTagsOrTeam(renderToStaticMarkup(<WorkPage />), "cards");
  });

  it("renders no tag row and no Team block on each case study page", () => {
    for (const item of site.selectedWork) {
      assertNoTagsOrTeam(
        renderToStaticMarkup(<CaseStudyBody item={item} />),
        item.slug,
      );
    }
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
