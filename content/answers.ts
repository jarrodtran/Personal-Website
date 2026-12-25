/**
 * What the home page chat says. Every fact must come from content/resume.json,
 * content/site.ts, or something Jarrod said himself. Do not add motives,
 * opinions or anecdotes he has not given, and say a book "is on my shelf",
 * not that he read it.
 *
 * Answers are HTML. The chat puts them on the page as they are, so anything
 * that is not written here goes through `escapeHtml`.
 */
import { withBasePath as to } from "@/lib/base-path";

export type TopicKey =
  "work" | "ai" | "energy" | "track" | "stories" | "books" | "me";

export interface Answer {
  /** Used in links to one answer (/#q-<id>), so keep it stable. Letters only. */
  id: string;
  t: TopicKey;
  /** The question as shown. */
  q: string;
  /** Extra words that should find this answer. */
  k: string;
  /** Follow-up answer ids. */
  f: string[];
  /** Answer HTML. */
  a: string;
}

/** A tuple, because the whole list ships to the browser. */
export type ChatBook = [title: string, author: string, cat: number];

export interface ChatData {
  books: ChatBook[];
  cats: string[];
  /** The books being read now. */
  reading: { title: string; author: string; src?: string }[];
  /** Contact addresses, from content/site.ts. */
  links: { email: string; linkedin: string; x: string; substack: string };
  /** Where questions without an answer are saved. Absent saves nothing. */
  unansweredUrl?: string;
  /** The newest essay, once there is one. */
  latest?: { title: string; href: string };
}

export interface ChatContent {
  answers: Answer[];
  topics: [TopicKey, string][];
  tours: Record<string, string[]>;
  tourEnd: Record<string, string>;
  /** Three books from a shelf: random, or the ones in `titles`. */
  pickBooks: (
    cat: number,
    titles?: string[],
  ) => { html: string; titles: string[] };
  catBtns: string;
  mail: string;
}

export const escapeHtml = (s: unknown) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const esc = escapeHtml;

export function buildAnswers(D: ChatData): ChatContent {
  const { reading, latest, links } = D;
  const essayText = latest
    ? `The latest essay is <a href="${esc(latest.href)}">${esc(latest.title)}</a>.`
    : "The first essay is coming soon, so there’s nothing to read yet. Subscribe and you’ll get it.";
  const mail = `<div class="lk"><a href="mailto:${links.email}">${links.email}</a><a href="${links.linkedin}">LinkedIn</a></div>`;
  const subscribe = `<div class="lk"><a href="${links.substack}">Subscribe on Substack</a></div>`;
  const figs = (a: [string, string][]) =>
    '<div class="figs">' +
    a.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("") +
    "</div>";
  const S = 2017 + 2 / 12,
    E = 2027,
    P = (y: number) => (((y - S) / (E - S)) * 100).toFixed(1);
  const career: [string, number, number][] = [
    ["Amazon", 2017 + 2 / 12, 2018 + 3 / 12],
    ["Tesla", 2018 + 5 / 12, 2021 + 5 / 12],
    ["Apple", 2021 + 5 / 12, 2022 + 5 / 12],
    ["Waymo", 2022 + 9 / 12, 2023 + 4 / 12],
    ["Tesla Energy", 2023 + 7 / 12, 2026.98],
  ];
  const tl =
    '<div class="tl" role="img" aria-label="Career timeline: Amazon, March 2017 to April 2018. Tesla, June 2018 to June 2021. Apple, June 2021 to June 2022. Waymo, October 2022 to May 2023. Tesla Energy, August 2023 to now.">' +
    career
      .map(
        ([n, a, b]) =>
          `<div class="r"><span>${n}</span><div class="t"><i style="left:${P(a)}%;width:${(Number(P(b)) - Number(P(a))).toFixed(1)}%"></i></div></div>`,
      )
      .join("") +
    '<div class="y"><span>2017</span>' +
    [2020, 2023]
      .map((y) => `<span class="at" style="left:${P(y)}%">${y}</span>`)
      .join("") +
    "<span>Now</span></div></div>";
  const covers =
    '<div class="books">' +
    reading
      .map(
        (b) =>
          `<figure>${b.src ? `<img src="${esc(b.src)}" width="96" height="146" alt="Cover of ${esc(b.title)}" loading="lazy">` : ""}<figcaption>${esc(b.title)}, ${esc(b.author)}</figcaption></figure>`,
      )
      .join("") +
    "</div>";
  const now = reading.map((b) => `${esc(b.title)} by ${esc(b.author)}`);
  const nowText =
    now.length === 2
      ? `Two at the moment: ${now[0]}, and ${now[1]}.`
      : now.length
        ? `Right now: ${now.join(", ")}.`
        : "Nothing listed right now, but the whole shelf is open.";
  const catBtns =
    '<div class="cats">' +
    D.cats
      .map((c, i) => `<button type="button" data-cat="${i}">${esc(c)}</button>`)
      .join("") +
    "</div>";

  const shelfCounts = D.cats
    .map((c, i): [string, number] => [
      c,
      D.books.filter((b) => b[2] === i).length,
    ])
    .sort((a, b) => b[1] - a[1]);
  const social = `<div class="lk"><a href="${links.x}">X</a><a href="${links.linkedin}">LinkedIn</a></div>`;

  // Counts worked out from the library, so they stay right when books are added.
  const people = (a: string) =>
    a
      .replace(/\(.*?\)/g, "")
      .split(/ and |, /)
      .map((s) => s.trim())
      .filter(Boolean);
  const byAuthor: Record<string, ChatBook[]> = {};
  for (const b of D.books)
    for (const p of people(b[1])) (byAuthor[p] = byAuthor[p] || []).push(b);
  const topAuthors = Object.entries(byAuthor)
    .filter(([, b]) => b.length >= 3)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const bookRows = (list: ChatBook[]) =>
    `<ul class="shelf">${list.map((b) => `<li>${esc(b[0])} <span>by ${esc(b[1])}</span></li>`).join("")}</ul>`;
  const shelfOf = (n: string) =>
    D.books.filter((b) => b[2] === D.cats.indexOf(n));

  const T: [TopicKey, string][] = [
    ["work", "My AI team"],
    ["ai", "AI at work"],
    ["energy", "Investments"],
    ["track", "Track record"],
    ["stories", "Past roles"],
    ["books", "Books"],
    ["me", "About me"],
  ];
  const A: Answer[] = [
    // My AI team
    {
      id: "do",
      t: "work",
      q: "What do you actually do?",
      k: "job role title day lead current position what do you do",
      f: ["ship", "results", "path"],
      a: "<p>I run the AI team at Tesla Energy. We build AI tools for work people already do, and 1,000+ people use them.</p><p>I hired the team, I own the roadmap, and I decide what gets built. Officially I’m Lead, AI Enablement &amp; Factory Strategy.</p>",
    },
    {
      id: "ship",
      t: "work",
      q: "What have you built?",
      k: "built build ship shipped tools made product products agent chat assistant troubleshooting",
      f: ["hub", "measure", "models"],
      a:
        '<p>20+ AI tools that people use at work today. A few of them:</p><ul class="pts"><li>An internal agent chat that takes on agentic work</li><li>Assistants that help with troubleshooting</li><li>A hiring hub</li><li>3D product models for onboarding, built in Three.js</li><li>Daily task automations for executives</li></ul>' +
        figs([
          ["20+", "tools in production"],
          ["1,000+", "active users"],
        ]),
    },
    {
      id: "pilots",
      t: "work",
      q: "What was there before your team?",
      k: "before pilot pilots beginning problem existed prior one-off",
      f: ["team", "pick", "adopt"],
      a: "<p>Pilots. Some looked promising, but we had no shared way to decide which ones to ship, or to tell whether they were worth it afterward.</p><p>So we stopped relying on one-offs and hired a dedicated product and engineering team. Now every tool has someone responsible for it.</p>",
    },
    {
      id: "team",
      t: "work",
      q: "How big is your team?",
      k: "team size people hire hired headcount grow staff engineers",
      f: ["boss", "fde", "users"],
      a:
        "<p>We’re 15 now. I built the team from scratch, hired the first four, and we’ve been ramping like crazy.</p>" +
        figs([
          ["4", "first hires"],
          ["15", "people today"],
        ]),
    },
    {
      id: "mine",
      t: "work",
      q: "What did you personally own?",
      k: "own owned personally responsible responsibility your part yourself credit contribution",
      f: ["results", "fund", "thread"],
      a: '<p>My part of each:</p><ul class="pts"><li><b>AI at Tesla Energy:</b> the roadmap, hiring and leading the team, the review process, and the rules for what we build.</li><li><b>The $23M budget:</b> the models executives used, and the yes or no on each California project.</li><li><b>Waymo:</b> planning and quarterly reviews for Engineering Operations, plus the dashboards.</li><li><b>iPhone in India:</b> production strategy, end to end.</li></ul>',
    },
    {
      id: "fde",
      t: "work",
      q: "What is forward-deployed engineering?",
      k: "forward deployed engineering fde program model deploy",
      f: ["review", "zero", "adopt"],
      a: "<p>At Tesla Energy it’s the program my AI team runs on. I designed it from nothing.</p><p>It has three parts: how we deploy, AI training, and the architecture and security reviews.</p>",
    },
    {
      id: "review",
      t: "work",
      q: "What does a tool go through before it ships?",
      k: "ship release review security architecture arb test testing launch process",
      f: ["data", "adopt", "measure"],
      a: "<p>An architecture review, a security review, and testing with user feedback. It also has to meet our security and data requirements.</p><p>Then it ships with training, and it goes into the weekly adoption report.</p>",
    },
    {
      id: "hub",
      t: "work",
      q: "What is the hiring hub?",
      k: "hiring hub recruiting recruit resume reviewer time to hire candidates",
      f: ["data", "ship", "users"],
      a:
        "<p>A tool we built for hiring, with an automated résumé reviewer inside it. It cut time to hire by 2 weeks.</p>" +
        figs([["2 weeks", "faster time to hire"]]),
    },
    {
      id: "users",
      t: "work",
      q: "Who uses your tools?",
      k: "users who eligible employees audience customers internal people",
      f: ["adopt", "measure", "no"],
      a:
        "<p>People inside Tesla Energy. Some tools are for executives and some are for onboarding. 10,000 employees are eligible and 1,000+ are active, which is about one in ten so far.</p>" +
        figs([
          ["10,000", "eligible employees"],
          ["1,000+", "active users"],
        ]),
    },

    // Using AI at work
    {
      id: "principles",
      t: "ai",
      q: "How do you deploy AI?",
      k: "deploy approach principles rules philosophy rollout",
      f: ["adopt", "rank", "start"],
      a: "<p>Three rules.</p><p><b>Start with the work.</b> We look for the tasks eating the most time and the decisions that could be better.</p><p><b>Count who uses it.</b> If nobody opens a tool, it isn’t saving anyone time.</p><p><b>Explain it in plain language.</b> We learned that one by getting it wrong first.</p>",
    },
    {
      id: "pick",
      t: "ai",
      q: "How do you decide what to build?",
      k: "decide prioritize priority choose roadmap pick backlog",
      f: ["rank", "cut", "no"],
      a: "<p>I ask whether it saves a lot of time or improves a decision. Those get funded. Everything else waits or gets a no.</p>",
    },
    {
      id: "rank",
      t: "ai",
      q: "How do you rank AI use cases?",
      k: "rank ranking use case cases score criteria evaluate compare ideas requests intake",
      f: ["inputs", "cut", "hours"],
      a: "<p>The same way I ranked investments: put every request on the same terms, then compare the return.</p><p>For AI, we fund whatever saves the most time or improves a decision. Each use case we take on gets an owner.</p>",
    },
    {
      id: "adopt",
      t: "ai",
      q: "How do you get people to use AI?",
      k: "adoption adopt use training train convince resistance habit usage",
      f: ["plain", "measure", "redo"],
      a: "<p>Build for work they already do, and tell them in plain language what changes in their day.</p><p>After that, every release comes with training, and we look at logins each week. Giving someone access doesn’t count as adoption.</p>",
    },
    {
      id: "measure",
      t: "ai",
      q: "How do you know a tool is working?",
      k: "measure metric metrics success roi value logins track working",
      f: ["hours", "weekly", "honest"],
      a: "<p>First, whether people log in. We count unique logins and report them weekly.</p><p>Second, the time it saves. That part is an estimate from our productivity model. Logins are counted.</p>",
    },
    {
      id: "weekly",
      t: "ai",
      q: "What do you look at every week?",
      k: "every week weekly cadence routine rhythm check review regular monday",
      f: ["measure", "entry", "users"],
      a: "<p>Adoption. We count unique logins and report active users weekly.</p><p>On iPhone in India it was demand forecasts. We reviewed them each week and turned them into funding and readiness plans.</p>",
    },
    {
      id: "hours",
      t: "ai",
      q: "Where does the 540 hours a week come from?",
      k: "540 hours saved week time productivity model 1.6m estimate savings calculate",
      f: ["honest", "measure", "rank"],
      a:
        "<p>Our productivity model. It estimates the hours our tools save, about 540 a week, then multiplies them by what those hours cost the company. That’s the $1.6M a year.</p>" +
        figs([
          ["~540", "hours a week, modeled"],
          ["$1.6M", "a year, modeled"],
        ]),
    },
    {
      id: "honest",
      t: "ai",
      q: "Which of your numbers are estimates?",
      k: "estimate estimates estimated real accurate trust verify honest numbers modeled projected actual proof",
      f: ["hours", "tariff", "fund"],
      a: '<p>Some of them, so here’s how to read them.</p><ul class="pts"><li><b>Counted:</b> 1,000+ active users, by unique login.</li><li><b>Modeled:</b> 540 hours a week and the $1.6M a year that comes from it.</li><li><b>Projected:</b> the $550M in tariff exposure we avoided.</li><li><b>Annualized:</b> $260M in savings from the robotics and headcount program.</li></ul>',
    },
    {
      id: "no",
      t: "ai",
      q: "What won’t you build?",
      k: "wont refuse monitor monitoring ethics surveillance attendance",
      f: ["data", "cut", "principles"],
      a: "<p>Anything that monitors employees. Attendance tracking is the usual ask. We say no every time, even when the reason is a fair one.</p><p>I set the rules for what we build, and that one applies to the whole program.</p>",
    },
    {
      id: "data",
      t: "ai",
      q: "How do you handle personal data?",
      k: "personal data privacy pii information employee sensitive private confidential",
      f: ["no", "review", "hub"],
      a: "<p>We don’t monitor employees or post their personal information. Some tools do need to see personal data from time to time, and that use is controlled.</p><p>Every tool also goes through a security review before release.</p>",
    },
    {
      id: "models",
      t: "ai",
      q: "What models and tools do you use?",
      k: "models model claude grok llm stack python tableau coding terminal technology rag",
      f: ["tech", "ship", "bot"],
      a: "<p>Claude and Grok run the tools, and the team builds with terminal-based coding tools. The troubleshooting assistants use retrieval, so they answer from source material.</p><p>For investment models I’ve used Python and Tableau.</p>",
    },
    {
      id: "plain",
      t: "ai",
      q: "How do you explain AI to non-technical people?",
      k: "explain explaining non technical nontechnical plain language simple jargon communicate",
      f: ["redo", "adopt", "start"],
      a: "<p>In plain language. People want to know what a tool does for their work and what changes in their day.</p><p>Most don’t need to hear how it works.</p>",
    },
    {
      id: "redo",
      t: "ai",
      q: "What would you do differently?",
      k: "differently wrong lesson lessons learn learned mistake regret",
      f: ["plain", "adopt", "hard"],
      a: "<p>Drop the technical language sooner. Early on we talked about how the tools worked, and we lost people.</p><p>They wanted to know what a tool would change in their day.</p>",
    },
    {
      id: "start",
      t: "ai",
      q: "Advice for someone starting an AI program?",
      k: "advice starting start new program begin tips recommend first steps someone",
      f: ["pilots", "no", "honest"],
      a: '<p>Here’s what we do:</p><ul class="pts"><li>Find the tasks that eat the most time.</li><li>Give each tool an owner.</li><li>Decide what you’ll refuse to build.</li><li>Ship training with every release.</li><li>Count logins. Having access doesn’t count.</li></ul>',
    },

    // Money and tariffs
    {
      id: "fund",
      t: "energy",
      q: "What did you do with the $23M budget?",
      k: "budget 23m investment portfolio fund funding profit 156m megapack capital",
      f: ["inputs", "cut", "megapack"],
      a:
        "<p>More than 50 initiatives were competing for $23M, and leadership needed a way to compare their expected returns. I built the models that ranked them all on the same terms.</p><p>We funded the best returns and cut the rest. The projects we picked delivered $156M in incremental annual profit.</p>" +
        figs([
          ["$23M", "budget"],
          ["50+", "initiatives ranked"],
          ["$156M", "incremental annual profit"],
        ]),
    },
    {
      id: "inputs",
      t: "energy",
      q: "What went into the investment model?",
      k: "model inputs python tableau investment labor cost timing return formula built spreadsheet",
      f: ["cut", "rank", "tech"],
      a: "<p>Three questions for every proposal: what does it do for profit, what does it cost, and when can it deliver?</p><p>Under those sat investment, labor, cost and timing, built in Python and Tableau.</p>",
    },
    {
      id: "cut",
      t: "energy",
      q: "What did you say no to?",
      k: "cut reject rejected turned down no crane welding robot tradeoff declined killed",
      f: ["no", "fund", "hard"],
      a: "<p>A crane, for one. Installing another meant too much downtime, so we cut it. The automated welding robots got funded.</p><p>On the AI side, it’s every request to monitor employees.</p>",
    },
    {
      id: "capacity",
      t: "energy",
      q: "How did you add 7.5% capacity?",
      k: "capacity 7.5 california megapack site expand expansion",
      f: ["cut", "robots", "tariff"],
      a:
        "<p>By putting the $23M into the California Megapack site.</p><p>I made the yes or no call on each project, judging capital cost, feasibility and what it would do to the rest of the site.</p>" +
        figs([["7.5%", "more site capacity"]]),
    },
    {
      id: "megapack",
      t: "energy",
      q: "What is a Megapack?",
      k: "megapack tesla energy battery storage grid product",
      f: ["capacity", "tariff", "fund"],
      a: '<p>Tesla’s big battery for storing energy for the power grid. It’s a Tesla Energy product.</p><p>It scaled 3.2× over the same stretch I was reworking the investment plan around tariffs.</p><div class="lk"><a href="https://www.tesla.com/megapack">Megapack on tesla.com</a></div>',
    },
    {
      id: "tariff",
      t: "energy",
      q: "How did you handle tariffs?",
      k: "tariff tariffs china trade zone foreign import imports 550m hedge",
      f: ["honest", "capacity", "snags"],
      a:
        "<p>With timing. Battery modules from China came in through foreign-trade zones, and we chose when they entered and left as the rates changed. It worked a lot like a hedge.</p><p>We also fast-tracked more zones and exclusions. Rates kept moving while plans were in motion, and Megapack was scaling 3.2× at the same time.</p>" +
        figs([
          ["$550M", "projected exposure mitigated"],
          ["3.2×", "Megapack scale-up"],
        ]),
    },
    {
      id: "robots",
      t: "energy",
      q: "What was the $260M program?",
      k: "260m robotics robot robotic automation headcount program champion savings annualized",
      f: ["honest", "fund", "capacity"],
      a: "<p>A robotic automation and headcount program that saved $260M on an annualized basis. I was its Program Champion.</p><p>It was separate from the $23M budget.</p>",
    },

    // Track record: what someone hiring or partnering would ask
    {
      id: "results",
      t: "track",
      q: "What results can you point to?",
      k: "results result achievements achievement accomplishments accomplishment impact highlights wins success",
      f: ["proud", "honest", "hard"],
      a: '<p>From my last four jobs:</p><ul class="pts"><li><b>Tesla Energy:</b> the portfolio my model ranked delivered $156M in incremental annual profit, and 1,000+ people use our AI tools.</li><li><b>Waymo:</b> six separate plans became one, for a 200+ person org.</li><li><b>Apple:</b> iPhone India grew from 4.3M to 16.9M units in a year.</li><li><b>Tesla:</b> Model 3 and Model Y each reached 10,000 units a week.</li></ul>',
    },
    {
      id: "skills",
      t: "track",
      q: "What are your areas of expertise?",
      k: "skills skill expertise strengths strength good at specialty specialize areas",
      f: ["results", "tech", "zero"],
      a: '<ul class="pts"><li>AI product</li><li>Leading across functions</li><li>Structured problem-solving</li><li>Deciding where capital goes</li><li>Launches that start from zero</li></ul><p>I’ve built models in Python and Tableau, and my team builds on Claude and Grok.</p>',
    },
    {
      id: "lead",
      t: "track",
      q: "Have you led teams before?",
      k: "led lead leader leading managed manage manager people team teams reports leadership experience",
      f: ["team", "amazon", "agree"],
      a:
        "<p>Yes. At Amazon I led 100+ associates.</p><p>At Tesla Energy I built the AI product and engineering team, and I lead it today. We’re 15 people.</p>" +
        figs([
          ["100+", "associates at Amazon"],
          ["15", "people at Tesla Energy"],
        ]),
    },
    {
      id: "boss",
      t: "track",
      q: "What are you like to work for?",
      k: "management style leadership boss manager manage managing autonomy async asynchronous hands off team culture micromanage",
      f: ["proud", "team", "lead"],
      a: "<p>I’d say autonomy and enablement. I make sure people have the tools and skills to run on their own, and we work asynchronously so they can focus deeply.</p><p>They get plenty of exposure to senior leadership. I’m hands off until they need support, and I focus on putting them in the right spots more than monitoring their work.</p>",
    },
    {
      id: "proud",
      t: "track",
      q: "What are you proudest of?",
      k: "proud proudest pride people grow growth careers mentor develop",
      f: ["boss", "results", "left"],
      a: "<p>The team members I’ve been able to help grow. Their careers continue to excel, even after I move teams.</p>",
    },
    {
      id: "zero",
      t: "track",
      q: "What have you built from scratch?",
      k: "scratch zero one greenfield new nothing founded started ground up",
      f: ["fde", "india", "wheels"],
      a: '<ul class="pts"><li><b>Tesla Energy:</b> the AI team, and the forward-deployed engineering program it runs on.</li><li><b>Apple:</b> I owned production strategy as iPhone sites in Chennai and Bangalore went from greenfield to full scale.</li><li><b>Tesla:</b> Warehouse on Wheels, a platform I designed and launched.</li></ul>',
    },
    {
      id: "budgets",
      t: "track",
      q: "What size budgets have you worked with?",
      k: "budget budgets size money dollars p&l pnl spend opex capital largest biggest",
      f: ["fund", "wheels", "india"],
      a: '<ul class="pts"><li><b>$23M</b> in Tesla Energy investments. I made the yes or no call on each California project.</li><li><b>$3.5M a month</b> in operating expenses, managed by Warehouse on Wheels.</li><li><b>$2B to $10B</b> in program revenue for iPhone in India, where I owned production strategy.</li></ul>',
    },
    {
      id: "execs",
      t: "track",
      q: "How have you worked with executives?",
      k: "executives executive leadership senior leaders c suite board present report",
      f: ["inputs", "hard", "measure"],
      a: '<ul class="pts"><li><b>Choosing investments:</b> executives used my models to rank 50+ initiatives at Tesla Energy.</li><li><b>Raising problems:</b> at Apple, I brought the yield pause and other timing and quality risks to leadership.</li><li><b>Reporting:</b> I report AI adoption to leadership.</li></ul>',
    },
    {
      id: "risk",
      t: "track",
      q: "How do you handle risk?",
      k: "risk risks uncertainty uncertain mitigate contingency backup plan b",
      f: ["hard", "tariff", "snags"],
      a: '<p>Three examples:</p><ul class="pts"><li><b>Timing:</b> in India, one schedule held market entry, partner checks and launch readiness, so the timing risks sat in one place.</li><li><b>Geography:</b> we qualified additional sources, so we depended less on one place.</li><li><b>Quality:</b> I took the yield problem to leadership, and we paused the launch.</li></ul>',
    },

    // Apple, Waymo and before
    {
      id: "hard",
      t: "stories",
      q: "What was your hardest call on iPhone in India?",
      k: "hard hardest difficult tough call yield pause delay quality",
      f: ["risk", "execs", "redo"],
      a: "<p>Pausing the iPhone launch in India to improve yield. We had a date to hit, and the pause put us behind it.</p><p>I brought the risk to leadership, and we held until the product was right. It cost us time against the plan. We made it up later through other initiatives.</p>",
    },
    {
      id: "india",
      t: "stories",
      q: "What did you do at Apple?",
      k: "apple iphone india chennai bangalore",
      f: ["hard", "entry", "snags"],
      a:
        "<p>I owned production strategy for iPhone in India. Sites in Chennai and Bangalore went from greenfield to full scale.</p><p>Units grew 293% year over year, from 4.3M to 16.9M. Program revenue rose from $2B to $10B.</p>" +
        figs([
          ["293%", "unit growth"],
          ["$2B → $10B", "program revenue"],
          ["6 → 40+", "export countries"],
        ]),
    },
    {
      id: "entry",
      t: "stories",
      q: "How do you launch in a new country?",
      k: "launch country market entry international expansion schedule forecast global",
      f: ["snags", "hard", "tariff"],
      a: "<p>For iPhone in India, we put market entry, partner checks and launch readiness on one schedule. That way the timing risks showed up in one place.</p><p>Every week we reviewed the demand forecasts and turned them into funding and readiness plans.</p>",
    },
    {
      id: "snags",
      t: "stories",
      q: "What were the hard parts in India?",
      k: "india difficult challenge problems partner partners risk geopolitical regulatory obstacles",
      f: ["hard", "entry", "thread"],
      a: '<p>Partner readiness was the part that lagged, and it wasn’t the only thing shaping the schedule.</p><ul class="pts"><li>Partners were behind the volume we expected.</li><li>Quality requirements and regulatory approvals set limits on the schedule.</li><li>Demand forecasts and geopolitical risk both shaped our readiness decisions. We also qualified more sources to depend less on one geography.</li></ul>',
    },
    {
      id: "waymo",
      t: "stories",
      q: "What did you do at Waymo?",
      k: "waymo plan planning okr okrs engineering operations",
      f: ["agree", "dash", "safety"],
      a:
        "<p>I ran planning for Engineering Operations. Six functions had six separate plans, and when their numbers differed, leadership had to reconcile them before making decisions.</p><p>I moved them onto one plan covering an engineering org of 200+ people.</p>" +
        figs([
          ["6 → 1", "plans"],
          ["200+", "people in the org"],
        ]),
    },
    {
      id: "safety",
      t: "stories",
      q: "How did safety fit into the Waymo plan?",
      k: "safety safe regulatory regulator regulators waymo plan commercial deployment",
      f: ["waymo", "agree", "dash"],
      a: "<p>Every plan had to account for safety and regulatory work.</p><p>Engineering Operations needed one plan that brought those priorities together with commercial deployment.</p>",
    },
    {
      id: "agree",
      t: "stories",
      q: "How did you get six functions onto one plan?",
      k: "agree align alignment functions cross functional consensus stakeholders conflict shared teams",
      f: ["dash", "thread", "entry"],
      a: "<p>We put goals, resource plans and quarterly reviews on one schedule, so every function worked from the same dates.</p><p>Decisions about priorities and resources moved into those reviews too, where all six could see the tradeoffs.</p>",
    },
    {
      id: "dash",
      t: "stories",
      q: "What did the Waymo dashboards replace?",
      k: "dashboard dashboards reporting reports automation fleet health milestones email manual",
      f: ["agree", "measure", "waymo"],
      a: "<p>Reports that were manual or sent by email. Making them took time away from the planning itself.</p><p>The dashboards covered performance, vehicle health and milestones. One-off reporting requests dropped after that.</p>",
    },
    {
      id: "ramp",
      t: "stories",
      q: "What did you do in your first stretch at Tesla?",
      k: "first stretch special projects 2018 tesla program manager fremont",
      f: ["cells", "cars", "left"],
      a: "<p>New programs, for three years in Fremont. The main ones were the 4680 battery cell, the Model 3 and Model Y ramps, and a platform called Warehouse on Wheels.</p>",
    },
    {
      id: "cells",
      t: "stories",
      q: "What was Project Roadrunner?",
      k: "roadrunner 4680 battery cell day unveiling pilot",
      f: ["cars", "wheels", "hard"],
      a: "<p>Tesla’s 4680 battery cell program. I took it from pilot to launch readiness, through the public unveiling at Battery Day in 2020.</p>",
    },
    {
      id: "cars",
      t: "stories",
      q: "What was the Model 3 and Model Y ramp?",
      k: "model 3 y ramp cars production delivery weekly goals recovery",
      f: ["cells", "wheels", "india"],
      a:
        "<p>Two years of production planning and recovery, starting at launch. Each model got to 10,000 units a week.</p><p>We hit every quarterly production and delivery goal along the way.</p>" +
        figs([["10,000", "units a week, each model"]]),
    },
    {
      id: "wheels",
      t: "stories",
      q: "What is Warehouse on Wheels?",
      k: "warehouse wheels platform opex operating expenses 3.5m",
      f: ["budgets", "cars", "amazon"],
      a: "<p>A platform I designed and launched at Tesla. It managed $3.5M a month in operating expenses.</p>",
    },
    {
      id: "amazon",
      t: "stories",
      q: "Where did you start?",
      k: "start started first job amazon early beginning",
      f: ["ramp", "lead", "thread"],
      a:
        "<p>At Amazon in Patterson, California. I was an Operations Area Manager, leading 100+ people in a building of a million square feet.</p>" +
        figs([
          ["100+", "associates"],
          ["350K", "SKUs"],
        ]),
    },

    // Books
    {
      id: "read",
      t: "books",
      q: "What are you reading?",
      k: "reading currently now book books",
      f: ["aibooks", "authors", "write"],
      a: `<p>${nowText}</p>` + (now.length ? covers : ""),
    },
    {
      id: "shelves",
      t: "books",
      q: "What’s on your bookshelf?",
      k: "library shelves shelf bookshelf categories genres collection how many books",
      f: ["authors", "fiction", "shelf"],
      a:
        `<p>${D.books.length} books. Money, leadership and self-help take up the most room:</p>` +
        figs(shelfCounts.slice(0, 3).map(([c, n]) => [String(n), esc(c)])) +
        '<div class="lk"><a href="' +
        to("/library/") +
        '">The whole library</a></div>',
    },
    {
      id: "authors",
      t: "books",
      q: "Which authors show up most?",
      k: "authors author most favorite writer writers dalio peterson greene",
      f: ["shelves", "fiction", "read"],
      a:
        "<p>Going by the shelf, these are the ones with three or more books:</p>" +
        figs(topAuthors.map(([n, b]) => [String(b.length), esc(n)])),
    },
    {
      id: "aibooks",
      t: "books",
      q: "Which books on AI do you have?",
      k: "ai technology tech book books shelf",
      f: ["read", "shelves", "principles"],
      a:
        "<p>This is the whole Technology &amp; AI shelf:</p>" +
        bookRows(shelfOf("Technology & AI")),
    },
    {
      id: "fiction",
      t: "books",
      q: "Any fiction on your shelf?",
      k: "fiction novel novels stories classics mythology",
      f: ["authors", "shelf", "fun"],
      a:
        `<p>It’s my smallest shelf. ${shelfOf("Fiction").length} books, and two of them are by Stephen Fry.</p>` +
        bookRows(shelfOf("Fiction")),
    },
    {
      id: "shelf",
      t: "books",
      q: "Can you pull a few books off your shelf?",
      k: "recommend recommendation suggest favourite pick book books",
      f: ["shelves", "authors", "read"],
      a: "<p>Pick a shelf and I’ll pull three at random.</p>" + catBtns,
    },

    // About me
    {
      id: "short",
      t: "me",
      q: "Can you give me the short version?",
      k: "short version summary summarize overview quick intro introduction elevator pitch bio tldr",
      f: ["results", "thread", "hard"],
      a: "<p>I run the AI team at Tesla Energy, and I built it from scratch.</p><p>Before that I put Waymo’s Engineering Operations on one plan, ran production strategy for iPhone in India, and spent three years on new programs at Tesla. I started at Amazon.</p><p>I live in Houston, I’m a huge sports fan, and I write Worth Mulling on the side.</p>",
    },
    {
      id: "thread",
      t: "me",
      q: "What ties it all together?",
      k: "connect connects common theme thread pattern similar",
      f: ["agree", "fund", "mine"],
      a: '<p>Compare the last three.</p><ul class="pts"><li><b>Apple:</b> we ran market entry, partner checks and launch readiness on one schedule.</li><li><b>Waymo:</b> six functions planned separately, and I moved them onto one plan.</li><li><b>Tesla Energy:</b> I built the models that let leaders rank 50+ initiatives on the same terms.</li></ul>',
    },
    {
      id: "path",
      t: "me",
      q: "Where have you worked?",
      k: "career background worked before companies experience history resume path",
      f: ["years", "results", "back"],
      a:
        "<p>Amazon, Tesla, Apple, Waymo, then Tesla again.</p>" +
        tl +
        '<div class="lk"><a href="' +
        to("/resume/") +
        '">Full résumé</a></div>',
    },
    {
      id: "left",
      t: "me",
      q: "Why did you leave Tesla, then go back?",
      k: "leave left quit return returned back tesla why reason again boomerang",
      f: ["india", "back", "boss"],
      a: "<p>I left to get experience in global operations overseas, beyond just China. My next job was at Apple, on iPhone in India.</p><p>The speed and intensity of Tesla is what brought me back.</p>",
    },
    {
      id: "years",
      t: "me",
      q: "How long have you been working?",
      k: "years long experience since 2017 begin started cities",
      f: ["amazon", "path", "back"],
      a: "<p>Since March 2017, when I started at Amazon in Patterson, California.</p><p>Tesla was in Fremont, Apple in Cupertino and Waymo in Mountain View. At Tesla Energy I’m in Houston.</p>",
    },
    {
      id: "back",
      t: "me",
      q: "When did you go back to Tesla?",
      k: "back return returned rejoin rejoined tesla again 2023",
      f: ["left", "waymo", "do"],
      a: "<p>August 2023, two years after I left. In between I was at Apple and then Waymo.</p><p>The first time I worked on cars and battery cells. This time it’s Tesla Energy.</p>",
    },
    {
      id: "tech",
      t: "me",
      q: "Are you technical?",
      k: "technical engineer code coding programmer developer background program",
      f: ["skills", "inputs", "school"],
      a: "<p>My degree is in business administration, with a focus on finance.</p><p>I built the investment models at Tesla Energy in Python and Tableau, and I lead a team that builds software.</p>",
    },
    {
      id: "school",
      t: "me",
      q: "Where did you study?",
      k: "school college degree education study studied university buffalo finance",
      f: ["amazon", "tech"],
      a: "<p>University at Buffalo. I have a B.S. in Business Administration, Finance, and graduated cum laude.</p>",
    },
    {
      id: "write",
      t: "me",
      q: "What is Worth Mulling?",
      k: "write writing substack worth mulling blog essay essays newsletter",
      f: ["sub", "read", "fun"],
      a:
        `<p>My Substack. ${essayText}</p>` +
        "<p>I started it to get my thoughts down on paper and keep the brain rot away. I write about whatever I’ve been exploring, which usually means I fell down a rabbit hole first.</p>" +
        subscribe,
    },
    {
      id: "sub",
      t: "me",
      q: "How do I get your essays?",
      k: "subscribe subscription free cost price paid unsubscribe sign up email essays newsletter follow",
      f: ["write", "read", "fun"],
      a:
        `<p>Subscribe on Substack. It’s free, essays come by email, and you can unsubscribe anytime.${latest ? "" : " The first one is coming soon."}</p>` +
        subscribe,
    },
    {
      id: "fun",
      t: "me",
      q: "What do you do outside work?",
      k: "fun hobby hobbies sports outside weekend football soccer manchester city patriots nfl premier",
      f: ["read", "write", "short"],
      a: "<p>Sports. I’m a huge fan, and my teams are Manchester City and the New England Patriots.</p>",
    },
    {
      id: "where",
      t: "me",
      q: "Where are you based?",
      k: "where live based located location houston texas",
      f: ["fun", "reach"],
      a: "<p>Houston, Texas.</p>",
    },
    {
      id: "bot",
      t: "me",
      q: "Is this an AI chatbot?",
      k: "bot chatbot ai real person automated generated actually human site answers",
      f: ["models", "reach"],
      a:
        "<p>No. These answers are all written ahead of time, and the page matches your question to the closest one. Nothing is generated while you wait.</p><p>If you want the real me, send an email.</p>" +
        mail,
    },
    {
      id: "social",
      t: "me",
      q: "Are you on X?",
      k: "x twitter github social socials online handle follow",
      f: ["reach", "write"],
      a: "<p>Yes. I’m @ItsJarrodTran.</p>" + social,
    },
    {
      id: "reach",
      t: "me",
      q: "How do I reach you?",
      k: "contact email reach talk linkedin meet coffee",
      f: ["social", "where"],
      a:
        "<p>If you want to talk about work, AI or a good book, email is the best way to reach me.</p>" +
        mail,
    },
  ];
  function pickBooks(ci: number, titles?: string[]) {
    const list = D.books.filter((b) => b[2] === ci);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    const kept = titles
      ?.map((t) => D.books.find((b) => b[0] === t))
      .filter((b) => b !== undefined);
    const three = kept?.length ? kept : list.slice(0, 3);
    const html =
      `<p>Three from my ${esc(D.cats[ci])} shelf:</p><ul class="shelf">${three.map((b) => `<li>${esc(b[0])} <span>by ${esc(b[1])}</span></li>`).join("")}</ul>` +
      catBtns +
      '<div class="lk"><a href="' +
      to("/library/") +
      '">The whole library</a></div>';
    return { html, titles: three.map((b) => b[0]) };
  }
  // Story answers link to the full case study (/work/<slug>/).
  const CS = {
    "tesla-energy-ai-product": [
      "ship",
      "pilots",
      "fde",
      "review",
      "measure",
      "no",
    ],
    "tesla-energy-portfolio": [
      "fund",
      "inputs",
      "cut",
      "capacity",
      "tariff",
      "megapack",
    ],
    "apple-iphone-india": ["hard", "india", "entry", "snags", "risk"],
    "waymo-engineering-ops": ["waymo", "agree", "dash", "safety"],
  };
  for (const [slug, ids] of Object.entries(CS))
    for (const id of ids) {
      const x = A.find((a) => a.id === id);
      if (x)
        x.a += `<div class="lk"><a href="${to(`/work/${slug}/`)}">Read the full case study</a></div>`;
    }
  // Short guided tours, picked by who is asking.
  const tours: Record<string, string[]> = {
    work: ["results", "ship", "hard", "boss"],
    read: ["write", "read", "authors", "fiction"],
    curious: ["short", "left", "fun", "reach"],
  };
  // Shown once when a tour finishes. The curious tour already ends on the contact answer.
  const tourEnd: Record<string, string> = {
    work:
      "<p>That’s the tour. If you want to talk about work, email is the best way to reach me.</p>" +
      mail,
    read:
      `<p>That’s the tour. ${latest ? essayText : "The first essay is coming soon."}</p>` +
      subscribe,
  };
  return { answers: A, topics: T, tours, tourEnd, pickBooks, catBtns, mail };
}
