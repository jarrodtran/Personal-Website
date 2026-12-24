import { ArrowUpRight } from "lucide-react";
import { CopyEmail } from "@/components/copy-email";
import { site } from "@/content/site";
import { tap, textAction } from "@/lib/ui";

/** Email first, with a copy button, then LinkedIn. Used in About and on case studies. */
export function ContactLinks() {
  const { email, linkedin } = site.contact;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
      <a
        href={`mailto:${email}`}
        className={`${tap} min-w-0 font-medium break-all underline underline-offset-4`}
      >
        {email}
      </a>
      <CopyEmail email={email} />
      <a
        href={linkedin}
        target="_blank"
        rel="noopener noreferrer"
        className={textAction}
      >
        LinkedIn
        <ArrowUpRight className="size-[16px] shrink-0" aria-hidden="true" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}
