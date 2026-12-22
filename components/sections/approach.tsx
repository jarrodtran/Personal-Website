import { Section, SectionHeading } from "@/components/section";
import { site } from "@/content/site";

/**
 * Three principles as an ordered list in the content column, ruled like the
 * Selected work rows. Below lg a rule parts the list from its heading.
 */
export function Approach() {
  const { title, principles } = site.approach;
  return (
    <Section id="approach" divided>
      <SectionHeading title={title} />
      <ol
        role="list"
        className="border-border divide-border divide-y border-t lg:border-t-0"
      >
        {principles.map(({ title: name, body }, index) => (
          <li
            key={name}
            className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 py-5 last:pb-0 lg:first:pt-0"
          >
            <span
              aria-hidden="true"
              className="tabular text-muted-foreground text-small pt-1"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-[length:var(--text-h3)] leading-[var(--leading-title)] text-balance">
                {name}
              </h3>
              <p className="text-foreground measure text-body mt-1 leading-[var(--leading-copy)]">
                {body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
