import { CareerDraw } from "@/components/sections/career-draw";
import { resume } from "@/content/resume";
import { site } from "@/content/site";
import { careerSpan, type CareerSpan } from "@/lib/career";

/** Answer that opens for each stop, by résumé dates. */
const story: Record<string, string> = {
  "Tesla Energy": "do",
  Waymo: "waymo",
  Apple: "india",
  Tesla: "ramp",
  Amazon: "amazon",
};

const place = ({ left, width }: CareerSpan) =>
  ({ "--a": left, "--w": width }) as React.CSSProperties;

/** Five stops on one time axis, newest first, each bar sized by its real dates. */
export function Career() {
  const { stops, years } = careerSpan(resume.roles);
  return (
    // #about was the biography here before the chat; old links still land.
    <section className="path" id="about" aria-labelledby="h-path">
      <div className="wrap">
        <div className="ph">
          <h2 id="h-path">{site.sections.career.title}</h2>
          <p className="sub">{site.sections.career.intro}</p>
        </div>
        <div className="run" id="career">
          <div className="yrs" aria-hidden="true">
            {years.map(({ year, left }) => (
              <span key={year} style={{ left: `${left}%` }}>
                {year}
              </span>
            ))}
          </div>
          <ol reversed>
            {stops.map((stop) => (
              <li key={stop.dates} style={place(stop)}>
                <button type="button" data-id={story[stop.name]}>
                  <b>{stop.name}</b>
                  <i className="bar" aria-hidden="true" />
                  <span className="role">{stop.title}</span>
                  <span className="when">{stop.dates}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <CareerDraw target="career" />
      </div>
    </section>
  );
}
