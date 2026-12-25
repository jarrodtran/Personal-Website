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
            fontFamily: "Geist",
            fontSize: 18,
            fontWeight: 600,
            color: ogColors.accent,
          }}
        >
          {kicker}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Geist",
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
            fontFamily: "Geist, ArrowFallback",
            fontWeight: 700,
            fontSize: 64,
            letterSpacing: -2.5,
            lineHeight: 1.1,
            maxWidth: 960,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Geist, ArrowFallback",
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
          fontFamily: "Geist",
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
