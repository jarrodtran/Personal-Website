import type { ResumeRole } from "@/content/resume";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "Aug 2023" as a number of years: 2023 + 7/12. */
function monthOf(text: string): number {
  const [month, year] = text.split(" ");
  const index = MONTHS.indexOf(month);
  if (index < 0 || !/^\d{4}$/.test(year ?? "")) {
    throw new Error(`Not a résumé month: "${text}"`);
  }
  return Number(year) + index / 12;
}

export interface CareerSpan {
  /** Percent of the axis before the bar starts. */
  left: number;
  /** Percent of the axis the bar covers. */
  width: number;
}

export interface CareerStop extends CareerSpan {
  name: string;
  title: string;
  dates: string;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Places each role on one axis that runs from the first job to `now`. */
export function careerSpan(
  roles: Pick<ResumeRole, "company" | "heading" | "title" | "dates">[],
  now: Date = new Date(),
): { stops: CareerStop[]; years: { year: number; left: number }[] } {
  const today = now.getFullYear() + now.getMonth() / 12;
  const spans = roles.map((role) => {
    const [from, to] = role.dates.split(" to ");
    return {
      role,
      from: monthOf(from),
      to: to === "Present" ? today : monthOf(to),
    };
  });
  const start = Math.min(...spans.map(({ from }) => from));
  const end = Math.max(...spans.map(({ to }) => to));
  const at = (year: number) => round(((year - start) / (end - start)) * 100);
  const years: { year: number; left: number }[] = [];
  for (let year = Math.ceil(start); year < end - 0.25; year++) {
    years.push({ year, left: at(year) });
  }
  return {
    stops: spans.map(({ role, from, to }) => ({
      name: role.heading ?? role.company,
      title: role.title,
      dates: role.dates.replace("Present", "now"),
      left: at(from),
      width: round(((to - from) / (end - start)) * 100),
    })),
    years,
  };
}
