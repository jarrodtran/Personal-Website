"use client";

import { useEffect } from "react";

/**
 * Draws the career bars out slowly the first time they come into view. Without
 * a script, or with reduced motion, the bars are simply there.
 */
export function CareerDraw({ target }: { target: string }) {
  useEffect(() => {
    const run = document.getElementById(target);
    if (
      !run ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      run.getBoundingClientRect().top <= innerHeight
    ) {
      return;
    }
    run.classList.add("wait");
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        run.classList.remove("wait");
        seen.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    seen.observe(run);
    return () => {
      seen.disconnect();
      run.classList.remove("wait");
    };
  }, [target]);
  return null;
}
