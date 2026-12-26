/**
 * Saves a question the chat had no answer for to Jarrod's own Google Sheet, so
 * he can see what to add. Only the text is sent, with contact details taken
 * out, and without cookies or the page address. See docs/unanswered-questions.md.
 */

const EMAIL = /[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
const DIGIT_RUN = /\+?\(?\d[\d\s().+-]{5,}\d/g;
const YEARS = /^(?:19|20)\d\d\D+(?:19|20)\d\d$/;

export function withoutContactDetails(text: string): string {
  return text
    .replace(EMAIL, "[email]")
    .replace(LINK, "[link]")
    .replace(DIGIT_RUN, (run) =>
      run.replace(/\D/g, "").length >= 7 && !YEARS.test(run) ? "[number]" : run,
    )
    .replace(/\s+/g, " ")
    .trim();
}

/** Never throws and never waits: the visitor's answer must not depend on it. */
export function saveUnanswered(url: string | undefined, text: string): void {
  const question = withoutContactDetails(text);
  if (!url || !question) return;
  try {
    void fetch(url, {
      method: "POST",
      // Google's reply can't be read from another site, and isn't needed.
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
      body: question,
    }).catch(() => {});
  } catch {}
}
