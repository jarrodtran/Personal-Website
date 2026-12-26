import {
  escapeHtml as esc,
  buildAnswers,
  movedAnswers,
  type Answer,
  type ChatData,
  type TopicKey,
  type Uncovered,
} from "@/content/answers";
import {
  chipsHtml,
  COPY_LABEL,
  FIRST_ANSWER,
  linkTools,
  nextHtml,
  questionHtml,
  tabsHtml,
} from "@/lib/chat/html";
import type { createMatcher } from "@/lib/chat/match.mjs";
import { saveUnanswered } from "@/lib/chat/unanswered";

/**
 * Runs the chat on the home page. The markup comes from components/chat/ask.tsx
 * and this takes over the elements in it by id. Plain DOM code, because each
 * answer is revealed word by word on one timeline.
 *
 * Answer HTML is our own content and is inserted as HTML. Anything the visitor
 * types goes through esc().
 */

/** Every speed in the chat, in milliseconds unless noted. A turn runs: question, beat, typing dots, text, extras, chips. */
const PACE = {
  ask: 420, // question bubble easing in
  beat: 260, // pause between the question and the typing dots
  think: 900, // shortest time the typing dots show...
  thinkWord: 9, // ...plus this per word of answer...
  thinkMax: 1500, // ...up to this
  open: 300, // dots fade and the bubble opens, before the first word
  word: 46, // gap between words
  comma: 70, // extra pause after , ; :
  sentence: 210, // extra pause after . ? !
  item: 170, // extra pause before a list item
  para: 300, // extra pause before a paragraph
  textMax: 6000, // longer text is sped up to fit in this
  wordFade: 420, // how long one word takes to fade in
  extra: 260, // gap between stat cards, bars, covers and buttons
  extraMax: 2100, // many extras are sped up to fit in this
  extraEase: 540, // how long one extra takes to ease in
  count: 900, // numbers counting up in stat cards
  nudge: 800, // pause before the one-time email note
  chipStep: 90, // gap between chips
  grow: 380, // bubble growing to the next line
  lead: 240, // the bubble grows this long before the words need the room
  glide: 560, // log scrolling to a new message
  guard: 500, // clicks this soon after asking don't skip (double clicks)
  wpm: 220, // tour reading speed, words a minute
  readMin: 4000, // tour: shortest pause after an answer finishes
};

const STORE = "chatjt";
const MAX_TURNS = 30;

/** One exchange, as saved: an answer id, a shelf and its books, or typed text to match again. */
interface SavedTurn {
  id?: string;
  q?: string;
  cat?: number;
  books?: string[];
}
interface State {
  turns: SavedTurn[];
  asked: string[];
  tab: TopicKey;
  more: boolean;
  last: string | null;
  hist: string[];
  nudged: boolean;
}
interface Tour {
  k: string;
  ids: string[];
  i: number;
  paused: boolean;
  raf: number;
}
interface Counter {
  at(p: number): void;
}
/** A word or an extra to reveal: when, and how tall the bubble must be by then. */
interface Piece {
  e: HTMLElement;
  at: number;
  y: number;
  li?: HTMLElement | null;
  count?: Counter | null;
}
interface Turn {
  item: Answer | null;
  text: string;
  q: HTMLElement;
  d: HTMLElement;
  note: HTMLElement | null;
  noted: boolean;
  words: string;
  count: number;
  tour: boolean;
  at: number;
  h: number;
  raf: number;
  counts: { c: Counter; t: number }[];
  over: boolean;
  told: boolean;
}
interface AskOptions {
  instant?: boolean;
  /** Read an instant answer to screen readers. */
  say?: boolean;
  /** Answer body to use instead of the item's own. */
  html?: string;
  tour?: boolean;
  /** No answer was found. */
  none?: boolean;
  /** Ids already offered in the answer. */
  near?: string[];
  turn?: SavedTurn;
}
interface Match {
  item?: Answer | null;
  html?: string;
  cat?: number;
  near?: string[];
  /** With no answer: the subject, if it is one with its own reply. */
  topic?: string;
}

function readStore(): Pick<State, "turns" | "hist" | "nudged" | "tab"> {
  let d: Partial<State> = {};
  try {
    d = JSON.parse(sessionStorage.getItem(STORE) ?? "{}") ?? {};
  } catch {}
  return {
    turns: Array.isArray(d.turns) ? d.turns.slice(-MAX_TURNS) : [],
    hist: Array.isArray(d.hist)
      ? d.hist.filter((x) => typeof x === "string").slice(-20)
      : [],
    nudged: !!d.nudged,
    tab: d.tab ?? "work",
  };
}

/** Starts the chat and returns a function that stops it. */
export function startChat(data: ChatData): () => void {
  const stop = new AbortController(),
    { signal } = stop;
  const content = buildAnswers(data),
    { answers: A, topics: T, mail } = content;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T;
  const byId = (id: string) => A.find((x) => x.id === (movedAnswers[id] ?? id));
  const nudgeHtml =
    "<p>Getting a good picture? If you want to keep talking, email is the best way to reach me.</p>" +
    mail;
  const log = $("log"),
    next = $("next"),
    nextw = $("nextw"),
    inp = $<HTMLInputElement>("qin"),
    form = $<HTMLFormElement>("chat-form"),
    go = $<HTMLButtonElement>("go"),
    sug = $("sug"),
    tabs = $("tabs"),
    chips = $("chips"),
    sr = $("sr"),
    said = $("said"),
    jump = $<HTMLButtonElement>("jump"),
    logw = log.parentElement!,
    chat = document.querySelector<HTMLElement>(".chat")!;
  const rm = matchMedia("(prefers-reduced-motion: reduce)");
  let calm = rm.matches;
  rm.addEventListener(
    "change",
    (e) => {
      calm = e.matches;
      if (calm) skip();
    },
    { signal },
  );
  const st: State = {
    turns: [],
    asked: [],
    tab: "work",
    more: false,
    last: null,
    hist: [],
    nudged: false,
  };
  let cur: Turn | null = null,
    lastQ: HTMLElement | null = null,
    hi = -1,
    hp = -1,
    nearIds: string[] = [];
  for (const [k, v] of [
    ["ask", PACE.ask],
    ["word", PACE.wordFade],
    ["extra", PACE.extraEase],
    ["grow", PACE.grow],
    ["step", PACE.chipStep],
  ])
    chat.style.setProperty("--p-" + k, v + "ms");

  // Status messages. #sr is a visually hidden live region; #toast is the visible pill.
  const say = (m: string) => {
    sr.textContent = "";
    setTimeout(() => {
      sr.textContent = m;
    }, 30);
  };
  let toastTimer = 0;
  const toast = (m: string, ms = 1800) => {
    const t = $("toast");
    t.textContent = m;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.classList.remove("on"), ms);
  };
  const link = (id: string) => location.href.split("#")[0] + "#q-" + id;
  const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;

  // No answer: say so plainly, in words that fit the subject when it is clear,
  // and offer an email with the question already in it.
  const none = [
    "There isn’t an answer for that one here yet.",
    "That one isn’t covered here.",
  ];
  let nn = 0;
  function fallback(text: string, topic?: Uncovered) {
    let to = `mailto:${data.links.email}`;
    try {
      to +=
        "?subject=" +
        encodeURIComponent("A question from your site") +
        "&body=" +
        encodeURIComponent([...text].slice(0, 400).join(""));
    } catch {}
    const say = topic
      ? topic.text
      : `${none[nn++ % none.length]} Email is the best way to ask me directly.`;
    const links =
      topic?.link === null
        ? ""
        : topic?.link
          ? `<a href="${topic.link[1]}">${topic.link[0]}</a>`
          : `<a href="${esc(to)}">Email me this question</a><a href="${data.links.linkedin}">LinkedIn</a>`;
    return `<p>${say}</p>` + (links && `<div class="lk">${links}</div>`);
  }

  // ---- Scrolling. One smooth glide per question, then the log stays put so the text never moves while it is read.
  // away: the visitor scrolled by hand, so nothing scrolls until they ask again or jump.
  let away = false,
    follow = false,
    gl = 0,
    setTo = -1,
    hand = 0;
  const endTop = () => Math.max(0, log.scrollHeight - log.clientHeight);
  // Show the whole answer if it fits. If it doesn't, keep the question at the top so it reads from the start.
  const goal = () =>
    lastQ ? Math.min(endTop(), Math.max(0, lastQ.offsetTop - 22)) : endTop();
  const stopGlide = () => {
    cancelAnimationFrame(gl);
    gl = 0;
    setTo = -1;
  };
  function glide(to: number, instant = false) {
    stopGlide();
    const from = log.scrollTop,
      gap = to - from;
    if (instant || calm || Math.abs(gap) < 2) {
      log.scrollTop = to;
      edges();
      return;
    }
    let t = 0,
      last = performance.now();
    const f = (now: number) => {
      if (setTo >= 0 && Math.abs(log.scrollTop - setTo) > 3) {
        stopGlide();
        away = true;
        edges();
        return;
      }
      t = Math.min(1, t + Math.min(now - last, 80) / PACE.glide);
      last = now;
      log.scrollTop =
        from +
        gap * (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      setTo = log.scrollTop;
      if (t < 1) gl = requestAnimationFrame(f);
      else {
        stopGlide();
        edges();
      }
    };
    gl = requestAnimationFrame(f);
  }
  const shownEnd = () =>
    cur && !cur.over ? cur.d.offsetTop + cur.h : log.scrollHeight - 16;
  // Fades at the edges, and the Jump to latest button.
  function edges() {
    const below = shownEnd() - (log.scrollTop + log.clientHeight);
    logw.classList.toggle("up", log.scrollTop > 6);
    logw.classList.toggle("dn", below > 6);
    const writing = cur && !cur.over,
      // The next questions already show under the answer, so the button would
      // only cover them.
      peeking =
        !writing &&
        nextw.offsetHeight > 0 &&
        nextw.offsetTop + 48 < log.scrollTop + log.clientHeight,
      on = below > 48 && !gl && !peeking;
    if (on)
      jump.firstElementChild!.textContent =
        log.scrollTop < goal() - 4
          ? "Back to the answer"
          : !writing && nextw.offsetTop < log.scrollTop + log.clientHeight + 60
            ? "More questions"
            : "Jump to latest";
    if (!on && document.activeElement === jump)
      log.focus({ preventScroll: true });
    jump.classList.toggle("on", on);
    jump.tabIndex = on ? 0 : -1;
    jump.setAttribute("aria-hidden", String(!on));
  }
  const byHand = (up: boolean) => {
    hand = performance.now();
    stopGlide();
    if (up) pauseTour();
  };
  log.addEventListener("wheel", (e) => byHand(e.deltaY < 0), { passive: true });
  log.addEventListener("keydown", (e) => {
    if (
      e.target === log &&
      /^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)
    )
      byHand(/Up|Home/.test(e.key));
  });
  let ty = 0;
  log.addEventListener(
    "touchstart",
    (e) => {
      ty = e.touches[0].clientY;
    },
    { passive: true },
  );
  log.addEventListener(
    "touchmove",
    (e) => byHand(e.touches[0].clientY > ty + 4),
    { passive: true },
  );
  log.addEventListener("pointerdown", (e) => {
    if (e.target === log) hand = performance.now() + 4000;
  });
  log.addEventListener(
    "scroll",
    () => {
      if (!gl && performance.now() - hand < 1000) {
        away = true;
        follow = false;
      }
      edges();
    },
    { passive: true },
  );
  // Back to the newest question first. From there it goes on to the end, and keeps up with an answer still being written.
  jump.addEventListener("click", () => {
    away = false;
    if (log.scrollTop < goal() - 4) {
      follow = false;
      glide(goal());
      return;
    }
    follow = true;
    glide(Math.min(endTop(), shownEnd() + 20 - log.clientHeight));
  });
  let w = log.clientWidth;
  const size = new ResizeObserver(() => {
    if (log.clientWidth !== w) {
      w = log.clientWidth;
      if (cur) finish(cur, "skip");
    }
    if (!away && !gl && !follow) log.scrollTop = goal();
    edges();
  });
  size.observe(log);

  // ---- Bubbles
  const bubble = (c: string, h: string) => {
    const d = document.createElement("div");
    d.className = "m " + c;
    d.innerHTML = h;
    log.insertBefore(d, nextw);
    return d;
  };
  const qBubble = (text: string) => {
    const q = bubble("q", questionHtml(text));
    q.tabIndex = -1;
    return q;
  };
  const EXTRAS =
    ".figs>div,.tl>*,.books>figure,.shelf>li,.cats>button,.lk>a,.tools";

  // Whole answer as one string for screen readers. The writing on screen is silent.
  function plain(d: HTMLElement) {
    const c = d.cloneNode(true) as HTMLElement;
    c.querySelectorAll(".tools").forEach((x) => x.remove());
    c.querySelectorAll(".tl").forEach((x) => {
      x.textContent = x.getAttribute("aria-label") || "";
    });
    const out: string[] = [];
    c.querySelectorAll(
      "p,li,.figs>div,.tl,figcaption,.lk>a,.cats>button",
    ).forEach((x) => {
      const s = (
        x.matches(".figs>div")
          ? [...x.children].map((y) => y.textContent).join(" ")
          : (x.textContent ?? "")
      ).trim();
      if (s) out.push(/[.?!:]$/.test(s) ? s : s + ".");
    });
    return out.join(" ");
  }
  function announce(t: Turn) {
    if (t.told) return;
    t.told = true;
    const p = document.createElement("p");
    p.textContent = (t.tour ? t.text + " " : "") + t.words;
    said.appendChild(p);
    setTimeout(() => p.remove(), 9000);
  }

  // Split a text block into one span per word, keeping links and bold intact.
  function splitWords(el: Element) {
    const out: HTMLElement[] = [],
      w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      nodes: Text[] = [];
    while (w.nextNode()) nodes.push(w.currentNode as Text);
    for (const n of nodes) {
      const parts = n.data.match(/\s*\S+\s*/g);
      if (!parts) continue;
      const f = document.createDocumentFragment();
      for (const s of parts) {
        const e = document.createElement("span");
        e.className = "w";
        e.textContent = s;
        f.appendChild(e);
        out.push(e);
      }
      n.replaceWith(f);
    }
    return out;
  }
  function joinWords(d: HTMLElement) {
    const ps = new Set<Node>();
    d.querySelectorAll(".w").forEach((s) => {
      ps.add(s.parentNode!);
      s.replaceWith(...s.childNodes);
    });
    ps.forEach((p) => p.normalize());
  }
  // A stat like "$156M" or "1,000+" counts up. Ranges such as "6 → 1" and years are left alone.
  function counter(b: Element | null): Counter | null {
    if (!b || b.children.length) return null;
    const full = b.textContent ?? "",
      m = full.match(/^(\D*)(\d[\d,]*(?:\.\d+)?)(\D*)$/);
    if (!m) return null;
    const n = +m[2].replace(/,/g, ""),
      dec = (m[2].split(".")[1] || "").length;
    if (!(n > 2) || /^(19|20)\d\d$/.test(m[2])) return null;
    const fmt = (v: number) =>
      m[1] +
      (m[2].includes(",")
        ? Math.round(v).toLocaleString("en-US")
        : v.toFixed(dec)) +
      m[3];
    return {
      at(p) {
        b.textContent =
          p >= 1 ? full : fmt(n * (0.4 + 0.6 * (1 - Math.pow(1 - p, 3))));
      },
    };
  }

  // ---- One turn: lay everything out invisibly, then reveal it on a single timeline.
  function play(t: Turn) {
    const d = t.d,
      steps: [number, () => void][] = [],
      text: Piece[] = [],
      extras: Piece[] = [];
    for (const n of [...d.childNodes])
      if (n.nodeType === 3 && n.textContent?.trim()) {
        const p = document.createElement("p");
        n.replaceWith(p);
        p.appendChild(n);
      }
    // Text blocks and extras, in reading order.
    let at = 0;
    const box = d.getBoundingClientRect().top,
      bottom = (e: Element) => e.getBoundingClientRect().bottom - box;
    for (const e of d.querySelectorAll<HTMLElement>("p,.pts>li," + EXTRAS)) {
      if (e.matches(EXTRAS)) {
        extras.push({ e, at, y: bottom(e) + 13 });
        continue;
      }
      if (at) at += e.tagName === "LI" ? PACE.item : PACE.para;
      let first = true;
      for (const s of splitWords(e)) {
        text.push({
          e: s,
          at,
          y: 0,
          li: first && e.tagName === "LI" ? e : null,
        });
        first = false;
        const c = (s.textContent ?? "")
          .trim()
          .replace(/[’”")]+$/, "")
          .slice(-1);
        at +=
          PACE.word +
          (".?!".includes(c)
            ? PACE.sentence
            : ",;:".includes(c)
              ? PACE.comma
              : 0);
      }
    }
    for (const s of text) s.y = bottom(s.e) + 17;
    const k = at > PACE.textMax ? PACE.textMax / at : 1,
      gap = Math.min(PACE.extra, PACE.extraMax / Math.max(1, extras.length));
    // Extras wait for the text before them; text after them waits for the extras.
    const t0 = PACE.ask + PACE.beat,
      think = Math.min(PACE.thinkMax, PACE.think + t.count * PACE.thinkWord),
      w0 = t0 + think + PACE.open;
    const add = (ms: number, fn: () => void) => steps.push([ms, fn]);
    let push = 0,
      end = w0,
      xi = 0;
    const grow = (ms: number, y: number) =>
      add(Math.max(w0 - PACE.open + 40, ms - PACE.lead), () => {
        if (y > t.h) {
          t.h = Math.min(y, d.offsetHeight);
          d.style.setProperty("--h", t.h + "px");
          if (follow)
            glide(Math.min(endTop(), shownEnd() + 20 - log.clientHeight));
          else edges();
        }
      });
    const reveal = (x: Piece) => {
      const ms = w0 + x.at * k + push;
      end = Math.max(end, ms + PACE.extraEase);
      add(ms, () => {
        x.e.classList.add("on");
        d.inert = false;
        if (x.count) t.counts.push({ c: x.count, t: 0 });
      });
      grow(ms, x.y);
      push += gap;
    };
    let y = 0;
    for (const w of text) {
      while (xi < extras.length && extras[xi].at < w.at) reveal(extras[xi++]);
      const ms = w0 + w.at * k + push;
      end = Math.max(end, ms + PACE.wordFade);
      add(ms, () => {
        w.e.classList.add("on");
        if (w.li) w.li.classList.add("on");
      });
      if (w.y > y + 4) {
        y = w.y;
        grow(ms, y);
      }
      if (w.li) w.li.classList.add("li");
    }
    if (extras.length && text.length) push += PACE.para - PACE.word;
    while (xi < extras.length) {
      const x = extras[xi++];
      x.count = counter(
        (x.e.parentNode as Element).classList.contains("figs")
          ? x.e.querySelector("b")
          : null,
      );
      if (xi === extras.length) x.y = d.offsetHeight;
      reveal(x);
    }
    for (const x of extras) x.e.classList.add("x");
    if (!extras.length) grow(end - PACE.wordFade, d.offsetHeight);
    t.h = 46;
    d.style.setProperty("--h", "46px");
    d.insertAdjacentHTML(
      "beforeend",
      '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>',
    );
    d.inert = true;
    d.classList.add("pre");
    d.setAttribute("aria-busy", "true");
    add(t0, () => {
      d.classList.replace("pre", "think");
    });
    add(t0 + think, () => {
      d.classList.replace("think", "write");
      announce(t);
    });
    const note = t.note;
    if (note) {
      note.classList.add("x");
      end += PACE.nudge;
      add(end, () => {
        note.classList.add("on");
        t.noted = true;
        t.h = note.offsetTop + note.offsetHeight - d.offsetTop;
        edges();
      });
      end += PACE.extraEase;
    }
    steps.sort((a, b) => a[0] - b[0]);
    let i = 0,
      last = performance.now();
    const f = (now: number) => {
      const dt = Math.min(now - last, 120);
      last = now;
      t.at += dt;
      while (i < steps.length && steps[i][0] <= t.at) steps[i++][1]();
      for (const c of t.counts)
        if (c.t < 1) {
          c.t = Math.min(1, c.t + dt / PACE.count);
          c.c.at(c.t);
        }
      if (t.at >= end && i >= steps.length && t.counts.every((c) => c.t >= 1)) {
        finish(t, "end");
        return;
      }
      t.raf = requestAnimationFrame(f);
    };
    t.raf = requestAnimationFrame(f);
  }
  // Complete a turn now. how: 'end' (ran its course), 'skip' (visitor asked to see it all), 'next' (another question is coming).
  function finish(t: Turn, how: "end" | "skip" | "next") {
    if (t.over) return;
    t.over = true;
    cancelAnimationFrame(t.raf);
    if (cur === t) cur = null;
    const d = t.d;
    t.counts.forEach((c) => c.c.at(1));
    d.querySelector(".dots")?.remove();
    joinWords(d);
    d.querySelectorAll(".x,.li").forEach((e) =>
      e.classList.remove("x", "li", "on"),
    );
    d.classList.remove("pre", "think", "write");
    d.style.removeProperty("--h");
    d.inert = false;
    d.removeAttribute("aria-busy");
    if (t.note) {
      if (how === "next" && !t.noted) {
        t.note.remove();
        t.note = null;
      } else {
        t.note.classList.remove("x", "on");
        st.nudged = true;
        save();
      }
    }
    if (how === "next") return;
    announce(t);
    busy(false);
    if (t.tour && tour && tour.i < tour.ids.length - 1) readPause(t);
    else {
      // The closing note of a tour slides into view once there has been time to read the last answer.
      if (t.tour) {
        endTour(true);
        if (t.note)
          setTimeout(() => {
            if (lastQ === t.q && !cur && !away) glide(endTop());
          }, PACE.readMin);
      }
      showNext();
    }
    if (follow) glide(endTop());
    edges();
  }
  // Skip from a click or key. Does nothing right after asking, so a double click can't cut the answer short.
  function skip() {
    if (cur && cur.at >= PACE.guard) {
      finish(cur, "skip");
      return true;
    }
    return false;
  }
  function busy(on: boolean) {
    chat.classList.toggle("busy", on);
    drawGo();
  }
  // The button reads Ask, or Skip while an answer is being written and the box is empty.
  function drawGo() {
    const has = !!inp.value.trim(),
      sk = !has && !!cur;
    go.textContent = sk ? "Skip" : "Ask";
    go.classList.toggle("skip", sk);
    go.classList.toggle("empty", !has && !sk);
    if (sk) go.setAttribute("aria-label", "Skip to the full answer");
    else go.removeAttribute("aria-label");
  }

  // ---- Ask next: three follow-ups and one surprise.
  function drawNext() {
    const last = st.last && byId(st.last),
      left = A.filter((x) => !st.asked.includes(x.id)).map((x) => x.id);
    const near = nearIds,
      free = left.filter((i) => !near.includes(i));
    const fu = (last ? last.f : []).filter((i) => free.includes(i)).slice(0, 3);
    // Follow-ups already asked are replaced from the same topic, then from anywhere.
    for (const i of [
      ...free.filter((i) => last && byId(i)?.t === last.t),
      ...free,
    ])
      if (fu.length < 3 && !fu.includes(i)) fu.push(i);
    const rest = free.filter((i) => !fu.includes(i)),
      any = rest[Math.floor(Math.random() * rest.length)];
    $("nextl").textContent = left.length
      ? "Ask next"
      : "That’s every question. Thanks for reading.";
    next.innerHTML = nextHtml(
      fu.map((i) => byId(i)!),
      any ? byId(any) : undefined,
    );
    ([...next.children] as HTMLElement[]).forEach((b, i) =>
      b.style.setProperty("--i", String(i)),
    );
  }
  function showNext(instant = false) {
    nextw.hidden = false;
    nextw.classList.remove("hold");
    nextw.classList.toggle("in", !(instant || calm));
    if (!away && !follow) glide(goal(), instant);
    edges();
  }

  // Topic tabs: ARIA tabs with roving tabindex and automatic activation.
  function drawTabs() {
    tabs.innerHTML = tabsHtml(T, st.tab);
    chips.innerHTML = chipsHtml(A, st.tab, st.more);
    chips.setAttribute("aria-labelledby", "tab-" + st.tab);
    mark();
  }
  // Mark asked questions in the chips and the Every question list, in place, so focus is kept.
  function mark() {
    for (const b of document.querySelectorAll<HTMLElement>(
      "#chips [data-id],#all [data-id]",
    )) {
      const on = st.asked.includes(b.dataset.id!);
      b.classList.toggle("done", on);
      let c = b.querySelector(".ck");
      if (on && !c) {
        c = document.createElement("span");
        c.className = "ck";
        c.innerHTML =
          '<span aria-hidden="true"></span><span class="vh">, asked</span>';
        b.appendChild(c);
      } else if (!on && c) c.remove();
    }
    const n = st.asked.length;
    $("allc").textContent = n ? `${n} of ${A.length} asked` : "";
  }
  // The conversation outlives a visit to a case study, but not the tab.
  function save() {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(st));
    } catch {}
  }

  // Ask a question. If an answer is still being written it is completed first, so no click is ever lost.
  function ask(item: Answer | null, text: string, o: AskOptions = {}) {
    const now = o.instant || calm;
    if (cur && item && cur.item === item && cur.at < PACE.guard) return false;
    if (tour && !o.tour) endTour(true);
    // The chip that was pressed is about to go, so focus moves to the question it asked.
    const lost = nextw.contains(document.activeElement);
    if (cur) finish(cur, "next");
    closeSug();
    const q = (lastQ = qBubble(text));
    const d = bubble(
      "a" + (o.none ? " none" : ""),
      o.html || (item ? item.a + linkTools(item.id) : ""),
    );
    d.setAttribute("role", "group");
    d.setAttribute("aria-label", "Jarrod");
    st.turns = [
      ...st.turns,
      o.turn ??
        (item
          ? { id: item.id, ...(text === item.q ? {} : { q: text }) }
          : { q: text }),
    ].slice(-MAX_TURNS);
    if (item) {
      if (!st.asked.includes(item.id)) st.asked.push(item.id);
      st.last = item.id;
    }
    const inTour = o.tour ? tour : null,
      mid = !!inTour && inTour.i < inTour.ids.length - 1;
    const end = inTour && !mid && content.tourEnd[inTour.k];
    // The email note comes once, after a work story, and never beside an answer that already has contact links.
    const due =
      item &&
      !o.tour &&
      !st.nudged &&
      st.asked.length >= 4 &&
      /^(work|energy|track|stories)$/.test(item.t) &&
      !item.a.includes("mailto:");
    const note = end
      ? bubble("a nudge", end)
      : due
        ? bubble("a nudge", nudgeHtml)
        : null;
    if (note) {
      note.setAttribute("role", "group");
      note.setAttribute("aria-label", "Jarrod");
    }
    nearIds = o.near ?? [];
    nextw.classList.remove("in");
    nextw.classList.add("hold");
    nextw.hidden = mid;
    drawNext();
    mark();
    save();
    away = follow = false;
    if (lost) q.focus({ preventScroll: true });
    const words = plain(d) + (note ? " " + plain(note) : "");
    const t: Turn = {
      item,
      text,
      q,
      d,
      note,
      noted: false,
      words,
      count: wordsIn(d.textContent),
      tour: !!o.tour,
      at: 0,
      h: 0,
      raf: 0,
      counts: [],
      over: false,
      told: !!o.instant && !o.say,
    };
    // On a phone the chat starts short so the question box is on the first screen, then takes the room it needs.
    if (!o.instant && !chat.classList.contains("used")) {
      chat.classList.add("used");
      if (innerWidth <= 900) toChat();
    }
    if (now) {
      finish(t, "end");
      glide(goal(), true);
      return true;
    }
    cur = t;
    q.classList.add("ease");
    play(t);
    busy(true);
    glide(goal());
    return true;
  }
  function reset() {
    if (cur) {
      cancelAnimationFrame(cur.raf);
      cur.over = true;
      cur = null;
    }
    endTour(true);
    stopGlide();
    busy(false);
    const lost = log.contains(document.activeElement);
    log.querySelectorAll(".m").forEach((m) => m.remove());
    st.asked = [];
    st.turns = [];
    st.last = null;
    st.nudged = false;
    ask(A[0], A[0].q, { instant: true });
    if (lost) lastQ?.focus({ preventScroll: true });
    say("Conversation cleared");
    if (!calm) {
      log.classList.remove("fresh");
      void log.offsetWidth;
      log.classList.add("fresh");
    }
  }
  // Runs a frame later: a focus change or log scroll in the same frame would cancel the smooth scroll.
  const toChat = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const r = chat.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight)
          chat.scrollIntoView({
            behavior: calm ? "auto" : "smooth",
            block: r.height > innerHeight ? "start" : "nearest",
          });
      }),
    );

  // Copy link: check state on the button, URL in the toast if the clipboard is not available.
  const copyTimers = new WeakMap<HTMLElement, number>();
  function copy(b: HTMLElement) {
    const u = link(b.dataset.copy!),
      lb = b.querySelector(".lb");
    const done = () => {
      b.classList.add("ok");
      if (lb) lb.textContent = "Link copied";
      say("Link copied");
      clearTimeout(copyTimers.get(b));
      copyTimers.set(
        b,
        window.setTimeout(() => {
          b.classList.remove("ok");
          if (lb) lb.textContent = COPY_LABEL;
        }, 2200),
      );
    };
    const fail = () => toast("Copy this link: " + u, 6000);
    // clipboard is missing on plain http, so the call itself can throw.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(u))
      .then(done, fail);
  }

  // ---- Guided tours. After each answer the tour waits for real reading time. Pause, Next and End are in the chat.
  let tour: Tour | null = null;
  const tbar = $("tour"),
    tn = $("tourn"),
    tp = $("tourp");
  function drawTour() {
    if (!tour) return;
    tn.textContent =
      tour.i + 1 + " of " + tour.ids.length + (tour.paused ? ", paused" : "");
    tp.textContent = tour.paused ? "Resume" : "Pause";
    tbar.classList.toggle("paused", tour.paused);
  }
  const line = (p: number) =>
    tbar.style.setProperty("--p", String(calm ? Math.round(p * 8) / 8 : p));
  function startTour(k: string) {
    const ids = (content.tours[k] ?? []).filter((i) => byId(i));
    if (!ids.length) return;
    if (cur) finish(cur, "next");
    if (tour) endTour(true);
    const fresh = ids.filter((i) => !st.asked.includes(i));
    tour = { k, ids: fresh.length ? fresh : ids, i: -1, paused: false, raf: 0 };
    tbar.hidden = false;
    stepTour();
    lastQ?.focus({ preventScroll: true });
    toChat();
  }
  function stepTour() {
    if (!tour) return;
    cancelAnimationFrame(tour.raf);
    line(0);
    tour.i++;
    const it = byId(tour.ids[tour.i])!;
    drawTour();
    ask(it, it.q, { tour: true });
  }
  function readPause(t: Turn) {
    if (!tour) return;
    // Reading starts with the first word, so time already spent writing counts.
    const total = Math.max(
      PACE.readMin,
      (t.words.split(/\s+/).length / PACE.wpm) * 60000 -
        Math.max(0, t.at - PACE.ask - PACE.beat - PACE.think),
    );
    let gone = 0,
      last = performance.now();
    const me = tour;
    const f = (now: number) => {
      if (!tour || tour !== me) return;
      if (!tour.paused) gone += Math.min(now - last, 120);
      last = now;
      line(Math.min(1, gone / total));
      if (gone >= total) stepTour();
      else tour.raf = requestAnimationFrame(f);
    };
    tour.raf = requestAnimationFrame(f);
  }
  function pauseTour() {
    if (tour && !tour.paused) {
      tour.paused = true;
      drawTour();
    }
  }
  // quiet: another question or a finished answer will take care of the Ask next chips.
  function endTour(quiet = false) {
    if (!tour) return;
    cancelAnimationFrame(tour.raf);
    tour = null;
    if (tbar.contains(document.activeElement))
      (lastQ || log).focus({ preventScroll: true });
    tbar.hidden = true;
    if (cur) cur.tour = false;
    if (!quiet && !cur) {
      drawNext();
      showNext();
    }
  }
  function surprise() {
    const left = A.filter((x) => !st.asked.includes(x.id)),
      pool = left.length ? left : A;
    const it = pool[Math.floor(Math.random() * pool.length)];
    if (ask(it, it.q)) {
      lastQ?.focus({ preventScroll: true });
      toChat();
    }
  }
  document.addEventListener(
    "click",
    (e) => {
      const on = e.target as Element,
        b = on.closest<HTMLElement>(".ask :is(button,[role=option])");
      if (!b) {
        if (tour && !cur && on.closest(".log a")) pauseTour();
        return;
      }
      if (b.id === "tourp") {
        if (tour) {
          tour.paused = !tour.paused;
          drawTour();
        }
        return;
      }
      if (b.id === "tournx") {
        if (cur)
          finish(cur, tour && tour.i < tour.ids.length - 1 ? "next" : "skip");
        if (tour) stepTour();
        return;
      }
      if (b.id === "toure") {
        endTour();
        return;
      }
      if (b.dataset.tour) {
        startTour(b.dataset.tour);
        return;
      }
      if (b.dataset.surprise) {
        surprise();
        return;
      }
      if (b.getAttribute("role") === "option") {
        pickSug(Number(b.dataset.i));
        return;
      }
      if (b.dataset.more) {
        pauseTour();
        st.more = true;
        drawTabs();
        chips.querySelectorAll("button")[6]?.focus({ preventScroll: true });
        return;
      }
      if (b.dataset.tab) {
        pauseTour();
        selectTab(b.dataset.tab as TopicKey, false);
        return;
      }
      if (b.dataset.reset || b.id === "reset") {
        reset();
        return;
      }
      if (b.dataset.cat !== undefined) {
        pull(Number(b.dataset.cat));
        return;
      }
      if (b.dataset.copy) {
        pauseTour();
        copy(b);
        return;
      }
      if (b.dataset.id) {
        const it = byId(b.dataset.id);
        if (it && ask(it, it.q) && !b.closest(".chat")) {
          lastQ?.focus({ preventScroll: true });
          toChat();
        }
      }
    },
    { signal },
  );
  // Clicking the answer while it is being written shows the rest at once.
  log.addEventListener("click", (e) => {
    if (
      cur &&
      !(e.target as Element).closest("a,button") &&
      !String(getSelection())
    )
      skip();
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        !cur ||
        e.defaultPrevented ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      const a = document.activeElement,
        quiet = a === document.body || a === log || a === lastQ;
      if (
        (e.key === "Escape" && sug.hidden) ||
        (quiet && e.key === "Enter") ||
        (quiet && a !== document.body && e.key === " ")
      ) {
        if (skip()) e.preventDefault();
      }
    },
    { capture: true, signal },
  );

  function selectTab(k: TopicKey, focus: boolean) {
    st.tab = k;
    st.more = false;
    drawTabs();
    save();
    if (focus) $("tab-" + k).focus();
  }
  tabs.addEventListener("keydown", (e) => {
    const at =
        (e.target as Element).closest<HTMLElement>("[data-tab]")?.dataset.tab ||
        st.tab,
      i = T.findIndex((t) => t[0] === at);
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % T.length;
    else if (e.key === "ArrowLeft") n = (i + T.length - 1) % T.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = T.length - 1;
    if (n < 0) return;
    e.preventDefault();
    selectTab(T[n][0], true);
  });

  // Live suggestions (combobox with a listbox of up to 3 existing questions).
  let sugs: Answer[] = [];
  const words = (s: string) =>
    s
      .toLowerCase()
      .replace(/[’']/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1);
  function findSugs(v: string) {
    const s = v.trim().toLowerCase().replace(/[’']/g, ""),
      w = words(v);
    if (s.length < 2 || !w.length) return [];
    const out: [number, Answer][] = [];
    for (const x of A) {
      const q = x.q.toLowerCase().replace(/[’']/g, ""),
        ks = (x.k + " " + q).split(/[^a-z0-9]+/).filter(Boolean);
      let n = q.includes(s) ? 10 : 0,
        ok = true;
      for (const t of w) {
        if (q.includes(t)) n += 2;
        else if (
          ks.some(
            (z) =>
              z.startsWith(t) ||
              (t.length > 3 && t.startsWith(z) && z.length > 3),
          )
        )
          n += 1;
        else ok = false;
      }
      if (n && (ok || n >= 10))
        out.push([n - (st.asked.includes(x.id) ? 0.5 : 0), x]);
    }
    return out
      .sort((a, b) => b[0] - a[0])
      .slice(0, 3)
      .map((r) => r[1]);
  }
  function hl(q: string, v: string) {
    const t = words(v).sort((a, b) => b.length - a.length),
      lq = q.toLowerCase().replace(/[’']/g, "'");
    for (const w of t) {
      const i = lq.indexOf(w);
      if (i >= 0)
        return (
          esc(q.slice(0, i)) +
          "<mark>" +
          esc(q.slice(i, i + w.length)) +
          "</mark>" +
          esc(q.slice(i + w.length))
        );
    }
    return esc(q);
  }
  function drawSug() {
    sugs = findSugs(inp.value);
    hi = Math.min(hi, sugs.length - 1);
    if (!sugs.length) {
      closeSug();
      return;
    }
    sug.innerHTML = sugs
      .map(
        (x, i) =>
          `<li role="option" id="sug-${i}" data-i="${i}" aria-selected="${i === hi}"><span>${hl(x.q, inp.value)}</span>${st.asked.includes(x.id) ? "<small>Asked</small>" : ""}</li>`,
      )
      .join("");
    sug.hidden = false;
    inp.setAttribute("aria-expanded", "true");
    if (hi >= 0) inp.setAttribute("aria-activedescendant", "sug-" + hi);
    else inp.removeAttribute("aria-activedescendant");
  }
  function closeSug() {
    sugs = [];
    hi = -1;
    sug.hidden = true;
    sug.innerHTML = "";
    inp.setAttribute("aria-expanded", "false");
    inp.removeAttribute("aria-activedescendant");
  }
  function pickSug(i: number) {
    const it = sugs[i];
    if (!it) return;
    remember(inp.value.trim());
    inp.value = "";
    closeSug();
    ask(it, it.q);
    drawGo();
    inp.focus({ preventScroll: true });
  }
  function remember(v: string) {
    if (!v) return;
    st.hist = st.hist.filter((x) => x !== v);
    st.hist.push(v);
    if (st.hist.length > 20) st.hist.shift();
    hp = -1;
    save();
  }
  sug.addEventListener("pointerdown", (e) => e.preventDefault());
  inp.addEventListener("input", () => {
    hi = -1;
    hp = -1;
    pauseTour();
    drawSug();
    drawGo();
  });
  inp.addEventListener("blur", () =>
    setTimeout(() => {
      if (document.activeElement !== inp) closeSug();
    }, 0),
  );
  inp.addEventListener("keydown", (e) => {
    const open = !sug.hidden && sugs.length;
    if (e.key === "ArrowDown") {
      if (!open) {
        drawSug();
        if (!sugs.length) return;
      }
      e.preventDefault();
      hi = (hi + 1) % sugs.length;
      drawSug();
      return;
    }
    if (e.key === "ArrowUp") {
      if (open) {
        e.preventDefault();
        hi = hi <= 0 ? sugs.length - 1 : hi - 1;
        drawSug();
        return;
      }
      const h = st.hist;
      if (!h.length) return;
      if (inp.value === "" || (hp >= 0 && inp.value === h[hp])) {
        e.preventDefault();
        hp = hp < 0 ? h.length - 1 : Math.max(0, hp - 1);
        inp.value = h[hp];
        const L = inp.value.length;
        inp.setSelectionRange(L, L);
        drawGo();
      }
      return;
    }
    if (e.key === "Enter" && open && hi >= 0) {
      e.preventDefault();
      pickSug(hi);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (open) closeSug();
    }
  });
  // The matcher is a separate file, fetched while the page is idle.
  let matcher: Promise<ReturnType<typeof createMatcher>> | undefined;
  const loadMatcher = () =>
    (matcher ??= import("./match.mjs")
      .then((m) => m.createMatcher(content, data))
      .catch((e) => {
        matcher = undefined;
        throw e;
      }));
  const pull = (
    cat: number,
    o: AskOptions = {},
    titles?: string[],
    q = "Something from " + data.cats[cat],
  ) => {
    const picked = content.pickBooks(cat, titles);
    return ask(null, q, {
      ...o,
      html: picked.html,
      turn: { q, cat, books: picked.titles },
    });
  };
  async function answer(v: string, o: AskOptions = {}) {
    let r: Match = {},
      near: Answer[] = [],
      topic: Uncovered | undefined,
      searched = false;
    try {
      const match = await loadMatcher();
      r = match(v);
      topic = r.topic ? content.uncovered[r.topic] : undefined;
      if (topic) near = topic.ids.flatMap((id) => byId(id) ?? []);
      else if (!r.item && !r.html && r.cat === undefined) near = match.near(v);
      searched = true;
    } catch {}
    if (signal.aborted) return;
    const bare = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    if (r.cat !== undefined) pull(r.cat, o, undefined, v);
    // Say which question is being answered, so a loose match is never a mystery.
    else if (r.item) ask(r.item, v, { ...o, html: closest(r.item, v) });
    else if (r.html) ask(null, v, { ...o, html: r.html, near: r.near });
    else {
      // Not when the matcher failed to load, or when an old conversation is put back.
      if (searched && !o.instant) saveUnanswered(data.unansweredUrl, v);
      ask(null, v, {
        ...o,
        none: true,
        near: near.map((x) => x.id),
        html:
          fallback(v, topic) +
          (near.length
            ? `<p class="as">Or try one of these:</p><div class="cats">${near.map((x) => `<button type="button" data-id="${x.id}">${esc(x.q)}</button>`).join("")}</div>`
            : ""),
      });
    }
    function closest(item: Answer, text: string) {
      return (
        (bare(item.q) === bare(text)
          ? ""
          : `<p class="as">Closest question: ${esc(item.q)}</p>`) +
        item.a +
        linkTools(item.id)
      );
    }
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v) {
      if (cur) skip();
      else inp.focus();
      return;
    }
    remember(v);
    inp.value = "";
    closeSug();
    drawGo();
    void answer(v).then(drawGo);
  });

  // Hero spotlight: follows a fine pointer, rAF throttled. Off for touch and reduced motion.
  {
    const sky = document.querySelector<HTMLElement>(".sky")!,
      fine = matchMedia("(hover: hover) and (pointer: fine)");
    let raf = 0,
      px = 0,
      py = 0;
    sky.addEventListener("pointermove", (e) => {
      if (calm || e.pointerType !== "mouse" || !fine.matches) return;
      const r = sky.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          sky.style.setProperty("--mx", px + "px");
          sky.style.setProperty("--my", py + "px");
          sky.classList.add("lit");
        });
    });
    sky.addEventListener("pointerleave", () => sky.classList.remove("lit"));
  }

  // Phone keyboard: where the browser reports a smaller visible area, fit the chat inside it.
  {
    const vv = window.visualViewport;
    if (vv) {
      const fit = () => {
        const kb =
          document.activeElement === inp &&
          vv.scale < 1.05 &&
          innerHeight - vv.height > 120;
        chat.style.setProperty(
          "--vv",
          kb ? Math.round(vv.height - 12) + "px" : "100dvh",
        );
        chat.classList.toggle("kb", kb);
        if (kb) chat.scrollIntoView({ block: "end" });
      };
      vv.addEventListener("resize", fit, { signal });
      inp.addEventListener("blur", fit);
    }
  }

  const fromHash = () => {
    const m = location.hash.match(/^#q-([a-z]+)$/);
    return m ? byId(m[1]) : undefined;
  };
  addEventListener(
    "hashchange",
    () => {
      const it = fromHash();
      if (
        it &&
        (st.last === it.id || ask(it, it.q, { instant: true, say: true }))
      )
        toChat();
    },
    { signal },
  );

  // Put back the conversation from before a visit to another page.
  async function start() {
    const d = readStore(),
      turns = d.turns.length ? d.turns : [{ id: FIRST_ANSWER }];
    st.hist = d.hist;
    st.nudged = d.nudged;
    if (T.some((t) => t[0] === d.tab)) st.tab = d.tab;
    if (turns.some((t) => !t.id && t.cat === undefined))
      await loadMatcher().catch(() => {});
    if (signal.aborted) return;
    log.querySelectorAll(".m").forEach((m) => m.remove());
    drawTabs();
    drawGo();
    for (const t of turns) {
      const it = t.id ? byId(t.id) : undefined;
      if (it && !t.q) ask(it, it.q, { instant: true });
      else if (t.cat !== undefined && data.cats[t.cat])
        pull(t.cat, { instant: true }, t.books, t.q);
      else if (t.q) await answer(t.q, { instant: true });
    }
    const h = fromHash();
    if (h) {
      // A link from one of our own pages is a question, so it gets the full
      // answer animation. A shared link opens on the finished answer.
      const ours = document.referrer.startsWith(location.origin + "/");
      if (st.last !== h.id) ask(h, h.q, { instant: !ours });
      toChat();
    }
    if ("requestIdleCallback" in window)
      requestIdleCallback(() => void loadMatcher().catch(() => {}));
    else setTimeout(() => void loadMatcher().catch(() => {}), 1500);
    chat.dataset.ready = "true";
  }
  void start();
  return () => {
    stop.abort();
    if (cur) {
      cancelAnimationFrame(cur.raf);
      cur.over = true;
      cur = null;
    }
    endTour(true);
    stopGlide();
    size.disconnect();
  };
}
