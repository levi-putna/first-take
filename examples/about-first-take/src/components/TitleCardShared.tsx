/**
 * Shared TitleCard visual and source helpers for the What-it-is nest.
 */
import { theme } from "./theme";

export const DEFAULT_HEADLINE = "First Take";
export const DEFAULT_SUPPORT_DRAFT = "Code-based video";
export const DEFAULT_SUPPORT = "A code-based video editor";
export const DEFAULT_PROMPT =
  "A title card scene for the video. Headline First Take.";
export const DEFAULT_FILE_NAME = "TitleCard.tsx";

/**
 * Build the mock TitleCard.tsx source the agent generates / the user tweaks.
 */
export function titleCardSource({
  headline = DEFAULT_HEADLINE,
  supportLine = DEFAULT_SUPPORT_DRAFT,
}: {
  headline?: string;
  supportLine?: string;
}): string {
  return [
    "export default function TitleCard() {",
    "  return (",
    '    <div className="card">',
    `      <h1>${headline}</h1>`,
    `      <p>${supportLine}</p>`,
    "    </div>",
    "  );",
    "}",
  ].join("\n");
}

/**
 * Render the TitleCard as oversized product UI for video.
 */
export function TitleCardFace({
  headline = DEFAULT_HEADLINE,
  support = DEFAULT_SUPPORT,
  width,
  height,
  scale = 1,
  tiltX = 0,
  tiltY = 0,
  rotateZ = 0,
  shadow = true,
  blur = 0,
  opacity = 1,
}: {
  headline?: string;
  support?: string;
  width: number;
  height: number;
  scale?: number;
  tiltX?: number;
  tiltY?: number;
  rotateZ?: number;
  shadow?: boolean;
  blur?: number;
  opacity?: number;
}) {
  const cardWidth = Math.min(width * 0.52, 720) * scale;
  const pad = cardWidth * 0.08;

  return (
    <div
      style={{
        width: cardWidth,
        padding: `${pad}px ${pad * 1.1}px`,
        backgroundColor: theme.white,
        borderRadius: Math.max(12, cardWidth * 0.04),
        border: `1px solid ${theme.border}`,
        boxShadow: shadow
          ? "0 28px 64px rgba(26, 6, 18, 0.35)"
          : "none",
        opacity,
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
        transform: `perspective(1200px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) rotateZ(${rotateZ}deg)`,
        transformStyle: "preserve-3d",
      }}
    >
      {/* Magenta accent bar */}
      <div
        style={{
          width: cardWidth * 0.14,
          height: 5,
          borderRadius: 3,
          backgroundColor: theme.magenta,
          marginBottom: height * 0.025,
        }}
      />
      {/* Headline */}
      <div
        style={{
          color: theme.plum,
          fontFamily: theme.fontDisplay,
          fontWeight: 700,
          fontSize: Math.max(36, cardWidth * 0.11),
          lineHeight: 1.1,
          letterSpacing: "-0.03em",
        }}
      >
        {headline}
      </div>
      {/* Support */}
      <div
        style={{
          marginTop: height * 0.02,
          color: theme.inkMuted,
          fontFamily: theme.fontBody,
          fontSize: Math.max(18, cardWidth * 0.045),
          lineHeight: 1.35,
          maxWidth: "16em",
        }}
      >
        {support}
      </div>
    </div>
  );
}
