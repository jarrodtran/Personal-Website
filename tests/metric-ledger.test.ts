import { readFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { resume } from "@/content/resume";
import { site } from "@/content/site";
import { buildAnswers } from "@/content/answers";
import { chatData } from "@/lib/chat/data";
import {
  extractFigures,
  findBannedFraming,
  getAnswerCopy,
  getProofCopy,
  stripOfficialTitles,
} from "@/content/visitor-copy";

const root = path.resolve(__dirname, "..");

/** Every résumé string in the shared source, content/resume.json. */
function resumeText(): string {
  return [
    resume.name,
    resume.headline,
    ...resume.contact.map((part) => part.text),
    ...resume.roles.flatMap((role) => [
      role.heading ?? role.company,
      role.title,
      role.dates,
      role.location,
      role.note ?? "",
      role.summary ?? "",
      ...role.bullets.flatMap((b) => [b.group ?? "", b.text]),
    ]),
    ...resume.education.flatMap((e) => [e.school, e.degree, e.honors ?? ""]),
  ].join("\n");
}

/** Visible text from the committed public/resume.pdf content stream. */
function pdfText(): string {
  const pdf = readFileSync(path.join(root, "public/resume.pdf"));
  const marker = Buffer.from("stream\n");
  const start = pdf.indexOf(marker);
  expect(start).toBeGreaterThan(-1);
  const streamStart = start + marker.length;
  const end = pdf.indexOf(Buffer.from("endstream"), streamStart);
  expect(end).toBeGreaterThan(streamStart);
  let blob = pdf.subarray(streamStart, end);
  if (blob.at(-1) === 0x0a) blob = blob.subarray(0, -1);
  const operators = inflateSync(blob).toString("latin1");
  const literals = operators.match(/\((?:\\.|[^\\)])*\)\s*Tj/g) ?? [];
  return literals
    .map((chunk) =>
      chunk
        .replace(/\)\s*Tj$/, "")
        .slice(1)
        .replace(/\\([\\()])/g, "$1"),
    )
    .join("\n");
}

function flatResume(): string {
  return resumeText()
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\s+/g, " ");
}

/** Site figures not in public/resume.pdf, with Jarrod-confirmed sources. */
const sourcedFigures: Record<string, string> = {
  "50": '"more than 50 initiatives", the résumé\'s 50+',
  "1": "six Waymo plans into one, from the résumé",
  "540": "burden cost estimates times hours saved",
  "$2.5B": "iPhone output in India, year to March 2022, from press reports",
  "$7.5B": "iPhone output in India, year to March 2023, from press reports",
  // Amazon: Jarrod confirmed the first two on 2026-12-25. Items a shift and the
  // Warehouse on Wheels cost per vehicle are from his 2022 résumé.
  "100+": "Amazon associates led",
  "1.3M": "square feet at Amazon OAK3",
  "20,000": "Amazon items a shift, low end",
  "40,000": "Amazon items a shift, high end",
  $117: "Warehouse on Wheels cost per vehicle, before",
  $93: "Warehouse on Wheels cost per vehicle, after",
  // From his older résumés; he approved using it here on 2026-12-26.
  "99%": "inventory accuracy, first stretch at Tesla",
  "10,000":
    "Tesla's combined Model 3 and Y output a week, ir.tesla.com Q4 2020",
  $7B: "India iPhone output, year to March 2023, Bloomberg 2023-04-13",
  // Public facts, not claims about Jarrod.
  "46": "millimeters across, the first half of the name of the 4680 cell",
  "80": "millimeters tall, the second half of the name of the 4680 cell",
  "16%": "range Tesla said the 4680 shape adds, Battery Day 2020",
  "5": "megawatt-hours in a Megapack 3, energy-storage.news 2026-09-04",
};

describe("number ledger", () => {
  const resumeFigures = new Set(extractFigures(resumeText()));

  it("reads real figures from the résumé source", () => {
    for (const figure of ["1,000+", "$156M", "$260M", "3.2×"]) {
      expect(resumeFigures).toContain(figure);
    }
  });

  const libraryAnswers = new Set(
    buildAnswers(chatData())
      .answers.filter(({ t }) => t === "books")
      .map(({ id }) => id),
  );

  // rule:metric-ledger
  it("only shows figures that appear in the résumé or have a recorded source", () => {
    const shown = [
      getProofCopy(),
      ...getAnswerCopy()
        // Counts of the books on the shelf come from content/library.json.
        .filter(({ id }) => !libraryAnswers.has(id))
        .map(({ q, text }) => `${q} ${text}`),
    ].join("\n");
    const untraced = extractFigures(shown).filter(
      (figure) => !resumeFigures.has(figure) && !sourcedFigures[figure],
    );
    expect(untraced).toEqual([]);
  });

  it("keeps the committed PDF in step with the shared source", () => {
    const printed = pdfText().replace(/\s+/g, " ");
    const plain = (text: string) =>
      text.replace(/[\u2018\u2019]/g, "'").replace(/\u00d7/g, "x");
    for (const role of resume.roles) {
      expect(printed).toContain(plain(role.title));
      expect(printed).toContain(plain(role.dates));
      for (const bullet of role.bullets) {
        expect(printed).toContain(plain(bullet.text));
      }
    }
  });

  it("catches figures the résumé does not support", () => {
    const untraced = extractFigures(
      "56% more throughput. −26% cost. Deployment 2.1×.",
    ).filter((figure) => !resumeFigures.has(figure));
    expect(untraced).toEqual(["56%", "26%", "2.1×"]);
  });

  it("keeps incremental profit and annualized savings in separate sentences", () => {
    const text = flatResume();
    expect(text).toContain("Lead, AI Enablement & Factory Strategy");
    expect(text).toContain(
      "for a $23M budget; the funded portfolio delivered $156M in incremental annual profit.",
    );
    expect(text).toContain(
      "program that delivered $260M in annualized savings.",
    );
    for (const sentence of text.split(/(?<=\.)\s+/)) {
      expect(sentence.includes("$156M") && sentence.includes("$260M")).toBe(
        false,
      );
      expect(sentence.includes("$23M") && sentence.includes("$260M")).toBe(
        false,
      );
    }
  });

  it("keeps the recorded employers, dates, and education", () => {
    const text = flatResume();
    for (const fact of [
      "Aug 2023 to Present",
      "Rejoined Tesla in 2023 after Apple and Waymo.",
      "Strategy & Operations Manager",
      "Oct 2022 to May 2023",
      "Strategic Operations Program Manager",
      "Jun 2021 to Jun 2022",
      "Program Manager, Special Projects",
      "Jun 2018 to Jun 2021",
      "Operations Area Manager",
      "Mar 2017 to Apr 2018",
      "University at Buffalo",
      "B.S. Business Administration, Finance",
      "Cum Laude",
      "RAG-based troubleshooting",
      "Houston, TX",
    ]) {
      expect(text, fact).toContain(fact);
    }
  });

  it("does not add factory framing or dash characters outside the official title", () => {
    const text = flatResume();
    expect(findBannedFraming(stripOfficialTitles(text))).toEqual([]);
    expect(text).not.toContain("\u2014");
    expect(text).not.toContain("\u2013");
    expect(text).not.toContain("cost-down");
    expect(text).not.toContain("Energy Manufacturing");
  });

  it("highlights each metric bullet's figure inside its own text", () => {
    for (const employer of site.experience) {
      for (const role of employer.roles) {
        for (const bullet of role.bullets) {
          if (bullet.metric) expect(bullet.text).toContain(bullet.metric);
        }
      }
    }
  });
});
