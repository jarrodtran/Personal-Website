import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ResumePage from "@/app/resume/page";
import { resume, webBullet } from "@/content/resume";

/**
 * A recruiter skims a résumé in about thirty seconds, mostly reading the
 * figures. Each bullet's metric (the figure the metric ledger already
 * records) is set in <strong> so the eye can land on it.
 */
describe("résumé page", () => {
  const html = renderToStaticMarkup(<ResumePage />);

  it("emphasizes each bullet's figure, once, inside its own bullet", () => {
    const bullets = resume.roles.flatMap((role) => role.bullets.map(webBullet));
    const withMetric = bullets.filter((bullet) => bullet.metric);
    expect(withMetric.length).toBeGreaterThan(5);
    for (const bullet of withMetric) {
      const [before, after] = bullet.text.split(bullet.metric!);
      const escape = (text: string) =>
        text.replace(/&/g, "&amp;").replace(/'/g, "&#x27;");
      expect(html, bullet.metric).toContain(
        `${escape(before)}<strong class="text-foreground font-semibold">${escape(bullet.metric!)}</strong>${escape(after)}`,
      );
    }
    expect(html.match(/<strong/g)?.length).toBe(withMetric.length);
  });

  it("leaves bullets without a metric as plain text", () => {
    const plain = resume.roles
      .flatMap((role) => role.bullets.map(webBullet))
      .filter((bullet) => !bullet.metric);
    expect(plain.length).toBeGreaterThan(0);
    for (const bullet of plain) {
      expect(html).toContain(`<li>${bullet.text.replace(/'/g, "&#x27;")}</li>`);
    }
  });
});
