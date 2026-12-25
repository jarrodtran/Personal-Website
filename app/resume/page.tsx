import type { Metadata } from "next";
import { BackToChat } from "@/components/back-to-chat";
import { Go } from "@/components/go";
import { resume, type ResumeBullet } from "@/content/resume";
import { getSelectedWorkBySlug, site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Résumé",
  description: `Experience and education for ${site.positioning.name}, with a one-page PDF to download.`,
  path: "/resume/",
  type: "profile",
});

/** Case studies to link under a role, by the name the role is listed under. */
const stories: Record<string, string[]> = {
  "Tesla Energy": ["tesla-energy-ai-product", "tesla-energy-portfolio"],
  Apple: ["apple-iphone-india"],
  Waymo: ["waymo-engineering-ops"],
};

/** Consecutive bullets that share a group label render under that label. */
function bulletGroups(bullets: ResumeBullet[]) {
  const groups: { label?: string; items: ResumeBullet[] }[] = [];
  for (const bullet of bullets) {
    const last = groups[groups.length - 1];
    if (last && last.label === bullet.group) last.items.push(bullet);
    else groups.push({ label: bullet.group, items: [bullet] });
  }
  return groups;
}

/** The bullet with its headline figure in bold. */
function Bullet({ text, metric }: ResumeBullet) {
  const at = metric ? text.indexOf(metric) : -1;
  if (!metric || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <b>{metric}</b>
      {text.slice(at + metric.length)}
    </>
  );
}

export default function ResumePage() {
  return (
    <div className="ask page resume">
      <div className="sky">
        <div className="glow" aria-hidden="true" />
        <div className="wrap plain">
          <BackToChat />
          <h1>{resume.name}</h1>
          <p className="co">{resume.headline}</p>
          {/* On screen the contact block closes the page; on paper it sits
              under the name, as on any résumé. */}
          <ul role="list" className="resume-contact" data-print-contact="">
            {resume.contact.map((part) => (
              <li key={part.text}>
                {part.href ? <a href={part.href}>{part.text}</a> : part.text}
              </li>
            ))}
          </ul>
          <div className="lk no-print">
            <a
              href={withBasePath(site.contact.resumeHref)}
              download={site.contact.resumeFilename}
            >
              Download PDF
            </a>
            <a href={site.contact.linkedin}>LinkedIn</a>
          </div>
        </div>
      </div>
      <div className="wrap study">
        {resume.roles.map((role) => {
          const name = role.heading ?? role.company;
          return (
            <section
              key={`${role.company}-${role.dates}`}
              className="resume-role"
            >
              <div className="who2">
                <h2>{name}</h2>
                <p>{role.title}</p>
                <p className="d">
                  {role.dates}
                  <br />
                  {role.location}
                </p>
              </div>
              <div>
                {role.note ? <p className="d">{role.note}</p> : null}
                {role.summary ? <p className="key">{role.summary}</p> : null}
                {bulletGroups(role.bullets).map((group, index) => (
                  <div key={group.label ?? index} className="group">
                    {group.label ? <h3>{group.label}</h3> : null}
                    <ul role="list" className="lines">
                      {group.items.map((bullet) => (
                        <li key={bullet.text}>
                          <Bullet {...bullet} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {(stories[name] ?? []).map((slug) => (
                  <a
                    key={slug}
                    className="more no-print"
                    href={withBasePath(`/work/${slug}/`)}
                  >
                    {getSelectedWorkBySlug(slug)?.title.split(": ")[1]}
                    <Go />
                  </a>
                ))}
              </div>
            </section>
          );
        })}
        <section>
          <h2>Education</h2>
          <div>
            {resume.education.map((entry) => (
              <div key={entry.school}>
                <p className="key">{entry.school}</p>
                <p>{[entry.degree, entry.honors].filter(Boolean).join(", ")}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
