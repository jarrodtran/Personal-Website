import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";

const links = [
  { href: site.contact.linkedin, label: "LinkedIn" },
  { href: site.contact.x, label: "X" },
  { href: site.substack.url, label: "Substack" },
  ...site.nav,
];

/** The contact block and the small print that close every page. */
export function Footer() {
  const { email, prompt, intro } = site.contact;
  const [user, host] = email.split("@");
  return (
    <>
      <section className="site-end" id="contact" aria-labelledby="h-end">
        <div className="site-wrap">
          <h2 id="h-end">{prompt}</h2>
          <p>{intro}</p>
          <a className="addr" href={`mailto:${email}`}>
            {user}@<wbr />
            {host}
          </a>
          <div className="out">
            {links.map(({ href, label }) => (
              <a key={label} href={withBasePath(href)}>
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>
      <footer className="site-foot">
        <div className="site-wrap">
          © {new Date().getFullYear()} {site.positioning.name},{" "}
          {site.positioning.location}
        </div>
      </footer>
    </>
  );
}
