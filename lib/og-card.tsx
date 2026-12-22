import { ImageResponse } from "next/og";
import { site } from "@/content/site";
import { loadOgFonts, ogColors, ogSize } from "@/lib/og";

/** Share card in the case-study frame: kicker and domain, title, one line, footer. */
export function ogCard({
  kicker,
  title,
  line,
  footer = site.positioning.name,
}: {
  kicker: string;
  title: string;
  line: string;
  footer?: string;
}) {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: ogColors.bg,
        color: ogColors.fg,
        padding: 64,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "IBM Plex Sans",
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: ogColors.accent,
          }}
        >
          {kicker}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "IBM Plex Sans",
            fontSize: 18,
            color: ogColors.muted,
          }}
        >
          jarrodtran.com
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 20,
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Newsreader, ArrowFallback",
            fontSize: 64,
            letterSpacing: -1,
            lineHeight: 1.1,
            maxWidth: 960,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "IBM Plex Sans, ArrowFallback",
            fontSize: 26,
            color: ogColors.muted,
            maxWidth: 900,
            lineHeight: 1.3,
          }}
        >
          {line}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          fontFamily: "IBM Plex Sans",
          fontSize: 20,
          color: ogColors.muted,
        }}
      >
        {footer}
      </div>
    </div>,
    { ...ogSize, fonts: loadOgFonts() },
  );
}
