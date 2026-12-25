"use client";

import { useEffect } from "react";
import { withBasePath } from "@/lib/base-path";

/** Sections the home page had before the chat, and where they live now. */
const moved: Record<string, string> = {
  "#work": "/work/",
  "#writing": "/writing/",
  "#library": "/library/",
  "#approach": "/#q-principles",
};

/** Sends old links such as /#work to the page that replaced the section. */
export function OldAnchors() {
  useEffect(() => {
    const go = () => {
      const { hash } = window.location;
      const to = moved[hash];
      if (to && !document.getElementById(hash.slice(1))) {
        window.location.replace(withBasePath(to));
      }
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return null;
}
