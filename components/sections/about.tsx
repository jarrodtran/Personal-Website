import { Fragment } from "react";
import { CopyEmail } from "@/components/copy-email";
import { Section, SectionHeading } from "@/components/section";
import { site } from "@/content/site";
import { tap } from "@/lib/ui";

/** ["Tesla 2023 to now", "Waymo 2022 to 2023", …], newest start first, from site.experience. */
export function careerPath(): string[] {
  const stints = site.experience.flatMap(({ company, roles }) =>
    roles.flatMap(({ dates }) => {
      const years = dates.match(/\d{4}/g);
      if (!years) return [];
      const start = years[0];
      const end = /present/i.test(dates) ? "now" : (years[1] ?? start);
      return [{ company, start, end }];
    }),
  );
  stints.sort((a, b) => Number(b.start) - Number(a.start));
  return stints.map(({ company, start, end }) =>
    start === end ? `${company} ${start}` : `${company} ${start} to ${end}`,
  );
}

export function About() {
  const { email, intro } = site.contact;
  const path = careerPath();

  return (
    <Section id="about" divided>
      <span id="contact" className="absolute scroll-mt-24" />
      <SectionHeading title={site.sections.about.title} />
      <div className="space-y-4">
        {site.about.bio.map((paragraph) => (
          <p
            key={paragraph}
            className="text-foreground measure text-[length:var(--text-body)] leading-[var(--leading-copy)]"
          >
            {paragraph}
          </p>
        ))}
        <p
          data-testid="career-path"
          className="text-muted-foreground measure text-small"
        >
          {/* Lines break between jobs, never inside one. */}
          {path.map((stint, index) => (
            <Fragment key={stint}>
              <span className="inline-block">
                {stint}
                {index < path.length - 1 ? " ·" : ""}
              </span>{" "}
            </Fragment>
          ))}
        </p>
        <p className="text-foreground measure text-[length:var(--text-body)] leading-[var(--leading-copy)]">
          {intro}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <a
          href={`mailto:${email}`}
          className={`${tap} min-w-0 font-medium break-all underline underline-offset-4`}
        >
          {email}
        </a>
        <CopyEmail email={email} />
      </div>
    </Section>
  );
}
