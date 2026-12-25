"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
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
    // .swap crossfades the colors (ask.css) for as long as the change takes.
    const root = document.documentElement;
    root.classList.add("swap");
    window.clearTimeout(swapTimer.current);
    swapTimer.current = window.setTimeout(
      () => root.classList.remove("swap"),
      750,
    );
    setTheme(pressed ? "light" : "dark");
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
