import { Go } from "@/components/go";
import { buildAnswers, type ChatData } from "@/content/answers";
import { site } from "@/content/site";

/** Four numbers. Each one asks the chat for its story. */
export function Facts({ data }: { data: ChatData }) {
  const { answers } = buildAnswers(data);
  const { title, intro, facts } = site.sections.facts;
  return (
    <section aria-labelledby="h-short">
      <div className="wrap">
        <h2 id="h-short">{title}</h2>
        <p className="sub">{intro}</p>
        <div className="facts">
          {facts.map(({ value, label, answer }) => (
            <button key={answer} type="button" data-id={answer}>
              <b>{value}</b>
              <span>{label}</span>
              <em>
                {answers.find((item) => item.id === answer)?.q}
                <Go />
              </em>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
