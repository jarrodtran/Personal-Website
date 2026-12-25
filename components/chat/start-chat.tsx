"use client";

import { useEffect } from "react";
import type { ChatData } from "@/content/answers";

/**
 * Hands the server-rendered chat over to its script, which loads after the page
 * so the first paint does not wait for it. Draws nothing itself.
 */
export function StartChat({ data }: { data: ChatData }) {
  useEffect(() => {
    let stop: (() => void) | void;
    let gone = false;
    void import("@/lib/chat/chat").then(({ startChat }) => {
      if (!gone) stop = startChat(data);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [data]);
  return null;
}
