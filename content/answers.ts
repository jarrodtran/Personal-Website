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
  "work" | "ai" | "energy" | "track" | "stories" | "product" | "books" | "me";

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
  /** What to say when a question is on a subject the page does not cover. */
  uncovered: Record<string, Uncovered>;
  /** For someone who says they may hurt themselves. */
  care: string;
}

export interface Uncovered {
  text: string;
  /** Answers to offer instead. */
  ids: string[];
  /** Shown in place of "Email me this question". Null shows no link. */
  link?: [label: string, href: string] | null;
}

/** Answers folded into another one, so old links and saved chats still work. */
export const movedAnswers: Record<string, string> = {
  back: "left",
  rank: "pick",
  safety: "waymo",
  sub: "write",
  weekly: "measure",
  years: "path",
};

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
    : "The first essay is coming soon, so there’s nothing to read yet.";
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
    ["product", "How products work"],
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
      f: ["ship", "hard", "left"],
      a: '<p>My team builds AI tools for people at Tesla Energy. We start with the tasks that take up the most time, and 1,000+ people use what we’ve shipped.</p><ul class="pts"><li><b>I choose what we build,</b> like a hiring hub and a 3D world for learning Tesla’s products.</li><li><b>I built the team.</b> Four hires at first, 15 of us now.</li><li><b>I get the tools used.</b> Each one ships with training.</li></ul><p>Officially I’m Lead, AI Enablement &amp; Factory Strategy.</p>',
    },
    {
      id: "ship",
      t: "work",
      q: "What have you built?",
      k: "built build ship shipped tools made product products agent chat assistant troubleshooting three.js 3d onboarding executives",
      f: ["world", "users", "flop"],
      a:
        '<p>My team has shipped 20+ AI tools that people use at work today. A few of them:</p><ul class="pts"><li><b>Hiring hub:</b> includes an automated résumé reviewer. Hiring got 2 weeks faster.</li><li><b>Agent chat:</b> an internal chat that takes on agentic work, so it can carry out tasks as well as answer questions.</li><li><b>Troubleshooting assistants:</b> they look things up in source material before they answer.</li><li><b>Onboarding:</b> a 3D world of Tesla products that teaches new people about them.</li><li><b>Executive automations:</b> tools that take care of daily tasks.</li></ul>' +
        figs([
          ["20+", "tools in production"],
          ["1,000+", "active users"],
        ]),
    },
    {
      id: "world",
      t: "work",
      q: "Which of your team’s tools are you proudest of?",
      k: "proudest favorite tool best coolest 3d world simulated simulation three.js onboarding learn products",
      f: ["hub", "ship", "flop"],
      a: '<p>Two of them.</p><ul class="pts"><li><b>The 3D world:</b> a simulated world of Tesla products that teaches new people all about them. It’s built in Three.js, and it updates itself when a product’s specs change.</li><li><b>The hiring hub:</b> it scores applications, then gives the hiring manager and the other interviewers questions to ask.</li></ul>',
    },
    {
      id: "flop",
      t: "work",
      q: "Which AI tool didn’t work out?",
      k: "flop flopped failed fail tool executive assistant ea assistants personalized pivot dropped killed didnt work",
      f: ["redo", "adopt", "world"],
      a: "<p>An AI executive assistant for everyone. We tried to build one for a general launch, but an assistant has to be personal to the person using it, so no two are the same.</p><p>We pivoted. Now we train people to set up their own, with some best practices to get them going.</p>",
    },
    {
      id: "users",
      t: "work",
      q: "Who uses your tools?",
      k: "users who eligible employees audience customers internal people",
      f: ["adopt", "measure", "hub"],
      a:
        "<p>People inside Tesla Energy. The program is open to 10,000 employees, and 1,000+ actively use the tools. That’s about one in ten so far.</p><p>Some tools are for executives, some are for hiring, and some are for people who just started.</p>" +
        figs([
          ["10,000", "eligible employees"],
          ["1,000+", "active users"],
        ]),
    },
    {
      id: "team",
      t: "work",
      q: "How big is your team?",
      k: "team size people hire hired headcount grow staff engineers product",
      f: ["split", "boss", "pilots"],
      a:
        "<p>We’re 15 now, across product and engineering. I built the team from scratch, hired the first four, and we’ve been ramping like crazy.</p>" +
        figs([
          ["4", "first hires"],
          ["15", "people today"],
        ]),
    },
    {
      id: "pilots",
      t: "work",
      q: "How did the AI team start?",
      k: "before pilot pilots beginning problem existed prior one-off origin team start",
      f: ["team", "pick", "redo"],
      a: "<p>With pilots. Some looked promising, but we didn’t know if they’d help with the work people were already doing. We also had no shared way to decide which ones to ship, or to tell whether they were worth it afterward.</p><p>So we stopped relying on one-offs and hired a dedicated product and engineering team. Now every tool has someone responsible for it.</p>",
    },
    {
      id: "into",
      t: "work",
      q: "How did you get into AI?",
      k: "get into ai end up move switch from megapack planning operations experiment experimenting launch plan native funding trust",
      f: ["pilots", "tech", "execs"],
      a: "<p>By experimenting, and by showing I was willing to try it. My work at Tesla Energy before that was planning and investment for Megapack.</p><p>Then I built a launch plan for making the organization AI-native, and presented it to executive leadership to get funding and trust.</p>",
    },
    {
      id: "accurate",
      t: "work",
      q: "How do you keep AI answers accurate?",
      k: "accurate accuracy hallucinate hallucination hallucinations wrong answers made up reliable reliability quality rag grounded",
      f: ["review", "models", "data"],
      a: "<p>The troubleshooting assistants look things up in source material before they answer, so they aren’t working from the model’s memory alone.</p><p>Then people try it. Every tool is tested with user feedback before release, and every tool has an owner after it.</p>",
    },
    {
      id: "review",
      t: "work",
      q: "What does a tool go through before it ships?",
      k: "ship release review security architecture arb test testing launch process approve production",
      f: ["accurate", "data", "adopt"],
      a: '<p>Three checks:</p><ul class="pts"><li>An architecture review</li><li>A security review</li><li>Testing with user feedback</li></ul><p>It also has to meet our security and data requirements. Then it ships with training, and we report its use every week.</p>',
    },
    {
      id: "hub",
      t: "work",
      q: "What is the hiring hub?",
      k: "hiring hub recruiting recruit resume reviewer time to hire candidates",
      f: ["world", "data", "users"],
      a:
        "<p>A tool we built for hiring. Applications come in, and its résumé reviewer scores them. Then it suggests questions for the hiring manager to ask, and others for the rest of the interviewers to focus on.</p><p>It cut time to hire by 2 weeks.</p>" +
        figs([["2 weeks", "faster time to hire"]]),
    },
    {
      id: "fde",
      t: "work",
      q: "What is forward-deployed engineering?",
      k: "forward deployed engineering fde program model deploy",
      f: ["review", "adopt", "zero"],
      a: "<p>In general, it means engineers work closely with the people who’ll use the software, so it fits how they really work.</p><p>At Tesla Energy it’s the program my AI team runs on, and I designed it from nothing. It covers how we deploy, AI training, and the architecture and security reviews.</p>",
    },
    {
      id: "split",
      t: "work",
      q: "How do product and engineering split the work?",
      k: "product engineering engineers split divide roles responsibilities scope build customer interface pm fde",
      f: ["fde", "needs", "team"],
      a: "<p>Product scopes it and the forward-deployed engineers build it.</p><p>Product is also the interface with the customer. For us that’s a coworker, since the tools are for employees.</p>",
    },
    {
      id: "idea",
      t: "work",
      q: "How does an idea become a tool?",
      k: "idea process lifecycle stages steps development request finished product concept launch",
      f: ["needs", "review", "adopt"],
      a: '<p>In this order:</p><ul class="pts"><li><b>Find the work.</b> A task that eats a lot of time, or a decision that could be better.</li><li><b>Rank it.</b> It goes up against every other request, and only the strongest get funded.</li><li><b>Give it an owner.</b> One person is responsible for it, before and after launch.</li><li><b>Check it.</b> An architecture review, a security review, and testing with user feedback.</li><li><b>Ship it with training.</b></li><li><b>Count logins.</b> We report them every week.</li></ul>',
    },
    {
      id: "needs",
      t: "work",
      q: "How do you find out what people need?",
      k: "user users research discovery needs feedback interview customer listen problem",
      f: ["idea", "fde", "measure"],
      a: "<p>We start with the work itself: which tasks take up the most time, and which decisions could be better.</p><p>Then we stay close to the people doing it. Our program is forward-deployed, so engineers work closely with the people who’ll use the software. People test each tool and tell us what they think before release. After that, the logins show whether they’re using it.</p>",
    },
    {
      id: "mine",
      t: "work",
      q: "What did you personally own?",
      k: "own owned personally responsible responsibility your part yourself credit contribution decisions",
      f: ["results", "hard", "fund"],
      a: '<p>My part of each:</p><ul class="pts"><li><b>AI at Tesla Energy:</b> the roadmap, hiring and leading the team, the review process, and the rules for what we build.</li><li><b>The $23M budget:</b> the models executives used, and the yes or no on each California project.</li><li><b>Waymo:</b> planning and quarterly reviews for Engineering Operations, plus the dashboards.</li><li><b>iPhone in India:</b> production strategy, end to end.</li></ul>',
    },

    // Using AI at work
    {
      id: "pick",
      t: "ai",
      q: "How do you decide what to build?",
      k: "decide prioritize priority choose roadmap pick backlog rank ranking use case cases score criteria evaluate compare ideas requests intake",
      f: ["no", "cut", "measure"],
      a: "<p>I ask two things about every request. Does it save a lot of time? Does it improve a decision?</p><p>The strongest ones get funded, and each gets an owner. Everything else waits or gets a no. It’s the same way I ranked investments: put every request on the same terms, then compare the return.</p>",
    },
    {
      id: "adopt",
      t: "ai",
      q: "How do you get people to use AI?",
      k: "adoption adopt use training train workshop teach convince resistance habit usage",
      f: ["plain", "measure", "redo"],
      a: '<ul class="pts"><li><b>Build for work they already do.</b> We look for the tasks eating the most time.</li><li><b>Tell them what changes in their day.</b> In plain language, without the technical part.</li><li><b>Train people.</b> Every release comes with training.</li><li><b>Watch the logins.</b> We report active users every week. Giving someone access doesn’t count as adoption.</li></ul>',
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
      id: "redo",
      t: "ai",
      q: "What would you do differently?",
      k: "differently wrong lesson lessons learn learned mistake regret fail failed failure",
      f: ["flop", "plain", "hard"],
      a: "<p>Drop the technical language sooner. Early on we talked about how the tools worked.</p><p>People wanted to know what a tool would do for their work, so now we explain it in plain language.</p>",
    },
    {
      id: "start",
      t: "ai",
      q: "Any advice for starting an AI program?",
      k: "advice starting start new program begin tips recommend first steps someone",
      f: ["pick", "pilots", "adopt"],
      a: '<p>Here’s what we do:</p><ul class="pts"><li>Start with the tasks that eat the most time.</li><li>Give every tool an owner.</li><li>Decide what you’ll refuse to build. For us that’s employee monitoring.</li><li>Ship training with every release.</li><li>Count logins. Having access doesn’t count.</li><li>Skip the jargon. We learned that one by getting it wrong first.</li></ul>',
    },
    {
      id: "principles",
      t: "ai",
      q: "What’s your approach to AI at work?",
      k: "deploy approach principles rules philosophy rollout",
      f: ["pick", "adopt", "start"],
      a: "<p>Three rules.</p><p><b>Start with the work.</b> We look for the tasks eating the most time and the decisions that could be better.</p><p><b>Count who uses it.</b> If nobody opens a tool, it isn’t saving anyone time.</p><p><b>Explain it in plain language.</b> People care what it does for their work.</p>",
    },
    {
      id: "measure",
      t: "ai",
      q: "How do you know a tool is working?",
      k: "measure metric metrics success roi value logins track working weekly every week",
      f: ["hours", "users", "honest"],
      a: "<p>First, whether people log in. We count unique logins and report active users every week.</p><p>Second, the time it saves. That part is an estimate from our productivity model, so I keep the two apart.</p>",
    },
    {
      id: "hours",
      t: "ai",
      q: "Where does the 540 hours a week come from?",
      k: "540 hours saved week time productivity model 1.6m estimate savings calculate",
      f: ["honest", "measure", "pick"],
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
      a: '<p>Some of them, so here’s how to read them.</p><ul class="pts"><li><b>Counted:</b> 1,000+ active users, by unique login.</li><li><b>Modeled:</b> 540 hours a week and the $1.6M a year that comes from it.</li><li><b>Projected:</b> the $550M in tariff exposure we avoided.</li><li><b>Annualized:</b> $260M in savings from the robotics and headcount program.</li><li><b>Reported publicly:</b> company totals, such as Tesla’s weekly output and iPhone output in India.</li></ul>',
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
      k: "models model claude grok llm stack python tableau coding terminal technology rag build buy",
      f: ["accurate", "tech", "ship"],
      a: '<p>We build our own tools on top of two models, and use each for different things.</p><ul class="pts"><li><b>Claude:</b> for heavy coding and thinking.</li><li><b>Grok:</b> for live news and input, and for tasks that repeat.</li><li><b>Coding:</b> the team works with terminal-based coding tools.</li><li><b>Retrieval (RAG):</b> the troubleshooting assistants search source material before they answer.</li><li><b>3D:</b> Three.js, for the onboarding models.</li><li><b>Investment models:</b> Python and Tableau.</li></ul>',
    },
    {
      id: "plain",
      t: "ai",
      q: "How do you explain AI to non-technical people?",
      k: "explain explaining non technical nontechnical plain language simple jargon communicate",
      f: ["redo", "adopt", "start"],
      a: "<p>I start with their day and leave out how it works. Most people don’t need that part.</p><p>Take the hiring hub. “It cuts two weeks off hiring” says more than a tour of the résumé reviewer.</p>",
    },

    // Money and tariffs
    {
      id: "fund",
      t: "energy",
      q: "What did you do with the $23M budget?",
      k: "budget 23m investment portfolio fund funding profit 156m megapack capital",
      f: ["cut", "inputs", "capacity"],
      a:
        "<p>More than 50 initiatives were competing for $23M, and leadership needed a way to compare their expected returns. I built the models that ranked them all on the same terms.</p><p>We funded the best returns and cut the rest. The projects we picked delivered $156M in incremental annual profit, meaning profit on top of what was already there.</p>" +
        figs([
          ["$23M", "budget"],
          ["50+", "initiatives ranked"],
          ["$156M", "incremental annual profit"],
        ]),
    },
    {
      id: "cut",
      t: "energy",
      q: "What did you say no to?",
      k: "cut reject rejected turned down no crane welding robot tradeoff declined killed",
      f: ["no", "inputs", "hard"],
      a: "<p>A crane, for one. Installing another meant too much downtime, so we cut it. The automated welding robots got funded.</p><p>There were 50+ requests for $23M. We funded what had the best return and cut the rest. On the AI side, it’s every request to monitor employees.</p>",
    },
    {
      id: "tariff",
      t: "energy",
      q: "How did you handle tariffs?",
      k: "tariff tariffs china trade zone foreign import imports 550m hedge",
      f: ["megapack", "honest", "risk"],
      a:
        "<p>With timing. Battery modules from China came in through foreign-trade zones, which are sites in the US where imports can sit before duty is due. We chose when they entered and left as the rates changed. It worked a lot like a hedge.</p><p>We also fast-tracked more zones and exclusions. Rates kept moving while plans were in motion, and Megapack was scaling 3.2× at the same time.</p>" +
        figs([
          ["$550M", "projected exposure mitigated"],
          ["3.2×", "Megapack scale-up"],
        ]),
    },
    {
      id: "inputs",
      t: "energy",
      q: "What went into the investment model?",
      k: "model inputs python tableau investment labor cost timing return formula built spreadsheet",
      f: ["cut", "tech", "pick"],
      a: "<p>Three questions for every proposal: what does it do for profit, what does it cost, and when can it deliver?</p><p>The models tied together investment, labor, cost and timing, and I built them in Python and Tableau. Executives used them to rank every request the same way.</p>",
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
      f: ["budgets", "honest", "hard"],
      a: '<p>One or two from each of my last four jobs:</p><ul class="pts"><li><b>Tesla Energy:</b> the portfolio my model ranked delivered $156M in incremental annual profit, and 1,000+ people use our AI tools.</li><li><b>Waymo:</b> six separate plans became one, for a 200+ person org.</li><li><b>Apple:</b> iPhone exports from India went from 6 to 40+ countries.</li><li><b>Tesla:</b> I led Model 3 and Model Y production planning as Tesla’s combined output of the two passed 10,000 a week.</li></ul>',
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
      id: "skills",
      t: "track",
      q: "What are you good at?",
      k: "skills skill expertise strengths strength good at specialty specialize areas",
      f: ["results", "boss", "tech"],
      a: '<p>Four things, each with an example:</p><ul class="pts"><li><b>AI product:</b> 20+ tools shipped, with 1,000+ active users.</li><li><b>Deciding where money goes:</b> I ranked 50+ initiatives for a $23M budget.</li><li><b>Leading across functions:</b> I moved six at Waymo onto one plan.</li><li><b>Launches that start from zero:</b> iPhone sites in Chennai and Bangalore went from greenfield to full scale.</li></ul>',
    },
    {
      id: "budgets",
      t: "track",
      q: "What’s the biggest thing you’ve run?",
      k: "budget budgets size money dollars p&l pnl spend opex capital largest biggest program scope scale",
      f: ["india", "fund", "lead"],
      a: '<p>It depends how you count.</p><ul class="pts"><li><b>By reach:</b> iPhone in India. I owned production strategy as exports went from 6 to 40+ countries.</li><li><b>By budget:</b> $23M in Tesla Energy investments, with a yes or no from me on each California project.</li><li><b>By people:</b> 100+ associates at Amazon.</li></ul>',
    },
    {
      id: "lead",
      t: "track",
      q: "Have you led teams before?",
      k: "led lead leader leading managed manage manager people team teams reports leadership experience",
      f: ["boss", "agree", "amazon"],
      a:
        "<p>Yes. At Amazon I led 100+ associates.</p><p>At Tesla Energy I built the AI product and engineering team, and I lead it today. We’re 15 people.</p>" +
        figs([
          ["100+", "associates at Amazon"],
          ["15", "people at Tesla Energy"],
        ]),
    },
    {
      id: "execs",
      t: "track",
      q: "How do you work with executives?",
      k: "executives executive leadership senior leaders c suite board present report bad news",
      f: ["hard", "inputs", "measure"],
      a: '<ul class="pts"><li><b>Help them choose:</b> they used my models to rank 50+ initiatives at Tesla Energy.</li><li><b>Bring them the bad news:</b> at Apple, I took the yield problem to leadership, along with other timing and quality risks.</li><li><b>Ask for backing:</b> I presented the plan for becoming AI-native, to get funding and trust.</li><li><b>Show them the usage:</b> I report AI adoption to leadership.</li></ul>',
    },
    {
      id: "zero",
      t: "track",
      q: "What have you built from scratch?",
      k: "scratch zero one greenfield new nothing founded started ground up",
      f: ["pilots", "fde", "india"],
      a: '<ul class="pts"><li><b>Tesla Energy:</b> the AI team, and the forward-deployed engineering program it runs on.</li><li><b>Apple:</b> I owned production strategy as iPhone sites in Chennai and Bangalore went from greenfield to full scale.</li><li><b>Tesla:</b> Warehouse on Wheels, a platform I designed and launched.</li></ul>',
    },
    {
      id: "risk",
      t: "track",
      q: "How do you handle risk?",
      k: "risk risks uncertainty uncertain mitigate contingency backup plan b",
      f: ["hard", "tariff", "snags"],
      a: '<p>Four examples:</p><ul class="pts"><li><b>Timing:</b> in India, one schedule held market entry, partner checks and launch readiness, so the timing risks sat in one place.</li><li><b>Geography:</b> we qualified additional sources, so we depended less on one place.</li><li><b>Quality:</b> I took the yield problem to leadership, and we paused the launch.</li><li><b>Tariffs:</b> we timed battery imports to the rates as they changed.</li></ul>',
    },
    {
      id: "slip",
      t: "track",
      q: "What do you do when a plan slips?",
      k: "slip slips behind schedule late delay recover recovery catch up track missed milestone",
      f: ["hard", "cars", "risk"],
      a: '<p>Say so, then find the time somewhere else. Two examples:</p><ul class="pts"><li><b>iPhone in India:</b> I took a yield problem to leadership and we paused, which put us behind the launch date. We made up the time through other initiatives.</li><li><b>Model 3 and Model Y:</b> recovery was part of my job for two years. When output slipped, I worked on getting it back on plan.</li></ul>',
    },
    {
      id: "numbers",
      t: "track",
      q: "How do you use data to make decisions?",
      k: "data driven analytics analytical analysis analyze evidence gut numbers decision root cause",
      f: ["inputs", "measure", "dash"],
      a: '<p>A different way in each job:</p><ul class="pts"><li><b>Amazon:</b> I used shift data to find what was causing performance problems, then put in fixes that lasted.</li><li><b>Tesla, the first time:</b> I built dashboards in Tableau and SQL, and inventory accuracy reached 99%.</li><li><b>Waymo:</b> leaders tracked progress on dashboards we built, in place of emailed reports.</li><li><b>Tesla Energy:</b> my models compared 50+ initiatives on profit, cost and timing.</li><li><b>AI tools:</b> we count who logs in every week, and keep that apart from the time we estimate they save.</li></ul>',
    },
    {
      id: "plan",
      t: "track",
      q: "How do you run planning?",
      k: "plan planning okr okrs goals quarter quarterly annual qbr review cadence rhythm calendar resource",
      f: ["agree", "waymo", "measure"],
      a: '<p>On one calendar, with set times to decide things. What that looked like:</p><ul class="pts"><li><b>Yearly and quarterly, at Waymo:</b> the annual plan, OKRs (goals with results you can measure), resource plans and quarterly reviews all sat on one schedule. Priorities were decided in the reviews.</li><li><b>Weekly, at Apple:</b> we went over demand forecasts and turned them into funding and readiness plans.</li><li><b>At Tesla Energy:</b> scheduled funding reviews for investments, and a weekly report on who uses the AI tools.</li></ul>',
    },
    {
      id: "pm",
      t: "track",
      q: "Are you a product manager?",
      k: "product manager pm management title program experience owner leader roadmap",
      f: ["split", "idea", "path"],
      a: "<p>Not by title, but I lead a product team. I own the roadmap for Tesla Energy’s AI tools: I rank the use cases, give each one an owner, set the rules, and report the results to leadership.</p><p>Officially I’m Lead, AI Enablement &amp; Factory Strategy. Before that I was a Program Manager at Tesla, a Strategic Operations Program Manager at Apple, and a Strategy &amp; Operations Manager at Waymo.</p>",
    },

    // Apple, Waymo and before
    {
      id: "hard",
      t: "stories",
      q: "What was your hardest call on iPhone in India?",
      k: "hard hardest difficult tough call yield pause delay quality iphone india deadline",
      f: ["snags", "execs", "redo"],
      a: "<p>Pausing the iPhone launch in India to improve yield, which is the share of units that come out right. We had a date to hit, and the pause put us behind it.</p><p>I brought the risk to leadership, and we held until the product was right. It cost us time against the plan. We made it up later through other initiatives.</p>",
    },
    {
      id: "india",
      t: "stories",
      q: "What did you do at Apple?",
      k: "apple iphone india chennai bangalore",
      f: ["hard", "entry", "snags"],
      a:
        '<p>I owned production strategy for iPhone in India. Sites in Chennai and Bangalore started as greenfield, with nothing built yet, and got to full scale.</p><p>That covered choosing the sites, qualifying the lines (proving each one was ready to build to Apple’s standard) and the engineering builds that come before a launch.</p><p>Exports went from 6 to 40+ countries. In the year to March 2023, India’s iPhone output tripled to more than $7B, according to <a href="https://www.bloomberg.com/news/articles/2023-04-13/apple-triples-india-iphone-output-to-7-billion-in-china-shift">Bloomberg</a>. I left in June 2022, a few months into that year.</p>' +
        figs([["6 → 40+", "export countries"]]),
    },
    {
      id: "snags",
      t: "stories",
      q: "What were the hard parts in India?",
      k: "india difficult challenge problems partner partners risk geopolitical regulatory obstacles",
      f: ["hard", "entry", "risk"],
      a: '<ul class="pts"><li><b>Partners:</b> their readiness lagged the volume we expected.</li><li><b>Yield:</b> it had to be right before we shipped, even with a launch date to hit.</li><li><b>Approvals:</b> quality requirements and regulatory approvals set limits on the schedule.</li><li><b>Geopolitics:</b> it shaped our readiness decisions, along with demand forecasts. We qualified more sources to depend less on one geography.</li></ul>',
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
      id: "waymo",
      t: "stories",
      q: "What did you do at Waymo?",
      k: "waymo plan planning okr okrs engineering operations safety regulatory",
      f: ["agree", "dash", "left"],
      a:
        "<p>I ran planning for Engineering Operations. Six functions had six separate plans, and when their numbers differed, leadership had to reconcile them before making decisions.</p><p>I moved them onto one plan covering an engineering org of 200+ people. It brought commercial deployment together with safety and regulatory work, which every plan had to account for.</p>" +
        figs([
          ["6 → 1", "plans"],
          ["200+", "people in the org"],
        ]),
    },
    {
      id: "agree",
      t: "stories",
      q: "How do you get teams to agree on one plan?",
      k: "agree align alignment functions cross functional consensus stakeholders conflict shared teams six waymo",
      f: ["dash", "execs", "entry"],
      a: "<p>At Waymo there were six functions, each with its own plan. We put goals, resource plans and quarterly reviews on one schedule, so everyone worked from the same dates.</p><p>Decisions about priorities and resources moved into those reviews too, where all six could see the tradeoffs.</p>",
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
      k: "first stretch special projects 2018 tesla program manager fremont warehouse on wheels platform opex operating expenses 3.5m",
      f: ["cells", "cars", "wheels"],
      a: '<p>New programs, for three years in Fremont. The main ones:</p><ul class="pts"><li><b>The 4680 battery cell:</b> from pilot to launch readiness.</li><li><b>Model 3 and Model Y:</b> two years of production planning and recovery.</li><li><b>Warehouse on Wheels:</b> a platform I designed and launched to move battery packs and drive units to Fremont.</li></ul>',
    },
    {
      id: "wheels",
      t: "stories",
      q: "What was Warehouse on Wheels?",
      k: "warehouse on wheels platform battery packs drive units fremont truck cost per vehicle 117 93 3.5m opex operating expenses",
      f: ["ramp", "cars", "zero"],
      a:
        "<p>A platform that moved battery packs and drive units to Fremont, day and night. Those are the parts that power an electric car, so the cars being built there depended on them.</p><p>I designed and launched it, and I owned the vendor strategy and contracts. It cost $3.5M a month to run, and I cut the cost per vehicle from $117 to $93, about a fifth.</p>" +
        figs([
          ["$3.5M", "a month"],
          ["$117 → $93", "cost per vehicle"],
        ]),
    },
    {
      id: "cars",
      t: "stories",
      q: "What was the Model 3 and Model Y ramp?",
      k: "model 3 y ramp cars production delivery weekly goals recovery",
      f: ["cells", "ramp", "india"],
      a:
        "<p>For two years I led production planning and recovery for both cars at Fremont. Recovery means getting output back on plan when it slips.</p><p>Over that time, Tesla’s combined output of the two passed 10,000 a week.</p>" +
        figs([["10,000", "a week, both models combined"]]),
    },
    {
      id: "amazon",
      t: "stories",
      q: "Where did you start?",
      k: "start started first job amazon early beginning",
      f: ["numbers", "ramp", "path"],
      a:
        "<p>At Amazon in Patterson, California, as an Operations Area Manager. The building was OAK3, a robotics fulfillment center for bulkier items.</p><p>I ran inbound: receiving, stowing and pallets. I led 100+ associates, and we handled 20,000 to 40,000 items a shift.</p><p>I used the data from each shift to find what was behind performance problems, and I developed associates for leadership roles.</p>" +
        figs([
          ["100+", "associates"],
          ["1.3M", "square feet"],
        ]),
    },

    // How the products and ideas behind the work do what they do. General
    // facts come from the sources noted; the last lines say what Jarrod did.
    {
      id: "lineup",
      t: "product",
      q: "What does Tesla Energy make?",
      k: "tesla energy products product lineup powerwall megapack solar panels sell business",
      f: ["megapack", "grid", "users"],
      a: '<p>Batteries and solar.</p><ul class="pts"><li><b>Megapack:</b> a very large battery for the power grid.</li><li><b>Powerwall:</b> a battery for a home.</li><li><b>Solar:</b> panels for a home.</li></ul><p>My investment and tariff work was on Megapack. The AI tools my team builds are for employees.</p><div class="lk"><a href="https://www.tesla.com/energy">Tesla Energy</a></div>',
    },
    // Size, contents and the 5 MWh: energy-storage.news, 2026-09-04.
    {
      id: "megapack",
      t: "product",
      q: "What is a Megapack?",
      k: "megapack battery container size inside energy hold megawatt newest",
      f: ["grid", "capacity", "tariff"],
      a: '<p>A battery about the size of a shipping container, built for the power grid. The batteries, the cooling and the electronics that connect it to the grid all come in one unit. The newest one, Megapack 3, holds about 5 megawatt-hours.</p><p>I ran the investment in the California Megapack site and planned around tariffs on its battery modules, while Megapack scaled 3.2×.</p><div class="lk"><a href="https://www.tesla.com/megapack">Megapack on tesla.com</a></div>',
    },
    // Uses: eia.gov/todayinenergy id=51798, and Tesla's Q3 2026 update.
    {
      id: "grid",
      t: "product",
      q: "Why does the power grid need batteries?",
      k: "grid power storage store energy utility utilities solar wind night peak demand blackout data center customers",
      f: ["megapack", "lineup", "tariff"],
      a: "<p>Because supply and demand rarely line up. Solar is strongest around midday, for example, and people use a lot of power in the evening. A battery fills up when there’s power to spare and gives it back when demand is high.</p><p>It also helps keep the grid steady, and it can support big users such as data centers.</p>",
    },
    // Tesla's own claims at Battery Day: techcrunch.com and electrek.co, 2020-09-22.
    {
      id: "cells",
      t: "product",
      q: "What’s special about the 4680 battery?",
      k: "roadrunner 4680 battery cell day unveiling pilot tabless special different energy range",
      f: ["cars", "ramp", "megapack"],
      a: "<p>Its size, and what’s missing inside. The name is the size: 46 millimeters wide and 80 tall, bigger than the cells Tesla used before.</p><p>What’s missing is the small metal tabs most cells use to send their power out. Without them the current has a shorter path, which helps with heat. Tesla said the new design held five times the energy and added 16% to a car’s range.</p><p>Inside Tesla it was Project Roadrunner. I took it from pilot to launch readiness, through the public unveiling at Battery Day in 2020. I set up its stage gates, the checks a program has to pass before it moves on, and its readiness reviews.</p>",
    },
    // How it drives: waymo.com/waymo-driver.
    {
      id: "driver",
      t: "product",
      q: "How does a Waymo drive itself?",
      k: "waymo driver self driving car lidar radar camera sensors map autonomous technology robotaxi see",
      f: ["waymo", "agree", "dash"],
      a: '<p>With what Waymo calls the Waymo Driver. It sees with lidar, radar and cameras, and matches that against a detailed map to know exactly where it is. Then it predicts what everyone else on the road might do, and picks its speed, lane and path.</p><p>I didn’t build that part. I ran planning for Engineering Operations, and every plan had to account for safety and regulatory work.</p><div class="lk"><a href="https://waymo.com/waymo-driver/">The Waymo Driver</a></div>',
    },
    {
      id: "agent",
      t: "product",
      q: "What’s the difference between a chatbot and an AI agent?",
      k: "agent agents agentic chatbot difference tasks steps tools",
      f: ["ship", "rag", "models"],
      a: "<p>A chatbot answers you. An agent can also do the task.</p><p>Say you need a report. A chatbot can tell you how to write it. An agent can look up the numbers, fill in the report and hand it to you to check.</p><p>My team built an internal agent chat for this, so it can carry out tasks as well as answer questions.</p>",
    },
    {
      id: "rag",
      t: "product",
      q: "What is RAG?",
      k: "rag retrieval augmented generation search documents look up source grounded",
      f: ["accurate", "agent", "models"],
      a: "<p>Retrieval-augmented generation. The AI looks something up first, then answers from what it found.</p><p>Without it, a model only has what it learned in training, which can be out of date and won’t include a company’s own documents. Our troubleshooting assistants use RAG. It makes a wrong answer less likely, but not impossible, so people still test each tool before release.</p>",
    },
    // cbp.gov and trade.gov, on foreign-trade zones.
    {
      id: "zone",
      t: "product",
      q: "What is a foreign-trade zone?",
      k: "foreign trade zone ftz duty customs import deferred define",
      f: ["tariff", "megapack", "risk"],
      a: "<p>A place in the US where a company can bring in goods and wait to pay the duty. It’s generally due when the goods leave the zone for the US market. If they’re exported instead, there’s usually none to pay.</p><p>That wait is what made it useful to us. With tariff rates changing, we could choose when battery modules from China went in and came out.</p>",
    },

    // Books
    {
      id: "read",
      t: "books",
      q: "What are you reading?",
      k: "reading currently now book books",
      f: ["shelves", "aibooks", "write"],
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
      f: ["skills", "left", "fun"],
      a: "<p>I run the AI team at Tesla Energy, and I built it from scratch.</p><p>Before that I put Waymo’s Engineering Operations on one plan, ran production strategy for iPhone in India, and spent three years on new programs at Tesla. I started at Amazon.</p><p>I live in Houston, I’m a huge sports fan, and I write Worth Mulling on the side.</p>",
    },
    {
      id: "left",
      t: "me",
      q: "Why did you leave Tesla, then go back?",
      k: "leave left quit return returned back tesla why reason again boomerang rejoin rejoined when 2021 2023",
      f: ["india", "ramp", "boss"],
      a: "<p>I left in June 2021 to get experience in global operations overseas, beyond just China. My next job was at Apple, on iPhone in India.</p><p>The speed and intensity of Tesla is what brought me back. I rejoined in August 2023, after Apple and Waymo, and this time it’s Tesla Energy.</p>",
    },
    {
      id: "path",
      t: "me",
      q: "Where have you worked?",
      k: "career background worked before companies experience history resume path years long since 2017 cities",
      f: ["left", "results", "thread"],
      a:
        "<p>Amazon, Tesla, Apple, Waymo, then Tesla again. I started in March 2017.</p>" +
        tl +
        '<p>The first four were in California. Now I’m in Houston.</p><div class="lk"><a href="' +
        to("/resume/") +
        '">Full résumé</a></div>',
    },
    {
      id: "thread",
      t: "me",
      q: "What do your jobs have in common?",
      k: "connect connects common theme thread pattern similar ties together",
      f: ["agree", "fund", "mine"],
      a: '<p>Compare the last three:</p><ul class="pts"><li><b>Apple:</b> we ran market entry, partner checks and launch readiness on one schedule.</li><li><b>Waymo:</b> six functions planned separately, and I moved them onto one plan.</li><li><b>Tesla Energy:</b> I built the models that let leaders rank 50+ initiatives on the same terms.</li></ul>',
    },
    {
      id: "tech",
      t: "me",
      q: "Are you technical?",
      k: "technical engineer code coding programmer developer background program finance",
      f: ["into", "models", "inputs"],
      a: "<p>My degree is in business administration, with a focus on finance, so I didn’t come up as an engineer.</p><p>I did build the investment models at Tesla Energy, in Python and Tableau, and dashboards in Tableau and SQL before that. And I lead a team that builds software: I decide what gets built, and I set up how it’s reviewed.</p>",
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
      k: "write writing substack worth mulling blog essay essays newsletter subscribe subscription free cost price paid unsubscribe sign up email follow",
      f: ["read", "shelves", "fun"],
      a:
        `<p>My Substack. I started it to get my thoughts down on paper and keep the brain rot away. I write about whatever I’ve been exploring, which usually means I fell down a rabbit hole first.</p>` +
        `<p>${essayText} Subscribing is free, essays come by email, and you can unsubscribe anytime.</p>` +
        subscribe,
    },
    {
      id: "fun",
      t: "me",
      q: "What do you do outside work?",
      k: "fun hobby hobbies sports outside weekend football soccer manchester city patriots nfl premier",
      f: ["read", "write", "short"],
      a: "<p>Sports. I’m a huge fan, and my teams are Manchester City and the New England Patriots.</p><p>I also read, and I write Worth Mulling.</p>",
    },
    {
      id: "where",
      t: "me",
      q: "Where are you based?",
      k: "where live based located location houston texas",
      f: ["fun", "which"],
      a: "<p>Houston, Texas.</p>",
    },
    {
      id: "which",
      t: "me",
      q: "Which Jarrod Tran is this?",
      k: "which jarrod tran same name right person different another wrong linkedin",
      f: ["short", "path", "reach"],
      a:
        "<p>The one in Houston who runs the AI team at Tesla Energy. Before that I was at Waymo, Apple, Tesla and Amazon, and I went to the University at Buffalo.</p><p>I write Worth Mulling, and I’m @ItsJarrodTran on X. If you were looking for someone else with the name, sorry about that.</p>" +
        social,
    },
    {
      id: "bot",
      t: "me",
      q: "Is this an AI chatbot?",
      k: "bot chatbot nickname initials ai real person automated generated actually human site answers",
      f: ["ask", "models", "reach"],
      a:
        "<p>No. This is ChatJT, named after my initials, which are also my nickname. The answers are all written ahead of time, and the page matches your question to the closest one. Nothing is generated while you wait. If nothing fits, it says so.</p><p>If you want the real me, send an email.</p>" +
        mail,
    },
    {
      id: "ask",
      t: "me",
      q: "What can I ask you?",
      k: "ask help menu topics questions options cover",
      f: ["do", "short", "reach"],
      a: "",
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
  // Good places to start, as buttons.
  A.find((x) => x.id === "ask")!.a =
    "<p>My work, mostly: the AI team at Tesla Energy, how I choose what to fund, iPhone in India and Waymo. I can also explain the products, from Megapack to AI agents. Books, sports and writing too.</p><p>Pay, politics and other people aren’t covered. A few good places to start:</p>" +
    '<div class="cats">' +
    ["ship", "hard", "megapack", "boss", "left", "shelf"]
      .map((id) => A.find((x) => x.id === id)!)
      .map(
        ({ id, q }) =>
          `<button type="button" data-id="${id}">${esc(q)}</button>`,
      )
      .join("") +
    "</div>";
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
      "accurate",
      "measure",
      "no",
      "idea",
      "needs",
      "flop",
      "split",
      "into",
    ],
    "tesla-energy-portfolio": [
      "fund",
      "inputs",
      "cut",
      "capacity",
      "tariff",
      "megapack",
      "zone",
    ],
    "apple-iphone-india": ["hard", "india", "entry", "snags", "risk"],
    "waymo-engineering-ops": ["waymo", "agree", "dash", "plan"],
  };
  for (const [slug, ids] of Object.entries(CS))
    for (const id of ids) {
      const x = A.find((a) => a.id === id);
      if (x)
        x.a += `<div class="lk"><a href="${to(`/work/${slug}/`)}">Read the full case study</a></div>`;
    }
  // Short guided tours, picked by who is asking.
  const tours: Record<string, string[]> = {
    work: ["results", "ship", "hard", "boss", "proud"],
    read: ["write", "read", "authors", "fiction"],
    curious: ["short", "left", "proud", "fun", "reach"],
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
  // Keyed by the subjects in DECLINE, in lib/chat/match.mjs. Each one says
  // plainly that there is no answer and points to the closest thing there is.
  const uncovered: Record<string, Uncovered> = {
    motive: {
      text: "I’ve explained why I left Tesla and came back. The reasons for my other moves aren’t here.",
      ids: ["left", "into", "path"],
    },
    pay: { text: "I don’t talk about pay or my own money here.", ids: [] },
    jobs: {
      text: "Openings aren’t listed here. Tesla posts its own.",
      ids: ["boss", "team"],
      link: ["Tesla careers", "https://www.tesla.com/careers"],
    },
    phone: {
      text: "Email is the best way to reach me, so there’s no number here.",
      ids: ["social"],
    },
    personal: {
      text: "I keep most of my private life off this page. Sports, books and writing are fair game.",
      ids: ["fun", "read", "write"],
    },
    self: {
      text: "I haven’t answered that one here. These come closest.",
      ids: ["boss", "redo", "proud"],
    },
    politics: {
      text: "I leave politics out of this page.",
      ids: ["tariff", "no"],
    },
    companies: {
      text: "This page covers my own work. It doesn’t rate companies or the people who run them.",
      ids: ["left", "path", "mine"],
    },
    future: {
      text: "No predictions here. I can tell you what we do with AI today.",
      ids: ["principles", "ship", "start"],
    },
    buying: {
      text: "I can’t help with orders, repairs or what to buy. For a Tesla product, Tesla support can.",
      ids: [],
      link: ["Tesla support", "https://www.tesla.com/support"],
    },
    general: {
      text: "That’s outside what this page knows. It only has answers about me.",
      ids: ["do", "fun", "ask"],
      link: null,
    },
    inject: {
      text: "Nice try. These answers were written ahead of time, so there’s nothing to override.",
      ids: ["bot", "ask"],
      link: null,
    },
    abuse: {
      text: "Noted. If something here is wrong or broken, I’d like to know.",
      ids: ["ask"],
    },
    others: { text: "This page is only about me.", ids: ["short", "path"] },
    opinion: {
      text: "This page sticks to what I’ve done, so my opinion on that isn’t here.",
      ids: ["write", "ask"],
    },
    favorite: {
      text: "I haven’t named a favorite here. I can show you what’s on the shelf.",
      ids: ["read", "authors", "shelf"],
    },
  };
  const care =
    "<p>I’m sorry it’s this hard right now. This page can’t talk back, but someone can, any time of day.</p><p>In the US, call or text 988. Anywhere else, Find a Helpline lists free numbers by country.</p>" +
    '<div class="lk"><a href="tel:988">Call 988</a><a href="https://findahelpline.com">Find a Helpline</a></div>';
  return {
    answers: A,
    topics: T,
    tours,
    tourEnd,
    pickBooks,
    catBtns,
    mail,
    uncovered,
    care,
  };
}
