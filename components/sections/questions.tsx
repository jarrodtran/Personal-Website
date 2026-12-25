import { buildAnswers, type ChatData } from "@/content/answers";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { allHtml, chipsHtml, tabsHtml } from "@/lib/chat/html";

/** Every question the chat can answer, by topic. The chat script runs the tabs. */
export function Questions({ data }: { data: ChatData }) {
  const content = buildAnswers(data);
  const { title, note, readAll } = site.sections.questions;
  const open = content.topics[0][0];
  return (
    <section className="every" id="every" aria-labelledby="h-every">
      <div className="wrap">
        <div className="eh">
          <h2 id="h-every">{title}</h2>
          <p className="allc" id="allc" />
        </div>
        <div
          className="tabs"
          role="tablist"
          aria-label="Topics"
          id="tabs"
          dangerouslySetInnerHTML={{ __html: tabsHtml(content.topics, open) }}
        />
        <div
          className="chips"
          id="chips"
          role="tabpanel"
          aria-labelledby={`tab-${open}`}
          dangerouslySetInnerHTML={{
            __html: chipsHtml(content.answers, open),
          }}
        />
        <details>
          <summary>See every question at once</summary>
          <div
            className="all"
            id="all"
            dangerouslySetInnerHTML={{ __html: allHtml(content) }}
          />
        </details>
        <p className="hint">{note}</p>
        <a className="readall" href={withBasePath("/answers/")}>
          {readAll}
        </a>
      </div>
    </section>
  );
}
