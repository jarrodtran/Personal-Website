import { BackToChat } from "@/components/back-to-chat";
import { Go } from "@/components/go";
import { CasePicture } from "@/components/sections/case-picture";
import { buildAnswers } from "@/content/answers";
import { nextSelectedWork, type SelectedWorkItem } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { chatData } from "@/lib/chat/data";

/** Chat answers worth reading next, by case study. */
export const caseQuestions: Record<string, string[]> = {
  "tesla-energy-ai-product": ["adopt", "no", "hours", "team"],
  "tesla-energy-portfolio": ["inputs", "cut", "tariff", "megapack"],
  "apple-iphone-india": ["hard", "snags", "risk", "left"],
  "waymo-engineering-ops": ["agree", "dash", "safety", "results"],
};

const list = (text: string | string[]) => (Array.isArray(text) ? text : [text]);

const Lines = ({ items }: { items: string[] }) => (
  <ul role="list" className="lines">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

export function CaseStudyBody({ item }: { item: SelectedWorkItem }) {
  const { caseStudy, panel } = item;
  const [company, title] = item.title.split(": ");
  const [happened, ...more] = list(caseStudy.outcomeDetail);
  const figures = panel.supporting ?? [];
  const next = nextSelectedWork(item.slug);
  const { answers } = buildAnswers(chatData());
  const questions = (caseQuestions[item.slug] ?? []).flatMap(
    (id) => answers.find((answer) => answer.id === id) ?? [],
  );

  return (
    <div className="ask page">
      <article>
        <div className="sky">
          <div className="glow" aria-hidden="true" />
          <div className="wrap lead">
            <div>
              <BackToChat />
              <p className="co">{company}</p>
              <h1>{title}</h1>
              <p className="intro">{item.problem}</p>
            </div>
            <CasePicture slug={item.slug} />
          </div>
        </div>
        <div className="wrap study">
          {/* A single figure is already in the picture. */}
          {figures.length > 1 ? (
            <div className="figrow">
              {figures.map(({ value, label }) => (
                <div key={label}>
                  <b>{value}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          ) : null}
          <section>
            <h2>What was going on</h2>
            <div>
              {list(caseStudy.context).map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </section>
          <section>
            <h2>What shaped it</h2>
            <div>
              <Lines items={caseStudy.constraints} />
            </div>
          </section>
          <section>
            <h2>What we decided</h2>
            <div>
              <Lines items={caseStudy.decisions} />
            </div>
          </section>
          <section>
            <h2>What happened</h2>
            <div>
              <p className="key">{happened}</p>
              {more.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </section>
          <section>
            <h2>What I did</h2>
            <div>
              <p className="key">{item.contribution}</p>
              <Lines items={caseStudy.role} />
            </div>
          </section>
          <section className="askb no-print">
            <h2>Ask me about it</h2>
            <div className="chips">
              {questions.map(({ id, q }) => (
                <a key={id} href={withBasePath(`/#q-${id}`)}>
                  {q}
                </a>
              ))}
            </div>
          </section>
        </div>
      </article>
      {next ? (
        <a className="nextc" href={withBasePath(`/work/${next.slug}/`)}>
          <div className="wrap">
            <span>Next case study</span>
            <b>{next.title}</b>
            <Go />
          </div>
        </a>
      ) : null}
    </div>
  );
}
