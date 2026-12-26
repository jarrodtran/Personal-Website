import type { CSSProperties } from "react";
import { caseFigure } from "@/lib/ui";

/** One picture per case study, drawn to scale from the figures in its text. */

function Bars({
  rows,
  caption,
  moves,
}: {
  rows: { value: string; label: string; amount: number }[];
  caption: string;
  /** The case study whose number on the list is the last one here. */
  moves?: string;
}) {
  const most = Math.max(...rows.map(({ amount }) => amount));
  return (
    <figure className="pic">
      <div className="scale">
        {rows.map(({ value, label, amount }, index) => (
          <div key={value}>
            <b
              style={
                moves && index === rows.length - 1
                  ? caseFigure(moves)
                  : undefined
              }
            >
              {value}
            </b>{" "}
            <span>{label}</span>
            <i
              style={{ width: `${((amount / most) * 100).toFixed(1)}%` }}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const ActiveUsers = ({ slug }: { slug: string }) => (
  <figure className="pic">
    <b className="big" style={caseFigure(slug)}>
      1,000+
    </b>
    <span className="bigl">active users, out of 10,000 eligible employees</span>
    <div className="dots100" aria-hidden="true">
      {Array.from({ length: 100 }, (_, index) => (
        <i
          key={index}
          style={index < 10 ? ({ "--n": index } as CSSProperties) : undefined}
        />
      ))}
    </div>
    <figcaption>
      Each dot is 100 eligible employees. The bright ones are active users.
    </figcaption>
  </figure>
);

const functions = [
  "Hardware",
  "Software",
  "Fleet",
  "Product",
  "Legal",
  "Engineering",
];

const OnePlan = () => (
  <figure className="pic merge">
    <ul role="list">
      {functions.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
    <svg viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true">
      {functions.map((name, index) => {
        const y = 10 + index * 20;
        return <path key={name} d={`M0 ${y}C55 ${y} 45 60 100 60`} />;
      })}
    </svg>
    <b>One plan</b>
    <figcaption>
      Six functions, one plan, for a 200+ person engineering org.
    </figcaption>
  </figure>
);

export function CasePicture({ slug }: { slug: string }) {
  switch (slug) {
    case "tesla-energy-ai-product":
      return <ActiveUsers slug={slug} />;
    case "tesla-energy-portfolio":
      return (
        <Bars
          moves={slug}
          rows={[
            { value: "$23M", label: "budget", amount: 23 },
            {
              value: "$156M",
              label: "incremental annual profit",
              amount: 156,
            },
          ]}
          caption="Drawn to scale."
        />
      );
    case "apple-iphone-india":
      return (
        <Bars
          rows={[
            { value: "$2.5B", label: "year to March 2022", amount: 2.5 },
            { value: "$7.5B", label: "year to March 2023", amount: 7.5 },
          ]}
          caption="iPhone output in India, from press reports. Drawn to scale."
        />
      );
    case "waymo-engineering-ops":
      return <OnePlan />;
    default:
      return null;
  }
}
