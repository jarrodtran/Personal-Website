"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const swapTimer = useRef<number>(undefined);
  const [pressed, setPressed] = useState(() => resolvedTheme === "dark");

  useLayoutEffect(() => {
    const button = buttonRef.current;
    const sync = () => {
      const next =
        document.documentElement.classList.contains("dark") ||
        resolvedTheme === "dark";
      setPressed(next);
      button?.setAttribute("aria-pressed", String(next));
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [resolvedTheme]);

  function toggle() {
    // The browser fades a picture of the old page into the new one. .swap turns
    // off each element's own color transition meanwhile (ask.css).
    const root = document.documentElement;
    root.classList.add("swap");
    window.clearTimeout(swapTimer.current);
    swapTimer.current = window.setTimeout(
      () => root.classList.remove("swap"),
      750,
    );
    const change = () => setTheme(pressed ? "light" : "dark");
    if (
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      change();
      return;
    }
    document.startViewTransition(() => flushSync(change));
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      suppressHydrationWarning
      onClick={toggle}
      aria-pressed={pressed}
      className="mode"
      aria-label="Toggle color theme"
    >
      <Sun className="theme-sun size-[20px]" aria-hidden="true" />
      <Moon className="theme-moon size-[20px]" aria-hidden="true" />
    </button>
  );
}
