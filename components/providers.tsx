"use client";

import { ThemeProvider } from "next-themes";

/** Black is the default for everyone. Light is a choice, kept in this browser. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      {children}
    </ThemeProvider>
  );
}
