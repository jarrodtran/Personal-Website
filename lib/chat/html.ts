import {
  escapeHtml as esc,
  type Answer,
  type ChatContent,
  type TopicKey,
} from "@/content/answers";

/**
 * Markup for the chat and the question list, as strings. The server renders
 * the opening state with it and the browser redraws with it, so the page looks
 * the same before and after its script starts.
 */

/** The question the chat opens on. */
export const FIRST_ANSWER = "do";

/** Questions shown per topic before "Show more". */
const CUT = 6;

export const COPY_LABEL = "Copy link to this answer";

export const linkTools = (id: string) =>
  `<div class="tools"><button type="button" data-copy="${id}"><span class="ic" aria-hidden="true"></span><span class="lb">${COPY_LABEL}</span></button></div>`;

export const questionHtml = (text: string) =>
  `<span class="vh">You asked: </span>${esc(text)}`;

export function nextHtml(followUps: Answer[], other?: Answer): string {
  const chips = followUps.map(
    (x) =>
      `<button type="button" class="fu" data-id="${x.id}">${esc(x.q)}</button>`,
  );
  if (other)
    chips.push(
      `<button type="button" class="alt" data-id="${other.id}">Something else</button>`,
    );
  return (
    chips.join("") ||
    '<button type="button" class="alt" data-reset="1">Start over</button>'
  );
}

/** The log as it is before anyone asks anything: one question, answered. */
export function openingLogHtml({ answers }: ChatContent): string {
  const first = answers.find((x) => x.id === FIRST_ANSWER) ?? answers[0];
  const followUps = first.f.flatMap(
    (id) => answers.find((x) => x.id === id) ?? [],
  );
  return (
    '<p class="open">Pick a question or type your own.<br>These answers are written ahead of time.</p>' +
    `<div class="m q" tabindex="-1">${questionHtml(first.q)}</div>` +
    `<div class="m a" role="group" aria-label="Jarrod">${first.a}${linkTools(first.id)}</div>` +
    `<div class="nextw" id="nextw"><small id="nextl">Ask next</small><div class="next" id="next" role="group" aria-labelledby="nextl">${nextHtml(followUps)}</div></div>`
  );
}

export function tabsHtml(topics: ChatContent["topics"], open: TopicKey) {
  return topics
    .map(
      ([key, label]) =>
        `<button type="button" role="tab" id="tab-${key}" aria-controls="chips" aria-selected="${key === open}" tabindex="${key === open ? 0 : -1}" data-tab="${key}">${label}</button>`,
    )
    .join("");
}

export function chipsHtml(answers: Answer[], topic: TopicKey, more = false) {
  const list = answers.filter((x) => x.t === topic);
  // Never hide just one question behind the button.
  const cut = !more && list.length > CUT + 1 ? CUT : list.length;
  return (
    list
      .slice(0, cut)
      .map(
        (x) => `<button type="button" data-id="${x.id}">${esc(x.q)}</button>`,
      )
      .join("") +
    (cut < list.length
      ? `<button type="button" class="more" data-more="1">Show ${list.length - cut} more</button>`
      : "")
  );
}

export function allHtml({ answers, topics }: ChatContent): string {
  return topics
    .map(
      ([key, label]) =>
        `<div><h3>${label}</h3>${answers
          .filter((x) => x.t === key)
          .map(
            (x) =>
              `<button type="button" data-id="${x.id}">${esc(x.q)}</button>`,
          )
          .join("")}</div>`,
    )
    .join("");
}
