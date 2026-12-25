import type { Metadata } from "next";
import { BackToChat } from "@/components/back-to-chat";
import { buildAnswers } from "@/content/answers";
import { site } from "@/content/site";
import { chatData } from "@/lib/chat/data";
import { pageMetadata } from "@/lib/metadata";
import { loadWritingResult } from "@/lib/writing";

const { title, description, intro } = site.sections.answers;

export const metadata: Metadata = pageMetadata({
  title,
  description,
  path: "/answers/",
});

/**
 * Every chat answer as plain page text. The chat only writes an answer into the
 * page after a click, which search engines never make, so they read this.
 */
export default async function AnswersPage() {
  const { posts } = await loadWritingResult(site.substack);
  const { answers, topics } = buildAnswers(chatData(posts[0]));
  return (
    <div className="ask page">
      <div className="sky">
        <div className="glow" aria-hidden="true" />
        <div className="wrap plain">
          <BackToChat />
          <h1>{title}</h1>
          <p className="intro">{intro}</p>
        </div>
      </div>
      <div className="wrap study">
        {topics.map(([key, label]) => (
          <section key={key}>
            <h2>{label}</h2>
            <div>
              {answers
                // Answers with buttons in them only work in the chat.
                .filter(({ t, a }) => t === key && !a.includes("<button"))
                .map(({ id, q, a }) => (
                  <div key={id} className="qa">
                    <h3>{q}</h3>
                    <div dangerouslySetInnerHTML={{ __html: a }} />
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
