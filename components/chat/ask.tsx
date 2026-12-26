import { StartChat } from "@/components/chat/start-chat";
import { Go } from "@/components/go";
import { buildAnswers, type ChatData } from "@/content/answers";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { openingLogHtml } from "@/lib/chat/html";

const paths = [
  { tour: "work", label: "Thinking of working with me" },
  { tour: "read", label: `Here for ${site.substack.name}` },
  { tour: "curious", label: "Just curious" },
] as const;

/** The first screen: who Jarrod is, the chat, and three guided tours. */
export function Ask({ data }: { data: ChatData }) {
  const { positioning, contact } = site;
  const saves = !!data.unansweredUrl;
  return (
    <div className="sky" id="top">
      <div className="glow" aria-hidden="true" />
      <div className="spot" aria-hidden="true" />
      <div className="hero">
        <div className="wrap">
          <div className="hd">
            <h1>
              <span>{positioning.headline}</span>{" "}
              <span>{positioning.invitation}</span>
            </h1>
            <p className="intro">
              {positioning.lede}{" "}
              <span className="more-intro">{positioning.intro}</span>
            </p>
          </div>
          <div
            className="chat"
            role="region"
            aria-label={`${positioning.chatName}, a conversation with ${positioning.name}`}
          >
            <div className="top">
              <div className="av" aria-hidden="true">
                JT
              </div>
              <div>
                <b>{positioning.chatName}</b>
                <span className="st">
                  <span>
                    {positioning.name}
                    <span className="more-who">
                      , AI at Tesla Energy, {positioning.location}
                    </span>
                  </span>
                  <span className="ty" aria-hidden="true">
                    Typing
                  </span>
                </span>
              </div>
              <button className="ghost" id="reset" type="button">
                Start over
              </button>
            </div>
            <div className="logw">
              <div
                className="log"
                id="log"
                role="log"
                aria-live="off"
                tabIndex={0}
                aria-label="Messages"
                dangerouslySetInnerHTML={{
                  __html: openingLogHtml(buildAnswers(data)),
                }}
              />
              <button
                type="button"
                className="jump"
                id="jump"
                tabIndex={-1}
                aria-hidden="true"
              >
                <span>Jump to latest</span>
              </button>
            </div>
            <div
              className="vh"
              id="said"
              aria-live="polite"
              aria-relevant="additions"
            />
            <div
              className="tour"
              id="tour"
              role="group"
              aria-label="Guided tour"
              hidden
            >
              <span id="tourn" />
              <button type="button" id="tourp">
                Pause
              </button>
              <button type="button" id="tournx">
                Next
              </button>
              <button type="button" id="toure">
                End
              </button>
            </div>
            <form id="chat-form">
              <ul
                className="sug"
                id="sug"
                role="listbox"
                aria-label="Suggested questions"
                hidden
              />
              <label htmlFor="qin" className="vh">
                Your question
              </label>
              <input
                id="qin"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded="false"
                aria-controls="sug"
                autoComplete="off"
                enterKeyHint="send"
                maxLength={300}
                aria-describedby={saves ? "saved" : undefined}
                placeholder="Ask about AI, my career, books…"
              />
              <button type="submit" id="go" className="empty">
                Ask
              </button>
            </form>
            {saves && (
              <p className="saved" id="saved">
                {site.chat.unansweredNotice}
              </p>
            )}
            <noscript>
              <style>
                {"#chat-form,.saved,.next,.who{display:none!important}"}
              </style>
              <p className="nojs">
                The chat needs JavaScript. The{" "}
                <a href={withBasePath("/answers/")}>answers</a>,{" "}
                <a href={withBasePath("/work/")}>case studies</a> and{" "}
                <a href={withBasePath(contact.resumePage)}>résumé</a> work
                without it.
              </p>
            </noscript>
          </div>
          <div className="who">
            <p id="whol">Who’s asking? I’ll walk you through the good parts.</p>
            <div className="whob" role="group" aria-labelledby="whol">
              {paths.map(({ tour, label }) => (
                <button key={tour} type="button" data-tour={tour}>
                  {label}
                  <Go />
                </button>
              ))}
              <button type="button" data-surprise="1">
                Surprise me
                <Go />
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="toast" id="toast" role="status" />
      <div className="vh" id="sr" role="status" aria-live="polite" />
      <StartChat data={data} />
    </div>
  );
}
