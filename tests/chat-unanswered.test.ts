import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveUnanswered, withoutContactDetails } from "@/lib/chat/unanswered";

afterEach(() => vi.unstubAllGlobals());

describe("saving a question the chat can't answer", () => {
  it("takes out contact details and keeps the rest", () => {
    for (const [typed, kept] of [
      ["mail me at jo.b+x@site.co.uk please", "mail me at [email] please"],
      ["call (713) 555-0100 or +44 20 7946 0958", "call [number] or [number]"],
      ["call 5550100", "call [number]"],
      ["see https://x.com/jo and www.jo.com", "see [link] and [link]"],
      ["what did you do 2019 - 2021?", "what did you do 2019 - 2021?"],
      ["did 1,000 people  use 20 tools", "did 1,000 people use 20 tools"],
    ])
      expect(withoutContactDetails(typed)).toBe(kept);
  });

  it("sends the text alone, without cookies or the page address", () => {
    const send = vi.fn(() => Promise.resolve());
    vi.stubGlobal("fetch", send);
    saveUnanswered("https://sheet.test/exec", "do you ski");
    expect(send).toHaveBeenCalledExactlyOnceWith(
      "https://sheet.test/exec",
      expect.objectContaining({
        body: "do you ski",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }),
    );
  });

  it("does nothing without an address, and never throws", () => {
    const send = vi.fn(() => {
      throw new Error("offline");
    });
    vi.stubGlobal("fetch", send);
    saveUnanswered(undefined, "do you ski");
    saveUnanswered("", "do you ski");
    expect(send).not.toHaveBeenCalled();
    expect(() => saveUnanswered("https://sheet.test", "ski")).not.toThrow();
  });
});

/** Runs the Google script against a pretend spreadsheet. */
function sheetScript() {
  const rows: string[][] = [];
  const props: Record<string, string> = {};
  let day = "2026-01-01";
  let made = false;
  const sheet = {
    appendRow: (row: string[]) => rows.push(row),
    setFrozenRows: () => {},
    setColumnWidth: () => {},
  };
  const globals = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => (made ? sheet : null),
        insertSheet: () => ((made = true), sheet),
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => props[key] ?? null,
        setProperties: (next: object) => Object.assign(props, next),
      }),
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }),
    },
    Utilities: { formatDate: () => day },
    Session: { getScriptTimeZone: () => "UTC" },
    ContentService: { createTextOutput: (text: string) => text },
  };
  const code = readFileSync(
    path.resolve(__dirname, "../docs/unanswered-questions.gs"),
    "utf8",
  );
  const doPost = new Function(
    ...Object.keys(globals),
    `${code}\nreturn doPost;`,
  )(...Object.values(globals)) as (e: unknown) => string;
  return {
    rows,
    post: (contents: string) => doPost({ postData: { contents } }),
    setDay: (next: string) => (day = next),
  };
}

describe("the Google Sheet script", () => {
  it("adds headings, then one dated row a question", () => {
    const { rows, post } = sheetScript();
    expect(post("do you ski")).toBe("ok");
    post("  \n ");
    expect(rows).toEqual([
      ["Date", "Question"],
      ["2026-01-01", "do you ski"],
    ]);
  });

  it("never stores a formula, and shortens long text", () => {
    const { rows, post } = sheetScript();
    post('=IMPORTXML("https://x.test")');
    post(" '=+@-1+1");
    post("a".repeat(900));
    expect(rows[1][1]).toBe('IMPORTXML("https://x.test")');
    expect(rows[2][1]).toBe("1+1");
    expect(rows[3][1]).toHaveLength(300);
  });

  it("stops at 200 a day and starts again the next day", () => {
    const { rows, post, setDay } = sheetScript();
    for (let i = 0; i < 250; i++) post("q" + i);
    expect(rows).toHaveLength(201);
    setDay("2026-01-02");
    post("new day");
    expect(rows.at(-1)).toEqual(["2026-01-02", "new day"]);
  });
});
