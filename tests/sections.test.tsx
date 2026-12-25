import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import WorkPage from "@/app/work/page";
import { Ask } from "@/components/chat/ask";
import { Footer } from "@/components/footer";
import { Career } from "@/components/sections/career";
import { Facts } from "@/components/sections/facts";
import { Questions } from "@/components/sections/questions";
import { CaseStudyBody } from "@/components/sections/case-study";
import { Writing } from "@/components/sections/writing";
import { SubscribeBlock } from "@/components/subscribe";
import { buildAnswers } from "@/content/answers";
import { resume } from "@/content/resume";
import { site } from "@/content/site";
import { chatData } from "@/lib/chat/data";
import { FIRST_ANSWER } from "@/lib/chat/html";
import { btnGhost, btnPrimary } from "@/lib/ui";
import {
  formatPostDate,
  isOwnWritingUrl,
  parseFeed,
  writingFeedUrl,
  writingSubscribeUrl,
} from "@/lib/writing";
import {
  WRITING_FIXTURE_BASE,
  WRITING_FIXTURE_TITLES,
} from "./fixtures/writing/titles";

const entities: Record<string, string> = {
  "&amp;": "&",
  "&#x27;": "'",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
};

function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:amp|#x27|quot|lt|gt);/g, (entity) => entities[entity])
    .replace(/\s+/g, " ")
    .trim();
}

function attribute(attributes: string, name: string): string | undefined {
  return attributes.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
}

function links(html: string) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(
    ([, attributes, inner]) => ({
      href: attribute(attributes, "href"),
      text: textOf(inner),
      download: attribute(attributes, "download"),
      target: attribute(attributes, "target"),
    }),
  );
}

function headings(html: string, tag: string): string[] {
  return [
    ...html.matchAll(new RegExp(`<${tag}\\b[^>]*>(.*?)</${tag}>`, "g")),
  ].map(([, inner]) => textOf(inner));
}

const threeXml = readFileSync(
  path.join(__dirname, "fixtures/writing/three-posts.xml"),
  "utf8",
);

const SUBSCRIBE_LINK = {
  href: writingSubscribeUrl(site.substack),
  text: "Subscribe (opens Substack)",
  target: "_blank",
};

describe("case-study supporting figures", () => {
  it("renders each item's supporting figures under the headline panel", () => {
    for (const item of site.selectedWork) {
      expect(item.panel.supporting?.length, item.slug).toBeGreaterThanOrEqual(
        1,
      );
      const html = renderToStaticMarkup(<CaseStudyBody item={item} />);
      const figures = item.panel.supporting ?? [];
      for (const { value, label } of figures) {
        expect(textOf(html)).toContain(value);
        // A single figure is already labelled in the picture.
        if (figures.length > 1) expect(textOf(html)).toContain(label);
      }
    }
  });
});

describe("subscribe form", () => {
  it("renders a labelled email field that submits by GET to Substack", () => {
    const html = renderToStaticMarkup(<SubscribeBlock level={2} form />);
    expect(html).toContain(`action="${writingSubscribeUrl(site.substack)}"`);
    expect(html).toContain('method="get"');
    expect(html).toContain('target="_blank"');
    expect(html).toMatch(/rel="noopener noreferrer"/);
    expect(html).toMatch(/<label[^>]*for="subscribe-email"/);
    expect(html).toMatch(/<input[^>]*type="email"/);
    expect(html).toMatch(/<input[^>]*name="email"/);
    expect(html).toMatch(/<input[^>]*required/);
    expect(html).toMatch(
      /<input[^>]*autoComplete="email"|autocomplete="email"/,
    );
    expect(html).toContain(btnPrimary);
    expect(html).not.toContain("<iframe");
  });

  it("renders nothing when the configured URL is not an https Substack host we own", () => {
    const previous = site.substack.url;
    site.substack.url = "javascript:alert(1)";
    try {
      expect(renderToStaticMarkup(<SubscribeBlock form />)).toBe("");
    } finally {
      site.substack.url = previous;
    }
  });
});

describe("writing", () => {
  it("shows the empty copy, not a Substack link, when nothing was held back", () => {
    const html = renderToStaticMarkup(<Writing posts={[]} />);
    expect(textOf(html)).toContain(site.writing.empty);
    expect(textOf(html)).not.toContain("on Substack");
  });

  it("offers a direct publication link only when snapshot posts could not be shown", () => {
    const html = renderToStaticMarkup(<Writing posts={[]} unavailable />);
    expect(textOf(html)).toContain("Read Worth Mulling on Substack");
    expect(textOf(html)).not.toContain(site.writing.empty);
    expect(links(html)).toEqual([
      { href: site.substack.url, text: "Read Worth Mulling on Substack" },
      SUBSCRIBE_LINK,
    ]);
  });

  it("shows the coming-soon line and the subscribe block when there are 0 posts", () => {
    const html = renderToStaticMarkup(<Writing posts={[]} />);
    const text = textOf(html);
    const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(
      ([, inner]) => textOf(inner),
    );
    expect(headings(html, "h2")).toEqual([site.writing.latestTitle]);
    expect(headings(html, "h3")).toEqual([site.writing.subscribe.title]);
    expect(paragraphs).toContain(site.writing.empty);
    expect(paragraphs).toContain(site.writing.subscribe.body);
    expect(paragraphs).toContain(site.writing.subscribe.note);
    expect(text).not.toContain("01 / Essays");
    expect(text).not.toContain(site.writing.allEssays);
    expect(html).not.toMatch(/<ol\b/);
    expect(html).not.toMatch(/skeleton|card|placeholder/i);
    expect(links(html)).toEqual([SUBSCRIBE_LINK]);
    expect(html).toMatch(/rel="noopener noreferrer"/);
    expect(html).toContain(btnGhost);
    expect(html).toContain("size-[16px]");
  });

  it("gives the empty and filled writing sections the same section padding", () => {
    const empty = renderToStaticMarkup(<Writing posts={[]} />);
    expect(empty).toContain("py-[var(--spacing-section)]");
    expect(empty).not.toContain("py-10");
    expect(empty).not.toContain("py-16");

    const filled = renderToStaticMarkup(
      <Writing posts={parseFeed(threeXml, WRITING_FIXTURE_BASE)} />,
    );
    expect(filled).toContain("py-[var(--spacing-section)]");
    expect(filled).not.toContain("py-10");
    expect(filled).not.toContain("py-16");
  });

  it("sets the writing heading from site.writing.latestTitle", () => {
    const previous = site.writing.latestTitle;
    const alt = "ZXQ Latest Heading";
    site.writing.latestTitle = alt;
    try {
      const html = renderToStaticMarkup(<Writing posts={[]} />);
      expect(html).toContain('id="writing"');
      expect(headings(html, "h2")).toEqual([alt]);
    } finally {
      site.writing.latestTitle = previous;
    }
  });

  it("lists three fixture posts newest first with Chicago dates, then subscribe", () => {
    const fixturePosts = parseFeed(threeXml, WRITING_FIXTURE_BASE);
    expect(fixturePosts.map((post) => post.title)).toEqual([
      ...WRITING_FIXTURE_TITLES,
    ]);
    const html = renderToStaticMarkup(<Writing posts={fixturePosts} />);
    const text = textOf(html);
    const aurora = text.indexOf(WRITING_FIXTURE_TITLES[0]);
    const beacon = text.indexOf(WRITING_FIXTURE_TITLES[1]);
    const cedar = text.indexOf(WRITING_FIXTURE_TITLES[2]);
    expect(aurora).toBeGreaterThan(-1);
    expect(beacon).toBeGreaterThan(aurora);
    expect(cedar).toBeGreaterThan(beacon);
    expect(text).toContain(formatPostDate("2026-11-02T18:00:00.000Z"));
    expect(text).toContain("2 Nov 2026");
    expect(text).toContain("1 Nov 2026");
    expect(text).toContain("15 Oct 2026");
    expect(html).toMatch(
      /<time[^>]*dateTime="2026-11-02T18:00:00.000Z"[^>]*>2 Nov 2026<\/time>/,
    );
    expect(html).toMatch(
      /<time[^>]*dateTime="2026-11-02T05:00:00.000Z"[^>]*>1 Nov 2026<\/time>/,
    );
    expect(html).toContain("line-clamp-2");
    expect(html).toContain("(opens Substack)");
    expect(html).toContain("size-[16px]");
    expect(html).toMatch(
      /<ol\b[^>]*>[\s\S]*<a\b[^>]*\bno-underline\b[^>]*\bhover:underline\b/,
    );
    expect(html).toMatch(/rel="noopener noreferrer"/);
    expect(text).not.toContain(site.writing.allEssays);
    expect(text).not.toContain(site.writing.empty);
    expect(links(html)).toEqual([
      { href: "/writing/zxq-aurora/", text: WRITING_FIXTURE_TITLES[0] },
      {
        href: `${WRITING_FIXTURE_BASE}/p/zxq-beacon`,
        text: `${WRITING_FIXTURE_TITLES[1]} (opens Substack)`,
        target: "_blank",
      },
      { href: "/writing/zxq-cedar/", text: WRITING_FIXTURE_TITLES[2] },
      SUBSCRIBE_LINK,
    ]);
  });

  it("gives a lone essay a longer summary", () => {
    const [only] = parseFeed(threeXml, WRITING_FIXTURE_BASE);
    const html = renderToStaticMarkup(<Writing posts={[only]} />);
    expect(html).toContain("line-clamp-3");
    expect(html).not.toContain("line-clamp-2");
  });

  it("shows the three newest and an All essays link past three posts", () => {
    const posts = parseFeed(threeXml, WRITING_FIXTURE_BASE);
    const four = [
      ...posts,
      {
        ...posts[2],
        href: `${WRITING_FIXTURE_BASE}/p/zxq-delta`,
        title: "ZXQ Delta",
      },
    ];
    const html = renderToStaticMarkup(<Writing posts={four} />);
    expect(html).not.toContain("ZXQ Delta");
    expect(links(html)).toContainEqual({
      href: "/writing/",
      text: site.writing.allEssays,
    });
  });

  it("follows a swapped Substack base for feed, subscribe, and allowed host", () => {
    const previous = site.substack.url;
    const alt = "https://altname.substack.com";
    site.substack.url = alt;
    try {
      expect(writingSubscribeUrl(site.substack)).toBe(`${alt}/subscribe`);
      expect(writingFeedUrl(site.substack)).toBe(`${alt}/feed`);
      expect(isOwnWritingUrl(`${alt}/p/kept`, site.substack.url)).toBe(true);
      expect(
        isOwnWritingUrl(`${WRITING_FIXTURE_BASE}/p/old`, site.substack.url),
      ).toBe(false);

      const html = renderToStaticMarkup(<Writing posts={[]} />);
      expect(links(html)).toEqual([
        {
          href: `${alt}/subscribe`,
          text: "Subscribe (opens Substack)",
          target: "_blank",
        },
      ]);

      const xml = `<?xml version="1.0"?><rss><channel>
<item>
  <title>Kept on alt</title>
  <link>${alt}/p/kept</link>
  <pubDate>Mon, 02 Nov 2026 18:00:00 GMT</pubDate>
  <description>Alt post.</description>
</item>
<item>
  <title>Dropped old host</title>
  <link>${WRITING_FIXTURE_BASE}/p/old</link>
  <pubDate>Tue, 03 Nov 2026 18:00:00 GMT</pubDate>
  <description>Should drop.</description>
</item>
</channel></rss>`;
      expect(
        parseFeed(xml, site.substack.url).map((post) => post.href),
      ).toEqual([`${alt}/p/kept`]);
    } finally {
      site.substack.url = previous;
    }
  });
});

describe("body text size", () => {
  it("uses 18px body text and does not keep a 17px empty-state exception", () => {
    const root = path.resolve(__dirname, "..");
    const leftovers: string[] = [];

    for (const dir of ["components", "app"]) {
      for (const file of readdirSync(path.join(root, dir), {
        recursive: true,
        encoding: "utf8",
      })) {
        if (!/\.(tsx|ts)$/.test(file)) continue;
        const relative = `${dir}/${file}`;
        if (relative === "app/globals.css") continue;
        const source = readFileSync(path.join(root, dir, file), "utf8");
        for (const [index, line] of source.split("\n").entries()) {
          if (!line.includes("text-[1.0625rem]")) continue;
          leftovers.push(`${relative}:${index + 1}`);
        }
      }
    }

    expect(leftovers).toEqual([]);
  });
});

describe("home page", () => {
  const data = chatData();
  const { answers } = buildAnswers(data);

  it("opens on a greeting, an invitation and one answered question", () => {
    const html = renderToStaticMarkup(<Ask data={data} />);
    const { headline, invitation, lede, intro } = site.positioning;
    expect(headings(html, "h1")).toEqual([`${headline} ${invitation}`]);
    expect(textOf(html)).toContain(lede);
    expect(textOf(html)).toContain(intro);
    const first = answers.find(({ id }) => id === FIRST_ANSWER)!;
    expect(textOf(html)).toContain(first.q);
    expect(textOf(html)).toContain(textOf(first.a));
  });

  it("points to the pages that work without the chat when scripts are off", () => {
    const html = renderToStaticMarkup(<Ask data={data} />);
    const fallback = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
    expect(links(fallback).map(({ href }) => href)).toEqual([
      "/answers/",
      "/work/",
      "/resume/",
    ]);
  });

  it("gives each of the four numbers a chat answer that contains it", () => {
    const html = renderToStaticMarkup(<Facts data={data} />);
    const { facts } = site.sections.facts;
    expect(facts).toHaveLength(4);
    for (const { value, label, answer } of facts) {
      expect(textOf(html)).toContain(`${value} ${label}`);
      const item = answers.find(({ id }) => id === answer);
      expect(textOf(item?.a ?? ""), answer).toContain(value);
      expect(textOf(html)).toContain(item!.q);
    }
  });

  it("draws the career from the résumé, newest first, and links each stop to an answer", () => {
    const html = renderToStaticMarkup(<Career />);
    const stops = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
    expect(stops.map(([, , inner]) => textOf(inner))).toEqual(
      resume.roles.map(
        ({ heading, company, title, dates }) =>
          `${heading ?? company} ${title} ${dates.replace("Present", "now")}`,
      ),
    );
    for (const [, attrs] of stops) {
      const id = attribute(attrs, "data-id");
      expect(
        answers.some((item) => item.id === id),
        id,
      ).toBe(true);
    }
  });

  it("lists every question the chat can answer", () => {
    const text = textOf(renderToStaticMarkup(<Questions data={data} />));
    for (const { q } of answers) expect(text).toContain(q);
  });
});

describe("case study list", () => {
  it("shows all four with their headline figure, title and preview", () => {
    const html = renderToStaticMarkup(<WorkPage />);
    expect(headings(html, "h1")).toEqual([site.sections.work.title]);
    expect(
      links(html).filter(({ href }) => href?.startsWith("/work/")),
    ).toMatchObject(
      site.selectedWork.map(({ slug, title, preview, panel }) => ({
        href: `/work/${slug}/`,
        text: `${panel.value} ${title} ${preview}`,
      })),
    );
  });
});

describe("contact", () => {
  it("closes every page with the invitation and the email address, and no form", () => {
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toContain('id="contact"');
    expect(html).toContain(`href="mailto:${site.contact.email}"`);
    expect(textOf(html).split(site.contact.intro).length - 1).toBe(1);
    expect(html).not.toMatch(/<(form|input|textarea)\b/);
  });
});
