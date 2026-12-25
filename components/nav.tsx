"use client";

import { usePathname } from "next/navigation";
import type { SiteContent } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * One row on wide screens. On a phone the links take a second row instead of
 * hiding behind a menu button. The header never sticks, so it cannot cover the
 * page.
 */
export function Nav({
  name,
  items,
}: {
  name: string;
  items: SiteContent["nav"];
}) {
  const pathname = usePathname();
  // "page" for the page itself, "true" for a page under it (one case study).
  const current = (href: string) =>
    pathname === href
      ? "page"
      : pathname.startsWith(href)
        ? ("true" as const)
        : undefined;

  return (
    <header className="site-head">
      <div className="site-wrap">
        <a className="mark" href={withBasePath("/")}>
          {name}
        </a>
        <nav aria-label="Primary">
          {items.map((item) => (
            <a
              key={item.href}
              href={withBasePath(item.href)}
              aria-current={current(item.href)}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <ThemeToggle />
        <a className="pill" href="#contact">
          Email me
        </a>
      </div>
    </header>
  );
}
