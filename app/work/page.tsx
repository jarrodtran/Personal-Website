import type { Metadata } from "next";
import { BackToChat } from "@/components/back-to-chat";
import { Go } from "@/components/go";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { pageMetadata } from "@/lib/metadata";
import { caseFigure } from "@/lib/ui";

const { title, intro } = site.sections.work;

export const metadata: Metadata = pageMetadata({
  title,
  description: `Case studies by ${site.positioning.name}, from Tesla Energy, Apple and Waymo.`,
  path: "/work/",
});

export default function WorkPage() {
  return (
    <div className="ask page">
      <div className="sky">
        <div className="glow" aria-hidden="true" />
        <div className="wrap plain">
          <BackToChat />
          <h1>{title}</h1>
          <p className="intro">{intro}</p>
          <div className="caselist">
            {site.selectedWork.map((item) => (
              <a key={item.slug} href={withBasePath(`/work/${item.slug}/`)}>
                <b style={caseFigure(item.slug)}>{item.panel.value}</b>
                <span>
                  <strong>{item.title}</strong>
                  {item.preview}
                </span>
                <Go />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
